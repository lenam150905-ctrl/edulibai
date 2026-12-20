import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { notifyLicenseChange } from "@/lib/notifications/notify";

/**
 * PATCH: Cập nhật thông tin / quyền của gói License
 */
export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    if (!roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { success: false, message: "Chỉ Super Admin mới có quyền cập nhật giấy phép." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const licenseId = BigInt(id);

    const existing = await prisma.license.findUnique({
      where: { LicenseId: licenseId },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy gói giấy phép." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updateData = {};

    if (typeof body.licenseName === "string" && body.licenseName.trim()) {
      updateData.LicenseName = body.licenseName.trim();
    }
    if (typeof body.licenseType === "string" && body.licenseType.trim()) {
      updateData.LicenseType = body.licenseType.trim().toUpperCase();
    }
    if (body.description !== undefined) {
      updateData.Description = body.description ? String(body.description).trim() : null;
    }
    if (typeof body.canView === "boolean") updateData.CanView = body.canView;
    if (typeof body.canDownload === "boolean") updateData.CanDownload = body.canDownload;
    if (typeof body.canShare === "boolean") updateData.CanShare = body.canShare;
    if (typeof body.canUseForRAG === "boolean") updateData.CanUseForRAG = body.canUseForRAG;
    if (typeof body.isActive === "boolean") updateData.IsActive = body.isActive;

    const updated = await prisma.license.update({
      where: { LicenseId: licenseId },
      data: updateData,
    });

    await notifyLicenseChange({
      action: "UPDATE",
      licenseName: updated.LicenseName,
      performedBy: user,
    });

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật gói giấy phép.",
      data: {
        licenseId: updated.LicenseId.toString(),
        licenseCode: updated.LicenseCode,
        licenseName: updated.LicenseName,
        licenseType: updated.LicenseType,
        canView: updated.CanView,
        canDownload: updated.CanDownload,
        canShare: updated.CanShare,
        canUseForRAG: updated.CanUseForRAG,
        isActive: updated.IsActive,
        description: updated.Description,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi cập nhật giấy phép:", error);
    return NextResponse.json(
      { success: false, message: "Không thể cập nhật gói giấy phép." },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Xóa gói License (nếu chưa gắn tài liệu nào)
 */
export async function DELETE(_request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    if (!roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { success: false, message: "Chỉ Super Admin mới có quyền xóa giấy phép." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const licenseId = BigInt(id);

    const assignedCount = await prisma.documentAccess.count({
      where: { LicenseId: licenseId, IsActive: true },
    });

    if (assignedCount > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Không thể xóa vì đang có ${assignedCount} tài liệu sử dụng gói này. Hãy tắt kích hoạt thay thế.`,
        },
        { status: 400 }
      );
    }

    await prisma.documentAccess.deleteMany({ where: { LicenseId: licenseId } });
    await prisma.license.delete({ where: { LicenseId: licenseId } });

    await notifyLicenseChange({
      action: "DELETE",
      licenseName: `License #${id}`,
      performedBy: user,
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa gói giấy phép.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi xóa giấy phép:", error);
    return NextResponse.json(
      { success: false, message: "Không thể xóa gói giấy phép." },
      { status: 500 }
    );
  }
}
