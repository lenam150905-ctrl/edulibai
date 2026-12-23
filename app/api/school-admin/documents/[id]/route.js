import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { notifyDocumentChange } from "@/lib/notifications/notify";
import { parseAuthorNames, syncDocumentAuthors } from "@/lib/documents/author-helpers";
import { parseTagNames, syncDocumentTags } from "@/lib/documents/tag-helpers";

/**
 * PATCH: Cập nhật thông tin tài liệu, phạm vi, trạng thái và gói License bản quyền
 */
export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền chỉnh sửa tài liệu." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const docId = BigInt(id);

    const existingDoc = await prisma.document.findUnique({
      where: { DocumentId: docId },
      select: { DocumentId: true, SchoolId: true, Title: true, DocumentCode: true, OwnerUserId: true },
    });

    if (!existingDoc) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài liệu." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin && user.schoolId && existingDoc.SchoolId.toString() !== user.schoolId.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền sửa tài liệu của trường khác." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const updateData = { UpdatedAt: new Date() };

    if (typeof body.title === "string" && body.title.trim()) {
      updateData.Title = body.title.trim();
    }
    if (body.description !== undefined) {
      updateData.Description = body.description ? String(body.description).trim() : null;
    }
    if (body.publisher !== undefined) {
      updateData.Publisher = body.publisher ? String(body.publisher).trim() : null;
    }
    if (body.publicationYear !== undefined) {
      const yr = parseInt(body.publicationYear, 10);
      updateData.PublicationYear = Number.isFinite(yr) && yr > 0 ? yr : null;
    }
    if (body.documentTypeId) {
      updateData.DocumentTypeId = BigInt(body.documentTypeId);
    }
    if (body.visibility === "PUBLIC" || body.visibility === "SCHOOL" || body.visibility === "INTERNAL") {
      updateData.Visibility = body.visibility;
    }
    if (body.status === "ACTIVE" || body.status === "INACTIVE" || body.status === "ARCHIVED") {
      updateData.Status = body.status;
    }

    await prisma.$transaction(async (tx) => {
      await tx.document.update({
        where: { DocumentId: docId },
        data: updateData,
      });

      if (body.licenseId !== undefined) {
        await tx.documentAccess.updateMany({
          where: {
            DocumentId: docId,
            LicenseId: { not: null },
            IsActive: true,
          },
          data: { IsActive: false },
        });

        if (body.licenseId && /^\d+$/.test(String(body.licenseId).trim())) {
          await tx.documentAccess.create({
            data: {
              DocumentId: docId,
              SchoolId: existingDoc.SchoolId,
              LicenseId: BigInt(String(body.licenseId).trim()),
              AccessType: "LICENSE",
              GrantedBy: BigInt(user.userId),
              IsActive: true,
            },
          });
        }
      }

      if (body.authors !== undefined) {
        await syncDocumentAuthors(tx, docId, parseAuthorNames(body.authors));
      }

      if (body.tags !== undefined) {
        await syncDocumentTags(tx, docId, existingDoc.SchoolId, parseTagNames(body.tags));
      }
    }, { maxWait: 10000, timeout: 30000 });

    await notifyDocumentChange({
      action: "UPDATE",
      document: {
        ...existingDoc,
        Title: updateData.Title || existingDoc.Title,
      },
      performedBy: user,
      details: body.licenseId !== undefined ? "Cập nhật thông tin / gói bản quyền" : "Chỉnh sửa thông tin",
    });

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật thông tin tài liệu thành công.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi cập nhật tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi cập nhật tài liệu." },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Xóa tài liệu khỏi hệ thống
 */
export async function DELETE(_request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền xóa tài liệu." },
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

    const existingDoc = await prisma.document.findUnique({
      where: { DocumentId: docId },
      select: {
        DocumentId: true,
        SchoolId: true,
        Title: true,
        DocumentCode: true,
        OwnerUserId: true,
        DocumentFile: { select: { StorageKey: true } },
      },
    });

    if (!existingDoc) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài liệu." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin && user.schoolId && existingDoc.SchoolId.toString() !== user.schoolId.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền xóa tài liệu của trường khác." },
        { status: 403 }
      );
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.messageSource.deleteMany({
          where: {
            OR: [{ DocumentId: docId }, { DocumentChunk: { DocumentId: docId } }],
          },
        });
        await tx.downloadHistory.deleteMany({ where: { DocumentId: docId } });
        await tx.documentProcessing.deleteMany({ where: { DocumentId: docId } });
        await tx.documentChunk.deleteMany({ where: { DocumentId: docId } });
        await tx.documentVersion.deleteMany({ where: { DocumentId: docId } });
        await tx.documentFile.deleteMany({ where: { DocumentId: docId } });
        await tx.document.delete({ where: { DocumentId: docId } });
      },
      { maxWait: 10000, timeout: 30000 }
    );

    for (const f of existingDoc.DocumentFile || []) {
      try {
        const rel = String(f.StorageKey || "").replace(/^\/+/, "");
        if (rel) {
          const fullPath = path.join(process.cwd(), "public", rel);
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        }
      } catch {}
    }

    try {
      await notifyDocumentChange({
        action: "DELETE",
        document: existingDoc,
        performedBy: user,
      });
    } catch (notifyErr) {
      console.warn("Lỗi gửi thông báo sau khi xóa tài liệu:", notifyErr.message);
    }

    return NextResponse.json({
      success: true,
      message: "Đã xóa tài liệu thành công.",
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi xóa tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi xóa tài liệu." },
      { status: 500 }
    );
  }
}
