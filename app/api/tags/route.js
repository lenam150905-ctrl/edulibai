import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * GET /api/tags - Lấy danh sách thẻ (Tag) theo trường hoặc tìm kiếm theo từ khóa
 */
export async function GET(request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const schoolId = user.schoolId ? BigInt(user.schoolId) : null;

    const where = {};
    if (!isSuperAdmin && schoolId) {
      where.OR = [{ SchoolId: schoolId }, { SchoolId: null }];
    }
    if (q) {
      where.TagName = { contains: q, mode: "insensitive" };
    }

    const tags = await prisma.tag.findMany({
      where,
      include: {
        _count: {
          select: { DocumentTag: true },
        },
      },
      orderBy: { TagName: "asc" },
    });

    return NextResponse.json({
      success: true,
      data: tags.map((t) => ({
        tagId: t.TagId.toString(),
        tagCode: t.TagCode,
        tagName: t.TagName,
        schoolId: t.SchoolId ? t.SchoolId.toString() : null,
        documentCount: t._count?.DocumentTag || 0,
      })),
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy danh sách tag:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy danh sách thẻ." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/tags - Tạo thẻ mới (Thủ thư / School Admin / Super Admin)
 */
export async function POST(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );
    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền tạo thẻ." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const tagName = (body.tagName || "").trim();
    const tagCode = body.tagCode ? String(body.tagCode).trim() : null;

    if (!tagName) {
      return NextResponse.json(
        { success: false, message: "Tên thẻ không được để trống." },
        { status: 400 }
      );
    }

    const schoolId = user.schoolId ? BigInt(user.schoolId) : null;
    const existing = await prisma.tag.findFirst({
      where: {
        TagName: { equals: tagName, mode: "insensitive" },
        ...(schoolId ? { SchoolId: schoolId } : {}),
      },
    });

    if (existing) {
      return NextResponse.json({
        success: true,
        message: "Thẻ đã tồn tại.",
        data: {
          tagId: existing.TagId.toString(),
          tagCode: existing.TagCode,
          tagName: existing.TagName,
        },
      });
    }

    const created = await prisma.tag.create({
      data: {
        TagName: tagName,
        TagCode: tagCode,
        SchoolId: schoolId,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Đã tạo thẻ mới thành công.",
        data: {
          tagId: created.TagId.toString(),
          tagCode: created.TagCode,
          tagName: created.TagName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi tạo tag:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi tạo thẻ." },
      { status: 500 }
    );
  }
}
