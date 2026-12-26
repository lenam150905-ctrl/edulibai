import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { extractTextFromPDF, cleanExtractedText, chunkText } from "@/lib/rag/pdf-chunker";
import { generateEmbeddingsBatch } from "@/lib/rag/embedding-client";
import { floatArrayToBuffer } from "@/lib/search/vector-utils";
import { notifyDocumentChange } from "@/lib/notifications/notify";
import { parseAuthorNames, syncDocumentAuthors } from "@/lib/documents/author-helpers";
import { parseTagNames, syncDocumentTags } from "@/lib/documents/tag-helpers";
import { moderateDocumentInput } from "@/lib/moderation/content-guard";

export const maxDuration = 60;

function stripNullBytes(val) {
  return typeof val === "string" ? val.replace(/\u0000/g, "") : "";
}

// Hàm hỗ trợ tự động sinh mã tài liệu (VD: DO000004)
async function generateNextDocumentCode() {
  const lastDoc = await prisma.document.findFirst({
    select: { DocumentCode: true },
    orderBy: { DocumentId: "desc" },
  });

  if (!lastDoc?.DocumentCode) {
    return "DO000001";
  }

  const match = lastDoc.DocumentCode.match(/^DO(\d+)$/);
  if (!match) {
    return `DO${Date.now().toString().slice(-6)}`;
  }

  const nextNumber = parseInt(match[1], 10) + 1;
  return `DO${String(nextNumber).padStart(6, "0")}`;
}

