# EduLib AI

Thư viện số liên trường kết hợp trợ lý tra cứu học liệu theo kiến trúc **RAG (Retrieval-Augmented Generation)**.

## Tính năng chính

- Quản lý học liệu theo trường, phiên bản tài liệu, file, chunk và embedding.
- Phân quyền 3 vai trò: `SUPER_ADMIN`, `SCHOOL_ADMIN`, `STUDENT`.
- Kiểm soát truy cập qua `DocumentAccess`, `License` và yêu cầu mượn (`AccessRequest`).
- Tìm kiếm: BM25, vector, hybrid RRF, reranker và đánh giá offline trong `experiments/`.
- Trợ lý AI: trích xuất ngữ cảnh, trả lời có trích dẫn (`MessageSource`) và gợi ý sách.
- Giao diện theo vùng: `/admin`, `/school-admin`, `/student`, `/login`.

## Cấu trúc

```text
app/
├── api/            # Route handlers (auth, search, rag, admin, school-admin, student...)
├── admin/          # Giao diện quản trị hệ thống
├── school-admin/   # Giao diện quản trị trường
├── student/        # Giao diện sinh viên + AI assistant
└── login/
components/         # UI dùng chung
lib/
├── auth/           # JWT, requireAuth/role/permission, school filter
├── rag/            # LLM client, kiểm duyệt chunk cho RAG
├── search/         # BM25, cosine, RRF, reranker, evaluation
└── prisma.ts
prisma/schema.prisma
experiments/        # Benchmark tìm kiếm
proxy.js            # Next.js 16 Proxy (thay cho middleware)
```

## Cài đặt

```bash
npm install
cp .env.example .env
# Điền giá trị thật vào .env (đặc biệt là JWT secrets)
```

Biến môi trường bắt buộc:

| Biến | Mô tả |
|---|---|
| `DATABASE_URL` | Connection string của database |
| `JWT_ACCESS_SECRET` | Secret ký access token (15 phút) |
| `JWT_REFRESH_SECRET` | Secret ký refresh token (7 ngày) |

Biến tuỳ chọn: `LOCAL_LLM_BASE_URL`, `LOCAL_LLM_MODEL_NAME`, `GEMINI_API_KEY`, `OPENAI_API_KEY`.

> ⚠️ Không commit file `.env`. Ứng dụng sẽ fail-fast nếu thiếu JWT secret.

## Chạy dự án

```bash
npm run dev      # http://localhost:3000
npm run build
npm run start
npm run lint
npm test
```

## Database & Prisma

Dự án dùng **SQL Server** (`provider = "sqlserver"`). Dependency PostgreSQL đã được gỡ để tránh xung đột version.

```bash
npx prisma validate
npx prisma generate
npx prisma migrate deploy          # apply prisma/migrations lên DB
SEED_ADMIN_PASSWORD=... npx prisma db seed
```

## Luồng RAG

1. Lấy chunk thuộc phạm vi trường, trạng thái `ACTIVE`.
2. Chấm điểm BM25 + cosine similarity, hợp nhất bằng RRF (`k = 60`).
3. Lọc chunk theo visibility/license (`lib/rag/rag-access.js`).
4. Sinh câu trả lời: Gemini → OpenAI → Local LLM → smart fallback.
5. Lưu hội thoại và nguồn trích dẫn vào `ConversationMessage` / `MessageSource`.

> Lưu ý: vector truy vấn hiện là demo 4 chiều trong `getQueryVectorDemo()`. Cần thay bằng embedding thật cùng model/kích thước với `Embedding` trước khi dùng cho dữ liệu thật.

## Bảo mật

- Cookie JWT dùng `httpOnly`, `sameSite: lax`; `secure` bật ở production.
- Mọi API (trừ auth public) yêu cầu access token hợp lệ.
- Proxy kiểm tra role trước khi cho vào vùng UI tương ứng.
- Không log username hay trạng thái mật khẩu.

## Trạng thái known issues

- Migration khởi tạo đã được generate bằng `prisma migrate diff` (cần apply lên DB bằng `prisma migrate deploy`).
- Vector search dùng `lib/search/embedder.js`: tự dùng embedding thật khi có API key/model khớp, fallback demo 4 chiều cho dữ liệu seed.
- Benchmark mới chỉ chạy trên tập 3 query.
- Đã có unit test cơ bản cho BM25/RRF/metrics; cần bổ sung integration test.
- Các trang legacy vẫn fetch trong `useEffect`; rule ESLint tương ứng đang ở mức warning, sẽ migration dần sang Server Component.

---
*Tài liệu này thay thế phần README bị conflict merge trước đó.*
