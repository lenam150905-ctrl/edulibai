import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { processDocumentsQueue } from "@/lib/rag/document-processor";
import { extractTextFromPDF } from "@/lib/rag/pdf-chunker";
import { notifyDocumentChange } from "@/lib/notifications/notify";
import { moderateDocumentInput } from "@/lib/moderation/content-guard";

export const maxDuration = 60;

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Bỏ qua lỗi xóa file trên môi trường read-only (Vercel Serverless)
  }
}

async function rollbackDocuments(docIds) {
  if (!docIds || docIds.length === 0) return;
  const bigIntIds = docIds.map((id) => BigInt(id));
  await prisma.$transaction(
    async (tx) => {
      await tx.messageSource.deleteMany({ where: { DocumentId: { in: bigIntIds } } });
      await tx.documentProcessing.deleteMany({ where: { DocumentId: { in: bigIntIds } } });
      await tx.documentChunk.deleteMany({ where: { DocumentId: { in: bigIntIds } } });
      await tx.documentFile.deleteMany({ where: { DocumentId: { in: bigIntIds } } });
      await tx.document.deleteMany({ where: { DocumentId: { in: bigIntIds } } });
    },
    { maxWait: 10000, timeout: 30000 }
  );
}

/**
 * Lấy số thứ tự DocumentCode lớn nhất hiện có trong CSDL
 */
async function getStartingDocumentNumber() {
  const lastDoc = await prisma.document.findFirst({
    orderBy: { DocumentId: "desc" },
    select: { DocumentCode: true },
  });

  if (!lastDoc?.DocumentCode) return 1;
  const match = lastDoc.DocumentCode.match(/^DO(\d+)$/);
  return match ? parseInt(match[1], 10) + 1 : 1;
}

