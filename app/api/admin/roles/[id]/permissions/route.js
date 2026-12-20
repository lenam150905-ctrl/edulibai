import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * PUT /api/admin/roles/[id]/permissions - Gán danh sách quyền (RolePermission) cho một Role
 */
export async function PUT(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    if (!roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { success: false, message: "Chỉ Super Admin mới có quyền gán quyền cho vai trò." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const roleId = BigInt(id);

    const role = await prisma.role.findUnique({
      where: { RoleId: roleId },
      select: { RoleId: true, RoleCode: true, RoleName: true },
    });

    if (!role) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy vai trò." },
        { status: 404 }
      );
    }

    const body = await request.json();
    let targetPermissionIds = [];

    if (Array.isArray(body.permissionIds)) {
      targetPermissionIds = body.permissionIds.map((pid) => BigInt(pid));
    } else if (Array.isArray(body.permissionCodes)) {
      const found = await prisma.permission.findMany({
        where: { PermissionCode: { in: body.permissionCodes } },
        select: { PermissionId: true },
      });
      targetPermissionIds = found.map((p) => p.PermissionId);
    } else {
      return NextResponse.json(
        { success: false, message: "Cần truyền permissionIds hoặc permissionCodes dạng mảng." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({
        where: { RoleId: roleId },
      });

      if (targetPermissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: targetPermissionIds.map((pid) => ({
            RoleId: roleId,
            PermissionId: pid,
          })),
        });
      }
    });

    return NextResponse.json({
      success: true,
      message: `Đã cập nhật ${targetPermissionIds.length} quyền cho vai trò '${role.RoleName}'.`,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi cập nhật RolePermission:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi cập nhật phân quyền." },
      { status: 500 }
    );
  }
}
