## 📋 TỔNG QUAN

Đây là bộ tài liệu tổng hợp đầy đủ về dự án **EduLibAI** - một hệ thống thư viện số tiên tiến sử dụng công nghệ Retrieval-Augmented Generation (RAG) và tìm kiếm lai (Hybrid Search) phục vụ cho môi trường giáo dục đại học.

---

## 📂 CẤU TRÚC TÀI LIỆU

Tài liệu được chia thành **7 phần** theo thứ tự logic từ tổng quan đến chi tiết:

### Phần 1: [Tổng Quan & Kiến Trúc](./00-tong-quan.md)

- Giới thiệu dự án & mục tiêu
- Tech stack & công nghệ sử dụng
- Kiến trúc hệ thống tổng thể
- RAG Pipeline flow
- Cấu trúc thư mục dự án
- Phân quyền người dùng (RBAC)
- Requirements & use cases

---

### Phần 2: [Database Schema & Models](./01-database-schema.md)

- 24 models chi tiết trong Prisma Schema
- Entity Relationship Diagrams (ERD)
- Các mối quan hệ (1-1, 1-N, N-N)
- Indexes & Performance optimization
- Data types & constraints
- Cascade behaviors

**Highlights**:
- User management (Users, Roles, Schools)
- Document system (Documents, Chunks, Embeddings)
- Search & Analytics (SearchLogs, BM25Index)
- Activity tracking (LoginHistory, ActivityLog)

---

### Phần 3: [API Endpoints & Integration](./02-api-endpoints.md)

- 50+ API endpoints đầy đủ
- Authentication flow (Login, Refresh, Logout)
- Document management APIs
- Hybrid search endpoints
- RAG chat API
- Admin & user management
- Error handling & status codes

**Phân loại**:
- 🔐 Authentication APIs (5)
- 👥 User Management (8)
- 📚 Document Management (12)
- 🔍 Search APIs (6)
- 🤖 RAG/AI APIs (4)
- 🏫 School Management (5)
- 📊 Analytics & Logs (8+)

---

### Phần 4: [Business Functions & Workflows](./03-chuc-nang-nghiep-vu.md)

- 10 quy trình nghiệp vụ chính
- User lifecycle management
- Document processing pipeline (7 steps)
- RAG access control logic
- Hybrid search workflow
- Tracking & analytics
- Notification system
- 40+ business rules

**Key Workflows**:
1. User authentication & authorization
2. Document upload & processing (7 bước tự động)
3. Hybrid search execution
4. RAG conversation flow
5. School-based access control

---

### Phần 5: [Algorithms & Logic](./04-thuat-toan-logic.md)

- BM25 algorithm với công thức toán học
- Cosine similarity for vector search
- Reciprocal Rank Fusion (RRF)
- Embedding generation (OpenAI/Gemini)
- Reranking strategies
- Text chunking algorithms
- Evaluation metrics (Precision@K, Recall@K, MRR)
- Performance benchmarks

**Mathematical Details**:
- BM25 formula với k1, b parameters
- Cosine similarity computation
- RRF fusion với k=60
- TF-IDF weighting

---

### Phần 6: [Components & UI/UX](./05-components-ui.md)

- Kiến trúc Frontend (Next.js 16 + React 19)
- 25+ components phân tích chi tiết
- Design system (colors, typography, spacing)
- Layout patterns (Admin/Student/Librarian)
- Shared components (Toast, Theme, Search...)
- Feature components (Document Processing, RAG Chat...)
- State management patterns
- UI/UX flows & user journeys
- Responsive design strategies

**UI Features**:
- 🎨 Dark mode support
- 🌍 Multi-language (VI/EN)
- 📱 Mobile-first responsive
- 🔔 Real-time notifications
- 🤖 RAG chat interface
- 🔍 Live search preview

---

### Phần 7: [Security & Configuration](./06-security-config.md)

- Authentication & Authorization (JWT dual-token)
- API security & middleware
- Data protection & privacy
- Configuration management
- Environment variables
- Deployment architecture (Docker, Nginx)
- Monitoring & logging
- Error handling strategies
- Performance optimizations
- Coding standards & best practices
- Security checklist (OWASP Top 10)
- Disaster recovery & backup

**Security Measures**:
- ✅ JWT-based authentication
- ✅ RBAC + School-based access
- ✅ Input validation & sanitization
- ✅ SQL injection prevention (Prisma)
- ✅ XSS & CSRF protection
- ✅ Encrypted connections (TLS/SSL)

---

## 📊 THỐNG KÊ DỰ ÁN

### Quy mô tài liệu:
```plaintext
┌─────────────────────────────────────────┐
│  DOCUMENTATION METRICS                  │
├─────────────────────────────────────────┤
│  Total Phases:        7                 │
│  Total Files:         8 (7 + README)    │
│  Total Lines:         ~20,000+          │
│  Total Diagrams:      100+ ASCII arts   │
│  Code Examples:       200+              │
│  API Endpoints:       50+               │
└─────────────────────────────────────────┘
```

### Quy mô code (Hệ thống thực tế):
```plaintext
┌─────────────────────────────────────────┐
│  CODEBASE METRICS (EduLibAI)            │
├─────────────────────────────────────────┤
│  Lines of Code:       ~25,000+ LOC      │
│  API Routes:          50+ endpoints     │
│  Database Models:     24 models         │
│  Components:          25+ React comp    │
│  Pages:               30+ routes        │
│  Dependencies:        40+ npm packages  │
└─────────────────────────────────────────┘
```

