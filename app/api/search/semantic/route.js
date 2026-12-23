import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/require-auth";
import { buildDocumentAccessFilter } from "@/lib/auth/school-access";
import {
  bufferToFloatArray,
  cosineSimilarity,
  calculateBM25,
} from "@/lib/search/vector-utils";
import { generateQueryVectorForChunks } from "@/lib/rag/embedding-client";

export async function GET(request) {
  try {
    const user = await requireAuth();

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();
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

    // 1. Lấy danh sách chunk và embedding thuộc các tài liệu hợp lệ trong trường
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
            SchoolId: true,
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

    // 2. BM25 Baseline: Tính điểm từ khóa đối chứng (ưu tiên tiêu đề, mô tả & mã tài liệu)
    const bm25Docs = chunks.map((c) => {
      const title = c.Document.Title || "";
      const desc = c.Document.Description || "";
      const code = c.Document.DocumentCode || "";
      return {
        id: c.ChunkId.toString(),
        text: `${title} ${title} ${desc} ${code} ${c.Content || ""}`.trim(),
      };
    });
    const bm25Scores = calculateBM25(query, bm25Docs);
    const bm25ScoreMap = new Map(bm25Scores.map((item) => [item.id, Number(item.score.toFixed(4))]));

    // 3. Vector Search: Chỉ tải VectorData cho tập ứng viên (tối đa 60 top BM25 + 20 mới nhất có Embedding)
    const candidateSet = new Set(bm25Scores.slice(0, 60).map((item) => item.id));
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
    const chunkMap = new Map(chunks.map((c) => [c.ChunkId.toString(), c]));
    const queryVector = await generateQueryVectorForChunks(query, chunks);

    const scoredChunks = candidateEmbeddings
      .map((emb) => {
        const chunk = chunkMap.get(emb.ChunkId.toString());
        if (!chunk) return null;
        const chunkVector = bufferToFloatArray(emb.VectorData);
        const similarity = cosineSimilarity(queryVector, chunkVector);

        return {
          chunkId: chunk.ChunkId.toString(),
          documentId: chunk.DocumentId.toString(),
          documentCode: chunk.Document.DocumentCode,
          documentTitle: chunk.Document.Title,
          pageNumber: chunk.PageNumber,
          chunkIndex: chunk.ChunkIndex,
          content: chunk.Content,
          similarityScore: Number(similarity.toFixed(4)),
        };
      })
      .filter(Boolean);

    // Sắp xếp theo Cosine Similarity giảm dần
    scoredChunks.sort((a, b) => b.similarityScore - a.similarityScore);
    const topVectorResults = scoredChunks.slice(0, topK);

    // Gán thêm điểm BM25 vào kết quả trả về để tiện đối chiếu NCKH
    const finalData = topVectorResults.map((item) => ({
      ...item,
      bm25Score: bm25ScoreMap.get(item.chunkId) || 0,
    }));

    return NextResponse.json({
      success: true,
      query,
      topK,
      totalChunksSearched: chunks.length,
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

    console.error("Semantic search error:", error);

    return NextResponse.json(
      { success: false, message: "Lỗi trong quá trình tìm kiếm ngữ nghĩa." },
      { status: 500 }
    );
  }
}