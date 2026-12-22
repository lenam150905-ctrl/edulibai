import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { notifyBorrowRequest } from "@/lib/notifications/notify";

/**
 * GET /api/librarian/access-requests
 * Lấy danh sách yêu cầu mượn tài liệu gửi đến trường sở hữu
 */
export async function GET(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isStaff = roles.some((r) =>
      ["LIBRARIAN", "SCHOOL_ADMIN", "SUPER_ADMIN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isStaff) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền xem yêu cầu mượn tài liệu." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status") || "ALL";

    const where = {
      ...(!isSuperAdmin && user.schoolId
        ? { OwnerSchoolId: BigInt(user.schoolId) }
        : {}),
      ...(statusFilter !== "ALL" ? { Status: statusFilter } : {}),
    };

    const requests = await prisma.accessRequest.findMany({
      where,
      orderBy: [{ CreatedAt: "desc" }],
      include: {
        Document: {
          select: {
            DocumentId: true,
            DocumentCode: true,
            Title: true,
          },
        },
        User_AccessRequest_RequesterUserIdToUser: {
          select: {
            UserId: true,
            FullName: true,
            Username: true,
            Email: true,
          },
        },
        School_AccessRequest_RequesterSchoolIdToSchool: {
          select: {
            SchoolId: true,
            SchoolCode: true,
            SchoolName: true,
          },
        },
        School_AccessRequest_OwnerSchoolIdToSchool: {
          select: {
            SchoolId: true,
            SchoolCode: true,
            SchoolName: true,
          },
        },
        User_AccessRequest_ReviewedByToUser: {
          select: {
            FullName: true,
          },
        },
      },
    });

    const data = requests.map((req) => ({
      accessRequestId: req.AccessRequestId.toString(),
      status: req.Status,
      reason: req.Reason || "",
      createdAt: req.CreatedAt?.toISOString(),
      reviewedAt: req.ReviewedAt?.toISOString() || null,
      reviewedBy: req.User_AccessRequest_ReviewedByToUser?.FullName || null,
      document: {
        documentId: req.Document.DocumentId.toString(),
        documentCode: req.Document.DocumentCode,
        title: req.Document.Title,
      },
      requester: {
        userId: req.User_AccessRequest_RequesterUserIdToUser.UserId.toString(),
        fullName:
          req.User_AccessRequest_RequesterUserIdToUser.FullName ||
          req.User_AccessRequest_RequesterUserIdToUser.Username,
        username: req.User_AccessRequest_RequesterUserIdToUser.Username,
        email: req.User_AccessRequest_RequesterUserIdToUser.Email,
      },
      requesterSchool: {
        schoolId: req.School_AccessRequest_RequesterSchoolIdToSchool.SchoolId.toString(),
        schoolCode: req.School_AccessRequest_RequesterSchoolIdToSchool.SchoolCode,
        schoolName: req.School_AccessRequest_RequesterSchoolIdToSchool.SchoolName,
      },
      ownerSchool: {
        schoolId: req.School_AccessRequest_OwnerSchoolIdToSchool.SchoolId.toString(),
        schoolCode: req.School_AccessRequest_OwnerSchoolIdToSchool.SchoolCode,
        schoolName: req.School_AccessRequest_OwnerSchoolIdToSchool.SchoolName,
      },
    }));

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi lấy danh sách yêu cầu mượn:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi tải danh sách yêu cầu mượn." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/librarian/access-requests
 * Duyệt (APPROVE) hoặc Từ chối (REJECT) yêu cầu mượn tài liệu
 */
export async function PATCH(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isStaff = roles.some((r) =>
      ["LIBRARIAN", "SCHOOL_ADMIN", "SUPER_ADMIN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isStaff) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền duyệt yêu cầu mượn." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { accessRequestId, action } = body;

    if (!accessRequestId || !["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Tham số accessRequestId hoặc action không hợp lệ." },
        { status: 400 }
      );
    }

    const reqId = BigInt(accessRequestId);
    const existing = await prisma.accessRequest.findUnique({
      where: { AccessRequestId: reqId },
      include: {
        Document: { select: { Title: true } },
        User_AccessRequest_RequesterUserIdToUser: { select: { FullName: true, Username: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy yêu cầu mượn." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin && user.schoolId && existing.OwnerSchoolId.toString() !== user.schoolId.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền duyệt yêu cầu của trường khác." },
        { status: 403 }
      );
    }

    const nextStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";

    await prisma.accessRequest.update({
      where: { AccessRequestId: reqId },
      data: {
        Status: nextStatus,
        ReviewedBy: BigInt(user.userId),
        ReviewedAt: new Date(),
      },
    });

    await notifyBorrowRequest({
      action: nextStatus,
      documentTitle: existing.Document.Title,
      ownerSchoolId: existing.OwnerSchoolId,
      requesterUserId: existing.RequesterUserId,
      requesterSchoolId: existing.RequesterSchoolId,
      requesterName:
        existing.User_AccessRequest_RequesterUserIdToUser?.FullName ||
        existing.User_AccessRequest_RequesterUserIdToUser?.Username ||
        "Sinh viên",
      performedBy: user,
    });

    return NextResponse.json({
      success: true,
      message:
        nextStatus === "APPROVED"
          ? "Đã phê duyệt yêu cầu mượn tài liệu!"
          : "Đã từ chối yêu cầu mượn tài liệu.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi duyệt yêu cầu mượn:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi xử lý yêu cầu mượn." },
      { status: 500 }
    );
  }
}
