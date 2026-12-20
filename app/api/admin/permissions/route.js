import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * GET /api/admin/permissions - Lấy danh sách Role, Permission và ma trận RolePermission
 */
export async function GET() {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    if (!roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { success: false, message: "Chỉ Super Admin mới có quyền quản lý phân quyền." },
        { status: 403 }
      );
    }

    const [allRoles, allPermissions] = await Promise.all([
      prisma.role.findMany({
        include: {
          RolePermission: {
            include: {
              Permission: true,
            },
          },
          _count: {
            select: { UserRole: true },
          },
        },
        orderBy: { RoleId: "asc" },
      }),
      prisma.permission.findMany({
        orderBy: { PermissionId: "asc" },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        roles: allRoles.map((r) => ({
          roleId: r.RoleId.toString(),
          roleCode: r.RoleCode,
          roleName: r.RoleName,
          description: r.Description,
          userCount: r._count?.UserRole || 0,
          permissions: r.RolePermission.map((rp) => ({
            permissionId: rp.Permission.PermissionId.toString(),
            permissionCode: rp.Permission.PermissionCode,
            permissionName: rp.Permission.PermissionName,
          })),
        })),
        permissions: allPermissions.map((p) => ({
          permissionId: p.PermissionId.toString(),
          permissionCode: p.PermissionCode,
          permissionName: p.PermissionName,
          description: p.Description,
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
    console.error("Lỗi lấy danh sách phân quyền:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy danh sách phân quyền." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/permissions - Tạo mới một Permission
 */
export async function POST(request) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    if (!roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { success: false, message: "Chỉ Super Admin mới có quyền tạo Permission." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const permissionCode = (body.permissionCode || "").trim().toUpperCase();
    const permissionName = (body.permissionName || "").trim();
    const description = body.description ? String(body.description).trim() : null;

    if (!permissionCode || !permissionName) {
      return NextResponse.json(
        { success: false, message: "Mã quyền và tên quyền không được để trống." },
        { status: 400 }
      );
    }

    const existing = await prisma.permission.findUnique({
      where: { PermissionCode: permissionCode },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: `Mã quyền '${permissionCode}' đã tồn tại.` },
        { status: 409 }
      );
    }

    const created = await prisma.permission.create({
      data: {
        PermissionCode: permissionCode,
        PermissionName: permissionName,
        Description: description,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Đã tạo quyền mới thành công.",
        data: {
          permissionId: created.PermissionId.toString(),
          permissionCode: created.PermissionCode,
          permissionName: created.PermissionName,
          description: created.Description,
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
    console.error("Lỗi tạo permission:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi tạo quyền mới." },
      { status: 500 }
    );
  }
}
