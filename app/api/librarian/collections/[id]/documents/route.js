import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

// 1. POST: Thêm 1 tài liệu vào bộ sưu tập
export async function POST(request, { params }) {
  try {
    const currentUser = await requireAuth();
    const { id } = await params;
    const collectionId = BigInt(id);
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    const collection = await prisma.collection.findUnique({
      where: { CollectionId: collectionId },
    });

    if (!collection) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy bộ sưu tập." },
        { status: 404 }
      );
    }

    if (collection.UserId.toString() !== userId?.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn chỉ có thể thêm tài liệu vào bộ sưu tập của chính mình." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { documentId } = body;

    if (!documentId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã định danh tài liệu (documentId)." },
        { status: 400 }
      );
    }

    const docBigInt = BigInt(documentId);

    // Kiểm tra xem tài liệu đã có trong bộ sưu tập chưa
    const existingEntry = await prisma.collectionDocument.findUnique({
      where: {
        CollectionId_DocumentId: {
          CollectionId: collectionId,
          DocumentId: docBigInt,
        },
      },
    });

    if (existingEntry) {
      return NextResponse.json(
        { success: false, message: "Tài liệu này đã có sẵn trong bộ sưu tập." },
        { status: 409 }
      );
    }

    await prisma.collectionDocument.create({
      data: {
        CollectionId: collectionId,
        DocumentId: docBigInt,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Đã thêm tài liệu vào bộ sưu tập thành công!",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi thêm tài liệu vào bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi thêm tài liệu vào bộ sưu tập." },
      { status: 500 }
    );
  }
}

// 2. DELETE: Gỡ 1 tài liệu ra khỏi bộ sưu tập
export async function DELETE(request, { params }) {
  try {
    const currentUser = await requireAuth();
    const { id } = await params;
    const collectionId = BigInt(id);
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    const collection = await prisma.collection.findUnique({
      where: { CollectionId: collectionId },
    });

    if (!collection) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy bộ sưu tập." },
        { status: 404 }
      );
    }

    if (collection.UserId.toString() !== userId?.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn chỉ có thể gỡ tài liệu khỏi bộ sưu tập của chính mình." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get("documentId");

    if (!documentId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã tài liệu cần gỡ (documentId)." },
        { status: 400 }
      );
    }

    const docBigInt = BigInt(documentId);

    await prisma.collectionDocument.delete({
      where: {
        CollectionId_DocumentId: {
          CollectionId: collectionId,
          DocumentId: docBigInt,
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Đã gỡ tài liệu khỏi bộ sưu tập thành công!",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi gỡ tài liệu khỏi bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi gỡ tài liệu khỏi bộ sưu tập." },
      { status: 500 }
    );
  }
}