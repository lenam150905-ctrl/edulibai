import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * GET /api/documents/[id]/files - Lấy danh sách file đính kèm của tài liệu
 */
export async function GET(request, { params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const docId = BigInt(id);

    const files = await prisma.documentFile.findMany({
      where: { DocumentId: docId },
      include: {
        User: {
          select: { UserId: true, FullName: true, Username: true },
        },
      },
      orderBy: { DocumentFileId: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: files.map((f) => ({
        fileId: f.DocumentFileId.toString(),
        fileName: f.FileName,
        url: f.StorageKey,
        extension: f.FileExtension,
        mimeType: f.MimeType,
        size: Number(f.FileSizeBytes || 0),
        checksum: f.Checksum,
        isActive: f.IsActive,
        uploadedAt: f.UploadedAt?.toISOString(),
        uploadedBy: f.User?.FullName || f.User?.Username || "N/A",
      })),
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy danh sách file tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy danh sách file." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/documents/[id]/files - Chọn file đang hoạt động (IsActive) cho tài liệu
 */
export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN"].includes(String(r).toUpperCase())
    );

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền thay đổi file tài liệu." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const docId = BigInt(id);
    const body = await request.json();

    if (!body.documentFileId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã file cần kích hoạt." },
        { status: 400 }
      );
    }

    const targetFileId = BigInt(body.documentFileId);
    const targetFile = await prisma.documentFile.findFirst({
      where: { DocumentFileId: targetFileId, DocumentId: docId },
      include: { Document: { select: { SchoolId: true } } },
    });

    if (!targetFile) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy file thuộc tài liệu này." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin && user.schoolId && targetFile.Document.SchoolId.toString() !== user.schoolId.toString()) {
      return NextResponse.json(
        { success: false, message: "Không có quyền thao tác trên tài liệu trường khác." },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.documentFile.updateMany({
        where: { DocumentId: docId },
        data: { IsActive: false },
      });
      await tx.documentFile.update({
        where: { DocumentFileId: targetFileId },
        data: { IsActive: true },
      });

      await tx.documentVersion.updateMany({
        where: { DocumentId: docId },
        data: { IsCurrent: false },
      });
      await tx.documentVersion.updateMany({
        where: { DocumentId: docId, DocumentFileId: targetFileId },
        data: { IsCurrent: true },
      });
    });

    return NextResponse.json({
      success: true,
      message: `Đã kích hoạt file '${targetFile.FileName}' làm file chính.`,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi kích hoạt file tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi kích hoạt file." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/documents/[id]/files?fileId=... - Xóa tệp đính kèm cũ của tài liệu
 */
export async function DELETE(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền xóa tệp tài liệu." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const rawId = String(id || "").trim();
    if (!/^\d+$/.test(rawId)) {
      return NextResponse.json(
        { success: false, message: "Mã tài liệu không hợp lệ." },
        { status: 400 }
      );
    }
    const docId = BigInt(rawId);

    const { searchParams } = new URL(request.url);
    const rawFileId = searchParams.get("fileId")?.trim() || "";

    const targetFile = await prisma.documentFile.findFirst({
      where: {
        DocumentId: docId,
        ...(rawFileId && /^\d+$/.test(rawFileId)
          ? { DocumentFileId: BigInt(rawFileId) }
          : { IsActive: true }),
      },
      include: { Document: { select: { SchoolId: true } } },
      orderBy: { DocumentFileId: "desc" },
    });

    if (!targetFile) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tệp đính kèm để xóa." },
        { status: 404 }
      );
    }

    if (
      !isSuperAdmin &&
      user.schoolId &&
      targetFile.Document.SchoolId.toString() !== user.schoolId.toString()
    ) {
      return NextResponse.json(
        { success: false, message: "Không có quyền thao tác trên tài liệu trường khác." },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.downloadHistory.deleteMany({
        where: { DocumentFileId: targetFile.DocumentFileId },
      });

      const versions = await tx.documentVersion.findMany({
        where: { DocumentFileId: targetFile.DocumentFileId },
        select: { DocumentVersionId: true },
      });
      const versionIds = versions.map((v) => v.DocumentVersionId);

      if (versionIds.length > 0) {
        await tx.documentProcessing.updateMany({
          where: { DocumentVersionId: { in: versionIds } },
          data: { DocumentVersionId: null },
        });
        await tx.documentChunk.updateMany({
          where: { DocumentVersionId: { in: versionIds } },
          data: { DocumentVersionId: null },
        });
        await tx.documentVersion.deleteMany({
          where: { DocumentVersionId: { in: versionIds } },
        });
      }

      await tx.documentFile.delete({
        where: { DocumentFileId: targetFile.DocumentFileId },
      });

      if (targetFile.IsActive) {
        const fallbackFile = await tx.documentFile.findFirst({
          where: { DocumentId: docId },
          orderBy: { DocumentFileId: "desc" },
        });
        if (fallbackFile) {
          await tx.documentFile.update({
            where: { DocumentFileId: fallbackFile.DocumentFileId },
            data: { IsActive: true },
          });
        }
      }
    });

    try {
      const rel = String(targetFile.StorageKey || "").replace(/^\/+/, "");
      if (rel) {
        const fullPath = path.join(process.cwd(), "public", rel);
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      }
    } catch {}

    return NextResponse.json({
      success: true,
      message: `Đã xóa tệp '${targetFile.FileName}' thành công.`,
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi xóa tệp tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi xóa tệp tài liệu." },
      { status: 500 }
    );
  }
}
