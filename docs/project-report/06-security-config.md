## MỤC LỤC

1. [Authentication & Authorization](#1-authentication--authorization)
2. [API Security & Middleware](#2-api-security--middleware)
3. [Data Security & Privacy](#3-data-security--privacy)
4. [Configuration Management](#4-configuration-management)
5. [Environment Variables](#5-environment-variables)
6. [Deployment Architecture](#6-deployment-architecture)
7. [Monitoring & Logging](#7-monitoring--logging)
8. [Error Handling Strategy](#8-error-handling-strategy)
9. [Performance & Optimization](#9-performance--optimization)
10. [Coding Standards & Best Practices](#10-coding-standards--best-practices)
11. [Security Checklist](#11-security-checklist)
12. [Disaster Recovery & Backup](#12-disaster-recovery--backup)

---

## 1. AUTHENTICATION & AUTHORIZATION

### 1.1. JWT-Based Authentication System

#### Token Architecture:

```plaintext
╔═══════════════════════════════════════════╗
║  DUAL-TOKEN AUTHENTICATION SYSTEM         ║
╠═══════════════════════════════════════════╣
║                                           ║
║  ACCESS TOKEN (JWT)                       ║
║  ├─ Algorithm: HS256                      ║
║  ├─ Lifetime: 15 minutes                  ║
║  ├─ Storage: Memory (not persisted)       ║
║  ├─ Payload:                              ║
║  │   • userId                             ║
║  │   • username                           ║
║  │   • roles: []                          ║
║  │   • schoolId                           ║
║  │   • exp (expiration)                   ║
║  │   • iat (issued at)                    ║
║  └─ Usage: Authorization header           ║
║                                           ║
║  REFRESH TOKEN (Opaque)                   ║
║  ├─ Type: UUID v4                         ║
║  ├─ Lifetime: 7 days                      ║
║  ├─ Storage: HttpOnly Cookie (Secure)     ║
║  ├─ Database: RefreshTokens table         ║
║  └─ Usage: Token refresh endpoint         ║
║                                           ║
╚═══════════════════════════════════════════╝
```

#### Login Flow với JWT:

```plaintext
╔═══════════════════════════════════════════╗
║  LOGIN & TOKEN GENERATION FLOW            ║
╠═══════════════════════════════════════════╣
║  1. User submits credentials              ║
║     POST /api/auth/login                  ║
║     Body: { username, password }          ║
║     ↓                                     ║
║  2. Server validates:                     ║
║     • Query user from database            ║
║     • Compare bcrypt hash                 ║
║     ↓ Success                             ║
║  3. Generate tokens:                      ║
║     accessToken = jwt.sign({              ║
║       userId, username, roles, schoolId   ║
║     }, SECRET, { expiresIn: '15m' })      ║
║                                           ║
║     refreshToken = uuid.v4()              ║
║     ↓                                     ║
║  4. Save refresh token to DB:             ║
║     INSERT INTO RefreshTokens (           ║
║       Token, UserId, ExpiresAt            ║
║     )                                     ║
║     ↓                                     ║
║  5. Set cookies:                          ║
║     Set-Cookie: refreshToken=...;         ║
║       HttpOnly; Secure; SameSite=Strict   ║
║     ↓                                     ║
║  6. Return response:                      ║
║     { success: true,                      ║
║       accessToken,                        ║
║       user: {...} }                       ║
║                                           ║
╚═══════════════════════════════════════════╝
```

#### Token Refresh Mechanism:

```javascript
// lib/auth/jwt.js
export async function refreshAccessToken(refreshToken) {
  // 1. Validate refresh token exists in DB
  const tokenRecord = await prisma.refreshToken.findUnique({
    where: { Token: refreshToken },
    include: { User: { include: { Roles: true } } }
  });
  
  if (!tokenRecord) {
    throw new Error("Invalid refresh token");
  }
  
  // 2. Check expiration
  if (new Date() > tokenRecord.ExpiresAt) {
    await prisma.refreshToken.delete({ where: { Token: refreshToken } });
    throw new Error("Refresh token expired");
  }
  
  // 3. Generate new access token
  const accessToken = jwt.sign(
    {
      userId: tokenRecord.User.UserId,
      username: tokenRecord.User.Username,
      roles: tokenRecord.User.Roles.map(r => r.RoleCode),
      schoolId: tokenRecord.User.SchoolId,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
  
  return { accessToken, user: tokenRecord.User };
}
```

### 1.2. Role-Based Access Control (RBAC)

#### Role Hierarchy:

```plaintext
┌─────────────────────────────────────────┐
│  ROLE HIERARCHY & PERMISSIONS           │
├─────────────────────────────────────────┤
│                                         │
│  SUPER_ADMIN (Highest Authority)        │
│  ├─ Manage all schools                  │
│  ├─ Manage all users (any school)       │
│  ├─ Manage all documents                │
│  ├─ Run system benchmarks               │
│  ├─ View all analytics                  │
│  └─ Configure RAG settings              │
│                                         │
│  SCHOOL_ADMIN (School Scope)            │
│  ├─ Manage school info                  │
│  ├─ Manage users (own school only)      │
│  ├─ Manage documents (own school)       │
│  ├─ View school analytics               │
│  └─ Approve inter-school requests       │
│                                         │
│  LIBRARIAN / TEACHER (Content Manager)  │
│  ├─ Upload documents                    │
│  ├─ Create collections                  │
│  ├─ Approve borrow requests             │
│  ├─ View document analytics             │
│  └─ Access search feedback              │
│                                         │
│  STUDENT (End User)                     │
│  ├─ View public documents               │
│  ├─ View own school documents           │
│  ├─ Search & RAG chat                   │
│  ├─ Bookmark documents                  │
│  ├─ Request inter-school borrowing      │
│  └─ View reading history                │
│                                         │
└─────────────────────────────────────────┘
```

#### Permission Check Middleware:

```javascript
// lib/auth/require-auth.js
export function requireAuth(allowedRoles = []) {
  return async (req, res, next) => {
    try {
      // 1. Extract JWT from Authorization header
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          message: "Missing or invalid authorization header"
        });
      }
      
      const token = authHeader.substring(7);
      
      // 2. Verify & decode JWT
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // 3. Check role permissions
      if (allowedRoles.length > 0) {
        const userRoles = decoded.roles || [];
        const hasPermission = allowedRoles.some(role => 
          userRoles.includes(role)
        );
        
        if (!hasPermission) {
          return res.status(403).json({
            success: false,
            message: "Insufficient permissions"
          });
        }
      }
      
      // 4. Attach user info to request
      req.user = decoded;
      next();
      
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Access token expired",
          code: "TOKEN_EXPIRED"
        });
      }
      
      return res.status(401).json({
        success: false,
        message: "Invalid access token"
      });
    }
  };
}
```

#### Usage trong API Routes:

```javascript
// app/api/admin/users/route.js
import { requireAuth } from "@/lib/auth/require-auth";

export async function GET(request) {
  // Chỉ SUPER_ADMIN và SCHOOL_ADMIN được phép
  const authResult = await requireAuth(["SUPER_ADMIN", "SCHOOL_ADMIN"])(request);
  
  if (authResult.error) {
    return Response.json(authResult, { status: authResult.status });
  }
  
  // User info available in authResult.user
  const { userId, roles, schoolId } = authResult.user;
  
  // Business logic...
}
```

### 1.3. School-Based Access Control

Ngoài RBAC, hệ thống còn có **School Scope Isolation**:

```javascript
// lib/auth/school-access.js
export function checkSchoolAccess(user, targetSchoolId) {
  // Super Admin: Access all schools
  if (user.roles.includes("SUPER_ADMIN")) {
    return true;
  }
  
  // School Admin & Librarian: Only own school
  if (user.roles.includes("SCHOOL_ADMIN") || 
      user.roles.includes("LIBRARIAN")) {
    return user.schoolId === targetSchoolId;
  }
  
  // Student: Own school + PUBLIC documents
  if (user.roles.includes("STUDENT")) {
    return user.schoolId === targetSchoolId;
  }
  
  return false;
}
```

#### Document Visibility Rules:

```plaintext
┌─────────────────────────────────────────┐
│  DOCUMENT VISIBILITY MATRIX             │
├────────────┬────────────────────────────┤
│ Visibility │  Who Can Access            │
├────────────┼────────────────────────────┤
│ PUBLIC     │  All users (any school)    │
│ SCHOOL     │  Same school only          │
│ PRIVATE    │  Owner + Super Admin only  │
└────────────┴────────────────────────────┘
```

### 1.4. Password Security

#### Bcrypt Hashing:

```javascript
// lib/auth/password.js
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12; // Recommended: 10-12

export async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  const hash = await bcrypt.hash(plainPassword, salt);
  return hash;
}

export async function verifyPassword(plainPassword, hashedPassword) {
  return await bcrypt.compare(plainPassword, hashedPassword);
}
```

#### Password Policy:

```plaintext
✅ PASSWORD REQUIREMENTS

Minimum Requirements:
├─ Length: 6+ characters (recommended: 8+)
├─ Complexity: (optional) 
│  ├─ At least 1 uppercase
│  ├─ At least 1 lowercase
│  ├─ At least 1 number
│  └─ At least 1 special char
└─ Common passwords: Blacklisted

Storage:
└─ NEVER store plain passwords
└─ Always use bcrypt with salt rounds ≥ 10
```

---

## 2. API SECURITY & MIDDLEWARE

### 2.1. CORS Configuration

```javascript
// next.config.ts
const nextConfig = {
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Credentials", value: "true" },
          { key: "Access-Control-Allow-Origin", value: process.env.ALLOWED_ORIGIN || "*" },
          { key: "Access-Control-Allow-Methods", value: "GET,DELETE,PATCH,POST,PUT,OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type" },
        ],
      },
    ];
  },
};
```

**Production Best Practice**: 
- Set `ALLOWED_ORIGIN` to specific domain (e.g., `https://edulibai.edu.vn`)
- NEVER use `*` in production

### 2.2. Rate Limiting

**Hiện tại CHƯA IMPLEMENT**, nhưng nên có:

```javascript
// lib/middleware/rate-limit.js (Recommended)
import { LRUCache } from "lru-cache";

const rateLimitStore = new LRUCache({
  max: 500,
  ttl: 60000, // 1 minute
});

export function rateLimit(options = {}) {
  const {
    windowMs = 60000,      // 1 minute
    max = 100,             // 100 requests per window
    message = "Too many requests",
  } = options;
  
  return (req, res, next) => {
    const key = req.headers["x-forwarded-for"] || req.ip;
    const count = rateLimitStore.get(key) || 0;
    
    if (count >= max) {
      return res.status(429).json({
        success: false,
        message,
        retryAfter: Math.ceil(windowMs / 1000),
      });
    }
    
    rateLimitStore.set(key, count + 1);
    next();
  };
}
```

**Usage**:
```javascript
// app/api/auth/login/route.js
import { rateLimit } from "@/lib/middleware/rate-limit";

const limiter = rateLimit({ max: 5, windowMs: 60000 }); // 5 login attempts per minute

export async function POST(request) {
  // Apply rate limit
  // ...
}
```

### 2.3. Input Validation & Sanitization

```javascript
// lib/validation/schemas.js
import { z } from "zod";

// Zod schemas for validation
export const loginSchema = z.object({
  username: z.string()
    .min(3, "Username must be at least 3 characters")
    .max(50, "Username too long")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain alphanumeric characters"),
  
  password: z.string()
    .min(6, "Password must be at least 6 characters")
    .max(100, "Password too long"),
});

export const documentCreateSchema = z.object({
  title: z.string().min(1).max(500),
  authors: z.array(z.string()).optional(),
  isbn: z.string().regex(/^[0-9-]{10,17}$/).optional(),
  yearPublished: z.number().int().min(1900).max(new Date().getFullYear()),
  visibility: z.enum(["PUBLIC", "SCHOOL", "PRIVATE"]),
  schoolId: z.number().int().positive(),
});
```

**Usage**:
```javascript
// app/api/auth/login/route.js
export async function POST(request) {
  const body = await request.json();
  
  // Validate input
  const validationResult = loginSchema.safeParse(body);
  
  if (!validationResult.success) {
    return Response.json({
      success: false,
      message: "Invalid input",
      errors: validationResult.error.errors,
    }, { status: 400 });
  }
  
  const { username, password } = validationResult.data;
  // ...
}
```

### 2.4. SQL Injection Prevention

**Prisma ORM** tự động prevent SQL injection:

```javascript
// ✅ SAFE: Prisma parameterized queries
const user = await prisma.user.findUnique({
  where: { Username: username }, // Automatically escaped
});

// ❌ NEVER DO THIS:
const user = await prisma.$queryRawUnsafe(
  `SELECT * FROM Users WHERE Username = '${username}'`
);

// ✅ If raw SQL needed, use parameterized:
const user = await prisma.$queryRaw`
  SELECT * FROM Users WHERE Username = ${username}
`;
```

### 2.5. XSS Prevention

**Next.js** tự động escape JSX outputs:

```javascript
// ✅ SAFE: React auto-escapes
<div>{userInput}</div>

// ❌ DANGEROUS: dangerouslySetInnerHTML
<div dangerouslySetInnerHTML={{ __html: userInput }} />

// ✅ If HTML needed, sanitize first:
import DOMPurify from "isomorphic-dompurify";
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userInput) }} />
```

### 2.6. CSRF Protection

**Cookie-based refresh token** có `SameSite=Strict`:

```javascript
// lib/auth/jwt.js
export function setRefreshTokenCookie(res, refreshToken) {
  res.setHeader("Set-Cookie", `refreshToken=${refreshToken}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${7 * 24 * 60 * 60}`);
}
```

**Protection mechanisms**:
- ✅ `SameSite=Strict` - Prevents CSRF
- ✅ `HttpOnly` - Prevents XSS access
- ✅ `Secure` - HTTPS only (production)

---

## 3. DATA SECURITY & PRIVACY

### 3.1. Sensitive Data Storage

```plaintext
┌─────────────────────────────────────────┐
│  SENSITIVE DATA HANDLING                │
├─────────────────────────────────────────┤
│  ENCRYPTED IN DB:                       │
│  └─ User passwords (bcrypt)             │
│                                         │
│  NEVER STORED:                          │
│  ├─ Credit card numbers                 │
│  ├─ Social security numbers             │
│  └─ Plain passwords                     │
│                                         │
│  ENVIRONMENT VARIABLES:                 │
│  ├─ JWT_SECRET                          │
│  ├─ DATABASE_URL                        │
│  ├─ OPENAI_API_KEY                      │
│  ├─ GEMINI_API_KEY                      │
│  └─ Other API keys                      │
│                                         │
│  LOGS (Never Log):                      │
│  ├─ Passwords                           │
│  ├─ Access tokens                       │
│  ├─ API keys                            │
│  └─ Personal identifiable info (PII)    │
└─────────────────────────────────────────┘
```

### 3.2. Personal Data (GDPR-like Considerations)

```javascript
// User data we collect:
const userData = {
  // Identity
  username: "...",
  fullName: "...",
  email: "...",        // Optional
  userCode: "...",     // Student/Staff ID
  
  // School affiliation
  schoolId: 123,
  
  // Activity tracking
  lastLogin: Date,
  loginHistory: [...], // IP addresses (30-day retention)
  
  // Usage data
  searchHistory: [...],     // For analytics (90-day retention)
  documentViews: [...],      // Reading history
  ragConversations: [...],   // Chat logs (anonymized after 30 days)
};
```

**Data retention policy**:
- Login history: 30 days
- Search history: 90 days
- RAG conversations: 30 days (then anonymized)
- Reading history: Retained until user deletes
- Deleted users: 30-day soft delete, then hard delete

### 3.3. File Upload Security

```javascript
// lib/documents/file-validator.js
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
];

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export function validateUploadedFile(file) {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File too large. Maximum size: ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  }
  
  // Check MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error("Invalid file type. Only PDF and DOCX allowed.");
  }
  
  // Check file extension (double-check)
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (!["pdf", "docx"].includes(ext)) {
    throw new Error("Invalid file extension");
  }
  
  return true;
}
```

**Additional security**:
- ✅ Scan uploaded files for malware (ClamAV integration - optional)
- ✅ Store files outside webroot
- ✅ Generate random filenames (prevent path traversal)
- ✅ Set proper Content-Type headers when serving

### 3.4. Database Security

```plaintext
╔═══════════════════════════════════════════╗
║  DATABASE SECURITY MEASURES               ║
╠═══════════════════════════════════════════╣
║  1. Connection Security:                  ║
║     ├─ TLS/SSL encryption required        ║
║     ├─ Connection pooling (Prisma)        ║
║     └─ Secure connection string in .env   ║
║                                           ║
║  2. Access Control:                       ║
║     ├─ Dedicated database user            ║
║     ├─ Least privilege principle          ║
║     └─ No direct DB access from frontend  ║
║                                           ║
║  3. Query Safety:                         ║
║     ├─ ORM (Prisma) prevents SQL injection║
║     ├─ Parameterized queries only         ║
║     └─ No dynamic SQL construction        ║
║                                           ║
║  4. Backup & Recovery:                    ║
║     ├─ Daily automated backups            ║
║     ├─ 30-day retention                   ║
║     ├─ Encrypted backup storage           ║
║     └─ Tested restore procedures          ║
║                                           ║
╚═══════════════════════════════════════════╝
```

---

## 4. CONFIGURATION MANAGEMENT

### 4.1. Next.js Configuration

```typescript
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build output
  output: "standalone", // For Docker deployment
  
  // Compiler options
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  
  // Experimental features
  experimental: {
    // Server actions (if needed)
    serverActions: {
      allowedOrigins: [process.env.ALLOWED_ORIGIN],
    },
  },
  
  // Webpack config (if custom needed)
  webpack: (config) => {
    // Custom webpack modifications
    return config;
  },
  
  // Headers (CORS, Security)
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  
  // Redirects (if needed)
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
```

### 4.2. Prisma Configuration

```prisma
// prisma/schema.prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["fullTextSearch", "fullTextIndex"] // SQL Server full-text search
  binaryTargets   = ["native", "linux-musl-openssl-3.0.x"] // For Docker
}

datasource db {
  provider = "sqlserver"
  url      = env("DATABASE_URL")
}
```

**Connection Pooling**:
```env
DATABASE_URL="sqlserver://localhost:1433;database=EduLibAI;user=sa;password=***;encrypt=true;trustServerCertificate=true;connection_limit=10;pool_timeout=20"
```

### 4.3. TypeScript Configuration

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```


---

## 5. ENVIRONMENT VARIABLES

### 5.1. Environment Files Structure

```plaintext
📁 PROJECT ROOT
├── .env.example          ← Template (committed to Git)
├── .env.local            ← Local development (gitignored)
├── .env.development      ← Dev environment
├── .env.production       ← Production (never committed)
└── .env.test             ← Testing environment
```

### 5.2. Complete Environment Variables

```bash
# .env.example

# ========================================
# APPLICATION
# ========================================
NODE_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000

# ========================================
# DATABASE
# ========================================
DATABASE_URL="sqlserver://localhost:1433;database=EduLibAI;user=sa;password=YourPassword;encrypt=true;trustServerCertificate=true"

# ========================================
# AUTHENTICATION
# ========================================
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d

# ========================================
# AI / RAG SERVICES
# ========================================
# OpenAI API
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Google Gemini API
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-1.5-flash

# Local Ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:latest

# Default LLM Provider (openai | gemini | ollama)
DEFAULT_LLM_PROVIDER=ollama

# ========================================
# FILE STORAGE
# ========================================
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=52428800  # 50MB in bytes

# ========================================
# SEARCH & INDEXING
# ========================================
# Embedding dimensions
EMBEDDING_DIMENSIONS=1536  # OpenAI text-embedding-3-small

# BM25 Parameters
BM25_K1=1.5
BM25_B=0.75

# RRF Parameters
RRF_K=60

# ========================================
# EMAIL (Optional - for notifications)
# ========================================
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@edulibai.edu.vn
SMTP_PASSWORD=***
SMTP_FROM=EduLib AI <noreply@edulibai.edu.vn>

# ========================================
# MONITORING & LOGGING (Optional)
# ========================================
LOG_LEVEL=info  # debug | info | warn | error
SENTRY_DSN=https://...  # Error tracking

# ========================================
# SECURITY
# ========================================
ALLOWED_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW=60000  # 1 minute in ms
RATE_LIMIT_MAX=100       # Max requests per window

# ========================================
# FEATURES FLAGS (Optional)
# ========================================
ENABLE_REGISTRATION=false
ENABLE_EMAIL_VERIFICATION=false
ENABLE_DOCUMENT_MODERATION=true
```

### 5.3. Environment Variable Loading Priority

```plaintext
Next.js Environment Loading Order:
1. .env.local                (Highest priority, gitignored)
2. .env.development          (NODE_ENV === 'development')
3. .env.production           (NODE_ENV === 'production')
4. .env                      (Lowest priority)
```

### 5.4. Accessing Environment Variables

```javascript
// Server-side only (API routes, Server Components)
const dbUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;

// Client-side (Must have NEXT_PUBLIC_ prefix)
const appUrl = process.env.NEXT_PUBLIC_APP_URL;
```

**Security Rule**:
⚠️ **NEVER** expose secrets with `NEXT_PUBLIC_` prefix!

---

## 6. DEPLOYMENT ARCHITECTURE

### 6.1. Recommended Deployment Stack

```plaintext
╔═══════════════════════════════════════════╗
║  PRODUCTION DEPLOYMENT ARCHITECTURE       ║
╠═══════════════════════════════════════════╣
║                                           ║
║  ┌────────────────────────────────────┐  ║
║  │   CDN (Cloudflare / CloudFront)    │  ║
║  │   - Static assets caching          │  ║
║  │   - DDoS protection                │  ║
║  └────────────┬───────────────────────┘  ║
║               ↓                           ║
║  ┌────────────────────────────────────┐  ║
║  │   Reverse Proxy (Nginx)            │  ║
║  │   - SSL/TLS termination            │  ║
║  │   - Load balancing                 │  ║
║  │   - Rate limiting                  │  ║
║  └────────────┬───────────────────────┘  ║
║               ↓                           ║
║  ┌────────────────────────────────────┐  ║
║  │   Next.js Application (Node.js)    │  ║
║  │   - Docker containers              │  ║
║  │   - PM2 / Kubernetes               │  ║
║  │   - Horizontal scaling (3+ nodes)  │  ║
║  └────┬───────────────────────────┬───┘  ║
║       ↓                           ↓       ║
║  ┌────────────┐          ┌──────────────┐║
║  │  Database  │          │  File Storage│║
║  │ SQL Server │          │  (S3/Azure)  │║
║  │ (Managed)  │          │              │║
║  └────────────┘          └──────────────┘║
║                                           ║
╚═══════════════════════════════════════════╝
```

### 6.2. Docker Configuration

#### Dockerfile:

```dockerfile
# Dockerfile
FROM node:20-alpine AS base

# Install dependencies
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Build application
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client
RUN npx prisma generate

# Build Next.js
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
```

#### docker-compose.yml:

```yaml
version: '3.8'

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
      - JWT_SECRET=${JWT_SECRET}
    depends_on:
      - db
    restart: unless-stopped
    networks:
      - edulib-network

  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      - ACCEPT_EULA=Y
      - SA_PASSWORD=${DB_PASSWORD}
    ports:
      - "1433:1433"
    volumes:
      - mssql-data:/var/opt/mssql
    restart: unless-stopped
    networks:
      - edulib-network

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - app
    restart: unless-stopped
    networks:
      - edulib-network

volumes:
  mssql-data:

networks:
  edulib-network:
    driver: bridge
```

### 6.3. Nginx Reverse Proxy Configuration

```nginx
# nginx.conf
upstream nextjs_upstream {
  server app:3000;
}

server {
  listen 80;
  server_name edulibai.edu.vn;
  
  # Redirect HTTP to HTTPS
  return 301 https://$server_name$request_uri;
}

server {
  listen 443 ssl http2;
  server_name edulibai.edu.vn;
  
  # SSL Configuration
  ssl_certificate /etc/nginx/ssl/cert.pem;
  ssl_certificate_key /etc/nginx/ssl/key.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;
  ssl_prefer_server_ciphers on;
  
  # Security Headers
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  add_header X-Frame-Options "DENY" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header X-XSS-Protection "1; mode=block" always;
  
  # Rate Limiting
  limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
  limit_req zone=api_limit burst=20 nodelay;
  
  # Proxy settings
  location / {
    proxy_pass http://nextjs_upstream;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache_bypass $http_upgrade;
    
    # Timeouts
    proxy_connect_timeout 60s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;
  }
  
  # Static assets caching
  location /_next/static {
    proxy_pass http://nextjs_upstream;
    proxy_cache_valid 200 60m;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }
  
  # File uploads
  client_max_body_size 50M;
}
```

### 6.4. CI/CD Pipeline (GitHub Actions Example)

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Build application
        run: npm run build
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
          JWT_SECRET: ${{ secrets.JWT_SECRET }}
      
      - name: Build Docker image
        run: docker build -t edulibai:${{ github.sha }} .
      
      - name: Push to Container Registry
        run: |
          echo ${{ secrets.DOCKER_PASSWORD }} | docker login -u ${{ secrets.DOCKER_USERNAME }} --password-stdin
          docker tag edulibai:${{ github.sha }} yourregistry/edulibai:latest
          docker push yourregistry/edulibai:latest
      
      - name: Deploy to Server
        uses: appleboy/ssh-action@v0.1.5
        with:
          host: ${{ secrets.SERVER_HOST }}
          username: ${{ secrets.SERVER_USER }}
          key: ${{ secrets.SSH_PRIVATE_KEY }}
          script: |
            cd /opt/edulibai
            docker-compose pull
            docker-compose up -d
            docker system prune -af
```

### 6.5. Database Migration Strategy

```bash
# Production deployment checklist

# 1. Backup database
npx prisma db execute --file backup.sql --schema prisma/schema.prisma

# 2. Run migrations
npx prisma migrate deploy

# 3. Verify migration
npx prisma migrate status

# 4. If rollback needed:
# Restore from backup
```

**Zero-downtime deployment**:
1. Blue-Green deployment
2. Rolling updates (Kubernetes)
3. Database migrations before app deployment

---

## 7. MONITORING & LOGGING

### 7.1. Application Logging

```javascript
// lib/logger.js
import winston from "winston";

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    // Console output
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
    
    // File output
    new winston.transports.File({
      filename: "logs/error.log",
      level: "error",
    }),
    new winston.transports.File({
      filename: "logs/combined.log",
    }),
  ],
});

export default logger;
```

**Usage**:
```javascript
import logger from "@/lib/logger";

logger.info("User logged in", { userId, username });
logger.error("Database connection failed", { error: err.message });
logger.warn("Rate limit exceeded", { ip: req.ip });
```

### 7.2. Performance Monitoring

```javascript
// lib/monitoring/performance.js
export function measurePerformance(operationName, fn) {
  return async (...args) => {
    const startTime = performance.now();
    
    try {
      const result = await fn(...args);
      const duration = performance.now() - startTime;
      
      logger.info(`Performance: ${operationName}`, {
        duration: `${duration.toFixed(2)}ms`,
      });
      
      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      logger.error(`Performance (failed): ${operationName}`, {
        duration: `${duration.toFixed(2)}ms`,
        error: error.message,
      });
      throw error;
    }
  };
}
```

**Usage**:
```javascript
const searchDocuments = measurePerformance("hybrid-search", async (query) => {
  // Search logic...
});
```

### 7.3. Error Tracking (Sentry Integration - Optional)

```javascript
// lib/monitoring/sentry.js
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1, // 10% of transactions
  
  beforeSend(event, hint) {
    // Filter out sensitive data
    if (event.request) {
      delete event.request.cookies;
      delete event.request.headers?.Authorization;
    }
    return event;
  },
});

export default Sentry;
```

### 7.4. Health Check Endpoints

```javascript
// app/api/health/route.js
export async function GET() {
  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;
    
    // Check external services
    const ollamaHealthy = await checkOllama();
    
    return Response.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      services: {
        database: "up",
        ollama: ollamaHealthy ? "up" : "down",
      },
    });
  } catch (error) {
    return Response.json({
      status: "unhealthy",
      error: error.message,
    }, { status: 503 });
  }
}

async function checkOllama() {
  try {
    const res = await fetch(`${process.env.OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
```

### 7.5. Metrics & Analytics

**Key Metrics to Track**:

```plaintext
┌─────────────────────────────────────────┐
│  APPLICATION METRICS                    │
├─────────────────────────────────────────┤
│  Performance:                           │
│  ├─ API response times (p50, p95, p99)  │
│  ├─ Database query times                │
│  ├─ RAG pipeline execution time         │
│  └─ File upload/processing time         │
│                                         │
│  Business:                              │
│  ├─ Daily active users (DAU)            │
│  ├─ Documents uploaded per day          │
│  ├─ Search queries per day              │
│  ├─ RAG chat messages per day           │
│  └─ Document downloads per day          │
│                                         │
│  Errors:                                │
│  ├─ 4xx error rate (client errors)      │
│  ├─ 5xx error rate (server errors)      │
│  ├─ Failed login attempts               │
│  └─ Failed document processing          │
│                                         │
│  Infrastructure:                        │
│  ├─ CPU usage                           │
│  ├─ Memory usage                        │
│  ├─ Disk I/O                            │
│  └─ Network bandwidth                   │
└─────────────────────────────────────────┘
```

---

## 8. ERROR HANDLING STRATEGY

### 8.1. API Error Response Format

**Standardized error response**:

```typescript
interface APIErrorResponse {
  success: false;
  message: string;              // User-friendly message
  error?: string;               // Technical error (dev mode only)
  code?: string;                // Error code (e.g., "TOKEN_EXPIRED")
  details?: Record<string, any>; // Additional context
}
```

**Example**:
```json
{
  "success": false,
  "message": "Access token expired",
  "code": "TOKEN_EXPIRED",
  "details": {
    "expiresAt": "2024-12-21T10:30:00Z"
  }
}
```

### 8.2. Global Error Handler

```javascript
// lib/errors/handler.js
export class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
  }
}

export function handleAPIError(error, req) {
  // Log error
  logger.error("API Error", {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
  });
  
  // Operational errors (expected)
  if (error.isOperational) {
    return Response.json({
      success: false,
      message: error.message,
      code: error.code,
    }, { status: error.statusCode });
  }
  
  // Programming errors (unexpected)
  return Response.json({
    success: false,
    message: process.env.NODE_ENV === "production" 
      ? "An unexpected error occurred" 
      : error.message,
  }, { status: 500 });
}
```

### 8.3. Frontend Error Boundaries

```javascript
// components/ErrorBoundary.jsx
"use client";

import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  
  componentDidCatch(error, errorInfo) {
    console.error("Error caught by boundary:", error, errorInfo);
    // Send to Sentry or other error tracking
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="max-w-md p-6 bg-white rounded-2xl shadow-lg text-center">
            <div className="text-5xl mb-4">⚠️</div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              Đã xảy ra lỗi
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              Chúng tôi xin lỗi vì sự bất tiện này. Vui lòng làm mới trang.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
            >
              Làm mới trang
            </button>
          </div>
        </div>
      );
    }
    
    return this.props.children;
  }
}
```

**Usage**:
```javascript
// app/layout.tsx
export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </body>
    </html>
  );
}
```

---

## 9. PERFORMANCE & OPTIMIZATION

### 9.1. Database Query Optimization

```javascript
// ✅ GOOD: Select only needed fields
const users = await prisma.user.findMany({
  select: {
    UserId: true,
    Username: true,
    FullName: true,
    // Don't select PasswordHash!
  },
  where: { SchoolId: schoolId },
});

// ✅ GOOD: Use indexes
// Schema includes indexes on frequently queried fields:
// - Username (unique index)
// - SchoolId + CreatedAt (composite index)
// - DocumentCode (unique index)

// ✅ GOOD: Pagination
const documents = await prisma.document.findMany({
  skip: (page - 1) * pageSize,
  take: pageSize,
  orderBy: { CreatedAt: "desc" },
});

// ❌ BAD: N+1 queries
for (const doc of documents) {
  const school = await prisma.school.findUnique({
    where: { SchoolId: doc.SchoolId },
  });
}

// ✅ GOOD: Include relations
const documents = await prisma.document.findMany({
  include: {
    School: true,
    DocumentType: true,
  },
});
```

### 9.2. Caching Strategy

```javascript
// lib/cache/redis.js (If Redis available)
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL);

export async function cacheGet(key) {
  const cached = await redis.get(key);
  return cached ? JSON.parse(cached) : null;
}

export async function cacheSet(key, value, ttl = 300) {
  await redis.set(key, JSON.stringify(value), "EX", ttl);
}

// Usage in API
export async function GET(request) {
  const cacheKey = `documents:recent:${schoolId}`;
  
  // Try cache first
  let documents = await cacheGet(cacheKey);
  
  if (!documents) {
    // Cache miss - fetch from DB
    documents = await prisma.document.findMany({...});
    await cacheSet(cacheKey, documents, 300); // 5 minutes
  }
  
  return Response.json({ success: true, data: documents });
}
```

### 9.3. Next.js Performance Optimizations

```javascript
// 1. Image Optimization (if using Next.js Image)
import Image from "next/image";
<Image
  src="/cover.jpg"
  width={300}
  height={400}
  alt="Document cover"
  loading="lazy"
/>

// 2. Dynamic Imports (Code Splitting)
import dynamic from "next/dynamic";
const HeavyComponent = dynamic(() => import("./HeavyComponent"), {
  loading: () => <div>Loading...</div>,
  ssr: false, // Client-side only if needed
});

// 3. React Server Components (Default in App Router)
// Use server components for data fetching
async function DocumentList() {
  const documents = await prisma.document.findMany();
  return <div>...</div>;
}

// 4. Streaming with Suspense
import { Suspense } from "react";
<Suspense fallback={<Loading />}>
  <DocumentList />
</Suspense>
```

### 9.4. API Response Optimization

```javascript
// Compress responses
import compression from "compression";

// Use in middleware or Next.js config
export const config = {
  api: {
    responseLimit: "50mb",
  },
};

// Paginate large datasets
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "20");
  
  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.document.count(),
  ]);
  
  return Response.json({
    success: true,
    data: documents,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}
```


---

## 10. CODING STANDARDS & BEST PRACTICES

### 10.1. Code Style Guidelines

```javascript
// ✅ GOOD: Naming Conventions

// PascalCase for components
function DocumentCard() {}
export default DocumentCard;

// camelCase for variables and functions
const documentList = [];
function fetchDocuments() {}

// UPPER_SNAKE_CASE for constants
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const API_BASE_URL = "https://api.example.com";

// Descriptive names
const user = await prisma.user.findUnique(...); // ✅
const u = await prisma.user.findUnique(...);    // ❌

// Boolean prefixes
const isLoading = true;
const hasPermission = false;
const shouldUpdate = true;
```

### 10.2. File Organization

```plaintext
📁 PROJECT STRUCTURE BEST PRACTICES

app/
├── (dashboard)/              ← Route groups
│   ├── admin/               ← Feature-based folders
│   ├── student/
│   └── librarian/
├── api/                     ← API routes
│   ├── auth/
│   ├── documents/
│   └── search/
└── login/                   ← Public pages

components/
├── ActivityHistoryPage.jsx  ← Feature components (PascalCase)
├── Toast.jsx                ← Shared components
└── ui/                      ← UI primitives (future)

lib/
├── auth/                    ← Business logic grouped by domain
│   ├── jwt.js
│   ├── password.js
│   └── require-auth.js
├── documents/
├── rag/
└── search/

prisma/
├── schema.prisma            ← Single source of truth
└── migrations/              ← Version-controlled migrations
```

### 10.3. Comment Guidelines

```javascript
// ✅ GOOD: Comments explain "WHY", not "WHAT"

// Use cooldown to prevent token refresh spam
if (now - lastRefreshTimeRef.current < 5 * 60 * 1000) {
  return;
}

// ❌ BAD: Comment repeats code
// Check if now minus last refresh time is less than 5 minutes
if (now - lastRefreshTimeRef.current < 5 * 60 * 1000) {
  return;
}

// ✅ GOOD: Document complex algorithms
/**
 * Reciprocal Rank Fusion (RRF) algorithm
 * Combines BM25 and Vector search results with the formula:
 * RRF(d) = Σ(1 / (k + rank(d)))
 * where k=60 (empirically determined constant)
 * 
 * @param {Array} bm25Results - Ranked list from BM25
 * @param {Array} vectorResults - Ranked list from vector search
 * @param {number} k - RRF constant (default: 60)
 * @returns {Array} Fused and re-ranked results
 */
function reciprocalRankFusion(bm25Results, vectorResults, k = 60) {
  // Implementation...
}
```

### 10.4. Error Handling Patterns

```javascript
// ✅ GOOD: Try-catch with specific error handling
export async function POST(request) {
  try {
    const body = await request.json();
    
    // Validation
    if (!body.username || !body.password) {
      return Response.json({
        success: false,
        message: "Username and password required",
      }, { status: 400 });
    }
    
    // Business logic
    const user = await loginUser(body);
    
    return Response.json({
      success: true,
      data: user,
    });
    
  } catch (error) {
    // Log for debugging
    logger.error("Login failed", { error: error.message });
    
    // User-friendly error
    return Response.json({
      success: false,
      message: "Login failed. Please check your credentials.",
    }, { status: 401 });
  }
}

// ❌ BAD: Silent failures
try {
  await someOperation();
} catch (error) {
  // Don't do nothing!
}

// ❌ BAD: Catching without logging
try {
  await someOperation();
} catch {
  return { success: false };
}
```

### 10.5. Async/Await Best Practices

```javascript
// ✅ GOOD: Parallel execution when possible
const [users, documents, schools] = await Promise.all([
  prisma.user.count(),
  prisma.document.count(),
  prisma.school.count(),
]);

// ❌ BAD: Sequential when not needed
const users = await prisma.user.count();
const documents = await prisma.document.count();
const schools = await prisma.school.count();

// ✅ GOOD: Error handling in Promise.all
const results = await Promise.allSettled([
  fetchUsers(),
  fetchDocuments(),
  fetchSchools(),
]);

results.forEach((result, index) => {
  if (result.status === "rejected") {
    logger.error(`Operation ${index} failed`, { error: result.reason });
  }
});
```

### 10.6. React Best Practices

```javascript
// ✅ GOOD: Memoize expensive computations
const sortedDocuments = useMemo(() => {
  return documents.sort((a, b) => b.createdAt - a.createdAt);
}, [documents]);

// ✅ GOOD: Stable function references
const handleClick = useCallback(() => {
  // Handler logic
}, [dependencies]);

// ✅ GOOD: Cleanup side effects
useEffect(() => {
  const interval = setInterval(() => {
    fetchNotifications();
  }, 5000);
  
  return () => clearInterval(interval); // Cleanup
}, []);

// ❌ BAD: Missing dependency array
useEffect(() => {
  fetchData(); // Runs on every render!
});

// ✅ GOOD: Conditional rendering
{isLoading && <Spinner />}
{error && <ErrorMessage error={error} />}
{data && <DataDisplay data={data} />}

// ❌ BAD: Ternary hell
{isLoading ? <Spinner /> : error ? <ErrorMessage /> : data ? <DataDisplay /> : null}
```

### 10.7. TypeScript Usage (Where Applicable)

```typescript
// ✅ GOOD: Explicit types for API responses
interface APIResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

async function fetchDocuments(): Promise<APIResponse<Document[]>> {
  // Implementation
}

// ✅ GOOD: Enum for constants
enum UserRole {
  SUPER_ADMIN = "SUPER_ADMIN",
  SCHOOL_ADMIN = "SCHOOL_ADMIN",
  LIBRARIAN = "LIBRARIAN",
  STUDENT = "STUDENT",
}

// ✅ GOOD: Type guards
function isStudent(user: User): user is Student {
  return user.roles.includes(UserRole.STUDENT);
}
```

---

## 11. SECURITY CHECKLIST

### 11.1. Pre-Deployment Security Audit

```plaintext
☑️ SECURITY CHECKLIST

AUTHENTICATION & AUTHORIZATION:
□ JWT secret is strong and unique (not "secret")
□ Tokens expire appropriately (15 min access, 7 days refresh)
□ Refresh tokens stored in HttpOnly cookies
□ Role-based permissions enforced on all protected routes
□ School-based access control verified

API SECURITY:
□ All inputs validated and sanitized
□ SQL injection prevented (using Prisma ORM)
□ XSS prevention (React auto-escaping + DOMPurify where needed)
□ CSRF protection enabled (SameSite cookies)
□ CORS properly configured (no wildcard in production)
□ Rate limiting implemented
□ File upload validation (type, size, content)

DATA PROTECTION:
□ Passwords hashed with bcrypt (salt rounds ≥ 10)
□ Sensitive data never logged (passwords, tokens, API keys)
□ Database connection encrypted (TLS/SSL)
□ Environment variables secured (.env not committed)
□ API keys rotated regularly

INFRASTRUCTURE:
□ HTTPS enforced (redirect HTTP → HTTPS)
□ Security headers configured (CSP, HSTS, X-Frame-Options)
□ Database backups automated and tested
□ Error messages don't leak sensitive info
□ Debug mode disabled in production

DEPENDENCIES:
□ All packages up-to-date (npm audit)
□ No known vulnerabilities (npm audit fix)
□ Unnecessary packages removed
□ License compliance checked

MONITORING:
□ Error tracking configured (Sentry or similar)
□ Logging implemented (Winston or similar)
□ Health check endpoints working
□ Alerting set up for critical errors
```

### 11.2. OWASP Top 10 Protection

```plaintext
╔═══════════════════════════════════════════╗
║  OWASP TOP 10 (2021) PROTECTIONS          ║
╠═══════════════════════════════════════════╣
║  A01: Broken Access Control               ║
║  ✅ RBAC + School-based access control    ║
║  ✅ JWT verification on all protected APIs║
║                                           ║
║  A02: Cryptographic Failures              ║
║  ✅ Bcrypt for passwords                  ║
║  ✅ HTTPS enforced                        ║
║  ✅ Secure cookie flags                   ║
║                                           ║
║  A03: Injection                           ║
║  ✅ Prisma ORM (parameterized queries)    ║
║  ✅ Input validation with Zod             ║
║                                           ║
║  A04: Insecure Design                     ║
║  ✅ Least privilege principle             ║
║  ✅ Defense in depth (multiple layers)    ║
║                                           ║
║  A05: Security Misconfiguration           ║
║  ✅ Security headers configured           ║
║  ✅ Debug mode off in production          ║
║  ✅ Default credentials changed           ║
║                                           ║
║  A06: Vulnerable & Outdated Components    ║
║  ✅ Dependencies updated regularly         ║
║  ✅ npm audit run in CI/CD                ║
║                                           ║
║  A07: Identification & Auth Failures      ║
║  ✅ Strong password policy                ║
║  ✅ Account lockout after failed attempts ║
║  ✅ Secure session management             ║
║                                           ║
║  A08: Software & Data Integrity Failures  ║
║  ✅ CI/CD pipeline with verified builds   ║
║  ✅ Dependency integrity (package-lock)   ║
║                                           ║
║  A09: Security Logging & Monitoring       ║
║  ✅ Comprehensive logging (Winston)       ║
║  ✅ Error tracking (Sentry recommended)   ║
║  ✅ Failed login attempts logged          ║
║                                           ║
║  A10: Server-Side Request Forgery         ║
║  ✅ URL validation for external requests  ║
║  ✅ Whitelist for allowed domains         ║
║                                           ║
╚═══════════════════════════════════════════╝
```

---

## 12. DISASTER RECOVERY & BACKUP

### 12.1. Backup Strategy

```plaintext
╔═══════════════════════════════════════════╗
║  BACKUP & RECOVERY STRATEGY               ║
╠═══════════════════════════════════════════╣
║  DATABASE BACKUPS:                        ║
║  ├─ Frequency: Daily (automated)          ║
║  ├─ Retention: 30 days                    ║
║  ├─ Storage: Encrypted off-site           ║
║  ├─ Type: Full backup + incremental       ║
║  └─ Testing: Monthly restore drill        ║
║                                           ║
║  FILE STORAGE BACKUPS:                    ║
║  ├─ Frequency: Real-time replication      ║
║  ├─ Storage: S3/Azure with versioning     ║
║  ├─ Retention: 90 days                    ║
║  └─ Testing: Quarterly recovery test      ║
║                                           ║
║  APPLICATION CODE:                        ║
║  ├─ Version control: Git (GitHub)         ║
║  ├─ Branches: main, develop, feature/*    ║
║  ├─ Tags: Every production release        ║
║  └─ Protected: main branch requires PR    ║
║                                           ║
║  CONFIGURATION:                           ║
║  ├─ .env.example committed (no secrets)   ║
║  ├─ Secrets in vault (HashiCorp/AWS)      ║
║  ├─ Infrastructure as Code (Terraform)    ║
║  └─ Documented in runbooks                ║
║                                           ║
╚═══════════════════════════════════════════╝
```

### 12.2. Database Backup Script

```bash
#!/bin/bash
# scripts/backup-database.sh

set -e  # Exit on error

# Configuration
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/edulibai"
DATABASE_NAME="EduLibAI"
RETENTION_DAYS=30

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Backup database
echo "Starting database backup..."
sqlcmd -S localhost -U sa -P "$DB_PASSWORD" \
  -Q "BACKUP DATABASE [$DATABASE_NAME] TO DISK = '/tmp/backup_$DATE.bak' WITH FORMAT"

# Move backup to storage
mv "/tmp/backup_$DATE.bak" "$BACKUP_DIR/backup_$DATE.bak"

# Compress
gzip "$BACKUP_DIR/backup_$DATE.bak"

# Upload to S3 (optional)
aws s3 cp "$BACKUP_DIR/backup_$DATE.bak.gz" \
  "s3://edulibai-backups/database/backup_$DATE.bak.gz"

# Remove old backups
find "$BACKUP_DIR" -name "backup_*.bak.gz" -mtime +$RETENTION_DAYS -delete

echo "Backup completed successfully: backup_$DATE.bak.gz"
```

**Automate with cron**:
```cron
# Run daily at 2 AM
0 2 * * * /opt/edulibai/scripts/backup-database.sh >> /var/log/backup.log 2>&1
```

### 12.3. Disaster Recovery Plan

```plaintext
╔═══════════════════════════════════════════╗
║  DISASTER RECOVERY RUNBOOK                ║
╠═══════════════════════════════════════════╣
║  SCENARIO 1: Database Corruption          ║
║  1. Stop application servers              ║
║  2. Restore from latest backup:           ║
║     sqlcmd RESTORE DATABASE [...bak]      ║
║  3. Run migrations if needed              ║
║  4. Verify data integrity                 ║
║  5. Restart application servers           ║
║  6. Monitor for errors                    ║
║                                           ║
║  SCENARIO 2: Application Server Failure   ║
║  1. Health check fails (automated)        ║
║  2. Load balancer routes to healthy nodes ║
║  3. Spin up new instance (auto-scaling)   ║
║  4. Deploy latest Docker image            ║
║  5. Register with load balancer           ║
║                                           ║
║  SCENARIO 3: Complete Infrastructure Loss ║
║  1. Spin up new infrastructure (IaC)      ║
║  2. Restore database from backup          ║
║  3. Deploy application from Git           ║
║  4. Restore file storage from S3          ║
║  5. Update DNS records                    ║
║  6. Verify all services operational       ║
║                                           ║
║  RTO (Recovery Time Objective): 4 hours   ║
║  RPO (Recovery Point Objective): 1 hour   ║
║                                           ║
╚═══════════════════════════════════════════╝
```

### 12.4. Incident Response

```plaintext
1. DETECTION
   └─ Automated alerts (Sentry, monitoring)
   └─ User reports (support tickets)

2. ASSESSMENT
   └─ Determine severity (P1-P4)
   └─ Identify affected systems
   └─ Estimate user impact

3. CONTAINMENT
   └─ Isolate affected components
   └─ Enable maintenance mode if needed
   └─ Prevent data loss

4. RESOLUTION
   └─ Fix root cause
   └─ Deploy patch
   └─ Verify fix in staging first

5. RECOVERY
   └─ Restore normal operations
   └─ Monitor for recurrence
   └─ Notify users

6. POST-MORTEM
   └─ Document incident
   └─ Identify lessons learned
   └─ Update runbooks
   └─ Implement preventive measures
```

---

## 13. PRODUCTION READINESS CHECKLIST

```plaintext
✅ PRE-LAUNCH CHECKLIST

PERFORMANCE:
□ Load testing completed (1000+ concurrent users)
□ Database queries optimized (< 100ms p95)
□ Static assets cached (CDN configured)
□ Bundle size analyzed and minimized
□ Lazy loading implemented for heavy components

SECURITY:
□ Security audit completed (see section 11.1)
□ Penetration testing performed
□ SSL certificate installed and auto-renewal configured
□ Secrets rotated (all API keys, JWT secret, DB passwords)
□ Security headers verified (securityheaders.com)

MONITORING:
□ Error tracking configured (Sentry)
□ Logging aggregation set up (ELK/CloudWatch)
□ Uptime monitoring (Pingdom/UptimeRobot)
□ Performance monitoring (New Relic/DataDog)
□ Alerting configured (PagerDuty/Slack)

BACKUP & RECOVERY:
□ Automated backups tested and verified
□ Disaster recovery plan documented
□ Backup restoration tested successfully
□ Runbooks written for common incidents

DOCUMENTATION:
□ API documentation (Swagger/OpenAPI)
□ Deployment documentation
□ Runbooks for operations team
□ User guides for end-users

COMPLIANCE:
□ Terms of Service & Privacy Policy published
□ Cookie consent (if EU users)
□ Data retention policies defined
□ GDPR compliance (if applicable)
□ Accessibility (WCAG 2.1 AA minimum)

OPERATIONS:
□ CI/CD pipeline tested
□ Rollback procedure documented and tested
□ Database migration strategy defined
□ Zero-downtime deployment verified
□ Support channels established
```