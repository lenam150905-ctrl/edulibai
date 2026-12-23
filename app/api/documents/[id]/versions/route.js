import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { extractTextFromPDF, cleanExtractedText, chunkText } from "@/lib/rag/pdf-chunker";
import { generateEmbeddingsBatch } from "@/lib/rag/embedding-client";
import { floatArrayToBuffer } from "@/lib/search/vector-utils";
import { moderateDocumentInput } from "@/lib/moderation/content-guard";

/**
 * GET /api/documents/[id]/versions - Lấy lịch sử các phiên bản của tài liệu
 */
export async function GET(request, { params }) {
  try {
    await requireAuth();
    const { id } = await params;
    const docId = BigInt(id);

    const versions = await prisma.documentVersion.findMany({
      where: { DocumentId: docId },
      include: {
        DocumentFile: {
          select: {
            DocumentFileId: true,
            FileName: true,
            StorageKey: true,
            FileExtension: true,
            FileSizeBytes: true,
            Checksum: true,
            IsActive: true,
          },
        },
        User: {
          select: { UserId: true, FullName: true, Username: true },
        },
        _count: {
          select: { DocumentChunk: true },
        },
      },
      orderBy: { VersionNumber: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: versions.map((v) => ({
        versionId: v.DocumentVersionId.toString(),
        versionNumber: v.VersionNumber,
        changeNote: v.ChangeNote,
        isCurrent: v.IsCurrent,
        createdAt: v.CreatedAt?.toISOString(),
        createdBy: v.User?.FullName || v.User?.Username || "N/A",
        chunkCount: v._count?.DocumentChunk || 0,
        file: v.DocumentFile
          ? {
              fileId: v.DocumentFile.DocumentFileId.toString(),
              fileName: v.DocumentFile.FileName,
              url: v.DocumentFile.StorageKey,
              extension: v.DocumentFile.FileExtension,
              size: Number(v.DocumentFile.FileSizeBytes || 0),
              isActive: v.DocumentFile.IsActive,
            }
          : null,
      })),
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy lịch sử phiên bản tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy lịch sử phiên bản." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/documents/[id]/versions - Tải lên phiên bản file mới cho tài liệu
 */
export async function POST(request, { params }) {
  let savedFilePath = null;
  try {
    const user = await requireAuth();
    const roles = user?.roles || (user?.role ? [user.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAllowed = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền cập nhật phiên bản tài liệu." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const docId = BigInt(id);

    const existingDoc = await prisma.document.findUnique({
      where: { DocumentId: docId },
      select: { DocumentId: true, DocumentCode: true, SchoolId: true, Title: true, PageCount: true },
    });

    if (!existingDoc) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài liệu." },
        { status: 404 }
      );
    }

    if (!isSuperAdmin && user.schoolId && existingDoc.SchoolId.toString() !== user.schoolId.toString()) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền cập nhật tài liệu của trường khác." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const uploadedFile = formData.get("file");
    const changeNote = formData.get("changeNote")?.toString()?.trim() || "Cập nhật phiên bản mới";

    if (!uploadedFile || typeof uploadedFile !== "object" || uploadedFile.size === 0) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn file tải lên cho phiên bản mới." },
        { status: 400 }
      );
    }

    const userId = BigInt(user.userId);
    const arrayBuffer = await uploadedFile.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const safeOriginalName = uploadedFile.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const docPrefix = existingDoc.DocumentCode || `DOC${docId.toString()}`;
    const savedFileName = `${docPrefix}_v_${Date.now()}_${safeOriginalName}`;
    try {
      const uploadDir = path.join(process.cwd(), "public", "uploads", "documents");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const filePath = path.join(uploadDir, savedFileName);
      fs.writeFileSync(filePath, fileBuffer);
      savedFilePath = filePath;
    } catch (fsErr) {
      console.warn("Bỏ qua ghi file cục bộ phiên bản mới (read-only fs):", fsErr.message);
    }

    const checksum = crypto.createHash("md5").update(fileBuffer).digest("hex");
    const ext = path.extname(uploadedFile.name).replace(".", "").toLowerCase() || "pdf";

    let detectedPageCount = existingDoc.PageCount;
    let chunksToSave = [];

    if (ext === "pdf") {
      try {
        const { text, numPages } = await extractTextFromPDF(fileBuffer);
        const modResult = moderateDocumentInput({
          fileName: uploadedFile.name,
          extractedText: text,
        });
        if (!modResult.allowed) {
          try {
            if (savedFilePath && fs.existsSync(savedFilePath)) fs.unlinkSync(savedFilePath);
          } catch {}
          return NextResponse.json(
            {
              success: false,
              moderationBlocked: true,
              category: modResult.category,
              message: modResult.reason,
            },
            { status: 400 }
          );
        }
        detectedPageCount = numPages || detectedPageCount;
        const cleaned = cleanExtractedText(text);
        const generatedChunks = chunkText(cleaned, 1000, 150);
        chunksToSave = generatedChunks.map((c) => ({
          ChunkIndex: c.chunkIndex,
          Content: c.content,
          TokenCount: c.tokenCount,
          PageNumber: Math.min(Math.floor(c.chunkIndex / 2) + 1, numPages || 1),
        }));
      } catch (err) {
        console.warn("Không thể trích xuất text từ PDF phiên bản mới:", err.message);
        try {
          if (savedFilePath && fs.existsSync(savedFilePath)) fs.unlinkSync(savedFilePath);
        } catch {}
        return NextResponse.json(
          {
            success: false,
            message: "File PDF phiên bản mới không hợp lệ hoặc bị hỏng, không thể đọc nội dung.",
          },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const latestVersion = await tx.documentVersion.findFirst({
        where: { DocumentId: docId },
        orderBy: { VersionNumber: "desc" },
        select: { VersionNumber: true },
      });
      const nextVersionNumber = (latestVersion?.VersionNumber || 0) + 1;

      await tx.documentFile.updateMany({
        where: { DocumentId: docId, IsActive: true },
        data: { IsActive: false },
      });

      await tx.documentVersion.updateMany({
        where: { DocumentId: docId, IsCurrent: true },
        data: { IsCurrent: false },
      });

      const createdFile = await tx.documentFile.create({
        data: {
          DocumentId: docId,
          FileName: uploadedFile.name,
          StorageKey: `/uploads/documents/${savedFileName}`,
          FileExtension: ext,
          MimeType: uploadedFile.type || "application/pdf",
          FileSizeBytes: BigInt(uploadedFile.size),
          Checksum: checksum,
          FileData: fileBuffer,
          UploadedBy: userId,
          IsActive: true,
        },
      });

      const createdVersion = await tx.documentVersion.create({
        data: {
          DocumentId: docId,
          VersionNumber: nextVersionNumber,
          DocumentFileId: createdFile.DocumentFileId,
          ChangeNote: changeNote,
          CreatedBy: userId,
          IsCurrent: true,
        },
      });

      let createdChunks = [];
      if (chunksToSave.length > 0) {
        await tx.messageSource.deleteMany({
          where: { DocumentId: docId },
        });
        await tx.documentChunk.deleteMany({
          where: { DocumentId: docId },
        });
        createdChunks = await tx.documentChunk.createManyAndReturn({
          data: chunksToSave.map((c) => ({
            DocumentId: docId,
            DocumentVersionId: createdVersion.DocumentVersionId,
            ChunkIndex: c.ChunkIndex,
            Content: c.Content,
            TokenCount: c.TokenCount,
            PageNumber: c.PageNumber,
          })),
          select: { ChunkId: true, Content: true },
        });
      }

      await tx.document.update({
        where: { DocumentId: docId },
        data: {
          PageCount: detectedPageCount,
          UpdatedAt: new Date(),
        },
      });

      return { createdFile, createdVersion, createdChunks };
    }, { maxWait: 10000, timeout: 30000 });

    if (result.createdChunks && result.createdChunks.length > 0) {
      try {
        const embeddings = await generateEmbeddingsBatch(
          result.createdChunks.map((c) => c.Content),
          5
        );
        await prisma.embedding.createMany({
          data: result.createdChunks.map((chunk, idx) => ({
            ChunkId: chunk.ChunkId,
            ModelName: embeddings[idx].modelName,
            Dimension: embeddings[idx].dimension,
            VectorData: floatArrayToBuffer(embeddings[idx].vector),
          })),
        });
      } catch (embErr) {
        console.warn("Không thể tạo embedding phiên bản mới:", embErr.message);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: `Đã tải lên phiên bản v${result.createdVersion.VersionNumber} thành công.`,
        data: {
          versionId: result.createdVersion.DocumentVersionId.toString(),
          versionNumber: result.createdVersion.VersionNumber,
          fileId: result.createdFile.DocumentFileId.toString(),
          fileName: result.createdFile.FileName,
          chunkCount: chunksToSave.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    try {
      if (savedFilePath && fs.existsSync(savedFilePath)) fs.unlinkSync(savedFilePath);
    } catch {}
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi tạo phiên bản tài liệu:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi tải lên phiên bản mới." },
      { status: 500 }
    );
  }
}
