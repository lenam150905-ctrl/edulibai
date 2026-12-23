import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";

/**
 * GET /api/documents/[id]/download?mode=download|view
 * Kiểm tra quyền truy cập trường/PUBLIC và quyền bản quyền License (CanView / CanDownload) trước khi trả file.
 */
export async function GET(request, { params }) {
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");

    const { id } = await params;
    const docId = BigInt(id);
    const { searchParams } = new URL(request.url);
    const isViewMode = searchParams.get("mode") === "view";

    const document = await prisma.document.findUnique({
      where: { DocumentId: docId },
      include: {
        DocumentFile: {
          where: { IsActive: true },
          orderBy: { DocumentFileId: "desc" },
          take: 1,
        },
        DocumentAccess: {
          where: { IsActive: true, LicenseId: { not: null } },
          include: { License: true },
        },
      },
    });

    if (!document) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài liệu." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin) {
      if (document.Status !== "ACTIVE") {
        return NextResponse.json(
          { success: false, message: "Tài liệu hiện không khả dụng." },
          { status: 403 }
        );
      }

      const isSameSchool =
        user.schoolId && document.SchoolId.toString() === user.schoolId.toString();
      const isPublic = document.Visibility === "PUBLIC";

      if (!isSameSchool && !isPublic) {
        const approvedRequest = await prisma.accessRequest.findFirst({
          where: {
            DocumentId: docId,
            RequesterUserId: BigInt(user.userId),
            Status: "APPROVED",
          },
          select: { AccessRequestId: true },
        });
        if (!approvedRequest) {
          return NextResponse.json(
            { success: false, message: "Bạn không có quyền truy cập tài liệu này." },
            { status: 403 }
          );
        }
      }

      // Kiểm tra License bản quyền (nếu có gắn License đang hoạt động)
      const activeLicenses = document.DocumentAccess
        .map((a) => a.License)
        .filter((l) => l && l.IsActive);

      if (isViewMode && activeLicenses.some((l) => l.CanView === false)) {
        return NextResponse.json(
          { success: false, message: "Giấy phép bản quyền không cho phép xem tài liệu này." },
          { status: 403 }
        );
      }

      if (!isViewMode && activeLicenses.some((l) => l.CanDownload === false)) {
        return NextResponse.json(
          { success: false, message: "Giấy phép bản quyền của tài liệu này không cho phép tải xuống." },
          { status: 403 }
        );
      }

      if (!isViewMode && !isSameSchool && activeLicenses.some((l) => l.CanShare === false)) {
        return NextResponse.json(
          {
            success: false,
            message: "Tài liệu này chỉ cho phép sinh viên nội bộ trường sở hữu tải xuống.",
          },
          { status: 403 }
        );
      }
    }

    const activeFile = document.DocumentFile?.[0];
    if (!activeFile?.StorageKey) {
      return NextResponse.json(
        { success: false, message: "Tài liệu chưa có file đính kèm." },
        { status: 404 }
      );
    }

    const relativePath = activeFile.StorageKey.replace(/^\/+/, "");
    const fullPath = path.join(process.cwd(), "public", relativePath);

    let fileBuffer = null;
    if (fs.existsSync(fullPath)) {
      fileBuffer = fs.readFileSync(fullPath);
    } else if (activeFile.FileData) {
      fileBuffer = Buffer.from(activeFile.FileData);
    } else if (
      process.env.FILE_FALLBACK_ORIGIN &&
      activeFile.StorageKey.startsWith("/uploads/")
    ) {
      try {
        const fallbackBase = process.env.FILE_FALLBACK_ORIGIN.replace(/\/+$/, "");
        const currentHost = request.headers.get("host") || "";
        if (!currentHost || !fallbackBase.includes(currentHost)) {
          const fallbackRes = await fetch(`${fallbackBase}${activeFile.StorageKey}`, {
            signal: AbortSignal.timeout(8000),
          });
          if (fallbackRes.ok) {
            const ab = await fallbackRes.arrayBuffer();
            fileBuffer = Buffer.from(ab);
          }
        }
      } catch (err) {
        console.warn("Fallback fetch file thất bại:", err.message);
      }
    }

    if (!fileBuffer) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Không tìm thấy dữ liệu file trên máy chủ (file cũ chỉ lưu cục bộ trước khi đồng bộ lên CSDL). Vui lòng tải lên lại file PDF cho tài liệu này.",
        },
        {
          status: 404,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    if (!isViewMode && user.userId) {
      await prisma.downloadHistory.create({
        data: {
          UserId: BigInt(user.userId),
          DocumentId: docId,
          DocumentFileId: activeFile.DocumentFileId,
        },
      });
    }

    const safeFileName = encodeURIComponent(activeFile.FileName || `${document.DocumentCode || id}.pdf`);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": activeFile.MimeType || "application/pdf",
        "Content-Disposition": `${isViewMode ? "inline" : "attachment"}; filename*=UTF-8''${safeFileName}`,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ success: false, message: "Yêu cầu đăng nhập." }, { status: 401 });
    }
    console.error("Lỗi tải/xem tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi truy xuất file tài liệu." },
      { status: 500 }
    );
  }
}
