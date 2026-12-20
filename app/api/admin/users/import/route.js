import { notifyUserChange } from "@/lib/notifications/notify";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * Lấy số thứ tự UserCode lớn nhất hiện có trong CSDL
 */
async function getStartingUserNumber() {
  const lastUser = await prisma.user.findFirst({
    orderBy: { UserId: "desc" },
    select: { UserCode: true },
  });

  if (!lastUser?.UserCode) return 1;

  const match = lastUser.UserCode.match(/^US(\d+)$/);
  return match ? parseInt(match[1], 10) + 1 : 1;
}

/**
 * Hash mật khẩu theo batch để tránh nghẽn event loop khi nhập số lượng lớn
 */
async function hashPasswordsInBatches(passwords, batchSize = 20) {
  const results = new Array(passwords.length);
  for (let i = 0; i < passwords.length; i += batchSize) {
    const slice = passwords.slice(i, i + batchSize);
    const hashed = await Promise.all(slice.map((pw) => bcrypt.hash(pw, 10)));
    for (let j = 0; j < hashed.length; j++) {
      results[i + j] = hashed[j];
    }
  }
  return results;
}

// 1. GET: Tải file Excel mẫu để người dùng điền thông tin
export async function GET() {
  try {
    const templateData = [
      {
        "Họ và tên (*)": "Nguyễn Văn An",
        "Tên đăng nhập (*)": "sv_an2024",
        "Mật khẩu (để trống lấy mặc định EduLib@123)": "123456",
        Email: "an.nv@student.edulib.edu.vn",
        "Vai trò (*) (STUDENT / TEACHER / LIBRARIAN / SCHOOL_ADMIN)": "STUDENT",
        "Mã trường (SchoolCode - tùy chọn cho Super Admin)": "SC000001",
      },
      {
        "Họ và tên (*)": "TS. Trần Thị Bình",
        "Tên đăng nhập (*)": "gv_binhtt",
        "Mật khẩu (để trống lấy mặc định EduLib@123)": "",
        Email: "binh.tt@teacher.edulib.edu.vn",
        "Vai trò (*) (STUDENT / TEACHER / LIBRARIAN / SCHOOL_ADMIN)": "TEACHER",
        "Mã trường (SchoolCode - tùy chọn cho Super Admin)": "SC000001",
      },
      {
        "Họ và tên (*)": "Lê Văn Cường",
        "Tên đăng nhập (*)": "admin_truong",
        "Mật khẩu (để trống lấy mặc định EduLib@123)": "",
        Email: "cuong.lv@school.edulib.edu.vn",
        "Vai trò (*) (STUDENT / TEACHER / LIBRARIAN / SCHOOL_ADMIN)": "SCHOOL_ADMIN",
        "Mã trường (SchoolCode - tùy chọn cho Super Admin)": "SC000001",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    worksheet["!cols"] = [
      { wch: 25 },
      { wch: 22 },
      { wch: 42 },
      { wch: 32 },
      { wch: 52 },
      { wch: 46 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "DanhSachNguoiDung");

    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(excelBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="EduLib_Mau_Nhap_Tai_Khoan.xlsx"',
      },
    });
  } catch (error) {
    console.error("Lỗi tạo file mẫu Excel:", error);
    return NextResponse.json(
      { success: false, message: "Không thể tạo file Excel mẫu." },
      { status: 500 }
    );
  }
}

// 2. POST: Đọc file Excel tải lên và tạo tài khoản hàng loạt (hỗ trợ multi-school & batch lớn)
export async function POST(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isSchoolAdmin = roles.includes("SCHOOL_ADMIN");

    if (!isSuperAdmin && !isSchoolAdmin) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền nhập tài khoản hàng loạt." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const targetSchoolIdParam = formData.get("schoolId");

    if (!file) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn file Excel để tải lên." },
        { status: 400 }
      );
    }

    const fallbackSchoolId = !isSuperAdmin
      ? user.schoolId
      : targetSchoolIdParam || user.schoolId || null;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: "buffer" });

    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json(worksheet);

    if (!rawRows || rawRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "File Excel rỗng hoặc không có dữ liệu hợp lệ." },
        { status: 400 }
      );
    }

    const [dbRoles, dbSchools, existingUsers] = await Promise.all([
      prisma.role.findMany(),
      isSuperAdmin
        ? prisma.school.findMany({ select: { SchoolId: true, SchoolCode: true } })
        : Promise.resolve([]),
      prisma.user.findMany({
        select: { Username: true, Email: true },
      }),
    ]);

    const roleMap = new Map(dbRoles.map((r) => [r.RoleCode.toUpperCase(), r.RoleId]));
    const schoolCodeMap = new Map(
      dbSchools
        .filter((s) => s.SchoolCode)
        .map((s) => [s.SchoolCode.trim().toUpperCase(), s.SchoolId])
    );

    const existingUsernames = new Set(existingUsers.map((u) => u.Username.toLowerCase()));
    const existingEmails = new Set(
      existingUsers.filter((u) => u.Email).map((u) => u.Email.toLowerCase())
    );

    const pendingUsers = [];
    const customPasswords = [];
    const customPasswordIndices = [];
    const skippedRecords = [];
    let startUserNumber = await getStartingUserNumber();
    const defaultHashedPassword = await bcrypt.hash("EduLib@123", 10);

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const rowIndex = i + 2;

      const fullName = (
        row["Họ và tên (*)"] ||
        row["Họ và tên"] ||
        row["FullName"] ||
        row["Họ tên"] ||
        ""
      )
        .toString()
        .trim();

      const username = (
        row["Tên đăng nhập (*)"] ||
        row["Tên đăng nhập"] ||
        row["Username"] ||
        row["Mã SV"] ||
        row["Mã GV"] ||
        ""
      )
        .toString()
        .trim();

      const rawPassword = (
        row["Mật khẩu (để trống lấy mặc định EduLib@123)"] ||
        row["Mật khẩu"] ||
        row["Password"] ||
        ""
      )
        .toString()
        .trim();

      const email = (row["Email"] || "").toString().trim().toLowerCase();

      let roleCode = (
        row["Vai trò (*) (STUDENT / TEACHER / LIBRARIAN / SCHOOL_ADMIN)"] ||
        row["Vai trò (*) (STUDENT / TEACHER / LIBRARIAN)"] ||
        row["Vai trò"] ||
        row["Role"] ||
        "STUDENT"
      )
        .toString()
        .trim()
        .toUpperCase();

      const rowSchoolCode = (
        row["Mã trường (SchoolCode - tùy chọn cho Super Admin)"] ||
        row["Mã trường"] ||
        row["SchoolCode"] ||
        ""
      )
        .toString()
        .trim()
        .toUpperCase();

      if (!username) {
        skippedRecords.push(`Dòng ${rowIndex}: Thiếu Tên đăng nhập.`);
        continue;
      }

      if (existingUsernames.has(username.toLowerCase())) {
        skippedRecords.push(`Dòng ${rowIndex}: Tên đăng nhập "${username}" đã tồn tại.`);
        continue;
      }

      if (email && existingEmails.has(email)) {
        skippedRecords.push(`Dòng ${rowIndex}: Email "${email}" đã tồn tại.`);
        continue;
      }

      // Chuẩn hóa vai trò
      if (["SINHVIEN", "SINH_VIEN", "HOCSINH"].includes(roleCode)) roleCode = "STUDENT";
      if (["GIANGVIEN", "GIANG_VIEN", "GIAOVIEN"].includes(roleCode)) roleCode = "TEACHER";
      if (["THUTHU", "THU_THU"].includes(roleCode)) roleCode = "LIBRARIAN";
      if (["ADMIN_TRUONG", "SCHOOLADMIN"].includes(roleCode)) roleCode = "SCHOOL_ADMIN";

      // Bảo mật: School Admin không được phép tạo SUPER_ADMIN hoặc SCHOOL_ADMIN qua Excel
      if (!isSuperAdmin && (roleCode === "SUPER_ADMIN" || roleCode === "SCHOOL_ADMIN")) {
        skippedRecords.push(
          `Dòng ${rowIndex}: Bạn không có quyền tạo tài khoản vai trò "${roleCode}".`
        );
        continue;
      }

      if (!roleMap.has(roleCode)) {
        roleCode = "STUDENT";
      }

      // Xác định SchoolId cho dòng hiện tại
      let resolvedSchoolId = null;
      if (isSuperAdmin && rowSchoolCode) {
        resolvedSchoolId = schoolCodeMap.get(rowSchoolCode) || null;
        if (!resolvedSchoolId) {
          skippedRecords.push(
            `Dòng ${rowIndex}: Không tìm thấy trường có mã "${rowSchoolCode}".`
          );
          continue;
        }
      } else if (fallbackSchoolId) {
        resolvedSchoolId = BigInt(fallbackSchoolId);
      } else if (roleCode !== "SUPER_ADMIN") {
        skippedRecords.push(
          `Dòng ${rowIndex}: Thiếu Mã trường (SchoolCode) cho tài khoản "${username}".`
        );
        continue;
      }

      const roleId = roleMap.get(roleCode);
      const userCode = `US${String(startUserNumber++).padStart(6, "0")}`;

      existingUsernames.add(username.toLowerCase());
      if (email) existingEmails.add(email);

      const entryIndex = pendingUsers.length;
      if (rawPassword) {
        customPasswords.push(rawPassword);
        customPasswordIndices.push(entryIndex);
      }

      pendingUsers.push({
        UserCode: userCode,
        Username: username,
        FullName: fullName || username,
        PasswordHash: defaultHashedPassword,
        Email: email || null,
        SchoolId: resolvedSchoolId,
        IsActive: true,
        RoleId: roleId,
      });
    }

    if (pendingUsers.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Không có dòng dữ liệu hợp lệ nào để nhập.",
          errors: skippedRecords,
        },
        { status: 400 }
      );
    }

    // Hash các mật khẩu tùy chỉnh theo batch song song
    if (customPasswords.length > 0) {
      const hashedCustom = await hashPasswordsInBatches(customPasswords, 20);
      for (let idx = 0; idx < customPasswordIndices.length; idx++) {
        pendingUsers[customPasswordIndices[idx]].PasswordHash = hashedCustom[idx];
      }
    }

    // Lưu hàng loạt theo lô 200 bản ghi bằng createManyAndReturn + createMany
    const BATCH_SIZE = 200;
    const touchedSchools = new Set();

    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < pendingUsers.length; i += BATCH_SIZE) {
        const batch = pendingUsers.slice(i, i + BATCH_SIZE);
        const roleByUsername = new Map(
          batch.map((item) => [item.Username.toLowerCase(), item.RoleId])
        );

        const createdUsers = await tx.user.createManyAndReturn({
          data: batch.map(({ RoleId: _roleId, ...userFields }) => {
            if (userFields.SchoolId) {
              touchedSchools.add(userFields.SchoolId.toString());
            }
            return userFields;
          }),
          select: {
            UserId: true,
            Username: true,
          },
        });

        await tx.userRole.createMany({
          data: createdUsers.map((created) => ({
            UserId: created.UserId,
            RoleId: roleByUsername.get(created.Username.toLowerCase()),
          })),
        });
      }
    });

    await notifyUserChange({
      action: "IMPORT",
      targetUser: { SchoolId: fallbackSchoolId || Array.from(touchedSchools)[0] || null },
      performedBy: user,
      details: `${pendingUsers.length} tài khoản mới`,
    });

    return NextResponse.json({
      success: true,
      message: `Đã nhập thành công ${pendingUsers.length} tài khoản vào hệ thống!`,
      data: {
        totalRows: rawRows.length,
        importedCount: pendingUsers.length,
        skippedCount: skippedRecords.length,
        errors: skippedRecords,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi nhập Excel người dùng:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi máy chủ khi đọc file Excel." },
      { status: 500 }
    );
  }
}
