import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { buildDocumentAccessFilter } from "@/lib/auth/school-access";

/**
 * GET: Tìm kiếm nhanh (Live Search) cho Header
 * Hỗ trợ tìm kiếm Tài liệu, Người dùng, Trường học theo từ khóa và trường học được chọn
 */
export async function GET(request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();
    const requestedSchoolId = searchParams.get("schoolId");

    if (!query || query.length < 2) {
      return NextResponse.json({
        success: true,
        data: { documents: [], users: [], schools: [] },
      });
    }

    const roles = user.roles || [];
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isSchoolAdmin = roles.includes("SCHOOL_ADMIN");
    const canSearchUsers = isSuperAdmin || isSchoolAdmin;

    // Lọc theo trường: Nếu không phải Super Admin thì bắt buộc theo trường mình
    const effectiveSchoolId = !isSuperAdmin
      ? user.schoolId
      : requestedSchoolId && requestedSchoolId !== "all"
      ? requestedSchoolId
      : null;

    const schoolFilter = effectiveSchoolId ? { SchoolId: BigInt(effectiveSchoolId) } : {};
    const documentAccessFilter = isSuperAdmin
      ? schoolFilter
      : buildDocumentAccessFilter(user);

    // 1. Tìm tài liệu (đang hoạt động, trong phạm vi truy cập của user)
    const documentsPromise = prisma.document.findMany({
      where: {
        ...documentAccessFilter,
        Status: "ACTIVE",
        OR: [
          { Title: { contains: query, mode: "insensitive" } },
          { DocumentCode: { contains: query, mode: "insensitive" } },
          { Description: { contains: query, mode: "insensitive" } },
        ],
      },
      select: {
        DocumentId: true,
        DocumentCode: true,
        Title: true,
        Visibility: true,
        Status: true,
        School: {
          select: { SchoolName: true, SchoolCode: true },
        },
      },
      take: 5,
    });

    // 2. Tìm người dùng (Chỉ Admin hệ thống / Admin trường mới tìm tài khoản)
    const usersPromise = canSearchUsers
      ? prisma.user.findMany({
          where: {
            ...schoolFilter,
            OR: [
              { Username: { contains: query, mode: "insensitive" } },
              { FullName: { contains: query, mode: "insensitive" } },
              { Email: { contains: query, mode: "insensitive" } },
              { UserCode: { contains: query, mode: "insensitive" } },
            ],
          },
          select: {
            UserId: true,
            UserCode: true,
            Username: true,
            FullName: true,
            Email: true,
            School: {
              select: { SchoolName: true },
            },
          },
          take: 5,
        })
      : Promise.resolve([]);

    // 3. Tìm trường học (Chỉ Super Admin mới xem được mục này)
    const schoolsPromise = isSuperAdmin
      ? prisma.school.findMany({
          where: {
            OR: [
              { SchoolName: { contains: query, mode: "insensitive" } },
              { SchoolCode: { contains: query, mode: "insensitive" } },
              { Email: { contains: query, mode: "insensitive" } },
            ],
          },
          select: {
            SchoolId: true,
            SchoolCode: true,
            SchoolName: true,
          },
          take: 3,
        })
      : Promise.resolve([]);

    const [documents, users, schools] = await Promise.all([
      documentsPromise,
      usersPromise,
      schoolsPromise,
    ]);

    return NextResponse.json({
      success: true,
      data: {
        documents: documents.map((d) => ({
          id: d.DocumentId.toString(),
          code: d.DocumentCode,
          title: d.Title,
          visibility: d.Visibility,
          school: d.School?.SchoolName || "Toàn hệ thống",
        })),
        users: users.map((u) => ({
          id: u.UserId.toString(),
          code: u.UserCode,
          username: u.Username,
          fullName: u.FullName,
          email: u.Email,
          school: u.School?.SchoolName || "Toàn hệ thống",
        })),
        schools: schools.map((s) => ({
          id: s.SchoolId.toString(),
          code: s.SchoolCode,
          name: s.SchoolName,
        })),
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED" || error.message === "SCHOOL_REQUIRED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi quick search:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi tìm kiếm nhanh." },
      { status: 500 }
    );
  }
}