// 1. GET: Tải file Excel mẫu nhập hàng loạt học liệu
export async function GET() {
  try {
    const templateData = [
      {
        "Tiêu đề (*)": "Giáo trình Trí tuệ nhân tạo & Học máy",
        "Mô tả": "Tài liệu nhập môn AI, học máy và mạng nơ-ron.",
        "Loại tài liệu (TypeCode)": "TEXTBOOK",
        "Nhà xuất bản": "NXB Giáo Dục",
        "Năm xuất bản": 2025,
        ISBN: "978-604-0-12345-6",
        "Ngôn ngữ (vi/en)": "vi",
        "Phạm vi (SCHOOL / PUBLIC)": "SCHOOL",
        "Mã trường (SchoolCode - tùy chọn cho Super Admin)": "SC000001",
        "Tên file PDF đính kèm (tùy chọn)": "giao-trinh-ai.pdf",
      },
      {
        "Tiêu đề (*)": "Cấu trúc dữ liệu và Giải thuật nâng cao",
        "Mô tả": "Tổng hợp thuật toán đồ thị, quy hoạch động và cây tìm kiếm.",
        "Loại tài liệu (TypeCode)": "TEXTBOOK",
        "Nhà xuất bản": "NXB Khoa học và Kỹ thuật",
        "Năm xuất bản": 2024,
        ISBN: "",
        "Ngôn ngữ (vi/en)": "vi",
        "Phạm vi (SCHOOL / PUBLIC)": "PUBLIC",
        "Mã trường (SchoolCode - tùy chọn cho Super Admin)": "SC000001",
        "Tên file PDF đính kèm (tùy chọn)": "",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    worksheet["!cols"] = [
      { wch: 38 },
      { wch: 42 },
      { wch: 24 },
      { wch: 25 },
      { wch: 15 },
      { wch: 20 },
      { wch: 16 },
      { wch: 26 },
      { wch: 46 },
      { wch: 34 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "DanhSachHocLieu");

    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(excelBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="EduLib_Mau_Nhap_Hoc_Lieu.xlsx"',
      },
    });
  } catch (error) {
    console.error("Lỗi tạo file Excel mẫu học liệu:", error);
    return NextResponse.json(
      { success: false, message: "Không thể tạo file Excel mẫu." },
      { status: 500 }
    );
  }
}

// 2. POST: Nhập hàng loạt học liệu từ Excel (kèm nhiều file PDF nếu có)
export async function POST(request) {
  try {
    const currentUser = await requireAuth();
    const roles = currentUser?.roles || (currentUser?.role ? [currentUser.role] : []);
    const isSuperAdmin = roles.includes("SUPER_ADMIN");
    const isAuthorized = roles.some((r) =>
      ["SUPER_ADMIN", "SCHOOL_ADMIN", "LIBRARIAN", "TEACHER"].includes(String(r).toUpperCase())
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền nhập học liệu hàng loạt." },
        { status: 403 }
      );
    }

    const userId = currentUser.userId ? BigInt(currentUser.userId) : null;
    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Không xác định được tài khoản thực hiện." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const excelFile = formData.get("file");
    const targetSchoolIdParam = formData.get("schoolId")?.toString() || null;
    const uploadedPdfs = formData.getAll("pdfFiles");

    if (!excelFile) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn file Excel danh sách học liệu." },
        { status: 400 }
      );
    }

    const fallbackSchoolId = !isSuperAdmin
      ? currentUser.schoolId
      : targetSchoolIdParam && targetSchoolIdParam !== "all"
      ? targetSchoolIdParam
      : currentUser.schoolId || null;

    // Lập bản đồ các file PDF tải kèm theo tên file (chuẩn hóa NFC, khớp cả có và không có đuôi .pdf)
    const pdfMap = new Map();
    for (const pdf of uploadedPdfs) {
      if (pdf && typeof pdf === "object" && pdf.name && pdf.size > 0) {
        const normName = pdf.name.normalize("NFC").trim().toLowerCase();
        pdfMap.set(normName, pdf);
        const withoutExt = normName.replace(/\.pdf$/i, "");
        if (withoutExt && !pdfMap.has(withoutExt)) {
          pdfMap.set(withoutExt, pdf);
        }
      }
    }

    const excelBuffer = Buffer.from(await excelFile.arrayBuffer());
    const workbook = XLSX.read(excelBuffer, { type: "buffer", codepage: 65001 });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json(worksheet);

    if (!rawRows || rawRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "File Excel rỗng hoặc không có dữ liệu hợp lệ." },
        { status: 400 }
      );
    }

    const [docTypes, dbSchools] = await Promise.all([
      prisma.documentType.findMany({ where: { IsActive: true } }),
      isSuperAdmin
        ? prisma.school.findMany({ select: { SchoolId: true, SchoolCode: true } })
        : Promise.resolve([]),
    ]);

    if (docTypes.length === 0) {
      return NextResponse.json(
        { success: false, message: "Chưa có loại học liệu (DocumentType) nào trong hệ thống." },
        { status: 400 }
      );
    }

    const docTypeMap = new Map();
    for (const dt of docTypes) {
      if (dt.TypeCode) docTypeMap.set(dt.TypeCode.trim().toUpperCase(), dt.DocumentTypeId);
      if (dt.TypeName) docTypeMap.set(dt.TypeName.trim().toUpperCase(), dt.DocumentTypeId);
    }
    const defaultDocTypeId = docTypes[0].DocumentTypeId;

    const schoolCodeMap = new Map(
      dbSchools
        .filter((s) => s.SchoolCode)
        .map((s) => [s.SchoolCode.trim().toUpperCase(), s.SchoolId])
    );

    const uploadDir = path.join(process.cwd(), "public", "uploads", "documents");
    let startDocNumber = await getStartingDocumentNumber();
    const skippedRecords = [];
    const preparedDocs = [];
    const writtenFilePaths = [];
    let matchedPdfCount = 0;

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const rowIndex = i + 2;

      const hasAnyValue = Object.values(row || {}).some(
        (v) => String(v ?? "").trim() !== ""
      );
      if (!hasAnyValue) {
        continue;
      }

      const title = (
        row["Tiêu đề (*)"] ||
        row["Tiêu đề"] ||
        row["Title"] ||
        row["Tên sách"] ||
        ""
      )
        .toString()
        .trim();

      if (!title) {
        skippedRecords.push(`Dòng ${rowIndex}: Thiếu Tiêu đề học liệu.`);
        continue;
      }

      const description = (row["Mô tả"] || row["Description"] || "").toString().trim();
      const rawType = (
        row["Loại tài liệu (TypeCode)"] ||
        row["Loại tài liệu"] ||
        row["DocumentType"] ||
        row["TypeCode"] ||
        ""
      )
        .toString()
        .trim()
        .toUpperCase();

      const publisher = (row["Nhà xuất bản"] || row["Publisher"] || "").toString().trim();
      const rawYear = row["Năm xuất bản"] || row["PublicationYear"] || "";
      const parsedYear = rawYear ? parseInt(rawYear.toString(), 10) : null;
      const isbn = (row["ISBN"] || "").toString().trim();
      const languageCode = (row["Ngôn ngữ (vi/en)"] || row["LanguageCode"] || "vi")
        .toString()
        .trim()
        .toLowerCase() || "vi";

      const rawVisibility = (
        row["Phạm vi (SCHOOL / PUBLIC)"] ||
        row["Phạm vi"] ||
        row["Visibility"] ||
        "SCHOOL"
      )
        .toString()
        .trim()
        .toUpperCase();
      const visibility = rawVisibility === "PUBLIC" ? "PUBLIC" : "SCHOOL";

      const rowSchoolCode = (
        row["Mã trường (SchoolCode - tùy chọn cho Super Admin)"] ||
        row["Mã trường"] ||
        row["SchoolCode"] ||
        ""
      )
        .toString()
        .trim()
        .toUpperCase();

      let resolvedSchoolId = null;
      if (isSuperAdmin && rowSchoolCode) {
        resolvedSchoolId = schoolCodeMap.get(rowSchoolCode) || null;
        if (!resolvedSchoolId) {
          skippedRecords.push(`Dòng ${rowIndex}: Không tìm thấy trường có mã "${rowSchoolCode}".`);
          continue;
        }
      } else if (fallbackSchoolId) {
        resolvedSchoolId = BigInt(fallbackSchoolId);
      } else {
        skippedRecords.push(`Dòng ${rowIndex}: Thiếu Mã trường cho tài liệu "${title}".`);
        continue;
      }

      const documentTypeId = (rawType && docTypeMap.get(rawType)) || defaultDocTypeId;
      const docCode = `DO${String(startDocNumber++).padStart(6, "0")}`;

      const pdfFileName = (
        row["Tên file PDF đính kèm (tùy chọn)"] ||
        row["FileName"] ||
        row["Tên file"] ||
        ""
      )
        .toString()
        .trim();

      const rowModeration = moderateDocumentInput({
        title,
        description,
        publisher,
        fileName: pdfFileName,
      });
      if (!rowModeration.allowed) {
        skippedRecords.push(`Dòng ${rowIndex}: Vi phạm kiểm duyệt - ${rowModeration.reason}`);
        continue;
      }

      let fileRecordData = null;

      if (pdfFileName) {
        const normPdfKey = pdfFileName.normalize("NFC").trim().toLowerCase();
        const matchedPdf =
          pdfMap.get(normPdfKey) || pdfMap.get(normPdfKey.replace(/\.pdf$/i, ""));
        if (matchedPdf) {
          const pdfBuffer = Buffer.from(await matchedPdf.arrayBuffer());

          try {
            const { text } = await extractTextFromPDF(pdfBuffer);
            const pdfModeration = moderateDocumentInput({ extractedText: text });
            if (!pdfModeration.allowed) {
              skippedRecords.push(`Dòng ${rowIndex}: Vi phạm kiểm duyệt nội dung PDF - ${pdfModeration.reason}`);
              continue;
            }
          } catch {
            skippedRecords.push(`Dòng ${rowIndex}: File PDF "${pdfFileName}" không hợp lệ hoặc bị hỏng.`);
            continue;
          }

          matchedPdfCount++;
          const safeOriginalName = matchedPdf.name.replace(/[^a-zA-Z0-9.-]/g, "_");
          const savedFileName = `${docCode}_${Date.now()}_${safeOriginalName}`;
          const savedFilePath = path.join(uploadDir, savedFileName);
          try {
            if (!fs.existsSync(uploadDir)) {
              fs.mkdirSync(uploadDir, { recursive: true });
            }
            fs.writeFileSync(savedFilePath, pdfBuffer);
            writtenFilePaths.push(savedFilePath);
          } catch (fsErr) {
            console.warn("Bỏ qua ghi file cục bộ khi import (read-only fs):", fsErr.message);
          }

          const checksum = crypto.createHash("md5").update(pdfBuffer).digest("hex");
          fileRecordData = {
            FileName: matchedPdf.name,
            StorageKey: `/uploads/documents/${savedFileName}`,
            FileExtension: path.extname(matchedPdf.name).replace(".", "").toLowerCase() || "pdf",
            MimeType: matchedPdf.type || "application/pdf",
            FileSizeBytes: BigInt(matchedPdf.size),
            Checksum: checksum,
            FileData: pdfBuffer,
            UploadedBy: userId,
            IsActive: true,
          };
        } else if (pdfMap.size > 0) {
          skippedRecords.push(
            `Dòng ${rowIndex} ("${title}"): Không tìm thấy file PDF "${pdfFileName}" trong danh sách đã chọn.`
          );
        }
      }

      preparedDocs.push({
        pdfFileName,
        docData: {
          DocumentCode: docCode,
          SchoolId: resolvedSchoolId,
          OwnerUserId: userId,
          Title: title,
          Description: description || null,
          DocumentTypeId: documentTypeId,
          Publisher: publisher || null,
          PublicationYear: Number.isFinite(parsedYear) ? parsedYear : null,
          ISBN: isbn || null,
          LanguageCode: languageCode,
          PageCount: null,
          Visibility: visibility,
          Status: "ACTIVE",
        },
        fileRecordData,
      });
    }

    if (preparedDocs.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Không có dòng học liệu hợp lệ nào để nhập.",
          errors: skippedRecords,
        },
        { status: 400 }
      );
    }

    const BATCH_SIZE = 25;
    const createdDocIds = [];
    const docIdHasFileMap = new Map();
    const createdDocsSummary = [];

    try {
      for (let i = 0; i < preparedDocs.length; i += BATCH_SIZE) {
        const batch = preparedDocs.slice(i, i + BATCH_SIZE);
        await prisma.$transaction(
          async (tx) => {
            const createdDocs = await tx.document.createManyAndReturn({
              data: batch.map((item) => item.docData),
              select: { DocumentId: true, DocumentCode: true },
            });

            const docIdByCode = new Map(
              createdDocs.map((d) => [d.DocumentCode, d.DocumentId])
            );

            const filesToInsert = [];
            const processingsToInsert = [];

            for (const item of batch) {
              const docId = docIdByCode.get(item.docData.DocumentCode);
              createdDocIds.push(docId);
              docIdHasFileMap.set(docId.toString(), Boolean(item.fileRecordData));
              createdDocsSummary.push({
                documentId: docId.toString(),
                documentCode: item.docData.DocumentCode,
                title: item.docData.Title,
                pdfFileName: item.pdfFileName || "",
              });

              if (item.fileRecordData) {
                filesToInsert.push({
                  ...item.fileRecordData,
                  DocumentId: docId,
                });
              }

              processingsToInsert.push({
                DocumentId: docId,
                Status: "PENDING",
                CurrentStep: "STEP_1_VALIDATE",
                RetryCount: 0,
              });
            }

            if (filesToInsert.length > 0) {
              await tx.documentFile.createMany({ data: filesToInsert });
            }

            await tx.documentProcessing.createMany({ data: processingsToInsert });
          },
          { maxWait: 10000, timeout: 60000 }
        );
      }
    } catch (txError) {
      for (const filePath of writtenFilePaths) {
        safeUnlink(filePath);
      }
      try {
        await rollbackDocuments(createdDocIds);
      } catch (rollbackErr) {
        console.error("Lỗi rollback khi insert batch thất bại:", rollbackErr);
      }
      throw txError;
    }

    // Xử lý đồng bộ toàn bộ hàng đợi trên Vercel Serverless để tránh mất tiến trình nền
    let queueResults = [];
    try {
      queueResults = await processDocumentsQueue(createdDocIds);
    } catch (queueError) {
      for (const filePath of writtenFilePaths) {
        safeUnlink(filePath);
      }
      try {
        await rollbackDocuments(createdDocIds);
      } catch (rollbackErr) {
        console.error("Lỗi rollback khi xử lý RAG batch thất bại:", rollbackErr);
      }
      throw queueError;
    }

    const failedItems = queueResults.filter((r) => !r.success);
    let successCount = preparedDocs.length;
    let successfulMatchedPdfCount = matchedPdfCount;

    if (failedItems.length > 0) {
      const failedIds = failedItems.map((f) => BigInt(f.documentId));
      const failedIdSet = new Set(failedItems.map((f) => String(f.documentId)));
      const failedFiles = await prisma.documentFile.findMany({
        where: { DocumentId: { in: failedIds } },
        select: { StorageKey: true },
      });
      for (const f of failedFiles) {
        const rel = String(f.StorageKey || "").replace(/^\/+/, "");
        if (rel) {
          safeUnlink(path.join(process.cwd(), "public", rel));
        }
      }
      await rollbackDocuments(failedIds);

      for (const f of failedItems) {
        skippedRecords.push(
          `Tài liệu ID ${f.documentId} xử lý lỗi và đã được gỡ khỏi thư viện: ${f.error}`
        );
      }

      successCount = Math.max(0, preparedDocs.length - failedItems.length);
      successfulMatchedPdfCount = 0;
      for (const [docIdStr, hasFile] of docIdHasFileMap.entries()) {
        if (hasFile && !failedIdSet.has(docIdStr)) {
          successfulMatchedPdfCount++;
        }
      }

      if (successCount === 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Tất cả học liệu đều gặp lỗi khi xử lý nên chưa được lưu vào thư viện.",
            errors: skippedRecords,
          },
          { status: 400 }
        );
      }
    }

    try {
      await notifyDocumentChange({
        action: "IMPORT",
        document: {
          Title: "Import Excel",
          SchoolId: preparedDocs[0]?.docData?.SchoolId || fallbackSchoolId,
          Visibility: preparedDocs.some((d) => d.docData.Visibility === "PUBLIC")
            ? "PUBLIC"
            : "SCHOOL",
        },
        performedBy: currentUser,
        details: `${successCount} học liệu mới`,
      });
    } catch (notifyErr) {
      console.warn("Lỗi gửi thông báo sau batch import:", notifyErr?.message);
    }

    return NextResponse.json({
      success: true,
      message: `Đã nhập và xử lý RAG hoàn tất ${successCount} học liệu${
        successfulMatchedPdfCount > 0 ? ` (kèm ${successfulMatchedPdfCount} file PDF)` : ""
      }!`,
      data: {
        totalRows: rawRows.length,
        importedCount: successCount,
        matchedPdfCount: successfulMatchedPdfCount,
        skippedCount: skippedRecords.length,
        processingMode: "INLINE",
        createdDocs: createdDocsSummary,
        errors: skippedRecords,
      },
    });
  } catch (error) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Yêu cầu đăng nhập." },
        { status: 401 }
      );
    }
    console.error("Lỗi nhập Excel học liệu:", error);
    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi máy chủ khi nhập học liệu hàng loạt." },
      { status: 500 }
    );
  }
}
