import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { extractTextFromPDF, cleanExtractedText, chunkText } from "@/lib/rag/pdf-chunker";
import { generateEmbeddingsBatch } from "@/lib/rag/embedding-client";
import { floatArrayToBuffer } from "@/lib/search/vector-utils";

async function updateProcessingStep(processingId, stepId, status = "RUNNING", extra = {}) {
  return prisma.documentProcessing.update({
    where: { ProcessingId: processingId },
    data: {
      Status: status,
      CurrentStep: stepId,
      ...extra,
    },
  });
}

/**
 * Thực thi quy trình 7 bước xử lý học liệu thực tế:
 * 1. Validate file -> 2. Extract PDF -> 3. Clean text -> 4. Chunking
 * -> 5. Save DocumentChunk -> 6. Generate & Save Embeddings -> 7. Ready
 */
export async function processDocumentPipeline(documentId) {
  const docId = BigInt(documentId);
  const now = new Date();

  const document = await prisma.document.findUnique({
    where: { DocumentId: docId },
    include: {
      DocumentFile: {
        where: { IsActive: true },
        orderBy: { DocumentFileId: "desc" },
        take: 1,
      },
    },
  });

  if (!document) {
    throw new Error("DOCUMENT_NOT_FOUND");
  }

  const latest = await prisma.documentProcessing.findFirst({
    where: { DocumentId: docId },
    orderBy: { ProcessingId: "desc" },
  });

  const processing = latest
    ? await prisma.documentProcessing.update({
        where: { ProcessingId: latest.ProcessingId },
        data: {
          Status: "RUNNING",
          CurrentStep: "STEP_1_VALIDATE",
          ErrorMessage: null,
          StartedAt: now,
          CompletedAt: null,
          RetryCount: (latest.RetryCount || 0) + 1,
        },
      })
    : await prisma.documentProcessing.create({
        data: {
          DocumentId: docId,
          Status: "RUNNING",
          CurrentStep: "STEP_1_VALIDATE",
          StartedAt: now,
          RetryCount: 1,
        },
      });

  let currentStep = "STEP_1_VALIDATE";

  try {
    // STEP 1: Kiểm tra file đính kèm (nếu có)
    const activeFile = document.DocumentFile?.[0] || null;
    let fileBuffer = null;

    if (activeFile?.StorageKey) {
      const relativePath = activeFile.StorageKey.replace(/^\/+/, "");
      const fullPath = path.join(process.cwd(), "public", relativePath);
      if (fs.existsSync(fullPath)) {
        fileBuffer = fs.readFileSync(fullPath);
      } else if (activeFile.FileData) {
        fileBuffer = Buffer.from(activeFile.FileData);
      }
    } else if (activeFile?.FileData) {
      fileBuffer = Buffer.from(activeFile.FileData);
    }

    // STEP 2: Trích xuất nội dung
    currentStep = "STEP_2_EXTRACT";
    await updateProcessingStep(processing.ProcessingId, currentStep);

    let rawText = "";
    let numPages = document.PageCount || 1;

    if (fileBuffer && activeFile?.FileExtension?.toLowerCase() === "pdf") {
      const extracted = await extractTextFromPDF(fileBuffer);
      rawText = extracted.text || "";
      numPages = extracted.numPages || numPages;
      if (extracted.numPages && extracted.numPages !== document.PageCount) {
        await prisma.document.update({
          where: { DocumentId: docId },
          data: { PageCount: extracted.numPages },
        });
      }
    } else {
      rawText = `${document.Title}.${document.Description ? `\n\n${document.Description}` : ""}`;
    }

    // STEP 3: Làm sạch văn bản
    currentStep = "STEP_3_CLEAN";
    await updateProcessingStep(processing.ProcessingId, currentStep);
    const cleaned = cleanExtractedText(String(rawText || "").replace(/\u0000/g, ""));

    // STEP 4: Chia đoạn (Chunking)
    currentStep = "STEP_4_CHUNK";
    await updateProcessingStep(processing.ProcessingId, currentStep);
    let generatedChunks = chunkText(cleaned, 1000, 150);

    if (generatedChunks.length === 0) {
      generatedChunks = [
        {
          chunkIndex: 0,
          content: `${document.Title}.${document.Description ? ` ${document.Description}` : ""}`,
          tokenCount: Math.max(10, Math.ceil((document.Title.length + (document.Description?.length || 0)) / 4)),
        },
      ];
    }

    // STEP 5: Lưu DocumentChunk vào CSDL
    currentStep = "STEP_5_SAVE";
    await updateProcessingStep(processing.ProcessingId, currentStep);

    const savedChunks = await prisma.$transaction(async (tx) => {
      await tx.messageSource.deleteMany({ where: { DocumentId: docId } });
      await tx.documentChunk.deleteMany({ where: { DocumentId: docId } });
      return tx.documentChunk.createManyAndReturn({
        data: generatedChunks.map((c) => ({
          DocumentId: docId,
          ChunkIndex: c.chunkIndex,
          Content: c.content,
          TokenCount: c.tokenCount,
          PageNumber: Math.min(Math.floor(c.chunkIndex / 2) + 1, numPages || 1),
        })),
        select: { ChunkId: true, Content: true },
      });
    });

    // STEP 6: Sinh & lưu Embedding cho từng chunk
    currentStep = "STEP_6_TRACK";
    await updateProcessingStep(processing.ProcessingId, currentStep);

    const embeddings = await generateEmbeddingsBatch(
      savedChunks.map((c) => c.Content),
      5
    );

    await prisma.embedding.createMany({
      data: savedChunks.map((chunk, idx) => ({
        ChunkId: chunk.ChunkId,
        ModelName: embeddings[idx].modelName,
        Dimension: embeddings[idx].dimension,
        VectorData: floatArrayToBuffer(embeddings[idx].vector),
      })),
    });

    // STEP 7: Hoàn tất
    currentStep = "STEP_7_READY";
    const completed = await updateProcessingStep(
      processing.ProcessingId,
      currentStep,
      "COMPLETED",
      { CompletedAt: new Date(), ErrorMessage: null }
    );

    return {
      documentId: docId.toString(),
      status: completed.Status,
      currentStep: completed.CurrentStep,
      chunkCount: savedChunks.length,
      retryCount: completed.RetryCount,
      completedAt: completed.CompletedAt?.toISOString() || null,
    };
  } catch (error) {
    await prisma.documentProcessing.update({
      where: { ProcessingId: processing.ProcessingId },
      data: {
        Status: "FAILED",
        CurrentStep: currentStep,
        ErrorMessage: error.message || "Lỗi không xác định khi xử lý tài liệu.",
      },
    });
    throw error;
  }
}

/**
 * Xử lý tuần tự một danh sách tài liệu trong nền (dùng cho batch import số lượng lớn)
 */
export async function processDocumentsQueue(documentIds) {
  const results = [];
  for (const id of documentIds) {
    try {
      const res = await processDocumentPipeline(id);
      results.push({ documentId: id.toString(), success: true, ...res });
    } catch (err) {
      results.push({ documentId: id.toString(), success: false, error: err.message });
    }
  }
  return results;
}
