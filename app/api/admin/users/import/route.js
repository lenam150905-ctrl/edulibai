import { notifyUserChange } from "@/lib/notifications/notify";
import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * Hàm hỗ trợ lấy số thứ tự UserCode lớn nhất hiện có trong CSDL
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

// 1. GET: Tải file Excel mẫu để người dùng điền thông tin
export async function GET() {
  try {
    // Tạo dữ liệu mẫu
    const templateData = [
      {
        "Họ và tên (*)": "Nguyễn Văn An",
        "Tên đăng nhập (*)": "sv_an2024",
        "Mật khẩu (để trống lấy mặc định EduLib@123)": "123456",
        "Email": "an.nv@student.edulib.edu.vn",
        "Vai trò (*) (STUDENT / TEACHER / LIBRARIAN)": "STUDENT",
      },
      {
        "Họ và tên (*)": "TS. Trần Thị Bình",
        "Tên đăng nhập (*)": "gv_binhtt",
        "Mật khẩu (để trống lấy mặc định EduLib@123)": "",
        "Email": "binh.tt@teacher.edulib.edu.vn",
        "Vai trò (*) (STUDENT / TEACHER / LIBRARIAN)": "TEACHER",
      },
      {
        "Họ và tên (*)": "Lê Văn Cường",
        "Tên đăng nhập (*)": "thuthu_cuong",
        "Mật khẩu (để trống lấy mặc định EduLib@123)": "",
        "Email": "cuong.lv@lib.edulib.edu.vn",
        "Vai trò (*) (STUDENT / TEACHER / LIBRARIAN)": "LIBRARIAN",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);

    // Cấu hình độ rộng các cột cho đẹp mắt
    worksheet["!cols"] = [
      { wch: 25 }, // Họ tên
      { wch: 20 }, // Username
      { wch: 40 }, // Mật khẩu
      { wch: 32 }, // Email
      { wch: 45 }, // Vai trò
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

// 2. POST: Đọc file Excel tải lên và tạo tài khoản hàng loạt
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

    // Đọc FormData
    const formData = await request.formData();
    const file = formData.get("file");
    const targetSchoolIdParam = formData.get("schoolId");

    if (!file) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn file Excel để tải lên." },
        { status: 400 }
      );
    }

    const effectiveSchoolId = !isSuperAdmin
      ? user.schoolId
      : targetSchoolIdParam || user.schoolId;

    if (!effectiveSchoolId) {
      return NextResponse.json(
        { success: false, message: "Vui lòng xác định trường học cho tài khoản." },
        { status: 400 }
      );
    }

    // Đọc buffer từ file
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

    // Lấy trước danh sách Roles trong CSDL để mapping
    const dbRoles = await prisma.role.findMany();
    const roleMap = new Map();
    dbRoles.forEach((r) => {
      roleMap.set(r.RoleCode.toUpperCase(), r.RoleId);
    });

    // Lấy trước toàn bộ Username & Email hiện có để kiểm tra trùng
    const existingUsers = await prisma.user.findMany({
      select: { Username: true, Email: true },
    });
    const existingUsernames = new Set(existingUsers.map((u) => u.Username.toLowerCase()));
    const existingEmails = new Set(
      existingUsers.filter((u) => u.Email).map((u) => u.Email.toLowerCase())
    );

    const validUsersToCreate = [];
    const skippedRecords = [];
    let startUserNumber = await getStartingUserNumber();
    const defaultHashedPassword = await bcrypt.hash("EduLib@123", 10);

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const rowIndex = i + 2; // Dòng 1 là Header, dòng 2 là bản ghi đầu

      // Chuẩn hóa tên cột linh hoạt (hỗ trợ nhiều cách đặt tên)
      const fullName = (
        row["Họ và tên (*)"] ||
        row["Họ và tên"] ||
        row["FullName"] ||
        row["Họ tên"] ||
        ""
      ).toString().trim();

      const username = (
        row["Tên đăng nhập (*)"] ||
        row["Tên đăng nhập"] ||
        row["Username"] ||
        row["Mã SV"] ||
        row["Mã GV"] ||
        ""
      ).toString().trim();

      const rawPassword = (
        row["Mật khẩu (để trống lấy mặc định EduLib@123)"] ||
        row["Mật khẩu"] ||
        row["Password"] ||
        ""
      ).toString().trim();

      const email = (row["Email"] || "").toString().trim().toLowerCase();

      let roleCode = (
        row["Vai trò (*) (STUDENT / TEACHER / LIBRARIAN)"] ||
        row["Vai trò"] ||
        row["Role"] ||
        "STUDENT"
      ).toString().trim().toUpperCase();

      // Kiểm tra tính hợp lệ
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

      // Xử lý vai trò
      if (["SINHVIEN", "SINH_VIEN", "HOCSINH"].includes(roleCode)) roleCode = "STUDENT";
      if (["GIANGVIEN", "GIANG_VIEN", "GIAOVIEN"].includes(roleCode)) roleCode = "TEACHER";
      if (["THUTHU", "THU_THU"].includes(roleCode)) roleCode = "LIBRARIAN";

      if (!roleMap.has(roleCode)) {
        roleCode = "STUDENT"; // Mặc định nếu nhập sai vai trò
      }

      const roleId = roleMap.get(roleCode);
      const userCode = `US${String(startUserNumber++).padStart(6, "0")}`;

      const passwordHash = rawPassword
        ? await bcrypt.hash(rawPassword, 10)
        : defaultHashedPassword;

      existingUsernames.add(username.toLowerCase());
      if (email) existingEmails.add(email);

      validUsersToCreate.push({
        UserCode: userCode,
        Username: username,
        FullName: fullName || username,
        PasswordHash: passwordHash,
        Email: email || null,
        SchoolId: BigInt(effectiveSchoolId),
        IsActive: true,
        RoleId: roleId,
        RoleCode: roleCode,
      });
    }

    if (validUsersToCreate.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Không có dòng dữ liệu hợp lệ nào để nhập.",
          errors: skippedRecords,
        },
        { status: 400 }
      );
    }

    // Thực hiện lưu hàng loạt vào CSDL trong 1 Transaction
    await prisma.$transaction(async (tx) => {
      for (const item of validUsersToCreate) {
        const created = await tx.user.create({
          data: {
            UserCode: item.UserCode,
            Username: item.Username,
            FullName: item.FullName,
            PasswordHash: item.PasswordHash,
            Email: item.Email,
            SchoolId: item.SchoolId,
            IsActive: item.IsActive,
          },
        });

        await tx.userRole.create({
          data: {
            UserId: created.UserId,
            RoleId: item.RoleId,
          },
        });
      }
    });

    await notifyUserChange({
      action: 'IMPORT',
      targetUser: { SchoolId: effectiveSchoolId },
      performedBy: user,
      details: `${validUsersToCreate.length} tài khoản mới`,
    });

    return NextResponse.json({
      success: true,
      message: `Đã nhập thành công ${validUsersToCreate.length} tài khoản vào hệ thống! nhỏ`,
      data: {
        totalRows: rawRows.length,
        importedCount: validUsersToCreate.length,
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