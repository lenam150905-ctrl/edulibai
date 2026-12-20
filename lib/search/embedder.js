import OpenAI from "openai";

/**
 * Vector demo 4 chiều — chỉ dùng cho dữ liệu seed có ModelName "demo".
 * TODO: thay bằng embedding thật khi đã populate embedding bằng model production.
 */
export function getQueryVectorDemo(query) {
  const q = (query || "").toLowerCase();

  if (q.includes("rag") || q.includes("retrieval") || q.includes("ngữ nghĩa")) {
    return [0.15, 0.92, 0.85, 0.1];
  }
  if (
    q.includes("cây") ||
    q.includes("thuật toán") ||
    q.includes("sắp xếp") ||
    q.includes("dsa")
  ) {
    return [0.95, 0.1, 0.05, 0.2];
  }
  if (q.includes("nơ-ron") || q.includes("học máy") || q.includes("ai")) {
    return [0.25, 0.88, 0.15, 0.3];
  }

  return [0.5, 0.5, 0.5, 0.5];
}

function normalizeBaseURL(raw) {
  let base = (raw || "http://localhost:11434").trim();
  if (base.endsWith("/")) base = base.slice(0, -1);
  return base;
}

async function embedWithOllama(query, modelName) {
  const base = normalizeBaseURL(process.env.LOCAL_LLM_BASE_URL);
  const model = modelName || process.env.LOCAL_LLM_MODEL_NAME || "qwen2.5:7b";

  try {
    const response = await fetch(`${base}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: query }),
      signal: AbortSignal.timeout(4000),
    });

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.embeddings?.[0])) return data.embeddings[0];
    }
  } catch {
    // thử endpoint cũ bên dưới
  }

  try {
    const response = await fetch(`${base}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt: query }),
      signal: AbortSignal.timeout(4000),
    });

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.embedding)) return data.embedding;
    }
  } catch {
    // bỏ qua, trả null
  }

  return null;
}

/**
 * Tạo vector cho query.
 * Trả về null nếu không tạo được vector cùng model/kích thước với embedding đã lưu
 * -> caller sẽ bỏ qua nhánh vector thay vì throw do lệch dimension.
 */
export async function getQueryEmbedding(query, reference) {
  const dimension = reference?.Dimension;
  const modelName = reference?.ModelName || "";

  if (!dimension) return null;

  if (dimension === 4 || modelName.includes("demo")) {
    return getQueryVectorDemo(query);
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const model = modelName.startsWith("text-embedding")
        ? modelName
        : "text-embedding-3-small";

      const result = await client.embeddings.create({ model, input: query });
      const vector = result.data?.[0]?.embedding;

      if (Array.isArray(vector) && vector.length === dimension) {
        return vector;
      }
    } catch (error) {
      console.warn("OpenAI embedding skipped:", error.message);
    }
  }

  const localVector = await embedWithOllama(query, modelName);
  if (Array.isArray(localVector) && localVector.length === dimension) {
    return localVector;
  }

  return null;
}