// 1. GET: Lấy danh sách tài liệu trường và danh mục loại tài liệu
export async function GET(request) {
  try {
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    
    const isAuthorized = roles.some((r) =>
      ["LIBRARIAN", "SCHOOL_ADMIN", "SUPER_ADMIN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Không có quyền xem kho học liệu." },
        { status: 403 }
      );
    }

    const isSuperAdmin = roles.some((r) => String(r).toUpperCase() === "SUPER_ADMIN");
    let schoolId = currentUser.schoolId ? BigInt(currentUser.schoolId) : null;
    if (!schoolId && isSuperAdmin) {
      const firstSchool = await prisma.school.findFirst({
        select: { SchoolId: true },
        orderBy: { SchoolId: "asc" },
      });
      schoolId = firstSchool?.SchoolId || null;
    }
    if (!schoolId) {
      return NextResponse.json(
        { success: false, message: "Tài khoản chưa được gán trường." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const typeId = searchParams.get("typeId");
    const visibility = searchParams.get("visibility");
    const tag = searchParams.get("tag")?.trim();

    const whereCondition = {
      SchoolId: schoolId,
      Status: "ACTIVE",
    };

    if (visibility && visibility !== "ALL") {
      whereCondition.Visibility = visibility;
    }

    if (typeId && typeId !== "ALL") {
      whereCondition.DocumentTypeId = BigInt(typeId);
    }

    if (tag) {
      whereCondition.DocumentTag = {
        some: {
          Tag: { TagName: { contains: tag, mode: "insensitive" } },
        },
      };
    }

    if (search) {
      whereCondition.OR = [
        { Title: { contains: search, mode: "insensitive" } },
        { DocumentCode: { contains: search, mode: "insensitive" } },
        { Description: { contains: search, mode: "insensitive" } },
        { Publisher: { contains: search, mode: "insensitive" } },
      ];
    }

    const [documents, documentTypes] = await Promise.all([
      prisma.document.findMany({
        where: whereCondition,
        orderBy: { CreatedAt: "desc" },
        include: {
          DocumentType: { select: { DocumentTypeId: true, TypeName: true, TypeCode: true } },
          User: { select: { FullName: true, Username: true } },
          DocumentFile: {
            where: { IsActive: true },
            select: { DocumentFileId: true, FileName: true, StorageKey: true, FileSizeBytes: true },
            take: 1,
          },
          DocumentAuthor: {
            include: {
              Author: { select: { FullName: true } },
            },
            orderBy: { AuthorOrder: "asc" },
          },
          DocumentTag: {
            include: {
              Tag: { select: { TagId: true, TagName: true } },
            },
          },
          DocumentAccess: {
            where: { IsActive: true, LicenseId: { not: null } },
            orderBy: { DocumentAccessId: "desc" },
            take: 1,
            select: {
              LicenseId: true,
              License: { select: { LicenseName: true } },
            },
          },
          _count: {
            select: {
              Favorite: true,
              CollectionDocument: true,
              DocumentChunk: true,
            },
          },
        },
      }),
      prisma.documentType.findMany({
        where: { IsActive: true },
        select: {
          DocumentTypeId: true,
          TypeCode: true,
          TypeName: true,
        },
        orderBy: { DocumentTypeId: "asc" },
      }),
    ]);

    const formattedDocs = documents.map((doc) => ({
      id: doc.DocumentId.toString(),
      code: doc.DocumentCode,
      title: doc.Title,
      description: doc.Description,
      typeName: doc.DocumentType?.TypeName || "Học liệu",
      typeId: doc.DocumentTypeId?.toString(),
      publisher: doc.Publisher || "Chưa cập nhật",
      publicationYear: doc.PublicationYear,
      pageCount: doc.PageCount,
      visibility: doc.Visibility,
      status: doc.Status,
      createdAt: doc.CreatedAt?.toISOString(),
      uploaderName: doc.User?.FullName || doc.User?.Username || "N/A",
      authors: doc.DocumentAuthor?.map((da) => da.Author.FullName) || [],
      tags: doc.DocumentTag?.map((dt) => dt.Tag.TagName) || [],
      favoriteCount: doc._count?.Favorite || 0,
      inCollectionCount: doc._count?.CollectionDocument || 0,
      chunkCount: doc._count?.DocumentChunk || 0,
      licenseId: doc.DocumentAccess?.[0]?.LicenseId?.toString() || "",
      licenseName: doc.DocumentAccess?.[0]?.License?.LicenseName || "",
      fileInfo: doc.DocumentFile?.[0]
        ? {
            fileName: doc.DocumentFile[0].FileName,
            url: doc.DocumentFile[0].StorageKey,
            size: Number(doc.DocumentFile[0].FileSizeBytes || 0),
          }
        : null,
    }));

    const formattedTypes = documentTypes.map((t) => ({
      id: t.DocumentTypeId.toString(),
      code: t.TypeCode,
      name: t.TypeName,
    }));

    return NextResponse.json({
      success: true,
      data: {
        documents: formattedDocs,
        documentTypes: formattedTypes,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi lấy kho tài liệu thủ thư:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lấy danh sách tài liệu." },
      { status: 500 }
    );
  }
}

// 2. POST: Tải lên tài liệu mới (Hỗ trợ file PDF thật + Tự động băm Chunk cho AI RAG)
export async function POST(request) {
  let savedFilePath = null;
  try {
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    
    const isAuthorized = roles.some((r) =>
      ["LIBRARIAN", "SCHOOL_ADMIN", "SUPER_ADMIN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Không có quyền tải lên học liệu." },
        { status: 403 }
      );
    }

    const isSuperAdmin = roles.some((r) => String(r).toUpperCase() === "SUPER_ADMIN");
    let schoolId = currentUser.schoolId ? BigInt(currentUser.schoolId) : null;
    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Thông tin tài khoản không hợp lệ." },
        { status: 400 }
      );
    }

    if (!schoolId && isSuperAdmin) {
      const firstSchool = await prisma.school.findFirst({
        select: { SchoolId: true },
        orderBy: { SchoolId: "asc" },
      });
      schoolId = firstSchool?.SchoolId || null;
    }

    if (!schoolId) {
      return NextResponse.json(
        { success: false, message: "Thông tin tài khoản hoặc trường không hợp lệ." },
        { status: 400 }
      );
    }

    // Đọc dữ liệu từ FormData
    let bodyData = {};
    let uploadedFile = null;

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      bodyData = {
        title: formData.get("title")?.toString() || "",
        description: formData.get("description")?.toString() || "",
        documentTypeId: formData.get("documentTypeId")?.toString() || "",
        publisher: formData.get("publisher")?.toString() || "",
        publicationYear: formData.get("publicationYear")?.toString() || "",
        isbn: formData.get("isbn")?.toString() || "",
        languageCode: formData.get("languageCode")?.toString() || "vi",
        pageCount: formData.get("pageCount")?.toString() || "",
        visibility: formData.get("visibility")?.toString() || "SCHOOL",
        licenseId: formData.get("licenseId")?.toString() || "",
        authors: formData.get("authors")?.toString() || "",
        tags: formData.get("tags")?.toString() || "",
      };
      uploadedFile = formData.get("file");
    } else {
      bodyData = await request.json();
    }

    const {
      title,
      description,
      documentTypeId,
      publisher,
      publicationYear,
      isbn,
      languageCode = "vi",
      visibility = "SCHOOL",
      licenseId = "",
    } = bodyData;

    const parsedPageCount = bodyData.pageCount ? parseInt(bodyData.pageCount, 10) : NaN;
    let manualPageCount = Number.isFinite(parsedPageCount) && parsedPageCount > 0 ? parsedPageCount : null;
    const parsedPubYear = publicationYear ? parseInt(publicationYear, 10) : NaN;
    const safePublicationYear = Number.isFinite(parsedPubYear) && parsedPubYear > 0 ? parsedPubYear : null;

    if (!title || !title.trim()) {
      return NextResponse.json(
        { success: false, message: "Tiêu đề học liệu không được để trống." },
        { status: 400 }
      );
    }

    let resolvedDocTypeId = documentTypeId ? BigInt(documentTypeId) : null;
    if (!resolvedDocTypeId) {
      const defaultType = await prisma.documentType.findFirst({
        where: { IsActive: true },
        select: { DocumentTypeId: true },
        orderBy: { DocumentTypeId: "asc" },
      });
      resolvedDocTypeId = defaultType?.DocumentTypeId || null;
    }

    if (!resolvedDocTypeId) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn loại học liệu." },
        { status: 400 }
      );
    }

    // KIỂM DUYỆT NỘI DUNG & BẢN QUYỀN TRƯỚC KHI LƯU FILE
    const metaModeration = moderateDocumentInput({
      title,
      description,
      publisher,
      authors: bodyData.authors,
      tags: bodyData.tags,
      fileName: uploadedFile?.name || "",
    });
    if (!metaModeration.allowed) {
      return NextResponse.json(
        {
          success: false,
          moderationBlocked: true,
          category: metaModeration.category,
          message: metaModeration.reason,
        },
        { status: 400 }
      );
    }

    const nextCode = await generateNextDocumentCode();

    let fileRecordData = null;
    let chunksToSave = [];
    let detectedPageCount = manualPageCount;

    // XỬ LÝ FILE PDF NẾU CÓ
    if (uploadedFile && typeof uploadedFile === "object" && uploadedFile.size > 0) {
      const arrayBuffer = await uploadedFile.arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuffer);

      // Thư mục lưu trữ: public/uploads/documents/ (trên Vercel Serverless read-only sẽ bỏ qua ghi đĩa và lưu FileData vào DB)
      const safeOriginalName = uploadedFile.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const savedFileName = `${nextCode}_${Date.now()}_${safeOriginalName}`;
      try {
        const uploadDir = path.join(process.cwd(), "public", "uploads", "documents");
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        const filePath = path.join(uploadDir, savedFileName);
        fs.writeFileSync(filePath, fileBuffer);
        savedFilePath = filePath;
      } catch (fsErr) {
        console.warn("Bỏ qua ghi file cục bộ (read-only fs), lưu nhị phân vào CSDL:", fsErr.message);
      }

      // Tính checksum MD5
      const checksum = crypto.createHash("md5").update(fileBuffer).digest("hex");

      fileRecordData = {
        FileName: uploadedFile.name,
        StorageKey: `/uploads/documents/${savedFileName}`,
        FileExtension: path.extname(uploadedFile.name).replace(".", "").toLowerCase() || "pdf",
        MimeType: uploadedFile.type || "application/pdf",
        FileSizeBytes: BigInt(uploadedFile.size),
        Checksum: checksum,
        FileData: fileBuffer,
        UploadedBy: userId,
        IsActive: true,
      };

      // Trích xuất văn bản và băm Chunk
      try {
        const { text, numPages } = await extractTextFromPDF(fileBuffer);
        detectedPageCount = numPages || detectedPageCount;

        // Kiểm duyệt nội dung văn bản trích xuất từ PDF (phát hiện sách lậu / ngôn từ phản cảm)
        const contentModeration = moderateDocumentInput({
          extractedText: text,
        });
        if (!contentModeration.allowed) {
          try {
            if (savedFilePath && fs.existsSync(savedFilePath)) fs.unlinkSync(savedFilePath);
          } catch {}
          return NextResponse.json(
            {
              success: false,
              moderationBlocked: true,
              category: contentModeration.category,
              message: contentModeration.reason,
            },
            { status: 400 }
          );
        }

        const cleaned = cleanExtractedText(stripNullBytes(text));
        const generatedChunks = chunkText(cleaned, 1000, 150);

        chunksToSave = generatedChunks
          .map((c) => ({
            ChunkIndex: c.chunkIndex,
            Content: stripNullBytes(c.content),
            TokenCount: c.tokenCount,
            PageNumber: Math.min(Math.floor(c.chunkIndex / 2) + 1, numPages || 1),
          }))
          .filter((c) => c.Content.trim().length > 0);
      } catch (err) {
        console.warn("Không thể trích xuất text từ PDF:", err.message);
        try {
          if (savedFilePath && fs.existsSync(savedFilePath)) fs.unlinkSync(savedFilePath);
        } catch {}
        return NextResponse.json(
          {
            success: false,
            message: "File PDF không hợp lệ hoặc bị hỏng, không thể đọc nội dung.",
          },
          { status: 400 }
        );
      }
    }

    // Nếu không tải file PDF -> Tạo 1 chunk từ tiêu đề & mô tả
    if (chunksToSave.length === 0) {
      chunksToSave.push({
        ChunkIndex: 0,
        Content: `${title.trim()}.\n${description ? description.trim() : ""}`,
        TokenCount: Math.ceil((title.length + (description?.length || 0)) / 4),
        PageNumber: 1,
      });
    }

    // LƯU VÀO CSDL TRONG 1 TRANSACTION
    const newDoc = await prisma.$transaction(async (tx) => {
      // 1. Tạo Document
      const createdDoc = await tx.document.create({
        data: {
          DocumentCode: nextCode,
          SchoolId: schoolId,
          OwnerUserId: userId,
          Title: title.trim(),
          Description: description?.trim() || null,
          DocumentTypeId: resolvedDocTypeId,
          Publisher: publisher?.trim() || null,
          PublicationYear: safePublicationYear,
          ISBN: isbn?.trim() || null,
          LanguageCode: languageCode,
          PageCount: detectedPageCount,
          Visibility: ["PUBLIC", "SCHOOL", "INTERNAL"].includes(visibility) ? visibility : "SCHOOL",
          Status: "ACTIVE",
        },
      });

      // 2. Tạo DocumentFile & DocumentVersion v1 nếu có upload file
      let initialVersionId = null;
      if (fileRecordData) {
        const createdFile = await tx.documentFile.create({
          data: {
            ...fileRecordData,
            DocumentId: createdDoc.DocumentId,
          },
        });
        const createdVersion = await tx.documentVersion.create({
          data: {
            DocumentId: createdDoc.DocumentId,
            VersionNumber: 1,
            DocumentFileId: createdFile.DocumentFileId,
            ChangeNote: "Phiên bản đầu tiên",
            CreatedBy: userId,
            IsCurrent: true,
          },
        });
        initialVersionId = createdVersion.DocumentVersionId;
      }

      // 3. Tạo DocumentChunk (Chia đoạn nhỏ cho AI) và lưu lại danh sách để sinh Embedding
      let createdChunks = [];
      if (chunksToSave.length > 0) {
        createdChunks = await tx.documentChunk.createManyAndReturn({
          data: chunksToSave.map((c) => ({
            DocumentId: createdDoc.DocumentId,
            DocumentVersionId: initialVersionId,
            ChunkIndex: c.ChunkIndex,
            Content: c.Content,
            TokenCount: c.TokenCount,
            PageNumber: c.PageNumber,
          })),
          select: { ChunkId: true, Content: true },
        });
      }

      // 4. Ghi nhận trạng thái hoàn tất xử lý (Khớp ràng buộc CK_DocumentProcessing_Step)
      await tx.documentProcessing.create({
        data: {
          DocumentId: createdDoc.DocumentId,
          DocumentVersionId: initialVersionId,
          Status: "COMPLETED",
          CurrentStep: "INDEX",
          StartedAt: new Date(),
          CompletedAt: new Date(),
          RetryCount: 0,
        },
      });

      // 5. Gắn gói License bản quyền nếu có chọn
      if (licenseId) {
        await tx.documentAccess.create({
          data: {
            DocumentId: createdDoc.DocumentId,
            SchoolId: schoolId,
            LicenseId: BigInt(licenseId),
            AccessType: "LICENSE",
            GrantedBy: userId,
            IsActive: true,
          },
        });
      }

      // 6. Gắn danh sách tác giả (nhiều tác giả) nếu có
      const authorNames = parseAuthorNames(bodyData.authors);
      if (authorNames.length > 0) {
        await syncDocumentAuthors(tx, createdDoc.DocumentId, authorNames);
      }

      // 7. Gắn danh sách thẻ (Tag) nếu có
      const tagNames = parseTagNames(bodyData.tags);
      if (tagNames.length > 0) {
        await syncDocumentTags(tx, createdDoc.DocumentId, schoolId, tagNames);
      }

      return { createdDoc, createdChunks };
    }, { maxWait: 10000, timeout: 30000 });

    // Sinh & lưu Embedding cho các chunk vừa tạo (phục vụ tìm kiếm Vector / AI RAG)
    if (newDoc.createdChunks && newDoc.createdChunks.length > 0) {
      try {
        const embeddings = await generateEmbeddingsBatch(
          newDoc.createdChunks.map((c) => c.Content),
          5
        );
        await prisma.embedding.createMany({
          data: newDoc.createdChunks.map((chunk, idx) => ({
            ChunkId: chunk.ChunkId,
            ModelName: embeddings[idx].modelName,
            Dimension: embeddings[idx].dimension,
            VectorData: floatArrayToBuffer(embeddings[idx].vector),
          })),
        });
      } catch (embErr) {
        console.warn("Không thể tạo embedding khi tải lên tài liệu:", embErr.message);
      }
    }

    const savedDoc = newDoc.createdDoc;

    await notifyDocumentChange({
      action: "CREATE",
      document: savedDoc,
      performedBy: currentUser,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Đã thêm học liệu '${savedDoc.Title}' (${nextCode}) và băm thành ${chunksToSave.length} đoạn văn bản (chunks) thành công!`,
        data: {
          id: savedDoc.DocumentId.toString(),
          code: savedDoc.DocumentCode,
          title: savedDoc.Title,
          pageCount: detectedPageCount,
          chunkCount: chunksToSave.length,
          hasFile: Boolean(fileRecordData),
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
    console.error("Lỗi thêm tài liệu và chunking:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi thêm học liệu mới." },
      { status: 500 }
    );
  }
}
