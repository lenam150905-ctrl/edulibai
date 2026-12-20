import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { parseTagNames, syncDocumentTags } from "@/lib/documents/tag-helpers";

/**
 * GET /api/documents/[id]/tags - Lấy danh sách thẻ của tài liệu
 */
export async function GET(request, { params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const docId = BigInt(id);

    const docTags = await prisma.documentTag.findMany({
      where: { DocumentId: docId },
      include: {
        Tag: {
          select: { TagId: true, TagCode: true, TagName: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: docTags.map((dt) => ({
        tagId: dt.Tag.TagId.toString(),
        tagCode: dt.Tag.TagCode,
        tagName: dt.Tag.TagName,
      })),
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy tag của tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy thẻ tài liệu." },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/documents/[id]/tags - Gắn/cập nhật danh sách thẻ cho tài liệu
 */
export async function PUT(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền gắn thẻ cho tài liệu." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const docId = BigInt(id);

    const doc = await prisma.document.findUnique({
      where: { DocumentId: docId },
      select: { DocumentId: true, SchoolId: true },
    });

    if (!doc) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài liệu." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin && user.schoolId && doc.SchoolId.toString() !== user.schoolId.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền sửa thẻ tài liệu của trường khác." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const tagNames = parseTagNames(body.tags);

    await prisma.$transaction(async (tx) => {
      await syncDocumentTags(tx, docId, doc.SchoolId, tagNames);
    });

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật danh sách thẻ cho tài liệu.",
      data: tagNames,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi cập nhật tag tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi cập nhật thẻ tài liệu." },
      { status: 500 }
    );
  }
}