---

## 🔗 LIÊN KẾT NHANH

| Chủ đề | File | Nội dung chính |
|--------|------|---------------|
| **Bắt đầu** | [Phần 1](./00-tong-quan.md) | Tổng quan, tech stack, kiến trúc |
| **Database** | [Phần 2](./01-database-schema.md) | 24 models, ERD, relationships |
| **APIs** | [Phần 3](./02-api-endpoints.md) | 50+ endpoints, auth flow |
| **Business Logic** | [Phần 4](./03-chuc-nang-nghiep-vu.md) | Workflows, pipelines, rules |
| **Algorithms** | [Phần 5](./04-thuat-toan-logic.md) | BM25, Vector, RRF, formulas |
| **UI/UX** | [Phần 6](./05-components-ui.md) | Components, design system |
| **Security** | [Phần 7](./06-security-config.md) | Auth, deployment, monitoring |

---

## 🎯 DÀNH CHO AI?

### 👨‍💻 **Developers (Lập trình viên)**:
- Hiểu kiến trúc hệ thống end-to-end
- Tham khảo API documentation
- Học patterns & best practices
- Onboarding nhanh vào dự án

### 📊 **Project Managers (Quản lý dự án)**:
- Tổng quan về features & capabilities
- Đánh giá scope & complexity
- Planning & estimation
- Risk assessment

### 🎓 **Students (Sinh viên)**:
- Học về RAG system architecture
- Case study về hybrid search
- Full-stack development practices
- Production-ready codebase

### 🧪 **Researchers (Nghiên cứu viên)**:
- Thuật toán BM25 & Vector search
- RRF fusion methodology
- Evaluation metrics
- Benchmark results

### 🏢 **Stakeholders (Các bên liên quan)**:
- Business requirements & use cases
- User roles & permissions
- System capabilities overview
- Security & compliance

---

## 📖 HƯỚNG DẪN ĐỌC

### Đọc tuần tự (Recommended):
Nếu bạn mới làm quen với dự án, đọc theo thứ tự từ Phần 1 → Phần 7.

### Đọc theo nhu cầu:

**Muốn hiểu tổng quan?**
→ Đọc [Phần 1](./00-tong-quan.md)

**Làm việc với Database?**
→ Đọc [Phần 2](./01-database-schema.md)

**Phát triển API mới?**
→ Đọc [Phần 3](./02-api-endpoints.md)

**Hiểu business logic?**
→ Đọc [Phần 4](./03-chuc-nang-nghiep-vu.md)

**Tối ưu thuật toán search?**
→ Đọc [Phần 5](./04-thuat-toan-logic.md)

**Phát triển UI components?**
→ Đọc [Phần 6](./05-components-ui.md)

**Deploy lên production?**
→ Đọc [Phần 7](./06-security-config.md)

---

## 🛠️ CÔNG NGHỆ SỬ DỤNG

### Backend:
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript + JavaScript
- **Database**: SQL Server 2022
- **ORM**: Prisma 6.1
- **Auth**: JWT (jsonwebtoken)

### Frontend:
- **UI Library**: React 19 RC
- **Styling**: Tailwind CSS 4
- **State**: React Hooks + Context API

### AI/ML:
- **LLM**: OpenAI GPT-4, Google Gemini, Ollama (Qwen2.5)
- **Embeddings**: OpenAI text-embedding-3-small
- **RAG**: Custom implementation

### Infrastructure:
- **Containerization**: Docker
- **Reverse Proxy**: Nginx (recommended)
- **CI/CD**: GitHub Actions (example provided)

---

## 🚀 QUICK START

### 1. Đọc tổng quan:
```bash
# Mở Phase 1 để hiểu về hệ thống
docs/project-report/00-tong-quan.md
```

### 2. Khám phá Database:
```bash
# Phase 2: 24 models chi tiết
docs/project-report/01-database-schema.md
```

### 3. Test APIs:
```bash
# Phase 3: API documentation đầy đủ
docs/project-report/02-api-endpoints.md
```

### 4. Hiểu workflows:
```bash
# Phase 4: Business processes
docs/project-report/03-chuc-nang-nghiep-vu.md
```

---

## 📝 GHI CHÚ

### Cập nhật:
- Tài liệu này cần được review và cập nhật khi có thay đổi lớn trong code
- Mọi đóng góp để cải thiện tài liệu đều được hoan nghênh

### Liên hệ:
- **Dự án**: EduLibAI - Hệ Thống Thư Viện Số
- **Repository**: 
- **Issues**:

---

## ⭐ KEY HIGHLIGHTS

```plaintext
╔═══════════════════════════════════════════╗
║  EDULIBAI - KEY FEATURES                  ║
╠═══════════════════════════════════════════╣
║  🔍 Hybrid Search (BM25 + Vector RRF)     ║
║  🤖 RAG AI Assistant (Multi-LLM)          ║
║  🏫 Multi-School Management               ║
║  🔐 Role-Based Access Control (RBAC)      ║
║  📚 Document Processing Pipeline          ║
║  📊 Analytics & Benchmarking              ║
║  🌙 Dark Mode & i18n Support              ║
║  🔔 Real-time Notifications               ║
║  🚀 Production-Ready Architecture         ║
╚═══════════════════════════════════════════╝
```

---

## 📄 LICENSE & COPYRIGHT

**Copyright © 2026 EduLibAI Project**  
All rights reserved.