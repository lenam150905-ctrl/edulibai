import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

export async function GET() {
  try {
    // 1. Xác thực người dùng qua JWT cookie
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    
    const isAuthorized = roles.some((r) =>
      ["LIBRARIAN", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền truy cập dữ liệu thủ thư." },
        { status: 403 }
      );
    }

    const schoolId = currentUser.schoolId ? BigInt(currentUser.schoolId) : null;
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    if (!schoolId) {
      return NextResponse.json(
        { success: false, message: "Tài khoản thủ thư chưa được gán trường học." },
        { status: 400 }
      );
    }

    // 2. Thực thi đồng thời các truy vấn đếm và lấy dữ liệu gần đây
    const [
      totalSchoolDocs,
      totalCollections,
      totalBookmarks,
      publicDocs,
      recentDocs,
      recentCollections,
    ] = await prisma.$transaction([
      // Đếm tổng tài liệu thuộc trường
      prisma.document.count({
        where: { SchoolId: schoolId, Status: "ACTIVE" },
      }),
      // Đếm số bộ sưu tập cá nhân thủ thư/giảng viên tạo
      prisma.collection.count({
        where: { UserId: userId },
      }),
      // Đếm số tài liệu thủ thư đánh dấu (Favorites)
      prisma.favorite.count({
        where: { UserId: userId },
      }),
      // Đếm số tài liệu chia sẻ công khai liên trường
      prisma.document.count({
        where: { SchoolId: schoolId, Visibility: "PUBLIC", Status: "ACTIVE" },
      }),
      // Lấy 5 tài liệu mới nhất của trường
      prisma.document.findMany({
        where: { SchoolId: schoolId, Status: "ACTIVE" },
        take: 5,
        orderBy: { CreatedAt: "desc" },
        include: {
          DocumentType: { select: { TypeName: true } },
          User: { select: { FullName: true, Username: true } },
        },
      }),
      // Lấy 4 bộ sưu tập gần nhất của thủ thư
      prisma.collection.findMany({
        where: { UserId: userId },
        take: 4,
        orderBy: { CreatedAt: "desc" },
        include: {
          _count: {
            select: { CollectionDocument: true },
          },
        },
      }),
    ]);

    // 3. Chuẩn hóa dữ liệu trả về (xử lý BigInt sang String an toàn cho JSON)
    return NextResponse.json({
      success: true,
      data: {
        stats: {
          totalSchoolDocs,
          totalCollections,
          totalBookmarks,
          publicDocs,
        },
        recentDocs: recentDocs.map((doc) => ({
          id: doc.DocumentId.toString(),
          code: doc.DocumentCode,
          title: doc.Title,
          typeName: doc.DocumentType?.TypeName || "Tài liệu",
          publisher: doc.Publisher || "Không rõ",
          visibility: doc.Visibility,
          createdAt: doc.CreatedAt?.toISOString(),
          uploader: doc.User?.FullName || doc.User?.Username || "N/A",
        })),
        recentCollections: recentCollections.map((col) => ({
          id: col.CollectionId.toString(),
          code: col.CollectionCode,
          name: col.CollectionName,
          description: col.Description,
          isPublic: col.IsPublic,
          docCount: col._count?.CollectionDocument || 0,
          createdAt: col.CreatedAt?.toISOString(),
        })),
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy dashboard thủ thư:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi máy chủ khi lấy dữ liệu thống kê." },
      { status: 500 }
    );
  }
}