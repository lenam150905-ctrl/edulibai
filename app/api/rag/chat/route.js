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
import { filterChunksForRAG } from "@/lib/rag/rag-access";
import { generateRAGAnswer, isSmallTalk } from "@/lib/rag/llm-client";
import { generateQueryVectorForChunks } from "@/lib/rag/embedding-client";
import { moderateChatPrompt } from "@/lib/moderation/content-guard";

export async function POST(request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const { message, conversationId, topK = 3 } = body;

    const query = (message || "").trim();
    if (!query) {
      return NextResponse.json(
        { success: false, message: "Câu hỏi không được để trống." },
        { status: 400 }
      );
    }

    // Kiểm duyệt nguyên tắc cộng đồng trước khi truy xuất & gọi LLM
    const moderationResult = moderateChatPrompt(query);
    if (!moderationResult.allowed) {
      return NextResponse.json(
        {
          success: false,
          moderationBlocked: true,
          category: moderationResult.category,
          message: moderationResult.reason,
        },
        { status: 400 }
      );
    }

    const schoolFilter = buildDocumentAccessFilter(user);

    // 1. Quản lý Conversation & Kiểm tra bảo mật đa trường
    let activeConversation = null;
    const currentUserId = (user.userId || user.UserId || user.id)?.toString();
    const isSuperAdmin = user?.roles?.includes("SUPER_ADMIN") || user?.role === "SUPER_ADMIN";

    if (conversationId) {
      // Tìm phiên hội thoại được yêu cầu
      activeConversation = await prisma.conversation.findUnique({
        where: { ConversationId: BigInt(conversationId) },
      });

      // LỖI 1: Nếu truyền ID mà không tìm thấy trong database -> Báo lỗi 404
      if (!activeConversation) {
        return NextResponse.json(
          { 
            success: false, 
            message: `Không tìm thấy phiên hội thoại với mã: ${conversationId}` 
          },
          { status: 404 }
        );
      }

      // Kiểm tra quyền sở hữu (chỉ chủ sở hữu hoặc Super Admin mới được truy cập hội thoại)
      const isOwner = activeConversation.UserId.toString() === currentUserId;

      if (!isSuperAdmin && !isOwner) {
        return NextResponse.json(
          { 
            success: false, 
            message: "Cảnh báo bảo mật: Bạn không có quyền truy cập vào phiên hội thoại này." 
          },
          { status: 403 }
        );
      }
    } else {
      // Chỉ tạo mới phiên khi người dùng KHÔNG truyền conversationId
      if (!currentUserId) {
        return NextResponse.json(
          { success: false, message: "Không xác định được danh tính người dùng." },
          { status: 401 }
        );
      }

      const userSchool = user.schoolId || user.SchoolId;
      const targetSchoolId = userSchool
        ? BigInt(userSchool)
        : (await prisma.school.findFirst())?.SchoolId;

      activeConversation = await prisma.conversation.create({
        data: {
          UserId: BigInt(currentUserId),
          SchoolId: targetSchoolId,
          Title: query.length > 50 ? query.slice(0, 47) + "..." : query,
        },
      });
    }

    // 2. Lưu câu hỏi của người dùng vào bảng ConversationMessage
    await prisma.conversationMessage.create({
      data: {
        ConversationId: activeConversation.ConversationId,
        Role: "USER",
        Content: query,
      },
    });

    // 3. Quy trình Truy xuất tài liệu (Retrieval Pipeline)
    let selectedContextChunks = [];
    const isGreeting = isSmallTalk(query);

    // Chỉ thực hiện truy xuất tài liệu nếu không phải câu chào hỏi xã giao
    if (!isGreeting) {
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

      if (chunks.length > 0) {
        // 3.1. Chấm điểm BM25 (ưu tiên tiêu đề, mô tả & mã tài liệu để khớp tốt các câu hỏi theo tên sách/môn học)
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

        // 3.2. Chỉ tải VectorData cho tập ứng viên (top 60 BM25 + tối đa 5 chunk đại diện cho mỗi tài liệu) để vừa nhanh vừa không bỏ sót sách khác ngôn ngữ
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
                select: { ChunkId: true, ModelName: true, Dimension: true, VectorData: true },
              })
            : [];

        // Chấm điểm Vector (Cosine Similarity)
        const queryVec = await generateQueryVectorForChunks(query, chunks);
        const vectorScored = candidateEmbeddings
          .map((emb) => ({
            id: emb.ChunkId.toString(),
            similarity: cosineSimilarity(
              queryVec,
              bufferToFloatArray(emb.VectorData)
            ),
          }))
          .filter((item) => item.similarity > 0.1);
        vectorScored.sort((a, b) => b.similarity - a.similarity);

        // 3.3. Hợp nhất thứ hạng RRF + ưu tiên tài liệu có tiêu đề chứa cụm từ truy vấn
        const rrfRanked = calculateRRF(bm25Ranked, vectorScored, 60);
        const chunkMap = new Map(chunks.map((c) => [c.ChunkId.toString(), c]));
        const normQuery = query.toLowerCase().trim();
        if (normQuery.length >= 3) {
          for (const item of rrfRanked) {
            const orig = chunkMap.get(item.id);
            const normTitle = (orig?.Document?.Title || "").toLowerCase();
            if (normTitle.includes(normQuery)) {
              item.rrfScore += 0.03;
            }
          }
          rrfRanked.sort((a, b) => b.rrfScore - a.rrfScore);
        }

        // 3.4. Ghép lại dữ liệu đầy đủ cho từng chunk
        const candidateList = rrfRanked.map((item, idx) => {
          const original = chunkMap.get(item.id);
          return {
            rank: idx + 1,
            chunkId: original.ChunkId,
            documentId: original.DocumentId,
            documentTitle: original.Document.Title,
            documentCode: original.Document.DocumentCode,
            pageNumber: original.PageNumber,
            content: original.Content,
            score: item.rrfScore,
          };
        });

        // 3.5. Kiểm duyệt bản quyền cho RAG qua module 7.1
        const authorizedList = await filterChunksForRAG(candidateList, user);
        const effectiveTopK = Math.min(Math.max(Number(topK) || 5, 5), 8);
        selectedContextChunks = authorizedList.slice(0, effectiveTopK);
      }
    }

    // 4. Lấy ngữ cảnh lịch sử trò chuyện gần nhất & Sinh câu trả lời RAG thông minh
    const previousMessages = await prisma.conversationMessage.findMany({
      where: {
        ConversationId: activeConversation.ConversationId,
      },
      orderBy: { CreatedAt: "desc" },
      take: 6,
    });
    const history = previousMessages.reverse().map((m) => ({
      role: m.Role.toLowerCase() === "user" ? "user" : "assistant",
      content: m.Content,
    }));

    const answerText = await generateRAGAnswer(
      query,
      selectedContextChunks,
      history
    );

    // 5. Lưu câu trả lời của Trợ lý vào bảng ConversationMessage
    const assistantMessage = await prisma.conversationMessage.create({
      data: {
        ConversationId: activeConversation.ConversationId,
        Role: "ASSISTANT",
        Content: answerText,
      },
    });

    // 6. Ghi vết nguồn tham khảo vào bảng MessageSource (nếu có tài liệu trích xuất)
    if (selectedContextChunks.length > 0) {
      for (let i = 0; i < selectedContextChunks.length; i++) {
        const item = selectedContextChunks[i];
        await prisma.messageSource.create({
          data: {
            MessageId: assistantMessage.MessageId,
            ChunkId: item.chunkId,
            DocumentId: item.documentId,
            PageNumber: item.pageNumber,
            SourceRank: i + 1,
            Score: item.score,
            CitationText: item.content.slice(0, 300),
          },
        });
      }
    }

    // Định dạng danh sách nguồn tài liệu đồng bộ cho giao diện
    const formattedCitations = selectedContextChunks.map((c, idx) => ({
      sourceNumber: idx + 1,
      chunkId: c.chunkId.toString(),
      documentId: c.documentId.toString(),
      documentCode: c.documentCode,
      documentTitle: c.documentTitle,
      pageNumber: c.pageNumber,
      score: c.score,
      snippet: c.content,
    }));

    // 7. Trả về client (cả citations và sources để tương thích hoàn toàn giao diện)
    return NextResponse.json({
      success: true,
      conversationId: activeConversation.ConversationId.toString(),
      messageId: assistantMessage.MessageId.toString(),
      answer: answerText,
      citations: formattedCitations,
      sources: formattedCitations,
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

    console.error("Lỗi API RAG Chat:", error);

    return NextResponse.json(
      { success: false, message: "Đã xảy ra lỗi khi xử lý hội thoại RAG." },
      { status: 500 }
    );
  }
}