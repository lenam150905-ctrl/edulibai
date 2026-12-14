import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { notifyLicenseChange } from "@/lib/notifications/notify";

async function generateNextLicenseCode() {
  const last = await prisma.license.findFirst({
    orderBy: { LicenseId: "desc" },
    select: { LicenseCode: true },
  });
  if (!last?.LicenseCode) return "LIC0001";
  const match = last.LicenseCode.match(/^LIC(\d+)$/i);
  const next = match ? parseInt(match[1], 10) + 1 : Date.now() % 100000;
  return `LIC${String(next).padStart(4, "0")}`;
}

/**
 * GET: Lấy danh sách License bản quyền học liệu
 * - SUPER_ADMIN: xem toàn bộ
 * - SCHOOL_ADMIN / LIBRARIAN / TEACHER: xem các License đang hoạt động (IsActive = true) để gắn cho tài liệu
 */
export async function GET(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isStaff = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isStaff) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền thực hiện thao tác này." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "1" || !isSuperAdmin;

    const licenses = await prisma.license.findMany({
      where: activeOnly ? { IsActive: true } : undefined,
      include: {
        _count: {
          select: { DocumentAccess: true },
        },
      },
      orderBy: { LicenseId: "asc" },
    });

    const data = licenses.map((lic) => ({
      licenseId: lic.LicenseId.toString(),
      licenseCode: lic.LicenseCode,
      licenseName: lic.LicenseName,
      licenseType: lic.LicenseType,
      canView: lic.CanView,
      canDownload: lic.CanDownload,
      canShare: lic.CanShare,
      canUseForRAG: lic.CanUseForRAG,
      isActive: lic.IsActive,
      description: lic.Description || null,
      totalAssignedDocuments: lic._count.DocumentAccess,
    }));

    return NextResponse.json({
      success: true,
      total: data.length,
      data,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy danh sách giấy phép:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi tải danh sách giấy phép." },
      { status: 500 }
    );
  }
}

/**
 * POST: Tạo gói License mới với thiết lập bản quyền và quyền RAG
 */
export async function POST(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");

    if (!isSuperAdmin) {
      return NextResponse.json(
        { success: false, message: "Chỉ Super Admin mới có quyền tạo giấy phép." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      licenseName,
      licenseType = "CUSTOM",
      canView = true,
      canDownload = true,
      canShare = false,
      canUseForRAG = true,
      isActive = true,
      description,
    } = body;

    if (!licenseName || !licenseName.trim()) {
      return NextResponse.json(
        { success: false, message: "Tên gói giấy phép là bắt buộc." },
        { status: 400 }
      );
    }

    const existing = await prisma.license.findFirst({
      where: { LicenseName: licenseName.trim() },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: "Tên giấy phép này đã tồn tại." },
        { status: 409 }
      );
    }

    const licenseCode = await generateNextLicenseCode();

    const newLicense = await prisma.license.create({
      data: {
        LicenseCode: licenseCode,
        LicenseName: licenseName.trim(),
        LicenseType: String(licenseType || "CUSTOM").trim().toUpperCase(),
        CanView: Boolean(canView),
        CanDownload: Boolean(canDownload),
        CanShare: Boolean(canShare),
        CanUseForRAG: Boolean(canUseForRAG),
        IsActive: Boolean(isActive),
        Description: description ? description.trim() : null,
      },
    });

    await notifyLicenseChange({
      action: "CREATE",
      licenseName: newLicense.LicenseName,
      performedBy: user,
    });

    return NextResponse.json({
      success: true,
      message: "Tạo gói giấy phép thành công.",
      data: {
        licenseId: newLicense.LicenseId.toString(),
        licenseCode: newLicense.LicenseCode,
        licenseName: newLicense.LicenseName,
        licenseType: newLicense.LicenseType,
        canView: newLicense.CanView,
        canDownload: newLicense.CanDownload,
        canShare: newLicense.CanShare,
        canUseForRAG: newLicense.CanUseForRAG,
        isActive: newLicense.IsActive,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi tạo giấy phép:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi tạo giấy phép mới." },
      { status: 500 }
    );
  }
}
