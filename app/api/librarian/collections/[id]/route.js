import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

// 1. GET: Lấy chi tiết bộ sưu tập + danh sách tài liệu bên trong
export async function GET(request, { params }) {
  try {
    const currentUser = await requireAuth();
    const { id } = await params;
    const collectionId = BigInt(id);

    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;
    const schoolId = currentUser.schoolId ? BigInt(currentUser.schoolId) : null;

    const collection = await prisma.collection.findUnique({
      where: { CollectionId: collectionId },
      include: {
        User: {
          select: {
            FullName: true,
            Username: true,
          },
        },
        CollectionDocument: {
          include: {
            Document: {
              include: {
                DocumentType: { select: { TypeName: true } },
              },
            },
          },
          orderBy: { AddedAt: "desc" },
        },
      },
    });

    if (!collection) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy bộ sưu tập." },
        { status: 404 }
      );
    }

    const isOwner = collection.UserId.toString() === userId?.toString();

    // Nếu không phải người tạo và không phải công khai và khác trường -> chặn
    if (!isOwner && !collection.IsPublic && collection.SchoolId !== schoolId) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền truy cập bộ sưu tập này." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: collection.CollectionId.toString(),
        code: collection.CollectionCode,
        name: collection.CollectionName,
        description: collection.Description,
        isPublic: collection.IsPublic,
        isOwner,
        creatorName: collection.User?.FullName || collection.User?.Username || "N/A",
        createdAt: collection.CreatedAt?.toISOString(),
        updatedAt: collection.UpdatedAt?.toISOString(),
        documents: collection.CollectionDocument.map((cd) => ({
          documentId: cd.Document.DocumentId.toString(),
          code: cd.Document.DocumentCode,
          title: cd.Document.Title,
          description: cd.Document.Description,
          typeName: cd.Document.DocumentType?.TypeName || "Tài liệu",
          publisher: cd.Document.Publisher,
          publicationYear: cd.Document.PublicationYear,
          visibility: cd.Document.Visibility,
          addedAt: cd.AddedAt?.toISOString(),
        })),
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy chi tiết bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy chi tiết bộ sưu tập." },
      { status: 500 }
    );
  }
}

// 2. PATCH: Cập nhật thông tin bộ sưu tập (Sửa tên, mô tả, quyền riêng tư)
export async function PATCH(request, { params }) {
  try {
    const currentUser = await requireAuth();
    const { id } = await params;
    const collectionId = BigInt(id);

    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    const isElevated = roles.some((r) =>
      ["SCHOOL_ADMIN", "SUPER_ADMIN"].includes(String(r).toUpperCase())
    );

    const existing = await prisma.collection.findUnique({
      where: { CollectionId: collectionId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy bộ sưu tập cần sửa." },
        { status: 404 }
      );
    }

    // Chỉ chủ sở hữu hoặc Quản trị viên mới được sửa
    if (existing.UserId.toString() !== userId?.toString() && !isElevated) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền sửa bộ sưu tập này." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, description, isPublic } = body;

    const updateData = {
      UpdatedAt: new Date(),
    };

    if (name !== undefined) {
      if (!name.trim()) {
        return NextResponse.json(
          { success: false, message: "Tên bộ sưu tập không được để trống." },
          { status: 400 }
        );
      }
      updateData.CollectionName = name.trim();
    }

    if (description !== undefined) {
      updateData.Description = description?.trim() || null;
    }

    if (isPublic !== undefined) {
      updateData.IsPublic = Boolean(isPublic);
    }

    const updated = await prisma.collection.update({
      where: { CollectionId: collectionId },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: "Cập nhật bộ sưu tập thành công!",
      data: {
        id: updated.CollectionId.toString(),
        name: updated.CollectionName,
        description: updated.Description,
        isPublic: updated.IsPublic,
        updatedAt: updated.UpdatedAt?.toISOString(),
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi cập nhật bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi cập nhật bộ sưu tập." },
      { status: 500 }
    );
  }
}

// 3. DELETE: Xóa bộ sưu tập
export async function DELETE(request, { params }) {
  try {
    const currentUser = await requireAuth();
    const { id } = await params;
    const collectionId = BigInt(id);

    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    const isElevated = roles.some((r) =>
      ["SCHOOL_ADMIN", "SUPER_ADMIN"].includes(String(r).toUpperCase())
    );

    const existing = await prisma.collection.findUnique({
      where: { CollectionId: collectionId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy bộ sưu tập để xóa." },
        { status: 404 }
      );
    }

    if (existing.UserId.toString() !== userId?.toString() && !isElevated) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền xóa bộ sưu tập này." },
        { status: 403 }
      );
    }

    await prisma.collection.delete({
      where: { CollectionId: collectionId },
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa bộ sưu tập thành công!",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi xóa bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi xóa bộ sưu tập." },
      { status: 500 }
    );
  }
}