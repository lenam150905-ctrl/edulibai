import OpenAI from "openai";

const DEFAULT_HASH_DIM = 64;

function withTimeout(promise, ms, label = "Timeout") {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * Vector deterministic fallback (64 chiều) khi chưa cấu hình API key Embedding
 * Giúp hệ thống vẫn tính được độ tương đồng ngữ nghĩa cơ bản mà không lỗi.
 */
export function generateLocalHashEmbedding(text, dimension = DEFAULT_HASH_DIM) {
  const vec = new Float32Array(dimension);
  const normalized = (text || "")
    .toLowerCase()
    .replace(/[^\w\s\u00C0-\u1EF9]/g, " ")
    .trim();

  if (!normalized) return Array.from(vec);

  const tokens = normalized.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dimension;
    vec[idx] += 1;
  }

  let norm = 0;
  for (let i = 0; i < dimension; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dimension; i++) vec[i] /= norm;
  }

  return Array.from(vec);
}

/**
 * Vector demo 4 chiều (giữ tương thích với dữ liệu seed cũ 4 chiều)
 */
export function getQueryVectorDemo(query) {
  const q = (query || "").toLowerCase();
  if (q.includes("rag") || q.includes("retrieval") || q.includes("ngữ nghĩa")) {
    return [0.15, 0.92, 0.85, 0.1];
  }
  if (q.includes("cây") || q.includes("thuật toán") || q.includes("sắp xếp") || q.includes("dsa")) {
    return [0.95, 0.1, 0.05, 0.2];
  }
  if (q.includes("nơ-ron") || q.includes("học máy") || q.includes("ai")) {
    return [0.25, 0.88, 0.15, 0.3];
  }
  return [0.5, 0.5, 0.5, 0.5];
}

/**
 * Sinh Embedding thật cho 1 đoạn văn bản (ưu tiên Gemini -> OpenAI -> Local Hash Fallback)
 * @param {string} text
 * @returns {Promise<{ vector: number[], modelName: string, dimension: number }>}
 */
export async function generateEmbedding(text) {
  const input = (text || "").trim().slice(0, 8000);
  if (!input) {
    const vector = generateLocalHashEmbedding("");
    return { vector, modelName: "local-hash-64", dimension: vector.length };
  }

  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (geminiKey) {
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ vertexai: false, apiKey: geminiKey });
      const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
      const response = await withTimeout(
        ai.models.embedContent({
          model,
          contents: input,
        }),
        8000,
        "Gemini embedContent timeout"
      );
      const values = response?.embeddings?.[0]?.values;
      if (Array.isArray(values) && values.length > 0) {
        return { vector: values, modelName: model, dimension: values.length };
      }
    } catch (err) {
      console.warn("Gemini embedContent fallback:", err.message);
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const openai = new OpenAI({ apiKey: openaiKey, timeout: 8000 });
      const model = "text-embedding-3-small";
      const response = await openai.embeddings.create({
        model,
        input,
      });
      const values = response?.data?.[0]?.embedding;
      if (Array.isArray(values) && values.length > 0) {
        return { vector: values, modelName: model, dimension: values.length };
      }
    } catch (err) {
      console.warn("OpenAI embedding fallback:", err.message);
    }
  }

  const vector = generateLocalHashEmbedding(input);
  return { vector, modelName: "local-hash-64", dimension: vector.length };
}

/**
 * Sinh Embedding hàng loạt với giới hạn concurrency để không quá tải API
 * @param {string[]} texts
 * @param {number} concurrency
 */
export async function generateEmbeddingsBatch(texts, concurrency = 5) {
  const results = new Array(texts.length);
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  if (geminiKey && texts.length > 1) {
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ vertexai: false, apiKey: geminiKey });
      const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
      const BATCH_SIZE = 20;

      for (let i = 0; i < texts.length; i += BATCH_SIZE) {
        const slice = texts
          .slice(i, i + BATCH_SIZE)
          .map((t) => (t || "").trim().slice(0, 8000) || " ");
        const response = await ai.models.embedContent({
          model,
          contents: slice,
        });
        const embeddings = response?.embeddings || [];
        for (let j = 0; j < slice.length; j++) {
          const values = embeddings[j]?.values;
          if (Array.isArray(values) && values.length > 0) {
            results[i + j] = { vector: values, modelName: model, dimension: values.length };
          } else {
            const vec = generateLocalHashEmbedding(slice[j]);
            results[i + j] = { vector: vec, modelName: "local-hash-64", dimension: vec.length };
          }
        }
      }
      return results;
    } catch (err) {
      console.warn("Gemini batch embedContent fallback:", err.message);
    }
  }

  for (let i = 0; i < texts.length; i += concurrency) {
    const slice = texts.slice(i, i + concurrency);
    const batchResults = await Promise.all(slice.map((t) => generateEmbedding(t)));
    for (let j = 0; j < batchResults.length; j++) {
      results[i + j] = batchResults[j];
    }
  }
  return results;
}

/**
 * Sinh vector truy vấn thông minh: tự động khớp với model/chiều vector đang có trong tập chunks
 * (hỗ trợ cả embedding thật lẫn dữ liệu demo 4 chiều cũ).
 */
export async function generateQueryVectorForChunks(query, chunks) {
  let targetDim = DEFAULT_HASH_DIM;
  let hasRealEmbedding = false;

  for (const c of chunks || []) {
    const emb = c.Embedding?.[0];
    if (emb?.Dimension || emb?.VectorData) {
      const dim = emb.Dimension || Math.floor(emb.VectorData.byteLength / 4);
      if (dim === 4 && targetDim === DEFAULT_HASH_DIM && !hasRealEmbedding) {
        targetDim = 4;
      } else if (dim > 4) {
        const isReal = emb.ModelName !== "local-hash-64";
        if (isReal) {
          targetDim = dim;
          hasRealEmbedding = true;
          break;
        }
        if (!hasRealEmbedding) {
          targetDim = dim;
        }
      }
    }
  }

  if (targetDim === 4) {
    return getQueryVectorDemo(query);
  }

  if (hasRealEmbedding) {
    const res = await generateEmbedding(query);
    if (res.dimension === targetDim) {
      return res.vector;
    }
  }

  return generateLocalHashEmbedding(query, targetDim);
}
