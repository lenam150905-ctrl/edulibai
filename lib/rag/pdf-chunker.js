import pdf from "pdf-parse/lib/pdf-parse.js";

/**
 * 1. Trích xuất văn bản thô và số trang từ file buffer PDF (ổn định không cần worker)
 */
export async function extractTextFromPDF(buffer) {
  try {
    const data = await pdf(buffer);
    return {
      text: data.text || "",
      numPages: data.numpages || 1,
      info: data.info || {},
    };
  } catch (error) {
    console.error("Lỗi khi đọc file PDF:", error);
    throw new Error("Không thể trích xuất nội dung từ file PDF.");
  }
}

/**
 * 2. Làm sạch văn bản (Khử nhiễu, chuẩn hóa khoảng trắng)
 */
export function cleanExtractedText(text) {
  if (!text) return "";
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ \t]+/g, " ") // Gộp nhiều dấu cách thành 1
    .replace(/\n\s*\n/g, "\n\n") // Giữ ngắt đoạn hợp lý
    .trim();
}

/**
 * 3. Thuật toán chia đoạn (Chunking) thông minh
 * @param {string} text Toàn bộ văn bản đã làm sạch
 * @param {number} chunkSize Kích thước mục tiêu mỗi đoạn (800 - 1200 ký tự ~ 200-300 từ)
 * @param {number} overlap Độ gối đầu giữa 2 đoạn liên tiếp (khoảng 150 ký tự ~ 15%)
 */
export function chunkText(text, chunkSize = 1000, overlap = 150) {
  if (!text || !text.trim()) return [];

  const paragraphs = text.split("\n\n");
  const chunks = [];
  let currentChunk = "";
  let chunkIndex = 0;

  for (const para of paragraphs) {
    const cleanPara = para.trim();
    if (!cleanPara) continue;

    // Nếu đoạn hiện tại cộng thêm đoạn mới vẫn vừa trong chunkSize
    if ((currentChunk + " " + cleanPara).length <= chunkSize) {
      currentChunk = currentChunk ? currentChunk + "\n\n" + cleanPara : cleanPara;
    } else {
      // Đã đủ độ dài 1 chunk -> lưu lại
      if (currentChunk) {
        chunks.push({
          chunkIndex,
          content: currentChunk.trim(),
          tokenCount: Math.ceil(currentChunk.length / 4), // Ước lượng 4 ký tự ~ 1 token
        });
        chunkIndex++;

        // Tạo đoạn gối đầu (overlap) bắt đầu từ ranh giới từ để không cắt ngang chữ
        const rawOverlap = currentChunk.slice(-overlap);
        const firstSpace = rawOverlap.search(/\s/);
        const overlapText =
          firstSpace > 0 ? rawOverlap.slice(firstSpace + 1).trimStart() : rawOverlap;

        if (cleanPara.length <= chunkSize) {
          const combined = overlapText ? overlapText + "\n\n" + cleanPara : cleanPara;
          currentChunk = combined.length <= chunkSize ? combined : cleanPara;
          continue;
        }
        currentChunk = "";
      }

      // Trường hợp đoạn văn bản quá dài vượt quá chunkSize -> cắt cưỡng bức
      let start = 0;
      const step = Math.max(1, chunkSize - overlap);
      while (start < cleanPara.length) {
        const part = cleanPara.slice(start, start + chunkSize).trim();
        if (part) {
          chunks.push({
            chunkIndex,
            content: part,
            tokenCount: Math.ceil(part.length / 4),
          });
          chunkIndex++;
        }
        start += step;
      }
      currentChunk = "";
    }
  }

  // Đẩy chunk cuối cùng còn lại vào danh sách
  if (currentChunk.trim()) {
    chunks.push({
      chunkIndex,
      content: currentChunk.trim(),
      tokenCount: Math.ceil(currentChunk.length / 4),
    });
  }

  return chunks;
}
