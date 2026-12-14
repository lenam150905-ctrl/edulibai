import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * GET: Lấy danh sách thông báo và số lượng chưa đọc theo đúng tài khoản & vai trò
 */
export async function GET() {
  try {
    const auth = await requireAuth();
    const userId = BigInt(auth.userId);
    const schoolId = auth.schoolId ? BigInt(auth.schoolId) : null;
    const roles = auth.roles || [];
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isSchoolAdmin = roles.includes("SCHOOL_ADMIN");

    const notifications = await prisma.notification.findMany({
      where: {
        OR: [
          { UserId: userId },
          ...(isSuperAdmin ? [{ UserId: null, SchoolId: null }] : []),
          ...(isSchoolAdmin && schoolId ? [{ UserId: null, SchoolId: schoolId }] : []),
        ],
      },
      orderBy: { CreatedAt: "desc" },
      take: 100,
    });

    const unreadCount = notifications.filter((n) => !n.IsRead).length;

    const formatted = notifications.map((n) => ({
      notificationId: n.NotificationId.toString(),
      title: n.Title,
      message: n.Message,
      type: n.Type,
      isRead: Boolean(n.IsRead),
      link: n.Link || null,
      createdAt: n.CreatedAt ? n.CreatedAt.toISOString() : new Date().toISOString(),
    }));

    return NextResponse.json({
      success: true,
      unreadCount,
      data: formatted,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy thông báo:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi lấy thông báo." },
      { status: 500 }
    );
  }
}

/**
 * PATCH: Đánh dấu đã đọc một thông báo hoặc toàn bộ thông báo
 */
export async function PATCH(request) {
  try {
    const auth = await requireAuth();
    const userId = BigInt(auth.userId);
    const schoolId = auth.schoolId ? BigInt(auth.schoolId) : null;
    const roles = auth.roles || [];
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isSchoolAdmin = roles.includes("SCHOOL_ADMIN");

    const body = await request.json();
    const { notificationId, markAll = false } = body;

    const scopeWhere = {
      OR: [
        { UserId: userId },
        ...(isSuperAdmin ? [{ UserId: null, SchoolId: null }] : []),
        ...(isSchoolAdmin && schoolId ? [{ UserId: null, SchoolId: schoolId }] : []),
      ],
    };

    if (markAll) {
      await prisma.notification.updateMany({
        where: {
          ...scopeWhere,
          IsRead: false,
        },
        data: { IsRead: true },
      });

      return NextResponse.json({
        success: true,
        message: "Đã đánh dấu tất cả thông báo là đã đọc.",
      });
    }

    if (!notificationId) {
      return NextResponse.json(
        { success: false, message: "Vui lòng cung cấp notificationId." },
        { status: 400 }
      );
    }

    await prisma.notification.updateMany({
      where: {
        NotificationId: BigInt(notificationId),
        ...scopeWhere,
      },
      data: { IsRead: true },
    });

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật trạng thái thông báo.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi cập nhật thông báo:", error);
    return NextResponse.json(
      { success: false, message: "Không thể cập nhật thông báo." },
      { status: 500 }
    );
  }
}

/**
 * POST: Tạo thông báo mới
 */
export async function POST(request) {
  try {
    const auth = await requireAuth();
    const body = await request.json();
    const { userId, schoolId, title, message, type = "INFO", link = null } = body;

    if (!title || !message) {
      return NextResponse.json(
        { success: false, message: "Tiêu đề và nội dung thông báo là bắt buộc." },
        { status: 400 }
      );
    }

    await prisma.notification.create({
      data: {
        UserId: userId ? BigInt(userId) : BigInt(auth.userId),
        SchoolId: schoolId ? BigInt(schoolId) : null,
        Title: String(title).trim(),
        Message: String(message).trim(),
        Type: String(type || "INFO").toUpperCase(),
        IsRead: false,
        Link: link || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Đã tạo thông báo thành công.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi tạo thông báo:", error);
    return NextResponse.json(
      { success: false, message: "Không thể tạo thông báo." },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Xóa thông báo
 */
export async function DELETE(request) {
  try {
    const auth = await requireAuth();
    const userId = BigInt(auth.userId);
    const schoolId = auth.schoolId ? BigInt(auth.schoolId) : null;
    const roles = auth.roles || [];
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isSchoolAdmin = roles.includes("SCHOOL_ADMIN");

    const { searchParams } = new URL(request.url);
    const notificationId = searchParams.get("id");

    if (!notificationId) {
      return NextResponse.json(
        { success: false, message: "Vui lòng cung cấp id thông báo cần xóa." },
        { status: 400 }
      );
    }

    await prisma.notification.deleteMany({
      where: {
        NotificationId: BigInt(notificationId),
        OR: [
          { UserId: userId },
          ...(isSuperAdmin ? [{ UserId: null, SchoolId: null }] : []),
          ...(isSchoolAdmin && schoolId ? [{ UserId: null, SchoolId: schoolId }] : []),
        ],
      },
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa thông báo thành công.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi xóa thông báo:", error);
    return NextResponse.json(
      { success: false, message: "Không thể xóa thông báo." },
      { status: 500 }
    );
  }
}
