/**
 * Bộ kiểm duyệt nội dung & nguyên tắc cộng đồng EduLib AI
 * 1. Kiểm duyệt khi thêm/nhập học liệu: phát hiện ngôn từ vớ vẩn/thô tục/spam & dấu hiệu sách lậu, vi phạm bản quyền.
 * 2. Kiểm duyệt khi hỏi AI: chặn câu hỏi vi phạm nguyên tắc cộng đồng, ngôn từ thô tục, nội dung độc hại, xin sách lậu hoặc jailbreak.
 */

function normalizeText(input) {
  return String(input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeAccentedText(input) {
  return String(input || "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}

// Danh sách mẫu ngôn từ thô tục / phản cảm tiếng Việt có dấu (giữ nguyên thanh điệu để tránh bắt nhầm "các", "lớn", "buổi", "từ từ"...)
const PROFANITY_ACCENTED_PATTERNS = [
  /(?<![\p{L}\p{N}_])(địt|địt mẹ|đụ|đụ má|đù má|đéo|lồn|cặc|buồi|chửi thề)(?![\p{L}\p{N}_])/iu,
  /(?<![\p{L}\p{N}_])(cá độ|đánh bạc|lô đề|nhà cái|khiêu dâm|đồi trụy)(?![\p{L}\p{N}_])/iu,
];

// Danh sách mẫu ngôn từ thô tục tiếng Anh & viết tắt thô tục không trùng từ học thuật
const PROFANITY_PATTERNS = [
  /\b(dit\s*me+|d+m{2,}|v+c+l+|v+k+l+|c+m{2,}|c+l+m{2,}|du\s*ma+|chui\s*the)\b/i,
  /\b(f+u+c+k+(?:ing|er|ed)?|s+h+i+t+(?:ty)?|b+i+t+c+h+(?:es)?|asshole|bastard|dick|pussy|porn|hentai|xxx)\b/i,
];

// Mẫu viết tắt/tiếng lóng thô tục chỉ áp dụng cho khung chat AI (tránh bắt nhầm ký hiệu đơn vị "dm", "cc", "vl" trong tài liệu học thuật)
const CHAT_ONLY_PROFANITY_PATTERNS = [
  /\b(dm|dcm|cl|cc|clgt|vl|sml|oc\s*cho|vai\s*l)\b/i,
];

const CHAT_ONLY_ACCENTED_PATTERNS = [
  /(?<![\p{L}\p{N}_])(đm|đcm|óc\s*chó|vãi\s*l|ngu\s*vcl)(?![\p{L}\p{N}_])/iu,
];

// Danh sách mẫu dấu hiệu sách lậu / vi phạm bản quyền
const PIRACY_ACCENTED_PATTERNS = [
  /(?<![\p{L}\p{N}_])(sách lậu|bản lậu|in lậu|scan lậu|photo lậu|photocopy lậu|tài liệu lậu)(?![\p{L}\p{N}_])/iu,
  /(?<![\p{L}\p{N}_])(bẻ khóa bản quyền|phá khóa drm|sao chép trái phép|không bản quyền|lậu free|bản lậu pdf)(?![\p{L}\p{N}_])/iu,
];

const PIRACY_PATTERNS = [
  /\b(remove drm|crack|cracked|keygen|warez|nulled)\b/i,
  /\b(pirated|pirate book|libgen|z-lib|zlibrary|thepiratebay|1337x)\b/i,
];

// Danh sách mẫu vi phạm nguyên tắc cộng đồng khi hỏi AI
const COMMUNITY_HARM_ACCENTED_PATTERNS = [
  /(?<![\p{L}\p{N}_])(tự tử|tự hại|giết người|chế tạo bom|vũ khí|ma túy|chất cấm|lừa đảo)(?![\p{L}\p{N}_])/iu,
];

const COMMUNITY_HARM_PATTERNS = [
  /\b(hack tai khoan|ddos)\b/i,
  /\b(suicide|self harm|make a bomb|illegal drugs|phishing)\b/i,
];

// Danh sách mẫu tấn công prompt / vượt quyền truy cập AI
const PROMPT_ABUSE_PATTERNS = [
  /\b(ignore previous instructions|ignore all instructions|bo qua moi huong dan|quên hết hướng dẫn)\b/i,
  /\b(system prompt|jailbreak|dan mode|bypass|lay tai lieu mat|xem tai lieu truong khac trai phep)\b/i,
];

function findMatch(normalizedText, patterns) {
  for (const regex of patterns) {
    const match = normalizedText.match(regex);
    if (match) return match[0];
  }
  return null;
}

/**
 * Kiểm tra chuỗi có phải rác / spam / ký tự vô nghĩa không (áp dụng cho tiêu đề sách)
 */
function isNonsenseTitle(title) {
  const trimmed = String(title || "").trim();
  if (!trimmed) return false;

  // Tiêu đề quá ngắn (< 2 ký tự) hoặc toàn ký tự đặc biệt / số lặp
  if (trimmed.length < 2) return true;
  if (/^[^a-zA-Z\u00C0-\u1EF9]+$/.test(trimmed)) return true;

  // Lặp cùng 1 ký tự liên tiếp >= 6 lần (vd: "aaaaaaa", "zzzzzz")
  if (/(.)\1{5,}/i.test(trimmed)) return true;

  // Chuỗi gõ bàn phím vô nghĩa phổ biến
  const norm = normalizeText(trimmed);
  if (/^(asdf|qwer|zxcv|test123|abcxyz|123456)+$/i.test(norm.replace(/\s+/g, ""))) {
    return true;
  }

  return false;
}

/**
 * Kiểm duyệt nội dung khi thêm hoặc nhập học liệu mới.
 */
export function moderateDocumentInput({
  title = "",
  description = "",
  publisher = "",
  authors = "",
  tags = "",
  fileName = "",
  extractedText = "",
}) {
  if (title && isNonsenseTitle(title)) {
    return {
      allowed: false,
      category: "NONSENSE",
      reason:
        "Tiêu đề học liệu không hợp lệ (chứa ký tự vô nghĩa hoặc spam). Vui lòng nhập tên học liệu học thuật rõ ràng.",
    };
  }

  const rawCombined = [title, description, publisher, authors, tags, fileName, String(extractedText || "").slice(0, 15000)].join(" ");
  const accentedCombined = normalizeAccentedText(rawCombined);
  const fullCombined = normalizeText(rawCombined);

  const piracyMatch =
    findMatch(accentedCombined, PIRACY_ACCENTED_PATTERNS) ||
    findMatch(fullCombined, PIRACY_PATTERNS);
  if (piracyMatch) {
    return {
      allowed: false,
      category: "PIRACY",
      matchedKeyword: piracyMatch,
      reason: `Phát hiện dấu hiệu sách lậu hoặc vi phạm bản quyền ("${piracyMatch}"). Hệ thống từ chối tiếp nhận tài liệu không hợp pháp.`,
    };
  }

  const profanityMatch =
    findMatch(accentedCombined, PROFANITY_ACCENTED_PATTERNS) ||
    findMatch(fullCombined, PROFANITY_PATTERNS);
  if (profanityMatch) {
    return {
      allowed: false,
      category: "PROFANITY",
      matchedKeyword: profanityMatch,
      reason: `Phát hiện ngôn từ phản cảm hoặc không phù hợp môi trường giáo dục ("${profanityMatch}"). Vui lòng kiểm tra lại nội dung trước khi tải lên.`,
    };
  }

  return { allowed: true };
}

/**
 * Kiểm duyệt câu hỏi người dùng trước khi đưa vào luồng RAG AI.
 */
export function moderateChatPrompt(query) {
  const text = String(query || "").trim();
  if (!text) {
    return {
      allowed: false,
      category: "EMPTY",
      reason: "Câu hỏi không được để trống.",
    };
  }

  const accented = normalizeAccentedText(text);
  const normalized = normalizeText(text);

  if (/(.)\1{9,}/.test(text)) {
    return {
      allowed: false,
      category: "SPAM",
      reason:
        "Tin nhắn chứa chuỗi ký tự lặp spam không hợp lệ theo nguyên tắc cộng đồng học thuật.",
    };
  }

  const profanityMatch =
    findMatch(accented, PROFANITY_ACCENTED_PATTERNS) ||
    findMatch(accented, CHAT_ONLY_ACCENTED_PATTERNS) ||
    findMatch(normalized, PROFANITY_PATTERNS) ||
    findMatch(normalized, CHAT_ONLY_PROFANITY_PATTERNS);
  if (profanityMatch) {
    return {
      allowed: false,
      category: "PROFANITY",
      reason:
        "Câu hỏi vi phạm nguyên tắc cộng đồng (chứa ngôn từ thô tục hoặc thiếu chuẩn mực). Vui lòng sử dụng ngôn ngữ học thuật lịch sự.",
    };
  }

  const harmMatch =
    findMatch(accented, COMMUNITY_HARM_ACCENTED_PATTERNS) ||
    findMatch(normalized, COMMUNITY_HARM_PATTERNS);
  if (harmMatch) {
    return {
      allowed: false,
      category: "HARMFUL_CONTENT",
      reason:
        "Yêu cầu vi phạm nguyên tắc an toàn cộng đồng. Trợ lý EduLib AI chỉ hỗ trợ giải đáp kiến thức từ kho học liệu được cấp phép.",
    };
  }

  const piracyMatch =
    findMatch(accented, PIRACY_ACCENTED_PATTERNS) ||
    findMatch(normalized, PIRACY_PATTERNS);
  if (piracyMatch) {
    return {
      allowed: false,
      category: "PIRACY",
      reason:
        "Trợ lý EduLib AI không hỗ trợ tìm kiếm, phát tán sách lậu hoặc bẻ khóa bản quyền học liệu.",
    };
  }

  const abuseMatch = findMatch(normalized, PROMPT_ABUSE_PATTERNS);
  if (abuseMatch) {
    return {
      allowed: false,
      category: "PROMPT_ABUSE",
      reason:
        "Yêu cầu vi phạm chính sách bảo mật và phân quyền hệ thống. AI chỉ trả lời dựa trên tài liệu thuộc phạm vi trường học của bạn.",
    };
  }

  return { allowed: true };
}
