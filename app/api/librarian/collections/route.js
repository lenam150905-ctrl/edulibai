import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

// Hàm hỗ trợ tự động sinh mã bộ sưu tập tiếp theo (VD: CL000001)
async function generateNextCollectionCode() {
  const lastCollection = await prisma.collection.findFirst({
    select: { CollectionCode: true },
    orderBy: { CollectionId: "desc" },
  });

  if (!lastCollection?.CollectionCode) {
    return "CL000001";
  }

  const match = lastCollection.CollectionCode.match(/^CL(\d+)$/);
  if (!match) {
    return `CL${Date.now().toString().slice(-6)}`;
  }

  const nextNumber = parseInt(match[1], 10) + 1;
  return `CL${String(nextNumber).padStart(6, "0")}`;
}

// 1. GET: Lấy danh sách bộ sưu tập của thủ thư
export async function GET(request) {
  try {
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    
    const isAuthorized = roles.some((r) =>
      ["LIBRARIAN", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Không có quyền xem bộ sưu tập." },
        { status: 403 }
      );
    }

    const schoolId = currentUser.schoolId ? BigInt(currentUser.schoolId) : null;
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    // Đọc tham số tìm kiếm từ URL
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    const whereCondition = {
      SchoolId: schoolId,
      // Lấy bộ sưu tập do thủ thư tạo hoặc được chia sẻ công khai trong trường
      OR: [
        { UserId: userId },
        { IsPublic: true },
      ],
    };

    if (search) {
      whereCondition.AND = [
        {
          OR: [
            { CollectionName: { contains: search } },
            { Description: { contains: search } },
            { CollectionCode: { contains: search } },
          ],
        },
      ];
    }

    const collections = await prisma.collection.findMany({
      where: whereCondition,
      orderBy: { CreatedAt: "desc" },
      include: {
        User: {
          select: {
            FullName: true,
            Username: true,
          },
        },
        _count: {
          select: {
            CollectionDocument: true,
          },
        },
      },
    });

    const formattedData = collections.map((col) => ({
      id: col.CollectionId.toString(),
      code: col.CollectionCode,
      name: col.CollectionName,
      description: col.Description,
      isPublic: col.IsPublic,
      isOwner: col.UserId.toString() === userId?.toString(),
      creatorName: col.User?.FullName || col.User?.Username || "Thủ thư",
      docCount: col._count?.CollectionDocument || 0,
      createdAt: col.CreatedAt?.toISOString(),
      updatedAt: col.UpdatedAt?.toISOString(),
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
    console.error("Lỗi lấy danh sách bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy danh sách bộ sưu tập." },
      { status: 500 }
    );
  }
}

// 2. POST: Tạo mới một bộ sưu tập
export async function POST(request) {
  try {
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    
    const isAuthorized = roles.some((r) =>
      ["LIBRARIAN", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Không có quyền tạo bộ sưu tập." },
        { status: 403 }
      );
    }

    const schoolId = currentUser.schoolId ? BigInt(currentUser.schoolId) : null;
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    if (!schoolId || !userId) {
      return NextResponse.json(
        { success: false, message: "Thông tin tài khoản hoặc trường không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { name, description, isPublic } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        { success: false, message: "Tên bộ sưu tập không được để trống." },
        { status: 400 }
      );
    }

    if (name.trim().length > 150) {
      return NextResponse.json(
        { success: false, message: "Tên bộ sưu tập tối đa 150 ký tự." },
        { status: 400 }
      );
    }

    const nextCode = await generateNextCollectionCode();

    const newCollection = await prisma.collection.create({
      data: {
        CollectionCode: nextCode,
        CollectionName: name.trim(),
        Description: description?.trim() || null,
        IsPublic: Boolean(isPublic),
        UserId: userId,
        SchoolId: schoolId,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Tạo bộ sưu tập thành công!",
        data: {
          id: newCollection.CollectionId.toString(),
          code: newCollection.CollectionCode,
          name: newCollection.CollectionName,
          description: newCollection.Description,
          isPublic: newCollection.IsPublic,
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
    console.error("Lỗi tạo bộ sưu tập:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi tạo bộ sưu tập." },
      { status: 500 }
    );
  }
}