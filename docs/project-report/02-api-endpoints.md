## 📌 MỤC LỤC

1. [Tổng quan APIs](#1-tổng-quan-apis)
2. [Authentication APIs](#2-authentication-apis)
3. [Admin APIs](#3-admin-apis)
4. [School Admin APIs](#4-school-admin-apis)
5. [Student APIs](#5-student-apis)
6. [Search APIs](#6-search-apis)
7. [Document APIs](#7-document-apis)
8. [RAG APIs](#8-rag-apis)
9. [Notification APIs](#9-notification-apis)
10. [Error Handling & Status Codes](#10-error-handling--status-codes)

---

## 1. TỔNG QUAN APIs

### 1.1 API Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                     CLIENT APPLICATION                        │
│            (Browser / Mobile / Third-party)                   │
└──────────────────────────────────────────────────────────────┘
                            │
                            │ HTTPS
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                      PROXY MIDDLEWARE                         │
│  • JWT Verification                                           │
│  • Role-based Routing                                         │
│  • Request Validation                                         │
└──────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                     API ROUTE HANDLERS                        │
│                   (Next.js App Router)                        │
│                                                               │
│  /api/auth/*          ━━━  Authentication                     │
│  /api/admin/*         ━━━  Super Admin                        │
│  /api/school-admin/*  ━━━  School Admin                       │
│  /api/student/*       ━━━  Student                            │
│  /api/search/*        ━━━  Search Engine                      │
│  /api/documents/*     ━━━  Document Management                │
│  /api/rag/*           ━━━  RAG / AI Assistant                 │
│  /api/notifications/* ━━━  Notifications                      │
│  /api/tags/*          ━━━  Tag Management                     │
└──────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                   BUSINESS LOGIC LAYER                        │
│  • lib/auth/*      - Authentication & Authorization           │
│  • lib/rag/*       - RAG Engine                               │
│  • lib/search/*    - Search Engine                            │
│  • lib/documents/* - Document Processing                      │
└──────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                      PRISMA ORM                               │
└──────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌──────────────────────────────────────────────────────────────┐
│                   POSTGRESQL DATABASE                         │
└──────────────────────────────────────────────────────────────┘
```

### 1.2 API Statistics

| Thống kê | Số lượng |
|----------|---------|
| **Tổng API Groups** | 9 nhóm chính |
| **Tổng Endpoints** | ~50+ endpoints |
| **Public Endpoints** | 3 endpoints (login, register, refresh) |
| **Protected Endpoints** | ~47+ endpoints |
| **HTTP Methods** | GET, POST, PUT, PATCH, DELETE |
| **Response Format** | JSON |
| **Authentication** | JWT (Access + Refresh tokens) |

### 1.3 API Conventions

#### **Base URL**
```
Development:  http://localhost:3000/api
Production:   https://your-domain.com/api
```

#### **Request Headers**
```http
Content-Type: application/json
Cookie: access_token=<jwt>; refresh_token=<jwt>
```

#### **Response Format**
Tất cả API responses đều có cấu trúc chuẩn:

**Success Response:**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "total": 100
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error description",
  "error": "ERROR_CODE"
}
```

#### **Pagination** (khi áp dụng)
```
?page=1&limit=20&sort=createdAt&order=desc
```

#### **Search/Filter** (khi áp dụng)
```
?search=keyword&schoolId=123&status=ACTIVE
```

---

## 2. AUTHENTICATION APIs

**Base Path:** `/api/auth`

### 2.1 POST `/api/auth/login`
Đăng nhập vào hệ thống

**Access:** Public

**Request Body:**
```json
{
  "username": "string (required)",
  "password": "string (required)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Đăng nhập thành công",
  "user": {
    "UserId": "1",
    "Username": "admin",
    "Email": "admin@example.com",
    "FullName": "Admin User",
    "SchoolId": "1",
    "Roles": [
      {
        "RoleId": "1",
        "RoleCode": "SUPER_ADMIN",
        "RoleName": "Super Administrator"
      }
    ]
  }
}
```

**Cookies Set:**
- `access_token` (httpOnly, 15 minutes)
- `refresh_token` (httpOnly, 7 days, path: /api/auth)

**Error Responses:**
- `400` - Missing username or password
- `401` - Invalid credentials
- `403` - Account is inactive
- `500` - Server error

**Business Logic:**
1. Validate input (username, password required)
2. Find user by username
3. Check if user exists and is active
4. Verify password with bcrypt
5. Generate JWT access token (15 min)
6. Generate JWT refresh token (7 days)
7. Set httpOnly cookies
8. Return user info with roles

---

### 2.2 POST `/api/auth/register`
Đăng ký tài khoản mới (nếu enabled)

**Access:** Public (có thể bị disable)

**Request Body:**
```json
{
  "username": "string (required)",
  "password": "string (required, min 6 chars)",
  "email": "string (optional)",
  "fullName": "string (optional)",
  "schoolId": "string (optional)"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Đăng ký thành công",
  "data": {
    "userId": "123",
    "username": "newuser",
    "email": "newuser@example.com"
  }
}
```

**Error Responses:**
- `400` - Invalid input
- `409` - Username or email already exists
- `500` - Server error

---

### 2.3 POST `/api/auth/refresh`
Làm mới access token bằng refresh token

**Access:** Public (cần refresh_token cookie)

**Request Body:** None (sử dụng cookie)

**Success Response (200):**
```json
{
  "success": true,
  "message": "Token đã được làm mới"
}
```

**Cookies Set:**
- `access_token` (new, 15 minutes)
- `refresh_token` (new, 7 days) - Token rotation

**Error Responses:**
- `401` - Missing or invalid refresh token
- `401` - User account invalid or inactive
- `500` - Server error

**Token Rotation Strategy:**
- Mỗi lần refresh, cả access_token VÀ refresh_token đều được tạo mới
- Refresh token cũ bị vô hiệu hóa
- Giảm thiểu rủi ro khi refresh token bị đánh cắp

---

### 2.4 POST `/api/auth/logout`
Đăng xuất khỏi hệ thống

**Access:** Protected

**Request Body:** None

**Success Response (200):**
```json
{
  "success": true,
  "message": "Đăng xuất thành công"
}
```

**Cookies Deleted:**
- `access_token`
- `refresh_token`

---

### 2.5 GET `/api/auth/me`
Lấy thông tin user hiện tại

**Access:** Protected

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "userId": "1",
    "username": "admin",
    "email": "admin@example.com",
    "fullName": "Admin User",
    "schoolId": "1",
    "schoolName": "ABC University",
    "roles": ["SUPER_ADMIN"],
    "avatarUrl": "https://...",
    "isActive": true,
    "lastLoginAt": "2026-12-21T10:30:00Z"
  }
}
```

---

## 3. ADMIN APIs

**Base Path:** `/api/admin`  
**Required Role:** `SUPER_ADMIN`

### 3.1 School Management

#### **GET `/api/admin/schools`**
Lấy danh sách tất cả trường

**Access:** SUPER_ADMIN

**Query Parameters:**
- `search` (optional) - Tìm kiếm theo tên/mã/email trường

**Success Response (200):**
```json
{
  "success": true,
  "total": 15,
  "data": [
    {
      "schoolId": "1",
      "schoolCode": "SC000001",
      "schoolName": "ABC University",
      "email": "contact@abc.edu",
      "phone": "0123456789",
      "address": "123 Street, City",
      "isActive": true,
      "createdAt": "2026-01-01T00:00:00Z",
      "stats": {
        "totalUsers": 150,
        "totalDocuments": 1200
      }
    }
  ]
}
```

---

#### **POST `/api/admin/schools`**
Tạo trường mới

**Access:** SUPER_ADMIN

**Request Body:**
```json
{
  "schoolName": "string (required)",
  "email": "string (optional)",
  "phone": "string (optional)",
  "address": "string (optional)"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Tạo trường học mới thành công với mã SC000016.",
  "data": {
    "schoolId": "16",
    "schoolCode": "SC000016",
    "schoolName": "New University",
    "email": "info@new.edu",
    "phone": "0987654321",
    "address": "456 Avenue",
    "isActive": true
  }
}
```

**Auto-generated SchoolCode:**
- Format: `SC` + 6-digit number
- Example: `SC000001`, `SC000002`, ...
- Auto-increment based on last school

**Error Responses:**
- `400` - Missing schoolName
- `403` - Not SUPER_ADMIN
- `500` - Server error

---

#### **GET `/api/admin/schools/[id]`**
Lấy chi tiết một trường

**Access:** SUPER_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "schoolId": "1",
    "schoolCode": "SC000001",
    "schoolName": "ABC University",
    "email": "contact@abc.edu",
    "phone": "0123456789",
    "address": "123 Street, City",
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-12-21T10:00:00Z",
    "stats": {
      "totalUsers": 150,
      "totalDocuments": 1200,
      "totalCategories": 25,
      "totalTags": 80
    }
  }
}
```

---

#### **PUT `/api/admin/schools/[id]`**
Cập nhật thông tin trường

**Access:** SUPER_ADMIN

**Request Body:**
```json
{
  "schoolName": "string (optional)",
  "email": "string (optional)",
  "phone": "string (optional)",
  "address": "string (optional)",
  "isActive": "boolean (optional)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Cập nhật trường học thành công",
  "data": { ... }
}
```

---

#### **DELETE `/api/admin/schools/[id]`**
Xóa trường (cẩn thận với cascade)

**Access:** SUPER_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "message": "Xóa trường học thành công"
}
```

**Error Responses:**
- `400` - Trường có users/documents (không thể xóa)
- `404` - School not found
- `500` - Server error

---

### 3.2 User Management

#### **GET `/api/admin/users`**
Lấy danh sách tất cả users

**Access:** SUPER_ADMIN, SCHOOL_ADMIN

**Query Parameters:**
- `search` (optional) - Tìm kiếm theo username/fullName/email
- `schoolId` (optional) - Lọc theo trường
- `roleCode` (optional) - Lọc theo vai trò

**School Admin Restriction:**
- Chỉ xem được users trong trường của mình
- schoolId parameter bị ignore, tự động filter theo trường

**Success Response (200):**
```json
{
  "success": true,
  "total": 50,
  "data": [
    {
      "userId": "1",
      "userCode": "US000001",
      "username": "admin",
      "email": "admin@abc.edu",
      "fullName": "Admin User",
      "isActive": true,
      "school": {
        "schoolId": "1",
        "schoolCode": "SC000001",
        "schoolName": "ABC University"
      },
      "roles": ["SUPER_ADMIN"],
      "createdAt": "2026-01-01T00:00:00Z"
    }
  ]
}
```

---

#### **POST `/api/admin/users`**
Tạo user mới

**Access:** SUPER_ADMIN, SCHOOL_ADMIN

**Request Body:**
```json
{
  "username": "string (required)",
  "password": "string (required, min 6)",
  "email": "string (optional)",
  "fullName": "string (optional)",
  "schoolId": "string (required for SUPER_ADMIN)",
  "roleCode": "string (default: STUDENT)"
}
```

**School Admin Restrictions:**
- Không tạo được SUPER_ADMIN hoặc SCHOOL_ADMIN
- schoolId tự động là trường của admin
- Chỉ tạo được: STUDENT, LIBRARIAN (nếu có)

**Success Response (201):**
```json
{
  "success": true,
  "message": "Tạo tài khoản thành công với mã US000051.",
  "data": {
    "userId": "51",
    "userCode": "US000051",
    "username": "newstudent",
    "email": "student@abc.edu",
    "fullName": "New Student",
    "role": "STUDENT",
    "isActive": true
  }
}
```

**Auto-generated UserCode:**
- Format: `US` + 6-digit number
- Example: `US000001`, `US000002`, ...

**Error Responses:**
- `400` - Missing username/password
- `403` - Insufficient permissions
- `409` - Username or email already exists
- `500` - Server error

---

#### **PUT `/api/admin/users/[id]`**
Cập nhật thông tin user

**Access:** SUPER_ADMIN, SCHOOL_ADMIN (own school only)

**Request Body:**
```json
{
  "email": "string (optional)",
  "fullName": "string (optional)",
  "isActive": "boolean (optional)",
  "schoolId": "string (optional, SUPER_ADMIN only)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Cập nhật người dùng thành công",
  "data": { ... }
}
```

---

#### **DELETE `/api/admin/users/[id]`**
Xóa user

**Access:** SUPER_ADMIN, SCHOOL_ADMIN (own school only)

**Success Response (200):**
```json
{
  "success": true,
  "message": "Xóa người dùng thành công"
}
```

**Cascade Effects:**
- Collections → Deleted
- Favorites → Deleted
- ReadingHistory → Deleted
- Conversations → Deleted
- Documents (owned) → NOT deleted (reassign or keep)

---

### 3.3 Role & Permission Management

#### **GET `/api/admin/roles`**
Lấy danh sách tất cả roles

**Access:** SUPER_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "roleId": "1",
      "roleCode": "SUPER_ADMIN",
      "roleName": "Super Administrator",
      "description": "Full system access",
      "permissions": [
        {
          "permissionId": "1",
          "permissionCode": "VIEW_ALL_DOCUMENTS",
          "permissionName": "View All Documents"
        }
      ]
    }
  ]
}
```

---

#### **POST `/api/admin/roles`**
Tạo role mới

**Access:** SUPER_ADMIN

**Request Body:**
```json
{
  "roleCode": "string (required, unique)",
  "roleName": "string (required)",
  "description": "string (optional)",
  "permissions": ["permissionId1", "permissionId2"]
}
```

---

#### **GET `/api/admin/permissions`**
Lấy danh sách tất cả permissions

**Access:** SUPER_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "permissionId": "1",
      "permissionCode": "VIEW_ALL_DOCUMENTS",
      "permissionName": "View All Documents",
      "description": "Can view documents from all schools"
    }
  ]
}
```

---

### 3.4 License Management

#### **GET `/api/admin/licenses`**
Lấy danh sách licenses

**Access:** SUPER_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "licenseId": "1",
      "licenseCode": "FREE",
      "licenseName": "Free License",
      "licenseType": "OPEN",
      "description": "Full access, free",
      "canView": true,
      "canDownload": true,
      "canShare": true,
      "canUseForRAG": true,
      "isActive": true
    }
  ]
}
```

---

#### **POST `/api/admin/licenses`**
Tạo license mới

**Access:** SUPER_ADMIN

**Request Body:**
```json
{
  "licenseCode": "string (required, unique)",
  "licenseName": "string (required)",
  "licenseType": "string (required)",
  "description": "string (optional)",
  "canView": "boolean (default: true)",
  "canDownload": "boolean (default: false)",
  "canShare": "boolean (default: false)",
  "canUseForRAG": "boolean (default: false)"
}
```

---

### 3.5 Dashboard & Analytics

#### **GET `/api/admin/dashboard`**
Lấy dashboard stats toàn hệ thống

**Access:** SUPER_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "totalSchools": 15,
    "totalUsers": 2500,
    "totalDocuments": 18000,
    "totalConversations": 5000,
    "activeUsers24h": 350,
    "topDocuments": [
      {
        "documentId": "123",
        "title": "Introduction to AI",
        "downloadCount": 450,
        "viewCount": 1200
      }
    ],
    "recentActivities": [
      {
        "type": "DOCUMENT_UPLOADED",
        "user": "admin",
        "timestamp": "2026-12-21T10:30:00Z"
      }
    ]
  }
}
```

---

#### **GET `/api/admin/activity`**
Lấy activity logs

**Access:** SUPER_ADMIN

**Query Parameters:**
- `page` (default: 1)
- `limit` (default: 50)
- `type` (optional) - Filter by activity type
- `userId` (optional) - Filter by user
- `startDate` (optional)
- `endDate` (optional)

**Success Response (200):**
```json
{
  "success": true,
  "total": 1000,
  "page": 1,
  "limit": 50,
  "data": [
    {
      "activityId": "1",
      "type": "USER_LOGIN",
      "userId": "123",
      "username": "student1",
      "details": "Logged in from 192.168.1.1",
      "timestamp": "2026-12-21T10:30:00Z"
    }
  ]
}
```

---

## 4. SCHOOL ADMIN APIs

**Base Path:** `/api/school-admin`  
**Required Role:** `SCHOOL_ADMIN`

### 4.1 Document Management

#### **GET `/api/school-admin/documents`**
Lấy danh sách tài liệu của trường

**Access:** SCHOOL_ADMIN

**Query Parameters:**
- `search` (optional) - Tìm theo title/ISBN
- `status` (optional) - Filter: ACTIVE, PENDING, INACTIVE
- `documentTypeId` (optional)
- `page`, `limit` (pagination)

**Success Response (200):**
```json
{
  "success": true,
  "total": 150,
  "page": 1,
  "limit": 20,
  "data": [
    {
      "documentId": "1",
      "documentCode": "DOC001",
      "title": "Introduction to Algorithms",
      "description": "Comprehensive algorithms textbook",
      "isbn": "978-0-262-03384-8",
      "publisher": "MIT Press",
      "publicationYear": 2009,
      "pageCount": 1312,
      "coverImageUrl": "https://...",
      "status": "ACTIVE",
      "visibility": "SCHOOL",
      "documentType": {
        "documentTypeId": "1",
        "typeName": "Textbook"
      },
      "owner": {
        "userId": "10",
        "fullName": "Prof. John Doe"
      },
      "stats": {
        "downloadCount": 45,
        "viewCount": 120,
        "favoriteCount": 8
      },
      "createdAt": "2026-10-01T00:00:00Z"
    }
  ]
}
```

---

#### **POST `/api/school-admin/documents`**
Upload tài liệu mới

**Access:** SCHOOL_ADMIN

**Request Body (multipart/form-data):**
```
file: File (required, PDF/XLSX)
title: string (required)
description: string (optional)
isbn: string (optional)
publisher: string (optional)
publicationYear: number (optional)
documentTypeId: string (required)
authorIds: string[] (optional)
tagIds: string[] (optional)
visibility: string (default: SCHOOL)
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Tài liệu đã được upload và đang xử lý",
  "data": {
    "documentId": "151",
    "documentCode": "DOC151",
    "title": "Advanced Machine Learning",
    "status": "PENDING",
    "processingId": "301"
  }
}
```

**Processing Pipeline:**
1. Upload file → Create Document record
2. Create DocumentFile record
3. Create DocumentVersion (v1)
4. Trigger DocumentProcessing
5. Background job:
   - Extract text from PDF
   - Split into chunks
   - Generate embeddings
   - Update status to ACTIVE

---

#### **PUT `/api/school-admin/documents/[id]`**
Cập nhật thông tin tài liệu

**Access:** SCHOOL_ADMIN (own school only)

**Request Body:**
```json
{
  "title": "string (optional)",
  "description": "string (optional)",
  "isbn": "string (optional)",
  "publisher": "string (optional)",
  "publicationYear": "number (optional)",
  "status": "ACTIVE | INACTIVE (optional)",
  "visibility": "PUBLIC | SCHOOL | PRIVATE (optional)"
}
```

---

#### **DELETE `/api/school-admin/documents/[id]`**
Xóa tài liệu

**Access:** SCHOOL_ADMIN (own school only)

**Success Response (200):**
```json
{
  "success": true,
  "message": "Xóa tài liệu thành công"
}
```

**Cascade Effects:**
- DocumentFile → Deleted
- DocumentVersion → Deleted
- DocumentChunk → Deleted
- Embedding → Deleted
- DocumentTag → Deleted
- CollectionDocument → Deleted
- Favorites → Deleted

---

#### **POST `/api/school-admin/documents/import`**
Import tài liệu hàng loạt

**Access:** SCHOOL_ADMIN

**Request Body (multipart/form-data):**
```
file: Excel file (XLSX)
```

**Excel Format:**
| Title | ISBN | Publisher | Year | Type | Authors |
|-------|------|-----------|------|------|---------|
| Book 1 | 978-... | Publisher A | 2020 | Textbook | Author1; Author2 |

**Success Response (200):**
```json
{
  "success": true,
  "message": "Import thành công 25/30 tài liệu",
  "summary": {
    "total": 30,
    "success": 25,
    "failed": 5,
    "errors": [
      {
        "row": 3,
        "error": "ISBN already exists"
      }
    ]
  }
}
```

---

### 4.2 Access Request Management

#### **GET `/api/school-admin/access-requests`**
Lấy danh sách yêu cầu truy cập

**Access:** SCHOOL_ADMIN

**Query Parameters:**
- `status` (optional) - PENDING, APPROVED, REJECTED
- `type` (optional) - INCOMING, OUTGOING

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "incoming": [
      {
        "accessRequestId": "1",
        "document": {
          "documentId": "10",
          "title": "Advanced Database Systems"
        },
        "requesterSchool": {
          "schoolId": "2",
          "schoolName": "XYZ University"
        },
        "requesterUser": {
          "userId": "50",
          "fullName": "Student ABC"
        },
        "reason": "Cần cho nghiên cứu luận văn",
        "status": "PENDING",
        "createdAt": "2026-12-20T15:00:00Z"
      }
    ],
    "outgoing": []
  }
}
```

---

#### **POST `/api/school-admin/access-requests/[id]/approve`**
Phê duyệt yêu cầu truy cập

**Access:** SCHOOL_ADMIN (owner school only)

**Request Body:**
```json
{
  "licenseId": "string (optional)",
  "expiredAt": "ISO8601 date (optional)",
  "accessType": "SCHOOL_WIDE | USER_SPECIFIC (default: USER_SPECIFIC)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Phê duyệt yêu cầu thành công",
  "data": {
    "accessRequestId": "1",
    "status": "APPROVED",
    "documentAccessId": "50"
  }
}
```

**What Happens:**
1. Update AccessRequest.Status = APPROVED
2. Set ReviewedBy and ReviewedAt
3. Create DocumentAccess record
4. Send notification to requester

---

#### **POST `/api/school-admin/access-requests/[id]/reject`**
Từ chối yêu cầu truy cập

**Access:** SCHOOL_ADMIN (owner school only)

**Request Body:**
```json
{
  "reason": "string (optional)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Từ chối yêu cầu thành công"
}
```

---

### 4.3 Category Management

#### **GET `/api/school-admin/categories`**
Lấy danh mục của trường (tree structure)

**Access:** SCHOOL_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "categoryId": "1",
      "categoryCode": "CS",
      "categoryName": "Computer Science",
      "parentCategoryId": null,
      "isActive": true,
      "children": [
        {
          "categoryId": "2",
          "categoryCode": "CS-AI",
          "categoryName": "Artificial Intelligence",
          "parentCategoryId": "1",
          "isActive": true,
          "children": []
        }
      ]
    }
  ]
}
```

---

#### **POST `/api/school-admin/categories`**
Tạo danh mục mới

**Access:** SCHOOL_ADMIN

**Request Body:**
```json
{
  "categoryName": "string (required)",
  "categoryCode": "string (optional)",
  "parentCategoryId": "string (optional)",
  "description": "string (optional)"
}
```

---

### 4.4 Statistics

#### **GET `/api/school-admin/stats`**
Thống kê cho trường

**Access:** SCHOOL_ADMIN

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalDocuments": 150,
      "totalUsers": 300,
      "totalDownloads": 4500,
      "totalConversations": 800
    },
    "documentsByType": [
      { "typeName": "Textbook", "count": 80 },
      { "typeName": "Reference", "count": 50 },
      { "typeName": "Thesis", "count": 20 }
    ],
    "topDocuments": [
      {
        "documentId": "10",
        "title": "Introduction to AI",
        "downloadCount": 120,
        "viewCount": 450
      }
    ],
    "recentActivities": [...]
  }
}
```

---

## 5. STUDENT APIs

**Base Path:** `/api/student`  
**Required Role:** `STUDENT` (or higher)

### 5.1 Document Discovery

#### **GET `/api/student/documents`**
Tìm kiếm tài liệu (theo phạm vi truy cập)

**Access:** STUDENT

**Query Parameters:**
- `search` (optional) - Full-text search
- `documentTypeId` (optional)
- `categoryId` (optional)
- `tagId` (optional)
- `page`, `limit` (pagination)

**Access Control:**
- Chỉ thấy documents của trường mình
- Hoặc documents được share (via DocumentAccess)
- Phụ thuộc vào Visibility và License

**Success Response (200):**
```json
{
  "success": true,
  "total": 50,
  "page": 1,
  "limit": 20,
  "data": [
    {
      "documentId": "1",
      "documentCode": "DOC001",
      "title": "Introduction to Algorithms",
      "description": "...",
      "coverImageUrl": "https://...",
      "documentType": "Textbook",
      "authors": [
        {
          "authorId": "1",
          "fullName": "Thomas H. Cormen"
        }
      ],
      "tags": ["algorithms", "computer-science"],
      "canDownload": true,
      "canUseForRAG": true,
      "isFavorite": false,
      "readingProgress": 0.35
    }
  ]
}
```

---

#### **GET `/api/student/documents/[id]`**
Xem chi tiết tài liệu

**Access:** STUDENT (với access check)

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "documentId": "1",
    "documentCode": "DOC001",
    "title": "Introduction to Algorithms",
    "description": "Comprehensive algorithms textbook...",
    "isbn": "978-0-262-03384-8",
    "publisher": "MIT Press",
    "publicationYear": 2009,
    "languageCode": "en",
    "pageCount": 1312,
    "coverImageUrl": "https://...",
    "documentType": {
      "documentTypeId": "1",
      "typeName": "Textbook"
    },
    "authors": [...],
    "tags": [...],
    "school": {
      "schoolId": "1",
      "schoolName": "ABC University"
    },
    "files": [
      {
        "documentFileId": "1",
        "fileName": "algorithms.pdf",
        "fileExtension": ".pdf",
        "fileSizeBytes": 5242880,
        "uploadedAt": "2026-10-01T00:00:00Z"
      }
    ],
    "permissions": {
      "canView": true,
      "canDownload": true,
      "canShare": false,
      "canUseForRAG": true
    },
    "myStatus": {
      "isFavorite": true,
      "readingProgress": 0.35,
      "lastReadPage": 460,
      "lastReadAt": "2026-12-21T09:00:00Z"
    },
    "stats": {
      "downloadCount": 450,
      "favoriteCount": 85
    }
  }
}
```

---

#### **GET `/api/student/documents/[id]/download`**
Tải xuống file tài liệu

**Access:** STUDENT (với canDownload permission)

**Success Response (200):**
```
Content-Type: application/pdf
Content-Disposition: attachment; filename="algorithms.pdf"
<binary file data>
```

**Side Effects:**
- Create DownloadHistory record
- Increment download counter (denormalized)

---

### 5.2 Favorites

#### **GET `/api/student/favorites`**
Lấy danh sách tài liệu yêu thích

**Access:** STUDENT

**Success Response (200):**
```json
{
  "success": true,
  "total": 12,
  "data": [
    {
      "documentId": "1",
      "title": "Introduction to Algorithms",
      "coverImageUrl": "https://...",
      "addedAt": "2026-12-15T10:00:00Z"
    }
  ]
}
```

---

#### **POST `/api/student/favorites`**
Thêm tài liệu vào yêu thích

**Access:** STUDENT

**Request Body:**
```json
{
  "documentId": "string (required)"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Đã thêm vào yêu thích"
}
```

---

#### **DELETE `/api/student/favorites/[documentId]`**
Xóa khỏi yêu thích

**Access:** STUDENT

**Success Response (200):**
```json
{
  "success": true,
  "message": "Đã xóa khỏi yêu thích"
}
```

---

### 5.3 Reading History

#### **GET `/api/student/history/reading`**
Lấy lịch sử đọc

**Access:** STUDENT

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "documentId": "1",
      "title": "Introduction to Algorithms",
      "lastPage": 460,
      "progressPercent": 0.35,
      "lastReadAt": "2026-12-21T09:00:00Z"
    }
  ]
}
```

---

#### **POST `/api/student/history/reading`**
Cập nhật tiến độ đọc

**Access:** STUDENT

**Request Body:**
```json
{
  "documentId": "string (required)",
  "lastPage": "number (required)",
  "progressPercent": "number (optional, 0-1)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Cập nhật tiến độ đọc thành công"
}
```

---

#### **GET `/api/student/history/downloads`**
Lấy lịch sử tải xuống

**Access:** STUDENT

**Success Response (200):**
```json
{
  "success": true,
  "total": 25,
  "data": [
    {
      "documentId": "1",
      "title": "Introduction to Algorithms",
      "fileName": "algorithms.pdf",
      "downloadedAt": "2026-12-20T14:30:00Z"
    }
  ]
}
```

---

### 5.4 Access Requests

#### **GET `/api/student/access-requests`**
Lấy danh sách yêu cầu truy cập của mình

**Access:** STUDENT

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "accessRequestId": "1",
      "document": {
        "documentId": "50",
        "title": "Advanced Databases"
      },
      "ownerSchool": {
        "schoolId": "2",
        "schoolName": "XYZ University"
      },
      "reason": "Cần cho luận văn",
      "status": "PENDING",
      "createdAt": "2026-12-20T10:00:00Z"
    }
  ]
}
```

---

#### **POST `/api/student/access-requests`**
Tạo yêu cầu truy cập tài liệu

**Access:** STUDENT

**Request Body:**
```json
{
  "documentId": "string (required)",
  "reason": "string (optional)"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Yêu cầu truy cập đã được gửi",
  "data": {
    "accessRequestId": "10"
  }
}
```

**Validation:**
- Document phải thuộc trường khác (không request tài liệu trường mình)
- Chưa có request PENDING cho document này
- Document phải có Status = ACTIVE

---

### 5.5 RAG / AI Assistant

#### **GET `/api/student/rag/conversation`**
Lấy danh sách cuộc hội thoại

**Access:** STUDENT

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "ConversationId": "1",
      "Title": "Thuật toán Quick Sort",
      "MessageCount": 8,
      "CreatedAt": "2026-12-20T10:00:00Z",
      "UpdatedAt": "2026-12-21T09:30:00Z"
    }
  ]
}
```

---

#### **POST `/api/student/rag/conversation`**
Tạo cuộc hội thoại mới

**Access:** STUDENT

**Request Body:**
```json
{
  "title": "string (optional)"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "data": {
    "ConversationId": "10",
    "Title": "Đoạn chat mới",
    "CreatedAt": "2026-12-21T10:00:00Z"
  }
}
```

---

#### **GET `/api/student/rag/conversation/[id]`**
Lấy chi tiết cuộc hội thoại (messages)

**Access:** STUDENT (own conversations only)

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "ConversationId": "1",
    "Title": "Thuật toán Quick Sort",
    "messages": [
      {
        "MessageId": "1",
        "Role": "user",
        "Content": "Quick Sort hoạt động như thế nào?",
        "CreatedAt": "2026-12-20T10:00:00Z"
      },
      {
        "MessageId": "2",
        "Role": "assistant",
        "Content": "### 💡 1. Giải đáp chi tiết\n\nQuick Sort là thuật toán...",
        "Sources": [
          {
            "MessageSourceId": "1",
            "ChunkId": "100",
            "DocumentId": "5",
            "DocumentTitle": "Giáo trình Cấu trúc dữ liệu",
            "PageNumber": 145,
            "Score": 0.8542,
            "CitationText": "Quick Sort sử dụng phương pháp chia để trị..."
          }
        ],
        "CreatedAt": "2026-12-20T10:00:05Z"
      }
    ]
  }
}
```

---

#### **POST `/api/student/rag/conversation/[id]/message`**
Gửi tin nhắn (chat với AI)

**Access:** STUDENT (own conversations only)

**Request Body:**
```json
{
  "content": "string (required, user's question)"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "userMessage": {
      "MessageId": "15",
      "Role": "user",
      "Content": "Thuật toán này có độ phức tạp như thế nào?",
      "CreatedAt": "2026-12-21T10:30:00Z"
    },
    "assistantMessage": {
      "MessageId": "16",
      "Role": "assistant",
      "Content": "### 💡 1. Giải đáp chi tiết\n\nĐộ phức tạp thời gian...",
      "Sources": [...],
      "CreatedAt": "2026-12-21T10:30:05Z"
    }
  }
}
```

**RAG Processing Steps:**
1. Save user message to ConversationMessage
2. Retrieve conversation history (last 6 messages)
3. Hybrid search (BM25 + Vector + RRF)
4. Access control filter (school-based)
5. Build context from top chunks
6. Call LLM (Gemini → OpenAI → Local → Fallback)
7. Save assistant message
8. Save MessageSource (citations)
9. Return response

**Timeout:** 30 seconds max

---

## 6. SEARCH APIs

**Base Path:** `/api/search`

### 6.1 GET `/api/search/hybrid`
Tìm kiếm học liệu Hybrid (BM25 + Vector + RRF)

**Access:** Protected (Any authenticated user)

**Query Parameters:**
- `q` (required) - Query string
- `mode` (optional) - `hybrid` (default), `bm25`, `vector`
- `topK` (optional) - Number of results (default: 5, max: 20)

**Success Response (200):**
```json
{
  "success": true,
  "query": "thuật toán quick sort",
  "topK": 5,
  "fusionMethod": "Reciprocal Rank Fusion (RRF, k=60)",
  "totalCandidates": 1500,
  "data": [
    {
      "rank": 1,
      "chunkId": "100",
      "documentId": "5",
      "documentCode": "DOC005",
      "title": "Giáo trình Cấu trúc dữ liệu",
      "documentTitle": "Giáo trình Cấu trúc dữ liệu",
      "pageNumber": 145,
      "chunkIndex": 72,
      "content": "Quick Sort là thuật toán sắp xếp...",
      "score": 0.8542,
      "rrfScore": 0.8542,
      "bm25Rank": 1,
      "vectorRank": 2
    }
  ]
}
```

**Algorithm Details:**
- **BM25:** Keyword-based scoring (k1=1.5, b=0.75)
- **Vector Search:** Cosine similarity với query embedding
- **RRF Fusion:** Reciprocal Rank Fusion (k=60)
- **Title Boost:** +0.03 nếu title chứa query term

**Access Control:**
- Chỉ search trong documents của trường mình
- Hoặc documents được share
- Filter by Status = ACTIVE

---

### 6.2 GET `/api/search/documents`
Tìm kiếm documents (metadata only)

**Access:** Protected

**Query Parameters:**
- `q` (required) - Search query
- `schoolId` (optional) - Filter by school
- `documentTypeId` (optional)
- `categoryId` (optional)

**Success Response (200):**
```json
{
  "success": true,
  "total": 25,
  "data": [
    {
      "documentId": "5",
      "title": "Giáo trình Cấu trúc dữ liệu",
      "coverImageUrl": "https://...",
      "documentType": "Textbook",
      "relevanceScore": 0.85
    }
  ]
}
```

---

## 7. DOCUMENT APIs

**Base Path:** `/api/documents`

### 7.1 GET `/api/documents/[id]`
Lấy chi tiết tài liệu (generic endpoint)

**Access:** Protected (với access check)

**Success Response:** (Same as `/api/student/documents/[id]`)

---

### 7.2 GET `/api/documents/[id]/processing-status`
Kiểm tra trạng thái xử lý tài liệu

**Access:** Protected (owner or admin)

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "processingId": "301",
    "documentId": "151",
    "status": "PROCESSING",
    "currentStep": "GENERATING_EMBEDDINGS",
    "errorMessage": null,
    "startedAt": "2026-12-21T10:00:00Z",
    "completedAt": null,
    "retryCount": 0,
    "progress": {
      "chunksProcessed": 450,
      "totalChunks": 500,
      "percentComplete": 0.90
    }
  }
}
```

**Status Values:**
- `PENDING` - Đang chờ xử lý
- `PROCESSING` - Đang xử lý
- `COMPLETED` - Hoàn thành
- `FAILED` - Thất bại
- `RETRYING` - Đang retry

---

### 7.3 POST `/api/documents/import`
Import documents từ Excel

**Access:** SCHOOL_ADMIN, SUPER_ADMIN

(Same as `/api/school-admin/documents/import`)

---

## 8. RAG APIs

**Base Path:** `/api/rag` (Deprecated - moved to `/api/student/rag`)

Các endpoints RAG đã được move vào `/api/student/rag/*` để rõ ràng hơn về access control.

---

## 9. NOTIFICATION APIs

**Base Path:** `/api/notifications`

### 9.1 GET `/api/notifications`
Lấy danh sách thông báo của user

**Access:** Protected

**Query Parameters:**
- `isRead` (optional) - Filter: true/false
- `type` (optional) - Filter by type
- `limit` (optional) - Default: 20

**Success Response (200):**
```json
{
  "success": true,
  "total": 15,
  "unreadCount": 5,
  "data": [
    {
      "notificationId": "1",
      "title": "Yêu cầu truy cập được phê duyệt",
      "message": "Yêu cầu truy cập tài liệu 'Advanced Databases' đã được phê duyệt",
      "type": "SUCCESS",
      "isRead": false,
      "link": "/student/documents/50",
      "createdAt": "2026-12-21T09:00:00Z"
    }
  ]
}
```

**Notification Types:**
- `INFO` - Thông tin chung
- `SUCCESS` - Thành công
- `WARNING` - Cảnh báo
- `ERROR` - Lỗi
- `ANNOUNCEMENT` - Thông báo quan trọng

---

### 9.2 POST `/api/notifications/[id]/read`
Đánh dấu đã đọc

**Access:** Protected (own notifications only)

**Success Response (200):**
```json
{
  "success": true,
  "message": "Đã đánh dấu đã đọc"
}
```

---

### 9.3 POST `/api/notifications/read-all`
Đánh dấu tất cả đã đọc

**Access:** Protected

**Success Response (200):**
```json
{
  "success": true,
  "message": "Đã đánh dấu tất cả thông báo đã đọc",
  "count": 5
}
```

---

### 9.4 DELETE `/api/notifications/[id]`
Xóa thông báo

**Access:** Protected (own notifications only)

**Success Response (200):**
```json
{
  "success": true,
  "message": "Xóa thông báo thành công"
}
```

---

## 10. ERROR HANDLING & STATUS CODES

### 10.1 HTTP Status Codes

| Code | Meaning | Usage |
|------|---------|-------|
| **200** | OK | Successful GET, PUT, DELETE |
| **201** | Created | Successful POST (resource created) |
| **204** | No Content | Successful DELETE (no body) |
| **400** | Bad Request | Invalid input, validation errors |
| **401** | Unauthorized | Missing or invalid JWT token |
| **403** | Forbidden | Authenticated but no permission |
| **404** | Not Found | Resource doesn't exist |
| **409** | Conflict | Duplicate resource (username, email) |
| **422** | Unprocessable Entity | Semantic validation errors |
| **429** | Too Many Requests | Rate limit exceeded |
| **500** | Internal Server Error | Server-side error |
| **503** | Service Unavailable | Maintenance mode |

---

### 10.2 Error Response Format

**Standard Error Response:**
```json
{
  "success": false,
  "message": "Human-readable error message",
  "error": "ERROR_CODE",
  "details": {
    "field": "username",
    "reason": "already exists"
  }
}
```

---

### 10.3 Common Error Codes

| Error Code | HTTP Status | Description |
|-----------|-------------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid JWT |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Input validation failed |
| `DUPLICATE_ENTRY` | 409 | Unique constraint violation |
| `SCHOOL_REQUIRED` | 403 | User must belong to a school |
| `INVALID_CREDENTIALS` | 401 | Wrong username/password |
| `ACCOUNT_INACTIVE` | 403 | Account is disabled |
| `DOCUMENT_NOT_ACCESSIBLE` | 403 | No permission to access document |
| `PROCESSING_ERROR` | 500 | Document processing failed |
| `LLM_TIMEOUT` | 504 | LLM request timeout |
| `SEARCH_ERROR` | 500 | Search engine error |

---

### 10.4 Validation Errors

**Example Validation Error:**
```json
{
  "success": false,
  "message": "Validation failed",
  "error": "VALIDATION_ERROR",
  "errors": [
    {
      "field": "username",
      "message": "Username must be at least 3 characters"
    },
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

---

### 10.5 Authentication Errors

#### **Missing Token:**
```json
{
  "success": false,
  "message": "Yêu cầu đăng nhập hoặc token đã hết hạn.",
  "error": "UNAUTHORIZED"
}
```

#### **Expired Token:**
```json
{
  "success": false,
  "message": "Token đã hết hạn. Vui lòng đăng nhập lại.",
  "error": "TOKEN_EXPIRED"
}
```

#### **Invalid Token:**
```json
{
  "success": false,
  "message": "Token không hợp lệ.",
  "error": "INVALID_TOKEN"
}
```

#### **Insufficient Permissions:**
```json
{
  "success": false,
  "message": "Bạn không có quyền thực hiện thao tác này.",
  "error": "FORBIDDEN"
}
```

---

### 10.6 Rate Limiting (Future)

**Rate Limit Headers:**
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1703174400
```

**Rate Limit Exceeded (429):**
```json
{
  "success": false,
  "message": "Too many requests. Please try again later.",
  "error": "RATE_LIMIT_EXCEEDED",
  "retryAfter": 60
}
```

---

## 📊 API ENDPOINT SUMMARY TABLE

### Quick Reference

| Endpoint | Method | Access | Description |
|----------|--------|--------|-------------|
| `/api/auth/login` | POST | Public | Đăng nhập |
| `/api/auth/refresh` | POST | Public | Refresh token |
| `/api/auth/logout` | POST | Protected | Đăng xuất |
| `/api/auth/me` | GET | Protected | User info |
| `/api/admin/schools` | GET | SUPER_ADMIN | List schools |
| `/api/admin/schools` | POST | SUPER_ADMIN | Create school |
| `/api/admin/users` | GET | Admin | List users |
| `/api/admin/users` | POST | Admin | Create user |
| `/api/admin/roles` | GET | SUPER_ADMIN | List roles |
| `/api/admin/permissions` | GET | SUPER_ADMIN | List permissions |
| `/api/admin/licenses` | GET | SUPER_ADMIN | List licenses |
| `/api/admin/dashboard` | GET | SUPER_ADMIN | System stats |
| `/api/school-admin/documents` | GET | SCHOOL_ADMIN | List school docs |
| `/api/school-admin/documents` | POST | SCHOOL_ADMIN | Upload document |
| `/api/school-admin/documents/import` | POST | SCHOOL_ADMIN | Bulk import |
| `/api/school-admin/access-requests` | GET | SCHOOL_ADMIN | Access requests |
| `/api/school-admin/categories` | GET | SCHOOL_ADMIN | List categories |
| `/api/school-admin/stats` | GET | SCHOOL_ADMIN | School stats |
| `/api/student/documents` | GET | STUDENT | Search documents |
| `/api/student/documents/[id]` | GET | STUDENT | Document detail |
| `/api/student/documents/[id]/download` | GET | STUDENT | Download file |
| `/api/student/favorites` | GET | STUDENT | List favorites |
| `/api/student/favorites` | POST | STUDENT | Add favorite |
| `/api/student/history/reading` | GET | STUDENT | Reading history |
| `/api/student/history/downloads` | GET | STUDENT | Download history |
| `/api/student/access-requests` | GET | STUDENT | My requests |
| `/api/student/access-requests` | POST | STUDENT | Create request |
| `/api/student/rag/conversation` | GET | STUDENT | List conversations |
| `/api/student/rag/conversation` | POST | STUDENT | New conversation |
| `/api/student/rag/conversation/[id]` | GET | STUDENT | Get messages |
| `/api/student/rag/conversation/[id]/message` | POST | STUDENT | Send message |
| `/api/search/hybrid` | GET | Protected | Hybrid search |
| `/api/search/documents` | GET | Protected | Document search |
| `/api/notifications` | GET | Protected | List notifications |
| `/api/notifications/[id]/read` | POST | Protected | Mark as read |

**Total:** 35+ main endpoints với ~50+ khi tính cả sub-routes

---

## 🔐 AUTHENTICATION FLOW

### Complete JWT Authentication Flow

```
┌────────────────────────────────────────────────────────────┐
│                   1. LOGIN REQUEST                         │
│  POST /api/auth/login                                      │
│  { username, password }                                    │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   2. VERIFY CREDENTIALS                    │
│  • Find user by username                                   │
│  • Verify password with bcrypt                             │
│  • Check IsActive status                                   │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   3. GENERATE TOKENS                       │
│  Access Token (15 min):                                    │
│    { userId, username, roles, schoolId }                   │
│  Refresh Token (7 days):                                   │
│    { userId, type: 'refresh' }                             │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   4. SET COOKIES                           │
│  • access_token (httpOnly, secure, 15min)                  │
│  • refresh_token (httpOnly, secure, 7days)                 │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   5. AUTHENTICATED REQUESTS                │
│  GET /api/student/documents                                │
│  Cookie: access_token=<jwt>                                │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   6. PROXY MIDDLEWARE                      │
│  • Extract access_token from cookie                        │
│  • Verify JWT signature                                    │
│  • Check expiration                                        │
│  • Extract payload (userId, roles)                         │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   7. ROUTE HANDLER                         │
│  • requireAuth() - Check authentication                    │
│  • requireRole() - Check role permissions                  │
│  • Process request                                         │
└────────────────────────────────────────────────────────────┘
                            ↓
┌────────────────────────────────────────────────────────────┐
│                   8. TOKEN EXPIRATION                      │
│  Access token expires (15min)                              │
│  → Frontend detects 401                                    │
│  → POST /api/auth/refresh (with refresh_token)             │
│  → Get new access_token + new refresh_token                │
│  → Retry original request                                  │
└────────────────────────────────────────────────────────────┘
```