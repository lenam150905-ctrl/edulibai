import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

// 1. GET: Lấy danh sách tài liệu mà thủ thư/giảng viên đã đánh dấu
export async function GET(request) {
  try {
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    
    const isAuthorized = roles.some((r) =>
      ["LIBRARIAN", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Không có quyền xem tài liệu đánh dấu." },
        { status: 403 }
      );
    }

    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Thông tin tài khoản không hợp lệ." },
        { status: 400 }
      );
    }

    const favorites = await prisma.favorite.findMany({
      where: { UserId: userId },
      orderBy: { CreatedAt: "desc" },
      include: {
        Document: {
          include: {
            School: {
              select: {
                SchoolName: true,
                SchoolCode: true,
              },
            },
            DocumentType: {
              select: {
                TypeName: true,
              },
            },
            DocumentAuthor: {
              include: {
                Author: {
                  select: {
                    FullName: true,
                  },
                },
              },
              orderBy: { AuthorOrder: "asc" },
            },
          },
        },
      },
    });

    const formattedData = favorites.map((fav) => ({
      savedAt: fav.CreatedAt?.toISOString(),
      document: {
        id: fav.Document.DocumentId.toString(),
        code: fav.Document.DocumentCode,
        title: fav.Document.Title,
        description: fav.Document.Description,
        publisher: fav.Document.Publisher,
        publicationYear: fav.Document.PublicationYear,
        visibility: fav.Document.Visibility,
        status: fav.Document.Status,
        typeName: fav.Document.DocumentType?.TypeName || "Học liệu",
        schoolName: fav.Document.School?.SchoolName || "Chưa gán",
        authors: fav.Document.DocumentAuthor?.map((da) => da.Author.FullName) || [],
      },
    }));

    return NextResponse.json({
      success: true,
      data: formattedData,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy danh sách tài liệu đánh dấu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy danh sách tài liệu đánh dấu." },
      { status: 500 }
    );
  }
}

// 2. POST: Thêm hoặc Hủy đánh dấu (Toggle Bookmark)
export async function POST(request) {
  try {
    const currentUser = await requireAuth();
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { documentId } = body;

    if (!documentId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã tài liệu (documentId)." },
        { status: 400 }
      );
    }

    const docId = BigInt(documentId);

    // Kiểm tra xem tài liệu có tồn tại không
    const docExists = await prisma.document.findUnique({
      where: { DocumentId: docId },
    });

    if (!docExists) {
      return NextResponse.json(
        { success: false, message: "Tài liệu không tồn tại trong hệ thống." },
        { status: 404 }
      );
    }

    // Kiểm tra xem đã đánh dấu chưa
    const existing = await prisma.favorite.findUnique({
      where: {
        UserId_DocumentId: {
          UserId: userId,
          DocumentId: docId,
        },
      },
    });

    if (existing) {
      // Đã đánh dấu -> Hủy đánh dấu
      await prisma.favorite.delete({
        where: {
          UserId_DocumentId: {
            UserId: userId,
            DocumentId: docId,
          },
        },
      });

      return NextResponse.json({
        success: true,
        isBookmarked: false,
        message: "Đã bỏ đánh dấu tài liệu.",
      });
    } else {
      // Chưa đánh dấu -> Thêm mới
      await prisma.favorite.create({
        data: {
          UserId: userId,
          DocumentId: docId,
        },
      });

      return NextResponse.json({
        success: true,
        isBookmarked: true,
        message: "Đã đánh dấu tài liệu thành công!",
      });
    }
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi toggle đánh dấu tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi đánh dấu tài liệu." },
      { status: 500 }
    );
  }
}

// 3. DELETE: Xóa đánh dấu trực tiếp qua URL ?documentId=...
export async function DELETE(request) {
  try {
    const currentUser = await requireAuth();
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get("documentId");

    if (!documentId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã tài liệu cần xóa (documentId)." },
        { status: 400 }
      );
    }

    const docId = BigInt(documentId);

    await prisma.favorite.delete({
      where: {
        UserId_DocumentId: {
          UserId: userId,
          DocumentId: docId,
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa tài liệu khỏi danh sách đánh dấu.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi xóa tài liệu đánh dấu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi xóa đánh dấu." },
      { status: 500 }
    );
  }
}