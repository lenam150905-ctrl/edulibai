## 📌 MỤC LỤC

1. [Thông tin dự án](#1-thông-tin-dự-án)
2. [Mục tiêu và Phạm vi](#2-mục-tiêu-và-phạm-vi)
3. [Công nghệ sử dụng (Tech Stack)](#3-công-nghệ-sử-dụng-tech-stack)
4. [Kiến trúc tổng quan](#4-kiến-trúc-tổng-quan)
5. [Kiến trúc RAG (Retrieval-Augmented Generation)](#5-kiến-trúc-rag-retrieval-augmented-generation)
6. [Cấu trúc thư mục dự án](#6-cấu-trúc-thư-mục-dự-án)
7. [Luồng hoạt động chính](#7-luồng-hoạt-động-chính)
8. [Các vai trò người dùng](#8-các-vai-trò-người-dùng)
9. [Tính năng nổi bật](#9-tính-năng-nổi-bật)
10. [Yêu cầu hệ thống](#10-yêu-cầu-hệ-thống)

---

## 1. THÔNG TIN DỰ ÁN

### 1.1 Tên dự án
**EduLib AI** - Thư viện số liên trường kết hợp trợ lý tra cứu học liệu thông minh

### 1.2 Phiên bản
- **Version:** 0.1.0 (Development)
- **Status:** Private Project

### 1.3 Mô tả ngắn gọn
EduLib AI là một hệ thống thư viện số tiên tiến được thiết kế đặc biệt cho môi trường giáo dục liên trường, tích hợp công nghệ **RAG (Retrieval-Augmented Generation)** để cung cấp khả năng tra cứu và tư vấn học liệu thông minh như ChatGPT/Gemini nhưng dựa trên dữ liệu học thuật chính thống.

### 1.4 Đặc điểm độc đáo
- **Thư viện số đa trường:** Quản lý tài liệu riêng biệt cho từng trường, hỗ trợ chia sẻ liên trường
- **Trợ lý AI thông minh:** Sử dụng RAG để trả lời câu hỏi với trích dẫn nguồn minh bạch
- **Phân quyền linh hoạt:** 3 cấp độ vai trò với kiểm soát truy cập chi tiết
- **Tìm kiếm lai (Hybrid Search):** Kết hợp BM25, Vector Search và RRF để tối ưu độ chính xác
- **Multi-LLM Support:** Hỗ trợ Gemini, OpenAI và Local LLM với cơ chế fallback thông minh

---

## 2. MỤC TIÊU VÀ PHẠM VI

### 2.1 Mục tiêu chính

#### **Cho sinh viên:**
- ✅ Truy cập nhanh chóng vào kho học liệu số của trường
- ✅ Tìm kiếm tài liệu thông minh theo nhiều tiêu chí
- ✅ Nhận câu trả lời học thuật chính xác với trích dẫn nguồn
- ✅ Nhận gợi ý sách phù hợp dựa trên nhu cầu học tập
- ✅ Theo dõi lịch sử đọc, yêu thích và tải xuống

#### **Cho quản trị trường (School Admin):**
- ✅ Quản lý toàn bộ tài liệu của trường mình
- ✅ Phê duyệt yêu cầu chia sẻ tài liệu từ các trường khác
- ✅ Quản lý thành viên và phân quyền trong trường
- ✅ Giám sát hoạt động và thống kê sử dụng

#### **Cho quản trị hệ thống (Super Admin):**
- ✅ Quản lý toàn bộ hệ thống đa trường
- ✅ Cấu hình vai trò và quyền hạn
- ✅ Quản lý danh mục, thẻ, loại tài liệu, giấy phép
- ✅ Giám sát hiệu suất và xử lý sự cố

### 2.2 Phạm vi dự án

#### **Trong phạm vi (In Scope):**
- Quản lý tài liệu đa định dạng (PDF, XLSX, v.v.)
- Hệ thống phân quyền 3 cấp
- Tìm kiếm thông minh (BM25 + Vector + Hybrid)
- Trợ lý AI với RAG
- Quản lý phiên bản tài liệu
- Hệ thống yêu cầu chia sẻ liên trường
- Lịch sử đọc, yêu thích, tải xuống
- Thông báo và quản lý bộ sưu tập

#### **Ngoài phạm vi (Out of Scope - Tương lai):**
- Đọc tài liệu trực tiếp trên web (PDF viewer)
- Hệ thống bình luận và đánh giá
- Tích hợp thanh toán cho tài liệu trả phí
- Mobile app native (iOS/Android)
- Offline reading support
- Video streaming cho học liệu video

---

## 3. CÔNG NGHỆ SỬ DỤNG (TECH STACK)

### 3.1 Frontend Framework
| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| **Next.js** | 16.3.5 | Full-stack React framework với App Router |
| **React** | 19.2.8 | Library xây dựng UI |
| **React DOM** | 19.2.8 | Rendering engine |
| **TypeScript** | ^5 | Type safety và developer experience |
| **Tailwind CSS** | ^4.3.3 | Utility-first CSS framework |
| **Lucide React** | ^1.61.0 | Icon system hiện đại |

### 3.2 Backend & Database
| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| **Prisma ORM** | ^6.19.3 | Database ORM và schema management |
| **PostgreSQL** | - | Cơ sở dữ liệu quan hệ chính |
| **pg (node-postgres)** | ^8.23.0 | PostgreSQL client cho Node.js |

**Lưu ý:** Dự án ban đầu được thiết kế cho SQL Server nhưng đã migrate sang PostgreSQL để tương thích và mở rộng tốt hơn.

### 3.3 Authentication & Security
| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| **jose** | ^6.2.12 | JWT (JSON Web Token) cho authentication |
| **bcryptjs** | ^3.0.3 | Hash mật khẩu an toàn |
| **dotenv** | ^18.0.1 | Quản lý environment variables |

**Cơ chế bảo mật:**
- JWT với 2 loại token: Access Token (15 phút) và Refresh Token (7 ngày)
- Cookie httpOnly, sameSite: lax, secure (production)
- Password hashing với bcrypt (10 rounds)
- Proxy middleware kiểm tra role-based access

### 3.4 AI & Machine Learning
| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| **OpenAI SDK** | ^7.34.0 | Tích hợp GPT models và embeddings |
| **@google/genai** | ^2.30.0 | Tích hợp Google Gemini AI |
| **Custom Local LLM** | - | Hỗ trợ Ollama/local models qua OpenAI-compatible API |

**Chiến lược Multi-LLM:**
1. **Priority 1:** Gemini (nhanh, giá rẻ, tiếng Việt tốt)
2. **Priority 2:** OpenAI GPT-4o-mini (ổn định, chất lượng cao)
3. **Priority 3:** Local LLM via Ollama (offline, privacy, free)
4. **Fallback:** Smart fallback generator (không cần LLM)

### 3.5 Document Processing
| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| **pdf-parse** | ^1.1.1 | Trích xuất text từ PDF |
| **xlsx** | ^0.18.5 | Đọc và xử lý file Excel |

### 3.6 Development Tools
| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| **ESLint** | ^9 | Code linting |
| **eslint-config-next** | 16.3.5 | ESLint config cho Next.js |
| **PostCSS** | ^8.5.30 | CSS processing |
| **Autoprefixer** | ^10.6.1 | CSS vendor prefixes |
| **tsx** | ^4.23.15 | TypeScript execution engine |

---

## 4. KIẾN TRÚC TỔNG QUAN

### 4.1 Kiến trúc hệ thống (System Architecture)

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  Admin UI    │  │School-Admin  │  │  Student UI  │          │
│  │  Dashboard   │  │  Dashboard   │  │  + AI Chat   │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
                            ↕ HTTPS / JSON
┌─────────────────────────────────────────────────────────────────┐
│                    MIDDLEWARE LAYER (Proxy)                     │
│  • JWT Verification                                             │
│  • Role-based Routing                                           │
│  • Session Management                                           │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                   APPLICATION LAYER (Next.js)                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Auth API   │  │  Admin API   │  │  Student API │          │
│  │  /api/auth/* │  │ /api/admin/* │  │/api/student/*│          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  Search API  │  │   RAG API    │  │Document API  │          │
│  │ /api/search/*│  │  /api/rag/*  │  │/api/docs/*   │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                     BUSINESS LOGIC LAYER                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │Auth Module   │  │Search Engine │  │  RAG Engine  │          │
│  │  • JWT       │  │  • BM25      │  │• LLM Client  │          │
│  │  • Password  │  │  • Vector    │  │• Embedding   │          │
│  │  • Role      │  │  • Hybrid    │  │• Context     │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │Doc Processor │  │Access Control│  │Notification  │          │
│  │  • PDF Parse │  │• School-based│  │  • Events    │          │
│  │  • Chunking  │  │• License     │  │  • Alerts    │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                      DATA ACCESS LAYER                          │
│                    ┌──────────────┐                             │
│                    │  Prisma ORM  │                             │
│                    └──────────────┘                             │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                      DATABASE LAYER                             │
│           ┌────────────────────────────────┐                    │
│           │      PostgreSQL Database       │                    │
│           │  • 24 Tables / 450+ Columns    │                    │
│           │  • Full ACID Compliance        │                    │
│           │  • Foreign Key Constraints     │                    │
│           └────────────────────────────────┘                    │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                   EXTERNAL SERVICES LAYER                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │Gemini AI API │  │  OpenAI API  │  │ Local Ollama │          │
│  │(Text + Embed)│  │(GPT + Embed) │  │  (Optional)  │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Mô hình triển khai (Deployment Architecture)

```
┌───────────────────────────────────────────────────────────┐
│                     Production Environment                │
│                                                           │
│  ┌─────────────────────────────────────────────────────┐ │
│  │            Load Balancer / CDN (Optional)           │ │
│  └─────────────────────────────────────────────────────┘ │
│                            ↓                             │
│  ┌─────────────────────────────────────────────────────┐ │
│  │            Next.js Application Server               │ │
│  │  • Node.js Runtime                                  │ │
│  │  • Port: 3000 (default)                            │ │
│  │  • Process: PM2 / Docker                           │ │
│  └─────────────────────────────────────────────────────┘ │
│                            ↓                             │
│  ┌─────────────────────────────────────────────────────┐ │
│  │          PostgreSQL Database Server                 │ │
│  │  • Port: 5432                                      │ │
│  │  • SSL: Enabled                                    │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                           │
│  External APIs (Internet):                               │
│  • Gemini AI API (api.google.com)                       │
│  • OpenAI API (api.openai.com)                          │
│                                                           │
│  Optional Local Services:                                │
│  • Ollama LLM Server (localhost:11434)                  │
│  • Redis Cache (future optimization)                    │
└───────────────────────────────────────────────────────────┘
```

---

## 5. KIẾN TRÚC RAG (RETRIEVAL-AUGMENTED GENERATION)

### 5.1 Khái niệm RAG trong EduLib AI

**RAG (Retrieval-Augmented Generation)** là kiến trúc AI kết hợp giữa:
- **Retrieval:** Tìm kiếm thông tin có liên quan từ nguồn dữ liệu
- **Augmented:** Bổ sung context vào prompt cho LLM
- **Generation:** Sinh câu trả lời tự nhiên dựa trên context

**Lợi ích:**
- ✅ Câu trả lời dựa trên dữ liệu thực, không bịa đặt (hallucination-free)
- ✅ Trích dẫn nguồn minh bạch, dễ kiểm chứng
- ✅ Cập nhật kiến thức mới mà không cần train lại model
- ✅ Tiết kiệm chi phí so với fine-tuning

### 5.2 Pipeline RAG trong EduLib AI

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER QUERY (Câu hỏi người dùng)              │
│              "Giải thích thuật toán Quick Sort"                 │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 1: QUERY ANALYSIS                                          │
│  • Phát hiện small talk (chào hỏi) → trả lời trực tiếp         │
│  • Kiểm tra query hợp lệ                                        │
│  • Chuẩn hóa text                                               │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 2: RETRIEVAL - HYBRID SEARCH                               │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────────┐  │
│  │ BM25 Search    │  │ Vector Search  │  │ Reranker         │  │
│  │ (Keyword)      │  │ (Semantic)     │  │ (Cross-Encoder)  │  │
│  │ Top 20 chunks  │  │ Top 20 chunks  │  │ Top 5 final      │  │
│  └────────────────┘  └────────────────┘  └──────────────────┘  │
│           ↓                   ↓                   ↓             │
│           └───────────────────┴───────────────────┘             │
│                     RRF Fusion (k=60)                           │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 3: ACCESS CONTROL FILTER                                   │
│  • Lọc theo SchoolId của user                                   │
│  • Kiểm tra DocumentAccess / License                            │
│  • Lọc chunk có status = ACTIVE                                 │
│  • Kiểm tra visibility (PUBLIC / SCHOOL / PRIVATE)              │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 4: CONTEXT BUILDING                                        │
│  • Lấy 3-5 chunks có điểm số cao nhất                          │
│  • Bao gồm: Title, DocumentCode, PageNumber, Content           │
│  • Format thành <document_excerpt> XML                          │
│  • Escape ký tự đặc biệt để tránh injection                    │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 5: LLM GENERATION (Multi-Provider Strategy)                │
│  Priority 1: Gemini API (gemini-3.5-flash-lite)                │
│       ↓ (fail/timeout)                                          │
│  Priority 2: OpenAI API (gpt-4o-mini)                           │
│       ↓ (fail/timeout)                                          │
│  Priority 3: Local LLM via Ollama (qwen2.5:7b)                  │
│       ↓ (fail/timeout)                                          │
│  Fallback: Smart Fallback Generator (rule-based)                │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 6: RESPONSE FORMATTING                                     │
│  Cấu trúc 3 phần bắt buộc:                                      │
│  1. 💡 Giải đáp chi tiết                                        │
│  2. 📜 Trích dẫn từ các nguồn tài liệu                         │
│  3. 📚 Cuốn sách bạn nên tìm đọc trong thư viện               │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ STEP 7: SAVE TO DATABASE                                        │
│  • Lưu message vào ConversationMessage                          │
│  • Lưu sources vào MessageSource (ChunkId, Score, Rank)         │
│  • Update Conversation.UpdatedAt                                │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    RESPONSE TO USER                             │
│  Câu trả lời đầy đủ với trích dẫn và gợi ý sách               │
└─────────────────────────────────────────────────────────────────┘
```

### 5.3 Ví dụ cụ thể RAG Response

**Input:**
```
User: "Giải thích thuật toán Quick Sort"
```

**Output:**
```markdown
### 💡 1. Giải đáp chi tiết

Quick Sort là thuật toán sắp xếp hiệu quả dựa trên chiến lược "chia để trị" 
(divide and conquer). Thuật toán hoạt động bằng cách chọn một phần tử làm 
pivot (chốt), sau đó phân hoạch mảng thành hai phần: phần tử nhỏ hơn pivot 
bên trái và lớn hơn pivot bên phải. Quá trình này được thực hiện đệ quy 
cho đến khi mảng được sắp xếp hoàn toàn.

Độ phức tạp thời gian trung bình là O(n log n), tuy nhiên trong trường 
hợp xấu nhất có thể là O(n²) nếu pivot được chọn không tối ưu.

### 📜 2. Trích dẫn từ các nguồn tài liệu

- 📖 **Giáo trình Cấu trúc dữ liệu và Giải thuật** (Trang 145):
  *"Quick Sort sử dụng phương pháp chia để trị, chọn phần tử pivot và 
  phân hoạch mảng thành hai phần con để sắp xếp đệ quy"*

- 📖 **Nhập môn Lập trình C++** (Trang 203):
  *"Độ phức tạp trung bình của Quick Sort là O(n log n), hiệu quả hơn 
  nhiều so với Bubble Sort hay Selection Sort"*

### 📚 3. Cuốn sách bạn nên tìm đọc trong thư viện

- 📚 **Giáo trình Cấu trúc dữ liệu và Giải thuật** (Mã tài liệu: `DSA-2024-001`)
  👉 *Khuyến nghị:* Bạn có thể tìm đọc Chương 7 về "Thuật toán sắp xếp" 
  để hiểu chi tiết các ví dụ minh họa và bài tập thực hành.

- 📚 **Nhập môn Lập trình C++** (Mã tài liệu: `CPP-2023-015`)
  👉 *Khuyến nghị:* Phần 5.3 có code implementation đầy đủ của Quick Sort 
  bằng C++ kèm phân tích độ phức tạp.
```

---

## 6. CẤU TRÚC THƯ MỤC DỰ ÁN

### 6.1 Cấu trúc tổng quan

```
EduLibAI/
├── .agents/                    # Prisma Agent Skills (MCP)
│   └── skills/
│       ├── prisma-cli/
│       ├── prisma-client-api/
│       ├── prisma-compute/
│       ├── prisma-database-setup/
│       └── ...
├── app/                        # Next.js App Router (Main Application)
│   ├── admin/                  # Super Admin UI
│   ├── school-admin/           # School Admin UI
│   ├── student/                # Student UI + AI Assistant
│   ├── librarian/              # Librarian UI (future)
│   ├── login/                  # Login page
│   ├── api/                    # API Routes
│   │   ├── auth/               # Authentication endpoints
│   │   ├── admin/              # Admin endpoints
│   │   ├── school-admin/       # School admin endpoints
│   │   ├── student/            # Student endpoints
│   │   ├── documents/          # Document management
│   │   ├── search/             # Search endpoints
│   │   ├── rag/                # RAG / AI Assistant
│   │   ├── notifications/      # Notification system
│   │   └── tags/               # Tag management
│   ├── layout.tsx              # Root layout
│   ├── page.tsx                # Home redirect
│   └── globals.css             # Global styles
├── components/                 # Shared React Components
│   ├── ActivityHistoryPage.jsx
│   ├── DocumentAuthorsEditor.jsx
│   ├── EduLibLogo.jsx
│   ├── HeaderSearchBar.jsx
│   ├── ImportDocumentsModal.jsx
│   ├── NotificationDropdown.jsx
│   ├── Toast.jsx
│   ├── TokenAutoRefresher.jsx
│   └── ...
├── lib/                        # Business Logic Libraries
│   ├── auth/                   # Authentication & Authorization
│   │   ├── config.js           # JWT secret management
│   │   ├── token.js            # JWT generation & verification
│   │   ├── password.js         # Password hashing
│   │   ├── require-auth.js     # Auth middleware
│   │   ├── require-role.js     # Role-based middleware
│   │   ├── require-permission.js # Permission-based middleware
│   │   └── school-access.js    # School-level access control
│   ├── rag/                    # RAG Engine
│   │   ├── llm-client.js       # Multi-LLM client
│   │   ├── embedding-client.js # Embedding generation
│   │   ├── pdf-chunker.js      # PDF text chunking
│   │   ├── document-processor.js # Document processing pipeline
│   │   └── rag-access.js       # RAG access control
│   ├── search/                 # Search Engine
│   │   ├── embedder.js         # Query embedding
│   │   ├── vector-utils.js     # Vector operations (cosine)
│   │   ├── reranker.js         # Cross-encoder reranking
│   │   └── evaluation-metrics.js # P@K, R@K, MRR
│   ├── documents/              # Document utilities
│   ├── moderation/             # Content moderation
│   ├── notifications/          # Notification helpers
│   └── prisma.ts               # Prisma client singleton
├── prisma/                     # Database Schema & Migrations
│   ├── schema.prisma           # Database schema (24 models)
│   ├── migrations/             # Migration history
│   └── seed.js                 # Database seeding script
├── experiments/                # Search Benchmarking
│   ├── benchmark-*.json        # Benchmark results
│   └── benchmark-*.md          # Benchmark reports
├── scripts/                    # Utility scripts
├── tests/                      # Unit & Integration Tests
├── docs/                       # Documentation (THIS REPORT)
│   └── project-report/         # Comprehensive project report
├── public/                     # Static assets
├── proxy.js                    # Next.js 16 Proxy (Middleware)
├── package.json                # Dependencies & Scripts
├── tsconfig.json               # TypeScript configuration
├── next.config.ts              # Next.js configuration
├── .env.example                # Environment variables template
└── README.md                   # Project overview
```

### 6.2 Chi tiết thư mục quan trọng

#### **app/** - Application Layer
- Sử dụng Next.js 16 App Router
- Phân chia rõ ràng theo vai trò: admin, school-admin, student
- API routes tổ chức theo domain (auth, documents, search, rag)
- Server Components mặc định, Client Components khi cần

#### **lib/** - Business Logic Layer
- **auth/**: Xử lý JWT, password hashing, middleware phân quyền
- **rag/**: Core RAG engine với multi-LLM support
- **search/**: Hybrid search (BM25 + Vector + RRF + Reranker)
- **documents/**: Document processing, chunking, embedding

#### **prisma/** - Data Layer
- Schema định nghĩa 24 models với 450+ columns
- Migrations được quản lý bởi Prisma Migrate
- Seed script để populate dữ liệu demo

#### **components/** - UI Layer
- Shared components dùng chung giữa các vai trò
- Design system với Tailwind CSS
- Toast notifications, Modals, Search bars

---

## 7. LUỒNG HOẠT ĐỘNG CHÍNH

### 7.1 Luồng Authentication

```
┌─────────────┐
│   Browser   │
└─────────────┘
       │
       │ 1. POST /api/auth/login
       │    { username, password }
       ↓
┌─────────────────────────────────┐
│   Auth API Handler              │
│   • Validate credentials        │
│   • Hash comparison (bcrypt)    │
│   • Generate JWT tokens         │
└─────────────────────────────────┘
       │
       │ 2. Set cookies
       │    - access_token (15min)
       │    - refresh_token (7days)
       ↓
┌─────────────┐
│   Browser   │  Stored in httpOnly cookies
└─────────────┘
       │
       │ 3. Navigate to dashboard
       │    (based on role)
       ↓
┌─────────────────────────────────┐
│   Proxy Middleware              │
│   • Verify JWT signature        │
│   • Extract user payload        │
│   • Check role permissions      │
│   • Route to correct dashboard  │
└─────────────────────────────────┘
       │
       ↓
┌─────────────────────────────────┐
│   Dashboard UI                  │
│   - /admin (SUPER_ADMIN)        │
│   - /school-admin (SCHOOL_ADMIN)│
│   - /student (STUDENT)          │
└─────────────────────────────────┘
```

### 7.2 Luồng Document Upload & Processing

```
┌─────────────┐
│School Admin │
└─────────────┘
       │
       │ 1. Upload PDF file
       ↓
┌─────────────────────────────────┐
│ POST /api/school-admin/         │
│      documents/upload            │
└─────────────────────────────────┘
       │
       │ 2. Create Document record
       ↓
┌─────────────────────────────────┐
│   Database: Document            │
│   • Title, ISBN, metadata       │
│   • Status = PENDING            │
└─────────────────────────────────┘
       │
       │ 3. Create DocumentFile
       ↓
┌─────────────────────────────────┐
│   Database: DocumentFile        │
│   • StorageKey, MimeType        │
│   • FileSizeBytes, Checksum     │
└─────────────────────────────────┘
       │
       │ 4. Create DocumentVersion
       ↓
┌─────────────────────────────────┐
│   Database: DocumentVersion     │
│   • VersionNumber = 1           │
│   • IsCurrent = true            │
└─────────────────────────────────┘
       │
       │ 5. Trigger background processing
       ↓
┌─────────────────────────────────┐
│   Document Processor            │
│   • Extract text from PDF       │
│   • Split into chunks           │
│   • Generate embeddings         │
└─────────────────────────────────┘
       │
       │ 6. Save chunks
       ↓
┌─────────────────────────────────┐
│   Database: DocumentChunk       │
│   • Content, PageNumber         │
│   • ChunkIndex, TokenCount      │
└─────────────────────────────────┘
       │
       │ 7. Generate embeddings
       ↓
┌─────────────────────────────────┐
│   Database: Embedding           │
│   • VectorData (binary)         │
│   • ModelName, Dimension        │
└─────────────────────────────────┘
       │
       │ 8. Update status
       ↓
┌─────────────────────────────────┐
│   Document.Status = ACTIVE      │
│   DocumentProcessing.Status     │
│       = COMPLETED               │
└─────────────────────────────────┘
```

### 7.3 Luồng AI Assistant (RAG Query)

```
┌─────────────┐
│   Student   │
└─────────────┘
       │
       │ 1. Ask question
       │    "Quick Sort là gì?"
       ↓
┌─────────────────────────────────┐
│ POST /api/student/rag/query     │
│ { conversationId, query }       │
└─────────────────────────────────┘
       │
       │ 2. Hybrid Search
       ↓
┌─────────────────────────────────┐
│   Search Engine                 │
│   • BM25 scoring                │
│   • Vector similarity           │
│   • RRF fusion                  │
│   • Cross-encoder rerank        │
└─────────────────────────────────┘
       │
       │ 3. Access control filter
       ↓
┌─────────────────────────────────┐
│   RAG Access Control            │
│   • Filter by SchoolId          │
│   • Check DocumentAccess        │
│   • Check License permissions   │
└─────────────────────────────────┘
       │
       │ 4. Build context
       ↓
┌─────────────────────────────────┐
│   Context Builder               │
│   • Top 3-5 chunks              │
│   • Format as XML               │
│   • Escape special chars        │
└─────────────────────────────────┘
       │
       │ 5. Call LLM
       ↓
┌─────────────────────────────────┐
│   LLM Client (Multi-provider)   │
│   1. Try Gemini API             │
│   2. Try OpenAI API             │
│   3. Try Local LLM              │
│   4. Fallback generator         │
└─────────────────────────────────┘
       │
       │ 6. Save to database
       ↓
┌─────────────────────────────────┐
│   ConversationMessage           │
│   + MessageSource (citations)   │
└─────────────────────────────────┘
       │
       │ 7. Return response
       ↓
┌─────────────┐
│   Student   │  Display answer with citations
└─────────────┘
```

---

## 8. CÁC VAI TRÒ NGƯỜI DÙNG

### 8.1 SUPER_ADMIN (Quản trị hệ thống)

**Quyền hạn:**
- ✅ Quản lý toàn bộ hệ thống đa trường
- ✅ Tạo, sửa, xóa trường học (School)
- ✅ Quản lý người dùng toàn hệ thống
- ✅ Cấu hình vai trò (Role) và quyền (Permission)
- ✅ Quản lý danh mục, thẻ, loại tài liệu, giấy phép
- ✅ Xem tất cả tài liệu của tất cả trường
- ✅ Truy cập logs và monitoring
- ✅ Cấu hình hệ thống

**Dashboard:** `/admin`

**Chức năng chính:**
1. Quản lý trường học (Schools)
2. Quản lý người dùng (Users)
3. Quản lý vai trò & quyền (Roles & Permissions)
4. Quản lý danh mục (Categories)
5. Quản lý thẻ (Tags)
6. Quản lý loại tài liệu (Document Types)
7. Quản lý giấy phép (Licenses)
8. Thống kê tổng quan hệ thống

### 8.2 SCHOOL_ADMIN (Quản trị trường)

**Quyền hạn:**
- ✅ Quản lý tài liệu của trường mình
- ✅ Upload, sửa, xóa tài liệu
- ✅ Quản lý thành viên trong trường
- ✅ Phê duyệt yêu cầu chia sẻ tài liệu (AccessRequest)
- ✅ Cấp quyền truy cập tài liệu (DocumentAccess)
- ✅ Xem thống kê sử dụng của trường
- ✅ Quản lý bộ sưu tập (Collections)
- ✅ Quản lý tác giả (Authors)

**Dashboard:** `/school-admin`

**Chức năng chính:**
1. Quản lý tài liệu trường
2. Xử lý yêu cầu chia sẻ
3. Quản lý thành viên
4. Thống kê hoạt động
5. Import tài liệu hàng loạt

### 8.3 STUDENT (Sinh viên)

**Quyền hạn:**
- ✅ Tìm kiếm tài liệu trong phạm vi được phép
- ✅ Xem và tải xuống tài liệu (theo license)
- ✅ Yêu cầu chia sẻ tài liệu từ trường khác
- ✅ Sử dụng AI Assistant (RAG)
- ✅ Tạo và quản lý bộ sưu tập cá nhân
- ✅ Đánh dấu tài liệu yêu thích
- ✅ Xem lịch sử đọc, tải xuống

**Dashboard:** `/student`

**Chức năng chính:**
1. Tìm kiếm tài liệu
2. AI Assistant (Hỏi đáp)
3. Bộ sưu tập cá nhân
4. Tài liệu yêu thích
5. Lịch sử hoạt động
6. Thông báo

---

## 9. TÍNH NĂNG NỔI BẬT

### 9.1 Hệ thống phân quyền 3 cấp
- Role-based Access Control (RBAC)
- Permission-based granular control
- School-level data isolation

### 9.2 Tìm kiếm thông minh (Hybrid Search)
- **BM25:** Keyword-based search (truyền thống)
- **Vector Search:** Semantic search với cosine similarity
- **RRF (Reciprocal Rank Fusion):** Kết hợp điểm số từ nhiều nguồn
- **Cross-encoder Reranking:** Cải thiện độ chính xác top-k

**Kết quả benchmark:**
- Precision@5: 0.3333
- Recall@5: 1.0
- MRR: 1.0

### 9.3 Multi-LLM Support với Smart Fallback
- Hỗ trợ 3 provider: Gemini, OpenAI, Local LLM
- Automatic failover khi provider không khả dụng
- Smart fallback generator không cần LLM
- Timeout protection (3-12 giây)

### 9.4 Trích dẫn nguồn minh bạch
- Mỗi câu trả lời đều có trích dẫn từ tài liệu gốc
- Hiển thị tên sách, mã tài liệu, số trang
- Lưu MessageSource để kiểm tra sau này
- Chống hallucination hiệu quả

### 9.5 Quản lý tài liệu đa phiên bản
- Document Versioning với DocumentVersion
- Theo dõi thay đổi với ChangeNote
- IsCurrent flag để xác định phiên bản hiện tại
- Chunk và Embedding theo từng version

### 9.6 Hệ thống yêu cầu chia sẻ liên trường
- Student có thể yêu cầu truy cập tài liệu từ trường khác
- School Admin phê duyệt/từ chối
- Tự động tạo DocumentAccess khi approve
- Tracking với AccessRequest model

### 9.7 Processing Pipeline với retry logic
- DocumentProcessing track trạng thái xử lý
- Retry mechanism khi fail (RetryCount)
- Error logging chi tiết
- Status: PENDING → PROCESSING → COMPLETED / FAILED

### 9.8 Activity Tracking
- ReadingHistory: Theo dõi tiến độ đọc
- DownloadHistory: Lịch sử tải xuống
- Favorite: Đánh dấu yêu thích
- Thống kê phong phú cho admin

---

## 10. YÊU CẦU HỆ THỐNG

### 10.1 Phần cứng tối thiểu (Development)
- **CPU:** 2 cores (4 cores khuyến nghị)
- **RAM:** 4 GB (8 GB khuyến nghị)
- **Disk:** 10 GB free space
- **Network:** Internet connection (cho external APIs)

### 10.2 Phần cứng khuyến nghị (Production)
- **CPU:** 4+ cores
- **RAM:** 8+ GB
- **Disk:** 50+ GB SSD
- **Network:** Stable connection với bandwidth tốt
- **Database Server:** Dedicated PostgreSQL server

### 10.3 Phần mềm yêu cầu
- **Node.js:** v18.17+ hoặc v20+
- **npm:** v9+ hoặc pnpm/yarn
- **PostgreSQL:** v14+ (khuyến nghị v15+)
- **Git:** Latest version
- **Code Editor:** VS Code (khuyến nghị)

### 10.4 External Services (Optional)
- **Gemini API:** API key từ Google AI Studio
- **OpenAI API:** API key từ OpenAI Platform
- **Ollama:** Local installation cho local LLM

### 10.5 Browser Support
- **Chrome/Edge:** Latest 2 versions
- **Firefox:** Latest 2 versions
- **Safari:** Latest version (macOS/iOS)
- **Mobile:** iOS Safari 14+, Chrome Android 90+

### 10.6 Environment Variables (Required)
```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/edulib"

# JWT Secrets (REQUIRED - must be strong random strings)
JWT_ACCESS_SECRET="your-access-secret-min-32-chars"
JWT_REFRESH_SECRET="your-refresh-secret-min-32-chars"

# Optional - LLM APIs
GEMINI_API_KEY="your-gemini-api-key"
OPENAI_API_KEY="your-openai-api-key"
LOCAL_LLM_BASE_URL="http://localhost:11434"
LOCAL_LLM_MODEL_NAME="qwen2.5:7b"
```