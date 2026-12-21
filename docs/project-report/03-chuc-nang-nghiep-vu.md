## 📌 MỤC LỤC

1. [Tổng quan Chức năng](#1-tổng-quan-chức-năng)
2. [Quản lý Người dùng & Phân quyền](#2-quản-lý-người-dùng--phân-quyền)
3. [Quản lý Học liệu](#3-quản-lý-học-liệu)
4. [Hệ thống RAG (Retrieval-Augmented Generation)](#4-hệ-thống-rag-retrieval-augmented-generation)
5. [Hệ thống Tìm kiếm](#5-hệ-thống-tìm-kiếm)
6. [Trợ lý AI (AI Assistant)](#6-trợ-lý-ai-ai-assistant)
7. [Hệ thống Chia sẻ Liên trường](#7-hệ-thống-chia-sẻ-liên-trường)
8. [Tracking & Analytics](#8-tracking--analytics)
9. [Notification System](#9-notification-system)
10. [Business Rules Summary](#10-business-rules-summary)

---

## 1. TỔNG QUAN CHỨC NĂNG

### 1.1 Phân loại Chức năng theo Domain

```
┌─────────────────────────────────────────────────────────────┐
│                   EDULIB AI FEATURES                        │
└─────────────────────────────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
   ┌────▼────┐        ┌────▼────┐        ┌────▼────┐
   │  Admin  │        │ School  │        │ Student │
   │ Features│        │  Admin  │        │Features │
   └─────────┘        │Features │        └─────────┘
        │             └─────────┘              │
        │                   │                  │
        │                   │                  │
   ┌────▼─────────────┬────▼──────────────┬───▼────────────┐
   │                  │                   │                │
   │ • User Mgmt      │ • Document Mgmt   │ • Search       │
   │ • School Mgmt    │ • Upload/Import   │ • Browse       │
   │ • Role/Perm      │ • Category Mgmt   │ • Download     │
   │ • License Mgmt   │ • Access Control  │ • Favorites    │
   │ • System Config  │ • Request Approve │ • AI Chat      │
   │ • Analytics      │ • Stats           │ • History      │
   │                  │                   │ • Collections  │
   └──────────────────┴───────────────────┴────────────────┘
```

### 1.2 Feature Matrix

| Feature | Super Admin | School Admin | Student | Guest |
|---------|-------------|--------------|---------|-------|
| **User Management** | ✅ All | ✅ Own school | ❌ | ❌ |
| **School Management** | ✅ | ❌ | ❌ | ❌ |
| **Document Upload** | ✅ | ✅ | ❌ | ❌ |
| **Document Search** | ✅ | ✅ | ✅ | ❌ |
| **Document Download** | ✅ | ✅ | ✅* | ❌ |
| **AI Assistant (RAG)** | ✅ | ✅ | ✅ | ❌ |
| **Access Request** | ✅ | ✅ Approve | ✅ Request | ❌ |
| **Analytics** | ✅ System-wide | ✅ School | ✅ Personal | ❌ |
| **Role/Permission** | ✅ | ❌ | ❌ | ❌ |
| **License Config** | ✅ | ❌ | ❌ | ❌ |

**Note:** * = Phụ thuộc vào License và DocumentAccess

---

## 2. QUẢN LÝ NGƯỜI DÙNG & PHÂN QUYỀN

### 2.1 User Lifecycle

```
┌─────────────────────────────────────────────────────────────┐
│               USER LIFECYCLE WORKFLOW                       │
└─────────────────────────────────────────────────────────────┘

    ┌──────────────┐
    │   CREATED    │  Admin tạo user mới
    │              │  - Auto-generate UserCode (US000001)
    │ IsActive:true│  - Hash password (bcrypt, 10 rounds)
    └──────┬───────┘  - Assign default role (STUDENT)
           │
           ↓
    ┌──────────────┐
    │  FIRST LOGIN │  User đăng nhập lần đầu
    │              │  - Set LastLoginAt
    │  Active User │  - Create JWT tokens
    └──────┬───────┘  - Redirect to dashboard
           │
           ↓
    ┌──────────────┐
    │   ACTIVE     │  User hoạt động bình thường
    │              │  - Browse documents
    │  Usage Phase │  - Use AI assistant
    └──────┬───────┘  - Track activities
           │
           ├──────────────┐
           │              │
           ↓              ↓
    ┌──────────────┐  ┌──────────────┐
    │  SUSPENDED   │  │   UPDATED    │
    │              │  │              │
    │IsActive:false│  │ Info changed │
    └──────┬───────┘  └──────┬───────┘
           │                 │
           ↓                 ↓
    ┌──────────────┐  ┌──────────────┐
    │ RE-ACTIVATED │  │   ACTIVE     │
    │              │  │              │
    │IsActive:true │  │  Continue    │
    └──────┬───────┘  └──────────────┘
           │
           ↓
    ┌──────────────┐
    │   DELETED    │  Soft/Hard delete
    │              │  - Cascade collections
    │  End of Life │  - Keep ownership history
    └──────────────┘  - Anonymize if needed
```

### 2.2 Role-based Access Control (RBAC)

#### **Role Hierarchy**

```
                    ┌──────────────┐
                    │ SUPER_ADMIN  │
                    │              │
                    │ Full System  │
                    │   Access     │
                    └──────┬───────┘
                           │
            ┌──────────────┴──────────────┐
            │                             │
     ┌──────▼───────┐            ┌───────▼──────┐
     │ SCHOOL_ADMIN │            │  LIBRARIAN   │
     │              │            │   (Future)   │
     │ School-level │            │              │
     │   Manage     │            │ Catalog Mgmt │
     └──────┬───────┘            └───────┬──────┘
            │                            │
            └──────────────┬─────────────┘
                           │
                    ┌──────▼───────┐
                    │   STUDENT    │
                    │              │
                    │  Read & Use  │
                    └──────────────┘
```

#### **Permission Examples**

| Permission Code | Description | Roles |
|----------------|-------------|-------|
| `VIEW_ALL_DOCUMENTS` | Xem tất cả tài liệu hệ thống | SUPER_ADMIN |
| `MANAGE_USERS` | Quản lý users | SUPER_ADMIN, SCHOOL_ADMIN* |
| `MANAGE_SCHOOLS` | Quản lý schools | SUPER_ADMIN |
| `UPLOAD_DOCUMENTS` | Upload tài liệu | SUPER_ADMIN, SCHOOL_ADMIN |
| `APPROVE_REQUESTS` | Duyệt access requests | SUPER_ADMIN, SCHOOL_ADMIN |
| `USE_AI_ASSISTANT` | Sử dụng RAG | ALL |
| `DOWNLOAD_DOCUMENTS` | Tải tài liệu | ALL (với license check) |
| `MANAGE_CATEGORIES` | Quản lý danh mục | SUPER_ADMIN, SCHOOL_ADMIN |
| `VIEW_ANALYTICS` | Xem thống kê | SUPER_ADMIN, SCHOOL_ADMIN |

**Note:** * SCHOOL_ADMIN chỉ manage users trong trường của mình

### 2.3 Authentication Flow (Chi tiết)

```
┌─────────────────────────────────────────────────────────────┐
│          COMPLETE AUTHENTICATION FLOW                       │
└─────────────────────────────────────────────────────────────┘

USER INPUT
    │
    │ username: "student1"
    │ password: "Password123"
    ↓
┌───────────────────────────────────────┐
│  1. VALIDATE INPUT                    │
│  • Username not empty                 │
│  • Password not empty                 │
│  • Sanitize inputs                    │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  2. FIND USER                         │
│  • Query: User.findUnique({          │
│      where: { Username: "student1" }  │
│    })                                 │
│  • Include: UserRole, School          │
└──────────────┬────────────────────────┘
               ↓
        ┌──────┴──────┐
        │ User Found? │
        └──────┬──────┘
               │ NO → Return 401 "Invalid credentials"
               │ YES
               ↓
┌───────────────────────────────────────┐
│  3. CHECK ACCOUNT STATUS              │
│  • IsActive === true?                 │
└──────────────┬────────────────────────┘
               │ FALSE → Return 403 "Account locked"
               │ TRUE
               ↓
┌───────────────────────────────────────┐
│  4. VERIFY PASSWORD                   │
│  • bcrypt.compare(                    │
│      password,                        │
│      user.PasswordHash                │
│    )                                  │
└──────────────┬────────────────────────┘
               │ FALSE → Return 401 "Invalid credentials"
               │ TRUE
               ↓
┌───────────────────────────────────────┐
│  5. GENERATE JWT TOKENS               │
│                                       │
│  Access Token (15 min):               │
│  {                                    │
│    userId: "1",                       │
│    username: "student1",              │
│    schoolId: "5",                     │
│    roles: ["STUDENT"],                │
│    exp: now + 15min                   │
│  }                                    │
│                                       │
│  Refresh Token (7 days):              │
│  {                                    │
│    userId: "1",                       │
│    type: "refresh",                   │
│    exp: now + 7days                   │
│  }                                    │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  6. SET COOKIES                       │
│  • access_token (httpOnly, 15min)    │
│  • refresh_token (httpOnly, 7days)   │
│  • secure: true (production)         │
│  • sameSite: "lax"                   │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  7. UPDATE LAST LOGIN                 │
│  • User.update({                      │
│      LastLoginAt: new Date()          │
│    })                                 │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  8. RETURN USER INFO                  │
│  {                                    │
│    success: true,                     │
│    user: { ... },                     │
│    roles: ["STUDENT"]                 │
│  }                                    │
└───────────────────────────────────────┘
               ↓
         AUTHENTICATED
```

### 2.4 School-based Data Isolation

**Business Rule:** Mỗi trường chỉ thấy data của mình (trừ SUPER_ADMIN và PUBLIC documents)

```javascript
// lib/auth/school-access.js

function buildDocumentAccessFilter(user) {
  // SUPER_ADMIN: See everything
  if (user.roles.includes("SUPER_ADMIN")) {
    return {};
  }

  // Regular users: School-based + PUBLIC
  if (!user.schoolId) {
    throw new Error("SCHOOL_REQUIRED");
  }

  return {
    OR: [
      { Visibility: "PUBLIC" },        // Public documents
      { SchoolId: BigInt(user.schoolId) }  // Own school
    ]
  };
}
```

**Example Use Cases:**

1. **Student tìm kiếm tài liệu:**
   - Thấy tài liệu PUBLIC (toàn hệ thống)
   - Thấy tài liệu của trường mình (SchoolId match)
   - Không thấy PRIVATE documents của người khác

2. **School Admin quản lý:**
   - Chỉ manage users/documents của trường mình
   - Không access được data của trường khác
   - Có thể share documents qua DocumentAccess

3. **SUPER_ADMIN:**
   - Xem và quản lý tất cả
   - Không bị filter theo SchoolId

---

## 3. QUẢN LÝ HỌC LIỆU

### 3.1 Document Lifecycle

```
┌─────────────────────────────────────────────────────────────┐
│            DOCUMENT LIFECYCLE WORKFLOW                      │
└─────────────────────────────────────────────────────────────┘

UPLOAD
    │
    │ School Admin uploads PDF file
    │ + metadata (title, ISBN, authors, etc.)
    ↓
┌───────────────────────────────────────┐
│  1. CREATE DOCUMENT RECORD            │
│  • Status: PENDING                    │
│  • Visibility: SCHOOL (default)       │
│  • Auto-generate DocumentCode         │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  2. SAVE FILE TO STORAGE              │
│  • StorageKey: /uploads/files/xxx.pdf │
│  • Calculate checksum (MD5)           │
│  • Create DocumentFile record         │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  3. CREATE DOCUMENT VERSION           │
│  • VersionNumber: 1                   │
│  • IsCurrent: true                    │
│  • Link to DocumentFile               │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│  4. TRIGGER PROCESSING PIPELINE       │
│  • Create DocumentProcessing          │
│  • Status: PENDING                    │
│  • Queue background job               │
└──────────────┬────────────────────────┘
               ↓
        ┌──────┴──────┐
        │ PROCESSING  │ (7-step pipeline)
        └──────┬──────┘
               │
        ┌──────┴──────┐
        │  Success?   │
        └──────┬──────┘
               │
      ┌────────┴────────┐
      │ YES            │ NO
      ↓                ↓
┌──────────────┐  ┌──────────────┐
│   ACTIVE     │  │   FAILED     │
│              │  │              │
│ Ready to use │  │ Retry later  │
└──────┬───────┘  └──────┬───────┘
       │                 │
       │                 │ Retry (max 3)
       │                 ↓
       │          ┌──────────────┐
       │          │  PROCESSING  │
       │          └──────┬───────┘
       │                 │
       └─────────────────┘
               │
               ↓
┌───────────────────────────────────────┐
│  USAGE PHASE                          │
│  • Students can search & read         │
│  • AI can use in RAG context          │
│  • Download if license allows         │
└──────────────┬────────────────────────┘
               │
               ↓
        ┌──────┴──────┐
        │  Actions?   │
        └──────┬──────┘
               │
      ┌────────┼────────┬────────┐
      │        │        │        │
      ↓        ↓        ↓        ↓
   UPDATE   NEW VER  INACTIVE DELETED
```

### 3.2 Document Processing Pipeline (7 Steps)

```
┌─────────────────────────────────────────────────────────────┐
│          DOCUMENT PROCESSING PIPELINE                       │
│               (7-Step Process)                              │
└─────────────────────────────────────────────────────────────┘

INPUT: DocumentId + PDF File
    │
    ↓
┌───────────────────────────────────────┐
│ STEP 1: VALIDATE FILE                 │
│ • Check file exists                   │
│ • Verify file format (PDF)            │
│ • Check file size (< 50MB)            │
│ Status: STEP_1_VALIDATE               │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ STEP 2: EXTRACT TEXT FROM PDF        │
│ • Use pdf-parse library               │
│ • Extract: text, numPages, metadata   │
│ • Update Document.PageCount           │
│ Status: STEP_2_EXTRACT                │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ STEP 3: CLEAN TEXT                    │
│ • Remove extra whitespace             │
│ • Normalize line breaks               │
│ • Remove special characters           │
│ Status: STEP_3_CLEAN                  │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ STEP 4: CHUNKING                      │
│ • Chunk size: 1000 chars (~250 words) │
│ • Overlap: 150 chars (15%)            │
│ • Preserve paragraph boundaries       │
│ • Calculate token count (~4 chars/tok)│
│ Status: STEP_4_CHUNK                  │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ STEP 5: SAVE CHUNKS TO DB             │
│ • Delete old chunks (if any)          │
│ • Create DocumentChunk records        │
│ • Assign ChunkIndex (0, 1, 2, ...)   │
│ • Assign PageNumber (estimate)        │
│ Status: STEP_5_SAVE                   │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ STEP 6: GENERATE EMBEDDINGS           │
│ • Batch process (5 chunks at a time)  │
│ • Use embedding model:                │
│   - OpenAI text-embedding-3-small     │
│   - Or Local LLM via Ollama           │
│   - Or Demo 4-dim (testing)           │
│ • Save to Embedding table             │
│ Status: STEP_6_TRACK                  │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ STEP 7: FINALIZE                      │
│ • Update Document.Status = ACTIVE     │
│ • Set CompletedAt timestamp           │
│ • Clear error messages                │
│ Status: STEP_7_READY → COMPLETED      │
└──────────────┬────────────────────────┘
               ↓
           SUCCESS
     (Document ready for RAG)

ERROR at any step:
    ↓
┌───────────────────────────────────────┐
│ ERROR HANDLING                        │
│ • Status → FAILED                     │
│ • Save error message                  │
│ • Increment RetryCount                │
│ • If RetryCount < 3: Retry later      │
│ • If RetryCount >= 3: Permanent fail  │
└───────────────────────────────────────┘
```

**Example Chunking Result:**

```
Input: "Introduction to Algorithms is a comprehensive textbook..."
(10,000 characters, 50 pages)

Output:
- Chunk 0: Page 1-2 (1000 chars)
- Chunk 1: Page 2-3 (1000 chars, 150 chars overlap with Chunk 0)
- Chunk 2: Page 3-5 (1000 chars, 150 chars overlap with Chunk 1)
- ...
- Chunk 9: Page 48-50 (800 chars)

Total: 10 chunks → 10 embeddings
```

### 3.3 Document Versioning

```
┌─────────────────────────────────────────────────────────────┐
│              DOCUMENT VERSION MANAGEMENT                    │
└─────────────────────────────────────────────────────────────┘

Document: "Introduction to Algorithms" (DOC001)

┌────────────────────────────────────┐
│ Version 1 (Initial Upload)         │
│ • VersionNumber: 1                 │
│ • IsCurrent: true                  │
│ • File: algorithms_v1.pdf          │
│ • Chunks: 100 chunks               │
│ • UploadDate: 2026-10-01           │
└────────────────────────────────────┘
            │
            │ Upload new edition
            ↓
┌────────────────────────────────────┐
│ Version 2 (Updated Edition)        │
│ • VersionNumber: 2                 │
│ • IsCurrent: true  ← NEW CURRENT   │
│ • File: algorithms_v2.pdf          │
│ • Chunks: 110 chunks (new)         │
│ • UploadDate: 2026-12-01           │
│ • ChangeNote: "Updated Chapter 7"  │
└────────────────────────────────────┘
            │
            ↓
┌────────────────────────────────────┐
│ Version 1 (Old)                    │
│ • IsCurrent: false  ← ARCHIVED     │
│ • Chunks: Kept for history         │
│ • Still accessible via API         │
└────────────────────────────────────┘

Business Rules:
- Only 1 version has IsCurrent = true
- Old versions kept for history/rollback
- RAG uses ONLY current version chunks
- Download returns current version file
```

### 3.4 Document Access Control

**3-Layer Access Control:**

```
┌─────────────────────────────────────────────────────────────┐
│          DOCUMENT ACCESS CONTROL (3 Layers)                 │
└─────────────────────────────────────────────────────────────┘

Layer 1: VISIBILITY
    │
    ├── PUBLIC: Everyone in system can see
    ├── SCHOOL: Only own school can see
    └── PRIVATE: Only owner can see
    
Layer 2: DOCUMENT ACCESS (Grants)
    │
    ├── School-wide grants (SchoolId set)
    ├── User-specific grants (UserId set)
    └── With expiration (ExpiredAt)
    
Layer 3: LICENSE (Permissions)
    │
    ├── CanView: true/false
    ├── CanDownload: true/false
    ├── CanShare: true/false
    └── CanUseForRAG: true/false

DECISION FLOW:
    │
    ↓
┌───────────────────────────────────────┐
│ 1. Check Visibility                   │
│    • PUBLIC? → Allow view             │
│    • SCHOOL? → Check user.schoolId    │
│    • PRIVATE? → Check user = owner    │
└──────────────┬────────────────────────┘
               ↓ PASS
┌───────────────────────────────────────┐
│ 2. Check DocumentAccess               │
│    • Find active grants for user/school│
│    • Check ExpiredAt (if set)         │
│    • If no grant → Use default        │
└──────────────┬────────────────────────┘
               ↓ PASS
┌───────────────────────────────────────┐
│ 3. Check License                      │
│    • If grant has License → Use it    │
│    • If no License → Use default FREE │
│    • Apply permissions (Can*)         │
└──────────────┬────────────────────────┘
               ↓ PASS
         ALLOW ACCESS
```

**Example Scenarios:**

**Scenario 1: Student truy cập tài liệu của trường mình**
```
Document:
- Visibility: SCHOOL
- SchoolId: 1

User:
- SchoolId: 1
- Role: STUDENT

Result: ✅ ALLOW (same school)
Permissions: Default license (FREE)
- CanView: true
- CanDownload: true
- CanUseForRAG: true
```

**Scenario 2: Student truy cập tài liệu trường khác (đã được grant)**
```
Document:
- Visibility: SCHOOL
- SchoolId: 2 (Other school)

User:
- UserId: 50
- SchoolId: 1

DocumentAccess:
- UserId: 50
- LicenseId: 2 (VIEW_ONLY)
- IsActive: true
- ExpiredAt: 2027-01-01

Result: ✅ ALLOW (has grant)
Permissions: VIEW_ONLY license
- CanView: true
- CanDownload: false
- CanUseForRAG: false
```

**Scenario 3: Student truy cập tài liệu PRIVATE**
```
Document:
- Visibility: PRIVATE
- OwnerUserId: 10

User:
- UserId: 50

Result: ❌ DENY (not owner, no grant)
```

---

## 4. HỆ THỐNG RAG (RETRIEVAL-AUGMENTED GENERATION)

### 4.1 RAG Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                  RAG SYSTEM ARCHITECTURE                    │
└─────────────────────────────────────────────────────────────┘

USER QUERY: "Quick Sort algorithm explanation"
    │
    ↓
┌───────────────────────────────────────┐
│ 1. QUERY ANALYSIS                     │
│ • Detect small talk (greeting?)       │
│ • Sanitize input                      │
│ • Extract keywords                    │
└──────────────┬────────────────────────┘
               ↓
        ┌──────┴──────┐
        │ Small Talk? │
        └──────┬──────┘
               │
        YES ───┴─── NO
         ↓           ↓
    Return      RETRIEVAL PHASE
    greeting      (Hybrid Search)
                      │
                      ↓
┌───────────────────────────────────────┐
│ 2. HYBRID SEARCH                      │
│ • BM25: Keyword scoring               │
│ • Vector: Semantic similarity         │
│ • RRF: Fusion (k=60)                  │
│ • Reranker: Cross-encoder (optional)  │
│ → Top 20 chunks                       │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 3. ACCESS CONTROL FILTER              │
│ • Check Document.Status = ACTIVE      │
│ • Check Visibility (PUBLIC/SCHOOL)    │
│ • Check DocumentAccess grants         │
│ • Check License.CanUseForRAG          │
│ → Top 5 accessible chunks             │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 4. CONTEXT BUILDING                   │
│ • Format chunks as XML:               │
│   <document_excerpt index="1">        │
│     Book: Algorithms (DOC001)         │
│     Page: 145                         │
│     Content: Quick Sort uses...       │
│   </document_excerpt>                 │
│ • Escape special characters           │
│ • Add document metadata               │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 5. PROMPT CONSTRUCTION                │
│ System Prompt:                        │
│ "You are EduLib AI assistant..."      │
│                                       │
│ User Prompt:                          │
│ "DOCUMENT CONTEXT:                    │
│  <document_excerpt>...</>             │
│  QUESTION: {query}                    │
│  Answer in 3 sections..."             │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 6. LLM GENERATION (Multi-Provider)    │
│ Priority 1: Gemini API                │
│   ↓ (timeout 12s)                     │
│ Priority 2: OpenAI API                │
│   ↓ (timeout 12s)                     │
│ Priority 3: Local LLM (Ollama)        │
│   ↓ (timeout 3s)                      │
│ Fallback: Smart Generator (rule-based)│
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 7. RESPONSE FORMATTING                │
│ Structure (3 sections):               │
│ ### 💡 1. Detailed Explanation        │
│ ### 📜 2. Source Citations            │
│ ### 📚 3. Recommended Books           │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 8. SAVE TO DATABASE                   │
│ • ConversationMessage (user + AI)     │
│ • MessageSource (citations)           │
│ • Update Conversation.UpdatedAt       │
└──────────────┬────────────────────────┘
               ↓
        RETURN TO USER
```

### 4.2 RAG Access Control (filterChunksForRAG)

**Business Logic:** Chỉ sử dụng chunks mà user có quyền RAG

```javascript
// lib/rag/rag-access.js

async function filterChunksForRAG(chunks, user) {
  // 1. SUPER_ADMIN: Full access
  if (user.roles.includes("SUPER_ADMIN")) {
    return chunks;
  }

  // 2. Get unique DocumentIds from chunks
  const docIds = [...new Set(chunks.map(c => c.documentId))];

  // 3. Query valid documents
  const validDocs = await prisma.document.findMany({
    where: {
      DocumentId: { in: docIds },
      Status: "ACTIVE",
      
      // Visibility check
      OR: [
        { Visibility: "PUBLIC" },
        { SchoolId: user.schoolId }
      ],
      
      // License check: Exclude if has active grant with CanUseForRAG = false
      DocumentAccess: {
        none: {
          IsActive: true,
          License: { CanUseForRAG: false },
          
          // Applies to this user/school
          OR: [
            { UserId: user.userId },
            { SchoolId: user.schoolId },
            { UserId: null, SchoolId: null } // Global
          ],
          
          // Not expired
          OR: [
            { ExpiredAt: null },
            { ExpiredAt: { gt: new Date() } }
          ]
        }
      }
    }
  });

  // 4. Filter chunks by valid documents
  const validDocIds = new Set(validDocs.map(d => d.DocumentId.toString()));
  return chunks.filter(c => validDocIds.has(c.documentId.toString()));
}
```

**Key Points:**
- **SUPER_ADMIN:** Không bị filter, full access
- **Visibility:** PUBLIC hoặc same school
- **License:** Chỉ dùng documents có `CanUseForRAG = true` (hoặc không có license)
- **Active Status:** Chỉ ACTIVE documents
- **Expiration:** Check ExpiredAt của grants

### 4.3 Multi-LLM Strategy

```
┌─────────────────────────────────────────────────────────────┐
│          MULTI-LLM PROVIDER STRATEGY                        │
└─────────────────────────────────────────────────────────────┘

TRY Gemini API
    │
    ├── API Key exists?
    │   ├── YES: Call Gemini (timeout 12s)
    │   │   ├── Success? → Return response
    │   │   └── Fail/Timeout? → Continue
    │   └── NO: Skip to next
    │
    ↓
TRY OpenAI API
    │
    ├── API Key exists?
    │   ├── YES: Call OpenAI GPT-4o-mini (timeout 12s)
    │   │   ├── Success? → Return response
    │   │   └── Fail/Timeout? → Continue
    │   └── NO: Skip to next
    │
    ↓
TRY Local LLM (Ollama)
    │
    ├── Service running?
    │   ├── YES: Call Local LLM (timeout 3s)
    │   │   ├── Success? → Return response
    │   │   └── Fail/Timeout? → Continue
    │   └── NO: Skip to fallback
    │
    ↓
FALLBACK Generator
    │
    └── Rule-based response generation
        • Extract main points from chunks
        • Format citations
        • List related documents
        → Always succeeds

RESULT: User always gets response
```

**Provider Comparison:**

| Provider | Timeout | Model | Quality | Speed | Cost |
|----------|---------|-------|---------|-------|------|
| **Gemini** | 12s | gemini-3.5-flash-lite | ⭐⭐⭐⭐ | ⚡⚡⚡ | 💰 |
| **OpenAI** | 12s | gpt-4o-mini | ⭐⭐⭐⭐⭐ | ⚡⚡ | 💰💰 |
| **Local LLM** | 3s | qwen2.5:7b | ⭐⭐⭐ | ⚡ | Free |
| **Fallback** | - | Rule-based | ⭐⭐ | ⚡⚡⚡ | Free |

### 4.4 Smart Fallback Generator

**Khi tất cả LLMs fail, hệ thống vẫn trả lời được:**

```javascript
function generateSmartFallback(query, chunks) {
  // 1. Extract unique books
  const books = [...new Set(chunks.map(c => c.documentTitle))];
  
  // 2. Extract main points (first 2 sentences of each chunk)
  const mainPoints = chunks.map(c => {
    const sentences = c.content.split(/[.!?]\s+/);
    return sentences.slice(0, 2).join(". ");
  });
  
  // 3. Format response
  return `
### 💡 1. Giải đáp chi tiết

Dưới đây là phần tổng hợp từ các tài liệu về "${query}":

${mainPoints.map(p => `- ${p}`).join("\n\n")}

---

### 📜 2. Trích dẫn từ các nguồn tài liệu

${chunks.map(c => `
- 📖 **${c.documentTitle}** (Trang ${c.pageNumber}):
  *"${c.content.slice(0, 200)}..."*
`).join("\n")}

---

### 📚 3. Cuốn sách bạn nên tìm đọc trong thư viện

${books.map(book => `
- 📚 **${book}**
  👉 *Khuyến nghị:* Bạn có thể tìm đọc tài liệu này trong thư viện.
`).join("\n")}
  `;
}
```

**Advantages:**
- ✅ Always works (no dependency on external APIs)
- ✅ Fast (rule-based, no network call)
- ✅ Maintains 3-section format
- ✅ Shows citations and sources
- ⚠️ Lower quality than real LLM

---

## 5. HỆ THỐNG TÌM KIẾM

### 5.1 Hybrid Search Architecture

```
┌─────────────────────────────────────────────────────────────┐
│              HYBRID SEARCH PIPELINE                         │
└─────────────────────────────────────────────────────────────┘

QUERY: "thuật toán quick sort"
    │
    ↓
┌───────────────────────────────────────┐
│ 1. QUERY PREPROCESSING                │
│ • Lowercase                           │
│ • Trim whitespace                     │
│ • Remove special chars (optional)     │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 2. RETRIEVE CANDIDATES                │
│ • Query all ACTIVE chunks             │
│ • Filter by school access             │
│ • Load: ChunkId, Content, Document    │
│ → ~1500 candidate chunks              │
└──────────────┬────────────────────────┘
               ↓
        ┌──────┴──────┐
        │   PARALLEL  │
        └──────┬──────┘
               │
      ┌────────┴────────┐
      │                 │
      ↓                 ↓
┌──────────────┐  ┌──────────────┐
│ BM25 SCORING │  │VECTOR SCORING│
│              │  │              │
│ • TF-IDF     │  │• Gen query   │
│ • k1=1.5     │  │  embedding   │
│ • b=0.75     │  │• Cosine sim  │
│              │  │• Top 60      │
│ → Ranked list│  │→ Ranked list │
└──────┬───────┘  └──────┬───────┘
       │                 │
       └────────┬────────┘
                │
                ↓
┌───────────────────────────────────────┐
│ 3. RRF FUSION                         │
│ Reciprocal Rank Fusion (k=60):       │
│                                       │
│ For each chunk:                       │
│   bm25_score = 1 / (k + bm25_rank)   │
│   vec_score  = 1 / (k + vec_rank)    │
│   rrf_score  = bm25_score + vec_score│
│                                       │
│ Sort by rrf_score DESC                │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 4. TITLE BOOST (Optional)             │
│ If document title contains query:     │
│   rrf_score += 0.03                   │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 5. RERANKING (Optional)               │
│ • Cross-encoder model                 │
│ • Semantic relevance scoring          │
│ • More accurate but slower            │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 6. RETURN TOP-K                       │
│ • Default: Top 5                      │
│ • Max: 20                             │
│ • Include: score, rank, metadata      │
└───────────────────────────────────────┘
```

### 5.2 BM25 Algorithm

**Okapi BM25 (Best Matching 25):**

```
BM25(D, Q) = Σ IDF(qi) × (f(qi, D) × (k1 + 1)) / (f(qi, D) + k1 × (1 - b + b × |D| / avgdl))

Where:
- D: Document (chunk)
- Q: Query terms
- qi: Query term i
- f(qi, D): Term frequency of qi in D
- |D|: Length of D
- avgdl: Average document length
- k1: Term frequency saturation (default: 1.5)
- b: Length normalization (default: 0.75)
- IDF(qi): Inverse document frequency
```

**Example:**

```
Query: "quick sort algorithm"
Terms: ["quick", "sort", "algorithm"]

Chunk 1: "Quick Sort is a sorting algorithm that uses divide and conquer..."
- f("quick", Chunk1) = 1
- f("sort", Chunk1) = 2 (sorting, sort)
- f("algorithm", Chunk1) = 2
- BM25 score: 8.542

Chunk 2: "Merge Sort and Quick Sort are comparison-based algorithms..."
- f("quick", Chunk2) = 1
- f("sort", Chunk2) = 2
- f("algorithm", Chunk2) = 1
- BM25 score: 7.321

Result: Chunk 1 ranks higher
```

### 5.3 Vector Search (Semantic)

```
┌─────────────────────────────────────────────────────────────┐
│              VECTOR SEARCH PROCESS                          │
└─────────────────────────────────────────────────────────────┘

QUERY: "quick sort algorithm"
    │
    ↓
┌───────────────────────────────────────┐
│ 1. GENERATE QUERY EMBEDDING           │
│ • Use same model as chunks            │
│ • OpenAI: text-embedding-3-small      │
│ • Dimension: 1536 (or 4 for demo)     │
│ → query_vector [0.15, 0.92, ...]      │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 2. LOAD CHUNK EMBEDDINGS              │
│ • From Embedding table                │
│ • VectorData (binary → float array)   │
│ • Only for candidate set (~60 chunks) │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 3. COSINE SIMILARITY                  │
│ For each chunk_vector:                │
│                                       │
│ similarity = dot(query, chunk) /      │
│              (norm(query) × norm(chunk))│
│                                       │
│ Range: [-1, 1] (typically [0, 1])     │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 4. FILTER BY THRESHOLD                │
│ • Keep only similarity > 0.1          │
│ • Remove noise/irrelevant chunks      │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 5. SORT BY SIMILARITY DESC            │
│ • Chunk A: 0.8542 (most similar)      │
│ • Chunk B: 0.7891                     │
│ • Chunk C: 0.6523                     │
│ → Ranked list                         │
└───────────────────────────────────────┘
```

**Why Cosine Similarity?**
- ✅ Measures semantic similarity (not just keyword match)
- ✅ Handles synonyms ("algorithm" ≈ "method")
- ✅ Captures context ("quick sort" vs "bubble sort")
- ✅ Language-agnostic (works for Vietnamese/English)

### 5.4 RRF (Reciprocal Rank Fusion)

**Formula:**
```
RRF(chunk) = Σ (1 / (k + rank_i))

Where:
- k: Constant (default: 60)
- rank_i: Rank of chunk in method i
```

**Example:**

```
Query: "quick sort"

BM25 Results:          Vector Results:
1. Chunk A (8.5)       1. Chunk B (0.85)
2. Chunk B (7.2)       2. Chunk A (0.82)
3. Chunk C (6.1)       3. Chunk D (0.78)
4. Chunk D (5.3)       4. Chunk C (0.65)

RRF Calculation (k=60):

Chunk A:
  BM25:   1/(60+1) = 0.0164
  Vector: 1/(60+2) = 0.0161
  RRF = 0.0325

Chunk B:
  BM25:   1/(60+2) = 0.0161
  Vector: 1/(60+1) = 0.0164
  RRF = 0.0325

Chunk C:
  BM25:   1/(60+3) = 0.0159
  Vector: 1/(60+4) = 0.0156
  RRF = 0.0315

Chunk D:
  BM25:   1/(60+4) = 0.0156
  Vector: 1/(60+3) = 0.0159
  RRF = 0.0315

Final Ranking:
1. Chunk A (0.0325) ← Tie-breaker: original scores
2. Chunk B (0.0325)
3. Chunk C (0.0315)
4. Chunk D (0.0315)
```

**Advantages of RRF:**
- ✅ No score normalization needed
- ✅ Rank-based (more robust than score-based)
- ✅ Works well when methods disagree
- ✅ Simple and fast

---

## 6. TRỢ LÝ AI (AI ASSISTANT)

### 6.1 Conversation Management

```
┌─────────────────────────────────────────────────────────────┐
│          CONVERSATION LIFECYCLE                             │
└─────────────────────────────────────────────────────────────┘

USER opens AI Assistant page
    │
    ↓
┌───────────────────────────────────────┐
│ LOAD CONVERSATIONS                    │
│ • Query: User's conversations         │
│ • Order by: UpdatedAt DESC            │
│ • Show: Last 20 conversations         │
└──────────────┬────────────────────────┘
               │
        ┌──────┴──────┐
        │   Action?   │
        └──────┬──────┘
               │
      ┌────────┼────────┐
      │        │        │
      ↓        ↓        ↓
   NEW     CONTINUE  DELETE

┌──────────────────────────────────────┐
│ CREATE NEW CONVERSATION              │
│ • ConversationId: Auto-generated     │
│ • Title: "Đoạn chat mới"            │
│ • UserId: Current user               │
│ • SchoolId: User's school            │
│ • CreatedAt: now()                   │
└──────────────┬───────────────────────┘
               ↓
┌──────────────────────────────────────┐
│ SEND FIRST MESSAGE                   │
│ • User: "Quick Sort là gì?"          │
│ → Trigger RAG pipeline               │
│ → AI responds                        │
│ • Auto-generate title from first Q   │
└──────────────┬───────────────────────┘
               ↓
┌──────────────────────────────────────┐
│ CONTINUE CONVERSATION                │
│ • Load message history (last 10)     │
│ • User sends new message             │
│ • AI considers context (last 6 msgs) │
│ • Update UpdatedAt                   │
└──────────────┬───────────────────────┘
               │
               ↓
        Conversation continues...
```

### 6.2 Message Structure

**User Message:**
```json
{
  "MessageId": "15",
  "ConversationId": "1",
  "Role": "user",
  "Content": "Độ phức tạp của Quick Sort là gì?",
  "CreatedAt": "2026-12-21T10:30:00Z"
}
```

**Assistant Message:**
```json
{
  "MessageId": "16",
  "ConversationId": "1",
  "Role": "assistant",
  "Content": "### 💡 1. Giải đáp chi tiết\n\nĐộ phức tạp thời gian...",
  "Sources": [
    {
      "MessageSourceId": "50",
      "ChunkId": "100",
      "DocumentId": "5",
      "DocumentTitle": "Giáo trình DSA",
      "PageNumber": 145,
      "Score": 0.8542,
      "SourceRank": 1,
      "CitationText": "Quick Sort có độ phức tạp trung bình O(n log n)..."
    }
  ],
  "CreatedAt": "2026-12-21T10:30:05Z"
}
```

### 6.3 Context Window Management

**Problem:** LLMs có giới hạn context window (ví dụ: 4096 tokens)

**Solution:** Chỉ gửi last 6 messages + current context

```
┌─────────────────────────────────────────────────────────────┐
│          CONTEXT WINDOW MANAGEMENT                          │
└─────────────────────────────────────────────────────────────┘

Conversation History (20 messages):
  Msg 1-10: Old messages (not sent)
  Msg 11-16: Last 6 messages (sent as context)
  Msg 17: Current user query
  
Context sent to LLM:
  
  [System Prompt] (500 tokens)
  
  [Conversation History - Last 6] (1000 tokens)
  - Msg 11: User: "..."
  - Msg 12: Assistant: "..."
  - Msg 13: User: "..."
  - Msg 14: Assistant: "..."
  - Msg 15: User: "..."
  - Msg 16: Assistant: "..."
  
  [RAG Context - Top 5 chunks] (2000 tokens)
  <document_excerpt index="1">...</>
  <document_excerpt index="2">...</>
  ...
  
  [Current Query] (100 tokens)
  "Độ phức tạp của Quick Sort?"
  
Total: ~3600 tokens (safe within 4096 limit)
```

**Benefits:**
- ✅ Maintains conversation context
- ✅ Stays within token limits
- ✅ Recent messages more relevant
- ✅ Balances history vs RAG context

---

## 7. HỆ THỐNG CHIA SẺ LIÊN TRƯỜNG

### 7.1 Access Request Workflow

```
┌─────────────────────────────────────────────────────────────┐
│          ACCESS REQUEST WORKFLOW                            │
└─────────────────────────────────────────────────────────────┘

STUDENT (School A) wants document from School B
    │
    ↓
┌───────────────────────────────────────┐
│ 1. DISCOVER DOCUMENT                  │
│ • Search: "Advanced Databases"        │
│ • Find: DOC050 (School B, SCHOOL vis)│
│ • Current access: NONE                │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 2. REQUEST ACCESS                     │
│ POST /api/student/access-requests     │
│ {                                     │
│   documentId: "50",                   │
│   reason: "Cần cho luận văn"          │
│ }                                     │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 3. CREATE ACCESS REQUEST              │
│ • RequesterSchoolId: School A         │
│ • RequesterUserId: Student X          │
│ • OwnerSchoolId: School B             │
│ • Status: PENDING                     │
│ • CreatedAt: now()                    │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 4. NOTIFY SCHOOL B ADMIN              │
│ • Create Notification                 │
│ • Type: ACCESS_REQUEST                │
│ • Link: /school-admin/requests        │
└──────────────┬────────────────────────┘
               │
        ┌──────┴──────┐
        │ WAIT REVIEW │
        └──────┬──────┘
               │
      ┌────────┴────────┐
      │                 │
      ↓                 ↓
  APPROVED          REJECTED

┌──────────────────┐  ┌──────────────────┐
│ 5a. APPROVE      │  │ 5b. REJECT       │
│                  │  │                  │
│ • Status:APPROVED│  │ • Status:REJECTED│
│ • ReviewedBy     │  │ • ReviewedBy     │
│ • ReviewedAt     │  │ • ReviewedAt     │
└────────┬─────────┘  └────────┬─────────┘
         │                     │
         ↓                     ↓
┌──────────────────┐  ┌──────────────────┐
│ 6a. CREATE GRANT │  │ 6b. NOTIFY USER  │
│ DocumentAccess:  │  │ "Request denied" │
│ • DocumentId: 50 │  └──────────────────┘
│ • UserId: Student│
│ • LicenseId: 2   │
│ • AccessType:    │
│   USER_SPECIFIC  │
│ • ExpiredAt:     │
│   +30 days       │
└────────┬─────────┘
         ↓
┌──────────────────┐
│ 7a. NOTIFY USER  │
│ "Access granted" │
└────────┬─────────┘
         ↓
┌──────────────────┐
│ 8. USER ACCESS   │
│ • Can view       │
│ • Can download   │
│ • Based on       │
│   License        │
└──────────────────┘
```

### 7.2 Access Request States

**State Machine:**

```
   ┌─────────┐
   │ CREATED │
   └────┬────┘
        │
        ↓
   ┌─────────┐
   │ PENDING │◄──────┐
   └────┬────┘       │
        │            │
   ┌────┴─────┐      │
   │          │      │
   ↓          ↓      │
┌────────┐ ┌────────┐│
│APPROVED│ │REJECTED││
└────────┘ └────────┘│
                     │
   ┌──────────┐      │
   │CANCELLED │──────┘
   └──────────┘
   (by requester)
```

**Business Rules:**
1. User không thể request tài liệu của trường mình
2. Mỗi document chỉ có 1 PENDING request per user
3. SUPER_ADMIN có thể approve/reject bất kỳ request nào
4. SCHOOL_ADMIN chỉ approve/reject requests cho documents của trường mình
5. Auto-create DocumentAccess khi approve
6. Requester có thể cancel PENDING requests

### 7.3 DocumentAccess Types

**3 loại grants:**

```
1. SCHOOL_WIDE
   • SchoolId: Set (e.g., School A)
   • UserId: NULL
   → All users from School A can access

2. USER_SPECIFIC
   • SchoolId: NULL
   • UserId: Set (e.g., User 50)
   → Only User 50 can access

3. TEMPORARY
   • Either SCHOOL_WIDE or USER_SPECIFIC
   • ExpiredAt: Set (e.g., +30 days)
   → Expires after date
```

**Examples:**

```sql
-- Grant 1: School A can access Doc 10 (school-wide)
INSERT INTO DocumentAccess (
  DocumentId, SchoolId, UserId, 
  AccessType, ExpiredAt
) VALUES (
  10, 1, NULL,
  'SCHOOL_WIDE', NULL
);

-- Grant 2: User 50 can access Doc 20 (30 days)
INSERT INTO DocumentAccess (
  DocumentId, SchoolId, UserId,
  AccessType, ExpiredAt
) VALUES (
  20, NULL, 50,
  'USER_SPECIFIC', '2027-01-20'
);

-- Grant 3: School B temporary access to Doc 5
INSERT INTO DocumentAccess (
  DocumentId, SchoolId, UserId,
  AccessType, ExpiredAt
) VALUES (
  5, 2, NULL,
  'TEMPORARY', '2027-02-01'
);
```

---

## 8. TRACKING & ANALYTICS

### 8.1 Activity Tracking

**4 loại tracking:**

```
┌─────────────────────────────────────────────────────────────┐
│                ACTIVITY TRACKING SYSTEM                     │
└─────────────────────────────────────────────────────────────┘

1. READING HISTORY
   • Track: LastPage, ProgressPercent
   • Update: On page change
   • Unique: (UserId, DocumentId)
   • Use case: Resume reading

2. DOWNLOAD HISTORY
   • Track: Every download
   • No unique constraint (multiple downloads OK)
   • Include: DocumentFileId
   • Use case: Popularity stats, audit

3. FAVORITES
   • Track: User's favorite documents
   • Unique: (UserId, DocumentId)
   • Use case: Quick access, recommendations

4. COLLECTION DOCUMENTS
   • Track: User's organized collections
   • Unique: (CollectionId, DocumentId)
   • Use case: Personal organization
```

### 8.2 ReadingHistory Workflow

```
┌─────────────────────────────────────────────────────────────┐
│          READING HISTORY TRACKING                           │
└─────────────────────────────────────────────────────────────┘

USER opens document reader
    │
    ↓
┌───────────────────────────────────────┐
│ 1. LOAD READING HISTORY               │
│ • Query: WHERE UserId AND DocumentId  │
│ • Get: LastPage, ProgressPercent      │
│ → Jump to LastPage                    │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 2. USER READS (Page changes)          │
│ • Trigger: Every 30 seconds           │
│ • Or: On page navigation              │
│ • Or: On close/exit                   │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 3. UPDATE READING HISTORY             │
│ UPSERT ReadingHistory:                │
│   LastPage = currentPage              │
│   ProgressPercent =                   │
│     currentPage / totalPages          │
│   LastReadAt = now()                  │
└──────────────┬────────────────────────┘
               ↓
        Repeat on page change...

CALCULATION:
  Document: 500 pages
  Current page: 250
  Progress = 250 / 500 = 0.50 (50%)
```

### 8.3 Analytics Dashboard

**Super Admin Dashboard:**

```sql
-- Total users by school
SELECT s.SchoolName, COUNT(u.UserId) as UserCount
FROM School s
LEFT JOIN User u ON s.SchoolId = u.SchoolId
GROUP BY s.SchoolId;

-- Top downloaded documents
SELECT d.Title, COUNT(dh.DownloadHistoryId) as Downloads
FROM Document d
LEFT JOIN DownloadHistory dh ON d.DocumentId = dh.DocumentId
GROUP BY d.DocumentId
ORDER BY Downloads DESC
LIMIT 10;

-- RAG usage stats
SELECT DATE(c.CreatedAt) as Date,
       COUNT(DISTINCT c.ConversationId) as Conversations,
       COUNT(cm.MessageId) as Messages
FROM Conversation c
LEFT JOIN ConversationMessage cm ON c.ConversationId = cm.ConversationId
GROUP BY DATE(c.CreatedAt);

-- Active users (last 24h)
SELECT COUNT(DISTINCT UserId)
FROM User
WHERE LastLoginAt > NOW() - INTERVAL 24 HOUR;
```

**School Admin Dashboard:**

```sql
-- School document stats
SELECT dt.TypeName, COUNT(d.DocumentId) as Count
FROM Document d
JOIN DocumentType dt ON d.DocumentTypeId = dt.DocumentTypeId
WHERE d.SchoolId = :schoolId
GROUP BY dt.DocumentTypeId;

-- School user activity
SELECT u.FullName,
       COUNT(DISTINCT dh.DocumentId) as DocsRead,
       COUNT(c.ConversationId) as Conversations
FROM User u
LEFT JOIN DownloadHistory dh ON u.UserId = dh.UserId
LEFT JOIN Conversation c ON u.UserId = c.UserId
WHERE u.SchoolId = :schoolId
GROUP BY u.UserId
ORDER BY DocsRead DESC;
```

---

## 9. NOTIFICATION SYSTEM

### 9.1 Notification Types

```
┌─────────────────────────────────────────────────────────────┐
│              NOTIFICATION TYPES                             │
└─────────────────────────────────────────────────────────────┘

1. ACCESS_REQUEST_SUBMITTED
   • Trigger: Student submits access request
   • Recipient: School Admin of owner school
   • Message: "New access request for {document}"
   • Link: /school-admin/access-requests

2. ACCESS_REQUEST_APPROVED
   • Trigger: Admin approves request
   • Recipient: Requester
   • Message: "Your request for {document} approved"
   • Link: /student/documents/{id}

3. ACCESS_REQUEST_REJECTED
   • Trigger: Admin rejects request
   • Recipient: Requester
   • Message: "Your request for {document} rejected"
   • Link: /student/access-requests

4. DOCUMENT_UPLOADED
   • Trigger: New document uploaded
   • Recipient: School members (optional)
   • Message: "New document: {title}"
   • Link: /documents/{id}

5. DOCUMENT_SHARED
   • Trigger: School admin shares with another school
   • Recipient: Target school admins
   • Message: "{school} shared {document}"
   • Link: /documents/{id}

6. PROCESSING_COMPLETED
   • Trigger: Document processing finished
   • Recipient: Uploader
   • Message: "{document} ready to use"
   • Link: /documents/{id}

7. PROCESSING_FAILED
   • Trigger: Document processing failed
   • Recipient: Uploader
   • Message: "{document} processing failed"
   • Link: /school-admin/documents/{id}/status

8. SYSTEM_ANNOUNCEMENT
   • Trigger: Admin broadcasts
   • Recipient: All users / School / Role
   • Message: Custom announcement
   • Link: Optional
```

### 9.2 Notification Delivery

```
┌─────────────────────────────────────────────────────────────┐
│          NOTIFICATION DELIVERY FLOW                         │
└─────────────────────────────────────────────────────────────┘

EVENT occurs (e.g., Access request approved)
    │
    ↓
┌───────────────────────────────────────┐
│ 1. CREATE NOTIFICATION RECORD         │
│ INSERT INTO Notification:             │
│   UserId, SchoolId, Type, Title,      │
│   Message, Link, IsRead: false        │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 2. IN-APP NOTIFICATION                │
│ • User sees badge (unread count)      │
│ • Dropdown shows recent notifications │
│ • Click to mark as read               │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 3. EMAIL NOTIFICATION (Future)        │
│ • If user has email                   │
│ • Send via SMTP/SendGrid              │
│ • Include link to system              │
└──────────────┬────────────────────────┘
               ↓
┌───────────────────────────────────────┐
│ 4. PUSH NOTIFICATION (Future)         │
│ • If user has device token            │
│ • Send via FCM/APNS                   │
│ • Mobile app notification             │
└───────────────────────────────────────┘
```

### 9.3 Broadcast Notifications

```javascript
// Broadcast to all users in a school
await prisma.notification.create({
  data: {
    SchoolId: schoolId,
    UserId: null,  // NULL = all users in school
    Type: "ANNOUNCEMENT",
    Title: "Maintenance Notice",
    Message: "System will be down on Saturday 2am-4am",
    Link: null
  }
});

// Broadcast to specific role
const students = await prisma.user.findMany({
  where: { 
    SchoolId: schoolId,
    UserRole: { some: { Role: { RoleCode: "STUDENT" } } }
  }
});

await prisma.notification.createMany({
  data: students.map(user => ({
    UserId: user.UserId,
    Type: "INFO",
    Title: "New Library Hours",
    Message: "Library now open until 10pm"
  }))
});
```

---

## 10. BUSINESS RULES SUMMARY

### 10.1 Core Business Rules

#### **User Management**
1. ✅ Username phải unique toàn hệ thống
2. ✅ Email phải unique nếu có (optional)
3. ✅ Password phải hash với bcrypt (10 rounds)
4. ✅ IsActive = false → không thể đăng nhập
5. ✅ Mỗi user phải có ít nhất 1 role
6. ✅ User phải thuộc 1 school (trừ SUPER_ADMIN)

#### **School Management**
7. ✅ SchoolCode auto-generate: SC000001, SC000002...
8. ✅ IsActive = false → tất cả users bị block
9. ✅ Không thể xóa school có users/documents

#### **Document Management**
10. ✅ DocumentCode auto-generate nếu không có
11. ✅ Status = ACTIVE mới được search/RAG
12. ✅ Visibility: PUBLIC > SCHOOL > PRIVATE
13. ✅ Mỗi document phải có ít nhất 1 file
14. ✅ Chỉ có 1 DocumentVersion với IsCurrent = true
15. ✅ Document processing có retry tối đa 3 lần

#### **Access Control**
16. ✅ SUPER_ADMIN xem tất cả documents
17. ✅ Người khác chỉ xem: PUBLIC + own school
18. ✅ DocumentAccess có thể expire (ExpiredAt)
19. ✅ License.CanUseForRAG = false → không dùng trong RAG
20. ✅ License.CanDownload = false → không tải được

#### **RAG System**
21. ✅ Chỉ dùng chunks từ ACTIVE documents
22. ✅ Check access permission trước khi dùng trong RAG
23. ✅ Small talk không trigger retrieval
24. ✅ Top 5 chunks được dùng làm context
25. ✅ Multi-LLM với fallback bắt buộc

#### **Search**
26. ✅ Hybrid search: BM25 + Vector + RRF
27. ✅ School-based filtering tự động
28. ✅ Reranking optional (cross-encoder)
29. ✅ Max results: 20 (configurable)

#### **Access Requests**
30. ✅ Không thể request tài liệu trường mình
31. ✅ Mỗi user chỉ có 1 PENDING request per document
32. ✅ Approve tự động tạo DocumentAccess
33. ✅ Reject giữ lại history

#### **Tracking**
34. ✅ ReadingHistory: Unique per (UserId, DocumentId)
35. ✅ DownloadHistory: Mỗi lần download = 1 record
36. ✅ Favorites: Unique per (UserId, DocumentId)
37. ✅ LastLoginAt update mỗi lần login

#### **Notifications**
38. ✅ UserId = NULL → broadcast to school/all
39. ✅ IsRead = false → hiển thị badge
40. ✅ Auto-create on key events

### 10.2 Data Integrity Rules

#### **Foreign Key Constraints**
- User.SchoolId → School.SchoolId
- Document.SchoolId → School.SchoolId
- Document.OwnerUserId → User.UserId
- DocumentChunk.DocumentId → Document.DocumentId
- Embedding.ChunkId → DocumentChunk.ChunkId

#### **Cascade Rules**
- DELETE User → CASCADE Collections, Favorites
- DELETE Document → CASCADE Chunks, Embeddings
- DELETE School → NO ACTION (must be empty)

#### **Unique Constraints**
- Username, Email (User)
- SchoolCode (School)
- DocumentCode (Document)
- (UserId, DocumentId) in Favorite, ReadingHistory
- (ChunkId, ModelName) in Embedding

### 10.3 Performance Rules

#### **Indexing**
- Index on SchoolId (most queries filter by school)
- Index on Status (filter ACTIVE documents)
- Index on (UserId, UpdatedAt DESC) for recent activities
- Composite index on (DocumentId, ChunkIndex)

#### **Caching (Future)**
- Cache user sessions (Redis)
- Cache document metadata (1 hour)
- Cache embeddings for hot chunks
- Cache school configuration

#### **Rate Limiting (Future)**
- Login: 5 attempts / 15 min
- API calls: 100 / min per user
- RAG queries: 20 / min per user
- Document upload: 10 / hour per school