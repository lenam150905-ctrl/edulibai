import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { buildDocumentAccessFilter } from "@/lib/auth/school-access";
import {
  bufferToFloatArray,
  cosineSimilarity,
  calculateBM25,
  calculateRRF,
} from "@/lib/search/vector-utils";
import { generateQueryVectorForChunks } from "@/lib/rag/embedding-client";

export async function GET(request) {
  try {
    const user = await requireAuth();

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();
    const mode = (searchParams.get("mode") || "hybrid").toLowerCase();
    const topK = Math.min(
      20,
      Math.max(1, Number.parseInt(searchParams.get("topK") || "5", 10) || 5)
    );

    if (!query) {
      return NextResponse.json({
        success: true,
        query: "",
        topK,
        data: [],
      });
    }

    const schoolFilter = buildDocumentAccessFilter(user);

    // 1. Truy vấn các chunk hợp lệ theo phạm vi trường và trạng thái ACTIVE
    const chunks = await prisma.documentChunk.findMany({
      where: {
        Document: {
          ...schoolFilter,
          Status: "ACTIVE",
        },
      },
      select: {
        ChunkId: true,
        DocumentId: true,
        ChunkIndex: true,
        PageNumber: true,
        Content: true,
        Document: {
          select: {
            Title: true,
            DocumentCode: true,
            Description: true,
          },
        },
        Embedding: {
          select: {
            ModelName: true,
            Dimension: true,
          },
          take: 1,
        },
      },
      orderBy: { ChunkId: "desc" },
    });

    if (chunks.length === 0) {
      return NextResponse.json({
        success: true,
        query,
        topK,
        data: [],
      });
    }

    // 2. Chấm điểm & Xếp hạng BM25 (ưu tiên tiêu đề, mô tả & mã tài liệu)
    const bm25Docs = chunks.map((c) => {
      const title = c.Document.Title || "";
      const desc = c.Document.Description || "";
      const code = c.Document.DocumentCode || "";
      return {
        id: c.ChunkId.toString(),
        text: `${title} ${title} ${desc} ${code} ${c.Content || ""}`.trim(),
      };
    });
    const bm25Ranked = calculateBM25(query, bm25Docs);

    // 3. Chấm điểm & Xếp hạng Vector Search (chỉ tải VectorData cho tập ứng viên để tránh lag DB)
    let vectorScored = [];
    if (mode !== "bm25") {
      const candidateSet = new Set(bm25Ranked.slice(0, 60).map((item) => item.id));
      const perDocCount = new Map();
      const sortedAsc = [...chunks].sort((a, b) => Number(a.ChunkId - b.ChunkId));
      for (const c of sortedAsc) {
        if (candidateSet.size >= 150) break;
        if (!c.Embedding || c.Embedding.length === 0) continue;
        const docKey = c.DocumentId.toString();
        const count = perDocCount.get(docKey) || 0;
        if (count < 5) {
          candidateSet.add(c.ChunkId.toString());
          perDocCount.set(docKey, count + 1);
        }
      }
      const candidateIds = Array.from(candidateSet).map((id) => BigInt(id));
      const candidateEmbeddings =
        candidateIds.length > 0
          ? await prisma.embedding.findMany({
              where: { ChunkId: { in: candidateIds } },
              select: { ChunkId: true, VectorData: true },
            })
          : [];

      const queryVector = await generateQueryVectorForChunks(query, chunks);
      vectorScored = candidateEmbeddings
        .map((emb) => {
          const chunkVector = bufferToFloatArray(emb.VectorData);
          return {
            id: emb.ChunkId.toString(),
            similarity: cosineSimilarity(queryVector, chunkVector),
          };
        })
        .filter((item) => item.similarity > 0.1);
      vectorScored.sort((a, b) => b.similarity - a.similarity);
    }

    // 4. Chọn kết quả theo thuật toán yêu cầu
    const chunkMap = new Map(chunks.map((c) => [c.ChunkId.toString(), c]));
    let finalData = [];

    if (mode === "bm25") {
      finalData = bm25Ranked.slice(0, topK).map((item, idx) => {
        const originalChunk = chunkMap.get(item.id);
        return {
          rank: idx + 1,
          chunkId: item.id,
          documentId: originalChunk.DocumentId.toString(),
          documentCode: originalChunk.Document.DocumentCode,
          title: originalChunk.Document.Title,
          documentTitle: originalChunk.Document.Title,
          pageNumber: originalChunk.PageNumber,
          chunkIndex: originalChunk.ChunkIndex,
          content: originalChunk.Content,
          score: Number((item.score || 0).toFixed(4)),
          bm25Rank: idx + 1,
        };
      });
    } else if (mode === "vector") {
      finalData = vectorScored.slice(0, topK).map((item, idx) => {
        const originalChunk = chunkMap.get(item.id);
        return {
          rank: idx + 1,
          chunkId: item.id,
          documentId: originalChunk.DocumentId.toString(),
          documentCode: originalChunk.Document.DocumentCode,
          title: originalChunk.Document.Title,
          documentTitle: originalChunk.Document.Title,
          pageNumber: originalChunk.PageNumber,
          chunkIndex: originalChunk.ChunkIndex,
          content: originalChunk.Content,
          score: Number((item.similarity || 0).toFixed(4)),
          vectorRank: idx + 1,
        };
      });
    } else {
      // Hợp nhất thứ hạng bằng RRF (k = 60) + ưu tiên tài liệu có tiêu đề khớp cụm từ truy vấn
      const rrfResults = calculateRRF(bm25Ranked, vectorScored, 60);
      const normQuery = query.toLowerCase().trim();
      if (normQuery.length >= 3) {
        for (const item of rrfResults) {
          const orig = chunkMap.get(item.id);
          const normTitle = (orig?.Document?.Title || "").toLowerCase();
          if (normTitle.includes(normQuery)) {
            item.rrfScore += 0.03;
          }
        }
        rrfResults.sort((a, b) => b.rrfScore - a.rrfScore);
      }
      finalData = rrfResults.slice(0, topK).map((item, idx) => {
        const originalChunk = chunkMap.get(item.id);
        return {
          rank: idx + 1,
          chunkId: item.id,
          documentId: originalChunk.DocumentId.toString(),
          documentCode: originalChunk.Document.DocumentCode,
          title: originalChunk.Document.Title,
          documentTitle: originalChunk.Document.Title,
          pageNumber: originalChunk.PageNumber,
          chunkIndex: originalChunk.ChunkIndex,
          content: originalChunk.Content,
          score: Number((item.rrfScore || 0).toFixed(4)),
          rrfScore: item.rrfScore,
          bm25Rank: item.bm25Rank,
          vectorRank: item.vectorRank,
        };
      });
    }

    return NextResponse.json({
      success: true,
      query,
      topK,
      fusionMethod: "Reciprocal Rank Fusion (RRF, k=60)",
      totalCandidates: chunks.length,
      data: finalData,
    });
  } catch (error) {
    if (
      error.message === "UNAUTHORIZED" ||
      error.message === "SCHOOL_REQUIRED"
    ) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền truy cập." },
        { status: 401 }
      );
    }

    console.error("Hybrid Search Error:", error);

    return NextResponse.json(
      { success: false, message: "Lỗi trong quá trình tìm kiếm Hybrid." },
      { status: 500 }
    );
  }
}