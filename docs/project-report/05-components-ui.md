## MỤC LỤC

1. [Tổng quan kiến trúc Frontend](#1-tổng-quan-kiến-trúc-frontend)
2. [Component Architecture](#2-component-architecture)
3. [Design System & Styling](#3-design-system--styling)
4. [Layout System](#4-layout-system)
5. [Shared Components](#5-shared-components)
6. [Feature-Specific Components](#6-feature-specific-components)
7. [State Management Patterns](#7-state-management-patterns)
8. [UI/UX Flows & User Journeys](#8-uiux-flows--user-journeys)
9. [Responsive Design Strategy](#9-responsive-design-strategy)
10. [Performance Optimizations](#10-performance-optimizations)

---

## 1. TỔNG QUAN KIẾN TRÚC FRONTEND

### 1.1. Tech Stack Frontend

```plaintext
📦 FRONTEND TECHNOLOGY STACK
┌─────────────────────────────────────────────────┐
│ Framework       : Next.js 16 (App Router)       │
│ UI Library      : React 19 RC                   │
│ Language        : TypeScript + JSX              │
│ Styling         : Tailwind CSS 4               │
│ Icons           : Emoji + Custom SVG            │
│ State Mgmt      : React Hooks + Context API     │
│ Forms           : Native HTML5                  │
│ Routing         : Next.js App Router            │
│ Client Storage  : LocalStorage API              │
└─────────────────────────────────────────────────┘
```

### 1.2. Kiến trúc Component Pattern

```plaintext
📐 COMPONENT ARCHITECTURE LAYERS
┌───────────────────────────────────────────────┐
│                   APP LAYER                    │
│  (Page Components - Next.js App Router)       │
│            app/*/page.jsx                     │
├───────────────────────────────────────────────┤
│                LAYOUT LAYER                    │
│  (Shared Layouts với Sidebar + Header)       │
│        app/*/layout.jsx                       │
├───────────────────────────────────────────────┤
│            FEATURE COMPONENTS                  │
│  (Business-specific UI modules)               │
│      components/*.jsx                          │
├───────────────────────────────────────────────┤
│            SHARED/COMMON COMPONENTS            │
│  (Reusable atoms/molecules)                   │
│      components/ui/*.jsx                       │
├───────────────────────────────────────────────┤
│            UTILITY HOOKS & CONTEXTS            │
│  (State management & side effects)            │
│      lib/hooks/*.js                            │
└───────────────────────────────────────────────┘
```

### 1.3. Routing & Navigation Structure

```plaintext
🗺️ APP ROUTING STRUCTURE (Next.js App Router)

/                            → Root redirect to /login
├── login/                   → Trang đăng nhập chung
│   └── page.jsx            (LoginPage - Animated UI)
│
├── admin/                   → Super Admin Dashboard
│   ├── layout.jsx          (AdminLayout với Sidebar)
│   ├── page.jsx            (Dashboard Overview)
│   ├── schools/            → Quản lý trường học
│   ├── users/              → Quản lý người dùng
│   ├── documents/          → Quản lý tài liệu
│   ├── activity/           → Lịch sử hoạt động
│   ├── search/             → Tìm kiếm nâng cao
│   ├── licenses/           → Bản quyền & RAG
│   ├── benchmark/          → Thử nghiệm benchmark
│   └── notifications/      → Trung tâm thông báo
│
├── school-admin/           → School Admin Dashboard
│   ├── layout.jsx         (Shared layout pattern)
│   ├── page.jsx
│   └── ...                (Tương tự /admin nhưng scope riêng)
│
├── librarian/              → Librarian/Teacher Portal
│   ├── layout.jsx
│   ├── page.jsx
│   ├── documents/         → Upload & Quản lý học liệu
│   ├── collections/       → Bộ sưu tập
│   ├── bookmarks/         → Đánh dấu tài liệu
│   ├── requests/          → Duyệt yêu cầu mượn
│   └── search/            → Tra cứu & đánh giá Search
│
└── student/               → Student Learning Portal
    ├── layout.jsx
    ├── page.jsx          (Dashboard với Hero Banner)
    ├── documents/        → Kho học liệu liên trường
    ├── ai-assistant/     → Trợ lý RAG AI
    ├── my-library/       → Góc học tập cá nhân
    ├── my-requests/      → Phiếu mượn liên trường
    ├── personal/         → Hồ sơ cá nhân
    └── search/           → Tìm kiếm thông minh
```

### 1.4. Component Patterns đang sử dụng

| Pattern                     | Mô tả                                              | Ví dụ Component                      |
| --------------------------- | -------------------------------------------------- | ------------------------------------ |
| **Server Components**       | Render trên server, không có interactivity         | `app/*/page.tsx` (layout root)       |
| **Client Components**       | "use client", có useState/useEffect                | Tất cả feature components            |
| **Layout Components**       | Shared shell cho nhiều pages                       | `AdminLayout`, `StudentLayout`       |
| **Compound Components**     | Parent-child pattern với shared context            | `Toast` + `ToastProvider`            |
| **Custom Hooks**            | Tái sử dụng logic giữa components                  | `useResponsiveSidebar`, `useToast`   |
| **Render Props**            | Function as children (ít dùng)                     | —                                    |
| **Higher-Order Components** | Wrapper components (ít dùng, prefer hooks)         | —                                    |
| **Controlled Components**   | Form inputs với useState                           | Tất cả forms                         |

---

## 2. COMPONENT ARCHITECTURE

### 2.1. Shared Components (Dùng chung toàn hệ thống)

#### A. Toast Notification System (`components/Toast.jsx`)

**Mô tả**: Hệ thống thông báo toast floating, hiển thị ở góc phải màn hình

**API & Usage**:
```javascript
import { useToast } from "@/components/Toast";

const MyComponent = () => {
  const toast = useToast();
  
  // 3 loại toast
  toast.success("Thành công!", "Tiêu đề (optional)");
  toast.error("Có lỗi xảy ra!", "Lỗi hệ thống");
  toast.info("Thông tin", "Chi tiết...");
};
```

**Features**:
- ✅ 3 loại: Success (xanh), Error (đỏ), Info (xanh dương)
- ✅ Auto-dismiss sau 3.5-5 giây
- ✅ Icon SVG chuẩn (tick, cross, info)
- ✅ Click nút X để đóng thủ công
- ✅ Stacking multiple toasts
- ✅ Animation: slideInRight + fade
- ✅ Global API: `window.notify` (không cần hook)

**UI Structure**:
```plaintext
┌────────────────────────────────┐
│  [Icon]  Title                │  [X]
│          Message text...      │
└────────────────────────────────┘
```

#### B. Token Auto Refresher (`components/TokenAutoRefresher.jsx`)

**Mô tả**: Background service tự động làm mới access_token

**Cơ chế hoạt động**:
```plaintext
╔════════════════════════════════════════════╗
║   CƠ CHẾ TỰ ĐỘNG LÀM MỚI TOKEN           ║
╠════════════════════════════════════════════╣
║ 1. Access Token: 15 phút TTL              ║
║ 2. Refresh Token: 7 ngày TTL (cookie)    ║
║ 3. Interval: Làm mới mỗi 10 phút          ║
║ 4. Cooldown: 5 phút (tránh spam)          ║
║ 5. Trigger Event: "auth:logout"           ║
║ 6. Fail → redirect /login (401)           ║
╚════════════════════════════════════════════╝
```

**Features**:
- ⏰ Polling interval: 10 phút
- 🛡️ Cooldown mechanism: 5 phút
- 🔄 Tự động làm mới khi focus window
- 🚫 Dừng ngay lập tức khi logout
- ⚠️ Redirect /login khi refresh_token hết hạn

#### C. Notification Dropdown (`components/NotificationDropdown.jsx`)

**Mô tả**: Chuông thông báo real-time với dropdown

**UI Flow**:
```plaintext
┌─────────────────────────────────┐
│  🔔 (Badge: 3)                  │ ← Click to open
├─────────────────────────────────┤
│ Thông báo    [Đọc tất cả (3)]  │
├─────────────────────────────────┤
│ ✓ Xử lý tài liệu thành công    │  ← Unread (amber bg)
│   "File ABC.pdf đã hoàn tất"    │
│   12:45 - 21/12                 │
├─────────────────────────────────┤
│ ⚠ Yêu cầu mượn mới              │
│   "Sinh viên X yêu cầu..."      │
│   10:30 - 21/12                 │
├─────────────────────────────────┤
│ Xem tất cả thông báo →          │
└─────────────────────────────────┘
```

**Features**:
- 🔴 Real-time polling mỗi 5 giây
- 🔔 Auto toast khi có thông báo mới
- 📍 Badge counter (unread count)
- 🎨 4 loại: SUCCESS, ERROR, WARNING, INFO
- ✅ Đánh dấu đã đọc từng notification
- ✅ Đánh dấu tất cả
- 🔗 Link to notification center

**Polling Mechanism**:
```javascript
useEffect(() => {
  fetchNotifications(false); // Initial load
  
  // Real-time polling mỗi 5 giây
  const interval = setInterval(() => {
    fetchNotifications(true); // isPolling = true
  }, 5000);
  
  return () => clearInterval(interval);
}, []);
```

#### D. User Profile Modal (`components/UserProfileModal.jsx`)

**Mô tả**: Modal 2-tab cho cập nhật profile và đổi mật khẩu

**Tab Structure**:
```plaintext
┌────────────────────────────────────┐
│  👤 Quản Lý Tài Khoản      [X]    │
│  @username                         │
├────────────────────────────────────┤
│ [Thông tin cá nhân] [Đổi mật khẩu]│ ← Tabs
├────────────────────────────────────┤
│                                    │
│  TAB 1: Profile                    │
│  - Username (disabled)             │
│  - Họ và tên *                     │
│  - Email                           │
│                                    │
│  TAB 2: Password                   │
│  - Mật khẩu hiện tại *             │
│  - Mật khẩu mới *                  │
│  - Xác nhận mật khẩu mới *         │
│                                    │
├────────────────────────────────────┤
│            [Hủy]  [Lưu thay đổi]  │
└────────────────────────────────────┘
```

**API Integration**:
- `PATCH /api/auth/profile` với `action: "UPDATE_PROFILE"`
- `PATCH /api/auth/profile` với `action: "CHANGE_PASSWORD"`


#### E. Responsive Sidebar Hook (`components/useResponsiveSidebar.js`)

**Mô tả**: Custom hook quản lý trạng thái sidebar desktop/mobile

**API**:
```javascript
const {
  mobileOpen,      // boolean: drawer mobile có mở không
  desktopOpen,     // boolean: sidebar desktop có thu gọn không
  toggleSidebar,   // function: toggle dựa theo screen size
  closeMobile,     // function: đóng mobile drawer
  setMobileOpen,   // function: set trực tiếp mobile state
  setDesktopOpen,  // function: set trực tiếp desktop state
} = useResponsiveSidebar(pathname);
```

**Responsive Logic**:
```javascript
// Auto-detect screen size
if (window.innerWidth < 1024) {
  // Mobile/Tablet → Open drawer overlay
  setMobileOpen(true);
} else {
  // Desktop → Toggle sidebar collapse
  setDesktopOpen(prev => !prev);
}
```

**Features**:
- 📱 Mobile: Drawer overlay với backdrop
- 💻 Desktop: Collapse sidebar (ẩn/hiện)
- ⌨️ ESC key để đóng mobile menu
- 🔄 Persist state per pathname

#### F. Theme & Language Toggle (`components/ThemeLanguageToggle.jsx`)

**Mô tả**: Chuyển đổi Dark/Light mode + Vietnamese/English

**Theme Mechanism**:
```javascript
// In-memory cache + localStorage
let currentTheme = "light"; // or "dark"
let currentLanguage = "vi";  // or "en"

// Auto-apply on page load
document.documentElement.classList.toggle("dark", currentTheme === "dark");
document.documentElement.lang = currentLanguage;

// Listen to storage events (sync tabs)
window.addEventListener("storage", handleThemeChange);
```

**Custom Hook API**:
```javascript
const {
  theme,           // "light" | "dark"
  isDark,          // boolean
  toggleTheme,     // () => void
  language,        // "vi" | "en"
  isEn,            // boolean
  toggleLanguage,  // () => void
  t,               // (vi, en) => string (translator)
  colors,          // Design tokens object
  mounted,         // SSR hydration check
} = useThemeLanguage();
```

**Design Tokens (colors)**:
```javascript
const colors = {
  page: isDark ? "#020617" : "#F8F9FA",
  surface: isDark ? "#0F172A" : "#FFFFFF",
  text: isDark ? "#F8FAFC" : "#2D3748",
  muted: isDark ? "#94A3B8" : "#64748B",
  border: isDark ? "#1E293B" : "#E2E8F0",
  control: isDark ? "#1E293B" : "#F8FAFC",
  navHover: isDark ? "#1E293B" : "#F8FAFC",
};
```

**UI Component**:
```plaintext
┌─────────────────────────┐
│  ☀️ Sáng  │  🇻🇳 VIE   │  ← Light + Vietnamese
│  🌙 Tối   │  🇬🇧 ENG   │  ← Dark + English
└─────────────────────────┘
```

#### G. Header Search Bar (`components/HeaderSearchBar.jsx`)

**Mô tả**: Global search với live preview dropdown

**UI Flow**:
```plaintext
┌──────────────────────────────────────┐
│  🔍 Tìm kiếm... (Enter)              │  ← Input
└──────────────────────────────────────┘
         ↓ (Debounce 250ms)
┌──────────────────────────────────────┐
│  📚 Học liệu (3)                     │
│    • Giáo trình Toán A1              │
│    • Lập trình Python cơ bản         │
│                                      │
│  👥 Tài khoản người dùng (1)         │
│    • Nguyễn Văn A (@nguyenvana)     │
│                                      │
│  🏛️ Trường học (1)                   │
│    • Đại học Bách Khoa Hà Nội       │
│                                      │
│  Mở trang tìm kiếm nâng cao →       │
└──────────────────────────────────────┘
```

**Features**:
- ⏱️ Debounced search (250ms)
- 🎯 Quick preview: documents, users, schools
- ⌨️ Enter → Full search page
- 🔄 Real-time results từ `/api/search/quick`
- 📱 Hidden on mobile (< md breakpoint)

**API Integration**:
```javascript
// GET /api/search/quick?q={query}&schoolId={schoolId}
// Response:
{
  success: true,
  data: {
    documents: [...],  // Top 5 docs
    users: [...],      // Top 3 users
    schools: [...]     // Top 2 schools
  }
}
```

#### H. EduLib Logo Component (`components/EduLibLogo.jsx`)

**Mô tả**: Brand logo với 3D isometric book icon

**Props**:
```typescript
interface EduLibLogoProps {
  href?: string;              // Default: "/admin"
  subtitle?: string;          // Default: "Hệ Thống Thư Viện Số"
  showSubtitle?: boolean;     // Default: true
  size?: "sm" | "md";        // Default: "md"
  className?: string;
}
```

**SVG Icon (3D Book)**:
```xml
<svg viewBox="0 0 48 48">
  <!-- Isometric book with 3 layers -->
  <path d="M4 13 23 4l20 9v25L24 46 4 37V13Z" fill="#F7C844" />
  <path d="M24 12 8 19v17l16 7V12Z" fill="#FBE28A" />
  <path d="M24 12 40 19v17l-16 7V12Z" fill="#F29B17" />
  <path d="M24 12 8 19l16 8 16-8-16-7Z" fill="#FFF0B3" />
  <path d="M24 27v16" stroke="#D98512" strokeWidth="1.5" />
</svg>
```

**Visual Output**:
```plaintext
┌──────────────────────────┐
│   📖      EduLib AI       │
│       Hệ Thống Thư Viện  │
└──────────────────────────┘
```

---

### 2.2. Feature-Specific Components

#### A. Document Processing Modal (`components/DocumentProcessingModal.jsx`)

**Mô tả**: Modal hiển thị 7 bước xử lý tài liệu (Pipeline visualization)

**UI Structure**:
```plaintext
┌────────────────────────────────────────────┐
│ P2 - Mục 5: Xử lý tài liệu  [ID: #123]  [X]│
│ Tiến Trình Xử Lý: Giáo trình Toán A1       │
├────────────────────────────────────────────┤
│ ┌──────┬──────┬──────┬──────┐            │
│ │Trạng │Chunks│Lần  │Định  │            │
│ │thái  │      │thử  │dạng  │            │
│ └──────┴──────┴──────┴──────┘            │
│ HOÀN TẤT   45    0 lần   PDF             │
│                                            │
│ Quy Trình 7 Bước Tự Động Hóa:            │
│                                            │
│ [1] Tải file lên storage       [✓ Đã xong]│
│ [2] Trích xuất text từ PDF    [✓ Đã xong]│
│ [3] Phân đoạn Chunking        [✓ Đã xong]│
│ [4] Tạo Embedding Vector      [✓ Đã xong]│
│ [5] Tính BM25 Index           [✓ Đã xong]│
│ [6] Lưu vào Database          [✓ Đã xong]│
│ [7] Kiểm tra và hoàn tất      [✓ Đã xong]│
│                                            │
├────────────────────────────────────────────┤
│  [Làm mới]  [🔄 Xử lý lại]      [Đóng]   │
└────────────────────────────────────────────┘
```

**7-Step Pipeline Statuses**:
- ✓ DONE (green) - Hoàn tất
- ⏳ IN_PROGRESS (amber, pulsing) - Đang chạy
- ✕ ERROR (red) - Lỗi
- — PENDING (gray) - Chờ

**API**:
- GET `/api/documents/processing?documentId={id}`
- POST `/api/documents/processing` với `action: "retry"`

#### B. Import Documents Modal (`components/ImportDocumentsModal.jsx`)

**Mô tả**: Upload hàng loạt sách từ Excel + nhiều PDF

**3-Step Process**:
```plaintext
┌────────────────────────────────────────────┐
│  📚 Nhập Hàng Loạt Sách / Học Liệu      [X]│
├────────────────────────────────────────────┤
│                                            │
│ ┌────────────────────────────────────────┐│
│ │ Bước 1: Tải file Excel mẫu           ⬇│││
│ └────────────────────────────────────────┘│
│                                            │
│ Bước 2: Chọn file Excel (.xlsx) *         │
│ [Browse...]  selected: danh-sach.xlsx     │
│                                            │
│ Bước 3 (Tùy chọn): Chọn nhiều PDF         │
│ [Browse...]  Đã chọn 15 file PDF          │
│                                            │
│ ┌────────────────────────────────────────┐│
│ │ KẾT QUẢ IMPORT:                       ││
│ │ ✓ Thành công: 12                      ││
│ │ 📄 Ghép PDF: 10                       ││
│ │ ⚠ Bỏ qua: 3                           ││
│ │                                       ││
│ │ Errors:                               ││
│ │ • Dòng 5: Thiếu tiêu đề               ││
│ │ • Dòng 8: Mã trường không tồn tại     ││
│ └────────────────────────────────────────┘│
├────────────────────────────────────────────┤
│            [Đóng]  [Bắt đầu Import]       │
└────────────────────────────────────────────┘
```

**Excel Template Columns**:
```plaintext
| Tiêu đề | Tác giả | ISBN | Năm XB | Trường | File PDF | ...
|---------|---------|------|--------|--------|----------|
```

**Features**:
- 📥 Download template Excel
- 📄 Auto-match PDF files by filename
- 🔄 Bulk processing với progress
- ⚠️ Error reporting per row

#### C. Unified Search Page (`components/UnifiedSearchPage.jsx`)

**Mô tả**: Trang tìm kiếm đa phương thức + RAG Chat AI

**2-Tab Interface**:
```plaintext
┌──────────────────────────────────────────────┐
│  Hệ Thống Tra Cứu & Tìm Kiếm Đa Phương Thức │
│                                              │
│  [🔍 Danh Sách Kết Quả]  [🤖 Trợ Lý AI RAG] │  ← Tabs
├──────────────────────────────────────────────┤
│  🔍 [Search input...................] [Tìm]  │
│                                              │
│  Thuật toán:                                 │
│  [⚡ Hybrid] [🧠 Vector] [📑 BM25] [📄 Full]│
│                                              │
│  Giới hạn Top-K: [Top 10 ▾]                 │
├──────────────────────────────────────────────┤
│                                              │
│  TAB 1: Kết Quả Tìm Kiếm (TC7)             │
│  ┌────────────────────────────────────────┐ │
│  │ #1 DOC001 - Giáo trình Toán A1   0.95 │ │
│  │ Đoạn văn bản trích dẫn...        Tr 15│ │
│  │                [👁️ Xem] [🤖 Hỏi AI]  │ │
│  └────────────────────────────────────────┘ │
│                                              │
│  TAB 2: Trợ Lý AI RAG (TC11)               │
│  ┌────────────────────────────────────────┐ │
│  │  🤖 AI: Dựa trên các tài liệu...      │ │
│  │                                        │ │
│  │  📚 Nguồn trích dẫn:                  │ │
│  │  [1] Giáo trình X (Trang 25)         │ │
│  │  [2] Bài giảng Y (Trang 10)          │ │
│  └────────────────────────────────────────┘ │
│  [Nhập câu hỏi...............] [Gửi]      │
└──────────────────────────────────────────────┘
```

**Search Modes** (TC7):
- ⚡ Hybrid (BM25 + Vector RRF)
- 🧠 Vector Cosine Similarity
- 📑 BM25 Lexical
- 📄 Full-text chuẩn

**RAG Chat Features** (TC11):
- 🤖 Multi-turn conversation
- 📚 Source citations với page numbers
- 💬 Markdown formatting trong AI response
- ⏳ Loading states
- 🗑️ Clear conversation


#### D. Activity History Page (`components/ActivityHistoryPage.jsx`)

**Mô tả**: Component hiển thị lịch sử hoạt động người dùng với filters

**UI Layout**:
```plaintext
┌─────────────────────────────────────────────┐
│  Lịch Sử Hoạt Động Hệ Thống               │
│                                             │
│  [Loại: All ▾] [Người dùng ▾] [🗓️ Ngày ▾]│
├─────────────────────────────────────────────┤
│  Timeline View:                             │
│                                             │
│  21/12/2024 14:30                          │
│  🔵 LOGIN                                  │
│  Nguyễn Văn A đã đăng nhập từ 192.168.1.5 │
│                                             │
│  21/12/2024 14:25                          │
│  🟢 DOCUMENT_UPLOAD                        │
│  Admin tải lên: "Giáo trình Python.pdf"   │
│                                             │
│  21/12/2024 14:20                          │
│  🟡 SEARCH                                 │
│  Sinh viên X tìm kiếm: "Machine Learning" │
│                                             │
│  [Load more...]                            │
└─────────────────────────────────────────────┘
```

**Activity Types**:
- 🔵 LOGIN / LOGOUT
- 🟢 DOCUMENT_* (UPLOAD, VIEW, DOWNLOAD)
- 🟡 SEARCH
- 🟠 USER_* (CREATE, UPDATE, DELETE)
- 🔴 ERROR / SYSTEM

---

## 3. DESIGN SYSTEM & STYLING

### 3.1. Color Palette

#### Global CSS Variables (`app/globals.css`):

```css
:root {
  /* Primary Brand Colors */
  --color-primary: #2563EB;         /* Blue 600 */
  --color-primary-hover: #1D4ED8;   /* Blue 700 */
  
  /* Accent Colors */
  --color-accent: #B7F34A;          /* Lime 400 */
  --color-accent-hover: #A3E635;    /* Lime 500 */
  --color-accent-text: #0F172A;     /* Slate 900 */
  
  /* Layout Colors (Light Mode) */
  --color-sidebar: #0F172A;         /* Slate 900 */
  --color-background: #F8FAFC;      /* Slate 50 */
  --color-surface: #FFFFFF;         /* White */
  --color-border: #E2E8F0;          /* Slate 200 */
  
  /* Text Colors */
  --color-text: #0F172A;            /* Slate 900 */
  --color-text-muted: #64748B;      /* Slate 500 */
  
  /* Border Radius */
  --radius-card: 16px;
  --radius-button: 10px;
}
```

#### Dark Mode Colors:

```css
.dark, [data-theme="dark"], html.dark {
  color-scheme: dark;
  
  --color-primary: #3B82F6;         /* Blue 500 */
  --color-primary-hover: #60A5FA;   /* Blue 400 */
  
  --color-sidebar: #020617;         /* Slate 950 */
  --color-background: #020617;      /* Slate 950 */
  --color-surface: #0F172A;         /* Slate 900 */
  --color-border: #1E293B;          /* Slate 800 */
  
  --color-text: #F8FAFC;            /* Slate 50 */
  --color-text-muted: #94A3B8;      /* Slate 400 */
}
```

#### Semantic Color System:

```plaintext
┌─────────────────────────────────────────────┐
│  SEMANTIC COLOR USAGE                       │
├─────────────────────────────────────────────┤
│ ✅ Success     : Emerald 600 / #10B981     │
│ ⚠️  Warning     : Amber 600 / #F59E0B      │
│ ❌ Error/Danger : Rose 600 / #E11D48       │
│ ℹ️  Info        : Blue 600 / #2563EB       │
│ 🟣 Purple      : Purple 600 / #9333EA      │
│ 🟠 Orange      : Orange 600 / #EA580C      │
│ 🟡 Accent      : Lime (Brand color)        │
└─────────────────────────────────────────────┘
```

### 3.2. Typography Scale

```css
/* Font Family */
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", 
               Roboto, "Helvetica Neue", Arial, sans-serif;
}

/* Text Sizes (Tailwind CSS) */
.text-xs     { font-size: 0.75rem;  }  /* 12px */
.text-sm     { font-size: 0.875rem; }  /* 14px */
.text-base   { font-size: 1rem;     }  /* 16px */
.text-lg     { font-size: 1.125rem; }  /* 18px */
.text-xl     { font-size: 1.25rem;  }  /* 20px */
.text-2xl    { font-size: 1.5rem;   }  /* 24px */
.text-3xl    { font-size: 1.875rem; }  /* 30px */

/* Font Weights */
.font-normal   : 400
.font-medium   : 500
.font-semibold : 600
.font-bold     : 700
.font-extrabold: 800
.font-black    : 900
```

### 3.3. Spacing & Layout System

**Tailwind Spacing Scale** (rem-based):

```plaintext
┌─────────┬──────────┬────────┐
│ Class   │  Value   │  Pixel │
├─────────┼──────────┼────────┤
│ p-1     │  0.25rem │   4px  │
│ p-2     │  0.5rem  │   8px  │
│ p-3     │  0.75rem │  12px  │
│ p-4     │  1rem    │  16px  │
│ p-5     │  1.25rem │  20px  │
│ p-6     │  1.5rem  │  24px  │
│ p-8     │  2rem    │  32px  │
│ p-12    │  3rem    │  48px  │
│ p-16    │  4rem    │  64px  │
└─────────┴──────────┴────────┘
```

**Common Component Spacing**:
- Card padding: `p-5` hoặc `p-6` (20px / 24px)
- Button padding: `px-4 py-2` (16px / 8px)
- Input padding: `px-3 py-2.5` (12px / 10px)
- Section spacing: `space-y-6` hoặc `space-y-8`

### 3.4. Border Radius & Shadows

**Border Radius Tokens**:

```css
rounded-lg    : 8px   /* Buttons, small cards */
rounded-xl    : 12px  /* Inputs, dropdowns */
rounded-2xl   : 16px  /* Main cards, modals */
rounded-3xl   : 24px  /* Hero sections */
rounded-full  : 9999px /* Badges, avatars */
```

**Shadow System**:

```css
/* Tailwind Shadow Classes */
.shadow-2xs   /* Subtle: 0 1px 2px rgba(0,0,0,0.05)   */
.shadow-xs    /* Small: 0 1px 3px rgba(0,0,0,0.1)     */
.shadow-sm    /* Default: 0 2px 4px rgba(0,0,0,0.1)   */
.shadow-md    /* Medium: 0 4px 6px rgba(0,0,0,0.1)    */
.shadow-lg    /* Large: 0 10px 15px rgba(0,0,0,0.1)   */
.shadow-xl    /* Extra Large: 0 20px 25px              */
.shadow-2xl   /* Maximum: 0 25px 50px                  */
```

**Usage Pattern**:
- Cards at rest: `shadow-2xs`
- Cards on hover: `shadow-xs` → `shadow-md`
- Modals/Dialogs: `shadow-2xl`
- Dropdowns: `shadow-xl`

### 3.5. Transition & Animation

**CSS Transitions**:

```css
/* Global smooth transitions */
.transition {
  transition-property: all;
  transition-duration: 150ms;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}

.transition-colors {
  transition-property: color, background-color, border-color;
  transition-duration: 200ms;
}
```

**Animation Classes**:

```css
/* Toast slide-in animation */
@keyframes slideInRight {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

/* Pulse animation (Loading states) */
.animate-pulse {
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

/* Spin animation (Loading spinners) */
.animate-spin {
  animation: spin 1s linear infinite;
}

/* Bounce animation (Icons) */
.animate-bounce {
  animation: bounce 1s infinite;
}
```

### 3.6. Tailwind CSS 4 Configuration

Mặc dù project hiện tại dùng **Tailwind CSS 4** (import-based), nhưng config vẫn có thể mở rộng:

```css
/* app/globals.css */
@import "tailwindcss";

@variant dark (&:where(.dark, .dark *));

/* Custom utilities */
@utility bg-page {
  background-color: var(--color-background);
}

@utility text-primary {
  color: var(--color-primary);
}
```

---

## 4. LAYOUT SYSTEM

### 4.1. Layout Component Pattern

Mỗi role có 1 layout riêng với shared pattern:

```plaintext
📐 LAYOUT ANATOMY (All Roles)

┌─────────────────────────────────────────────┐
│  HEADER                                     │  ← Sticky top
│  [☰] Logo | Search | Theme | 🔔 | Avatar  │
├──────┬──────────────────────────────────────┤
│      │                                      │
│ SIDE │  MAIN CONTENT                        │
│ BAR  │  (Rendered children)                 │
│      │                                      │
│ Nav  │  Scroll independently               │
│ Items│                                      │
│      │                                      │
│ [+]  │                                      │
│ Card │                                      │
│      │                                      │
└──────┴──────────────────────────────────────┘
```

### 4.2. Admin Layout (`app/admin/layout.jsx`)

**Specific Features**:
- 🏛️ School selector dropdown (Super Admin only)
- 🔔 Real-time notification bell
- 🔍 Global search bar
- 👤 User profile modal
- 🚪 Logout button

**Navigation Items**:
```javascript
const navItems = [
  { name: "Bảng điều khiển", href: "/admin", icon: "📊" },
  { name: "Quản lý trường học", href: "/admin/schools", icon: "🏫" },
  { name: "Quản lý người dùng", href: "/admin/users", icon: "👥" },
  { name: "Quản lý học liệu", href: "/admin/documents", icon: "📚" },
  { name: "Lịch sử & Hoạt động", href: "/admin/activity", icon: "🕒" },
  { name: "Tra cứu & Tìm kiếm", href: "/admin/search", icon: "🔍" },
  { name: "Bản quyền & RAG", href: "/admin/licenses", icon: "🔑" },
  { name: "Thí nghiệm & Benchmark", href: "/admin/benchmark", icon: "🧪" },
  { name: "Trung tâm thông báo", href: "/admin/notifications", icon: "🔔" },
];
```

**Responsive Behavior**:
- Mobile (< 1024px): Sidebar → Drawer overlay với backdrop
- Desktop: Sidebar collapsible (toggle button)
- School selector: Hidden on mobile, visible on lg+

### 4.3. Student Layout (`app/student/layout.jsx`)

**Specific Features**:
- 🎓 School badge (trường trực thuộc)
- 🤖 AI Assistant CTA card in sidebar
- 🌐 Language switcher (VI/EN)
- 📚 Simplified navigation cho sinh viên

**Navigation Items**:
```javascript
const navItems = [
  { name: "Trang chủ & Khám phá", href: "/student", icon: "🏠" },
  { name: "Kho học liệu liên trường", href: "/student/documents", icon: "📚" },
  { name: "Trợ lý học tập RAG AI", href: "/student/ai-assistant", icon: "🤖" },
  { name: "Góc học tập cá nhân", href: "/student/my-library", icon: "⭐" },
  { name: "Phiếu mượn liên trường", href: "/student/my-requests", icon: "📨" },
];
```

**AI Assistant CTA Card** (In Sidebar):
```plaintext
┌────────────────────────────┐
│          🤖                 │
│ Cần giải đáp tài liệu?    │
│ Hỏi AI để tra cứu...      │
│                            │
│ [Hỏi trợ lý ngay]         │
└────────────────────────────┘
```

### 4.4. Librarian Layout (`app/librarian/layout.jsx`)

**Specific Features**:
- 📚 Document upload & management focus
- 🗂️ Collections management
- 📩 Borrow requests approval
- 🔍 Smart search & feedback

**Navigation Items**:
```javascript
const navItems = [
  { name: "Tổng quan hoạt động", href: "/librarian", icon: "📊" },
  { name: "Kho học liệu & Tải lên", href: "/librarian/documents", icon: "📚" },
  { name: "Bộ sưu tập tài liệu", href: "/librarian/collections", icon: "🗂️" },
  { name: "Tài liệu đánh dấu", href: "/librarian/bookmarks", icon: "⭐" },
  { name: "Duyệt yêu cầu mượn", href: "/librarian/requests", icon: "📩" },
  { name: "Tra cứu & Đánh giá Search", href: "/librarian/search", icon: "🔍" },
  { name: "Thông báo hoạt động", href: "/librarian/notifications", icon: "🔔" },
];
```

---

## 5. UI/UX FLOWS & USER JOURNEYS

### 5.1. Login Flow

```plaintext
╔═══════════════════════════════════════════╗
║  LOGIN USER JOURNEY                        ║
╠═══════════════════════════════════════════╣
║                                           ║
║  1. User visits /                         ║
║     ↓ redirect                            ║
║  2. → /login (Animated login page)        ║
║     - Enter username & password           ║
║     - [Show/Hide password toggle]         ║
║     - [Remember me checkbox]              ║
║     ↓ Submit                              ║
║  3. POST /api/auth/login                  ║
║     ↓ Success                             ║
║  4. Role detection:                       ║
║     - SUPER_ADMIN → /admin                ║
║     - SCHOOL_ADMIN → /school-admin        ║
║     - LIBRARIAN/TEACHER → /librarian      ║
║     - STUDENT → /student                  ║
║     ↓                                     ║
║  5. Layout renders with:                  ║
║     - TokenAutoRefresher starts           ║
║     - NotificationDropdown polling starts ║
║     - User profile loaded                 ║
║                                           ║
╚═══════════════════════════════════════════╝
```

### 5.2. Document Upload & Processing Flow (Librarian/Admin)

```plaintext
╔═══════════════════════════════════════════╗
║  DOCUMENT UPLOAD FLOW                      ║
╠═══════════════════════════════════════════╣
║  1. Click "Tải lên tài liệu mới"          ║
║     ↓                                     ║
║  2. Upload Modal opens                    ║
║     - Chọn file PDF (hoặc DOCX)           ║
║     - Điền metadata (Tiêu đề, Tác giả...) ║
║     - Chọn trường & visibility            ║
║     ↓ Submit                              ║
║  3. POST /api/documents                   ║
║     ↓ Background processing starts        ║
║  4. 7-Step Pipeline executes:             ║
║     ① Upload to storage                   ║
║     ② Extract text from PDF               ║
║     ③ Chunking (500 tokens)               ║
║     ④ Generate embeddings (OpenAI)        ║
║     ⑤ Build BM25 index                    ║
║     ⑥ Save to database                    ║
║     ⑦ Finalize & verify                   ║
║     ↓                                     ║
║  5. Notification sent:                    ║
║     🔔 "Xử lý tài liệu hoàn tất!"         ║
║     ↓                                     ║
║  6. Document appears in:                  ║
║     - Document list                       ║
║     - Search index                        ║
║     - Student/teacher view (nếu PUBLIC)   ║
║                                           ║
╚═══════════════════════════════════════════╝
```

### 5.3. Hybrid Search Flow (Student/Librarian/Admin)

```plaintext
╔═══════════════════════════════════════════╗
║  HYBRID SEARCH USER JOURNEY                ║
╠═══════════════════════════════════════════╣
║  1. Enter search query: "Machine Learning"║
║     ↓                                     ║
║  2. Select search mode: Hybrid (default)  ║
║  3. Set Top-K: 10                         ║
║     ↓ Click "Tìm Kiếm"                    ║
║  4. POST /api/search/hybrid               ║
║     ↓ Processing...                       ║
║  5. Backend executes:                     ║
║     - BM25 lexical matching → Top 20     ║
║     - Vector cosine similarity → Top 20   ║
║     - RRF fusion → Final Top 10           ║
║     ↓                                     ║
║  6. Results displayed:                    ║
║     ┌──────────────────────────────────┐ ║
║     │ #1 DOC-ML-001 (Score: 0.95)      │ ║
║     │ "Introduction to ML algorithms..."│ ║
║     │ [👁️ Xem chi tiết] [🤖 Hỏi AI]  │ ║
║     └──────────────────────────────────┘ ║
║     ↓ User clicks "Hỏi AI"               ║
║  7. Switch to RAG Chat tab                ║
║  8. AI assistant ready với context        ║
║                                           ║
╚═══════════════════════════════════════════╝
```


### 5.4. RAG Chat AI Flow (Student Portal)

```plaintext
╔═══════════════════════════════════════════╗
║  RAG CHAT AI USER JOURNEY (TC11)          ║
╠═══════════════════════════════════════════╣
║  1. Student opens /student/ai-assistant   ║
║     hoặc clicks "Trợ lý RAG AI" tab       ║
║     ↓                                     ║
║  2. Chat interface loads                  ║
║     - Empty conversation state            ║
║     - Input box ready                     ║
║     ↓                                     ║
║  3. User types: "Giải thích khái niệm OOP"║
║     ↓ Click "Gửi Câu Hỏi"                ║
║  4. POST /api/rag/chat                    ║
║     Body: { message, topK: 3 }            ║
║     ↓ Backend processes...                ║
║  5. RAG Pipeline executes:                ║
║     ① Embed user question (OpenAI)        ║
║     ② Hybrid search → Top 3 chunks        ║
║     ③ Build LLM prompt với context        ║
║     ④ Call LLM (Ollama/OpenAI/Gemini)     ║
║     ⑤ Parse response + sources            ║
║     ↓                                     ║
║  6. AI response displays:                 ║
║     ┌──────────────────────────────────┐ ║
║     │ 🤖 AI: OOP (Object-Oriented...)   │ ║
║     │                                   │ ║
║     │ ### Khái niệm cơ bản              │ ║
║     │ - **Lớp (Class)**: Mẫu đối tượng │ ║
║     │ - **Đối tượng (Object)**: Instance│ ║
║     │                                   │ ║
║     │ 📚 Nguồn trích dẫn:               │ ║
║     │ [1] Giáo trình Java OOP (Tr 25)  │ ║
║     │ [2] Lập trình hướng đối tượng... │ ║
║     └──────────────────────────────────┘ ║
║     ↓ Student can ask follow-up          ║
║  7. Multi-turn conversation continues     ║
║                                           ║
╚═══════════════════════════════════════════╝
```

### 5.5. Notification Real-time Flow

```plaintext
╔═══════════════════════════════════════════╗
║  NOTIFICATION REAL-TIME FLOW               ║
╠═══════════════════════════════════════════╣
║  1. User logs in → NotificationDropdown   ║
║     component mounts                      ║
║     ↓                                     ║
║  2. Polling starts:                       ║
║     setInterval(fetchNotifications, 5000) ║
║     ↓ Every 5 seconds                     ║
║  3. GET /api/notifications                ║
║     Response: { data: [...], unreadCount }║
║     ↓                                     ║
║  4. Check for new notifications:          ║
║     if (newestId > lastSeenId) {          ║
║       → NEW NOTIFICATION DETECTED!        ║
║     }                                     ║
║     ↓                                     ║
║  5. Auto toast popup:                     ║
║     ┌──────────────────────────────┐     ║
║     │ 🔔 Xử lý tài liệu thành công │     ║
║     │ File "ABC.pdf" đã hoàn tất   │     ║
║     └──────────────────────────────┘     ║
║     ↓                                     ║
║  6. Badge counter updates:                ║
║     🔔 (3) ← Animate pulse               ║
║     ↓                                     ║
║  7. Click bell → Dropdown opens           ║
║     - List unread notifications           ║
║     - [Đọc tất cả] action                 ║
║     ↓                                     ║
║  8. Click notification:                   ║
║     - PATCH /api/notifications (mark read)║
║     - Navigate to link (if exists)        ║
║                                           ║
╚═══════════════════════════════════════════╝
```

---

## 6. RESPONSIVE DESIGN STRATEGY

### 6.1. Breakpoint System (Tailwind CSS)

```plaintext
┌────────────┬──────────┬─────────────────────┐
│ Breakpoint │  Width   │  Tailwind Prefix    │
├────────────┼──────────┼─────────────────────┤
│ Mobile     │  < 640px │  (default)          │
│ sm         │  ≥ 640px │  sm:                │
│ md         │  ≥ 768px │  md:                │
│ lg         │  ≥ 1024px│  lg:                │
│ xl         │  ≥ 1280px│  xl:                │
│ 2xl        │  ≥ 1536px│  2xl:               │
└────────────┴──────────┴─────────────────────┘
```

### 6.2. Responsive Layout Strategies

#### A. Sidebar Behavior

```plaintext
📱 MOBILE (< 1024px)
┌─────────────────────┐
│  [☰] Logo | Avatar │  ← Header only
└─────────────────────┘
   ↓ Click ☰
┌───────────────┐┌────┐
│               ││    │
│   SIDEBAR     ││Main│
│   (Drawer     ││    │
│   Overlay)    ││    │
│               ││    │
└───────────────┘└────┘
    ↑ Click backdrop or X to close

💻 DESKTOP (≥ 1024px)
┌─────┬───────────────┐
│SIDE │  MAIN         │
│BAR  │  CONTENT      │
│     │               │
└─────┴───────────────┘
    ↑ Click ☰ → Collapse sidebar
┌┬──────────────────────┐
││  MAIN CONTENT        │
││  (Full width)        │
│└──────────────────────┘
```

#### B. Grid Responsiveness

```css
/* Document Card Grid */
grid grid-cols-2        /* Mobile: 2 columns */
sm:grid-cols-3          /* Tablet: 3 columns */
lg:grid-cols-4          /* Desktop: 4 columns */
xl:grid-cols-5          /* Wide: 5 columns */

/* Metric Cards */
grid grid-cols-1        /* Mobile: stack */
sm:grid-cols-2          /* Tablet: 2 cols */
lg:grid-cols-4          /* Desktop: 4 cols */
```

#### C. Typography Responsiveness

```css
/* Heading Size Scaling */
text-xl lg:text-2xl     /* 20px → 24px */
text-2xl lg:text-3xl    /* 24px → 30px */

/* Body Text */
text-xs sm:text-sm      /* 12px → 14px */
text-sm lg:text-base    /* 14px → 16px */
```

### 6.3. Mobile-Specific UI Adaptations

```plaintext
🔧 MOBILE OPTIMIZATIONS

1. Header Search Bar:
   - Hidden on mobile (< md)
   - Full-width when opened
   - Replace with icon button

2. School Selector (Admin):
   - Dropdown moves to sidebar on mobile
   - Hidden on header < lg

3. Notification Dropdown:
   - Full-screen overlay on mobile
   - Fixed positioning: inset-x-3 top-16

4. Modals:
   - 95vw width on mobile
   - Scroll independently
   - Bottom sheet pattern for some

5. Tables:
   - Horizontal scroll container
   - Sticky first column
   - Compact row padding
```

---

## 7. STATE MANAGEMENT PATTERNS

### 7.1. Local Component State (useState)

**Usage**: Form inputs, UI toggles, loading states

```javascript
// Form state
const [username, setUsername] = useState("");
const [password, setPassword] = useState("");

// UI state
const [loading, setLoading] = useState(false);
const [open, setOpen] = useState(false);
```

### 7.2. Global State (React Context)

#### Toast Context (`components/Toast.jsx`):

```javascript
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  
  const toast = {
    success: (msg, title) => addToast({ type: "success", msg, title }),
    error: (msg, title) => addToast({ type: "error", msg, title }),
    info: (msg, title) => addToast({ type: "info", msg, title }),
  };
  
  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Render toasts */}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
```

**Wrapping Pattern**:
```javascript
// app/admin/layout.jsx
export default function AdminLayout({ children }) {
  return (
    <ToastProvider>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </ToastProvider>
  );
}
```

### 7.3. Theme State (useSyncExternalStore)

Sử dụng React 18's `useSyncExternalStore` cho sync state với localStorage:

```javascript
// components/ThemeLanguageToggle.jsx
let currentTheme = "light";
const listeners = new Set();

function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return currentTheme;
}

export function useThemeLanguage() {
  const theme = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => "light" // SSR snapshot
  );
  
  const toggleTheme = () => {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    localStorage.setItem("edulib-theme", currentTheme);
    // Notify all subscribers
    listeners.forEach(fn => fn());
  };
  
  return { theme, toggleTheme, ... };
}
```

### 7.4. Server State (Data Fetching)

**Pattern**: Fetch on mount, store in local state

```javascript
const [documents, setDocuments] = useState([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  async function loadDocuments() {
    setLoading(true);
    try {
      const res = await fetch("/api/documents");
      const json = await res.json();
      if (json.success) {
        setDocuments(json.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }
  loadDocuments();
}, []);
```

**No external state management library** (Redux, Zustand, MobX) được sử dụng.

### 7.5. URL State (useSearchParams)

Sử dụng URL query params để persist filter state:

```javascript
// app/admin/layout.jsx
const searchParams = useSearchParams();
const [selectedSchool, setSelectedSchool] = useState(
  searchParams.get("schoolId") || "all"
);

// Update URL khi đổi school
const handleSchoolChange = (schoolId) => {
  setSelectedSchool(schoolId);
  
  const params = new URLSearchParams(searchParams.toString());
  if (schoolId === "all") {
    params.delete("schoolId");
  } else {
    params.set("schoolId", schoolId);
  }
  router.push(`${pathname}?${params.toString()}`);
};
```

**Benefits**:
- ✅ Bookmarkable URLs
- ✅ Browser back/forward support
- ✅ Shareable filter states

---

## 8. PERFORMANCE OPTIMIZATIONS

### 8.1. Code Splitting & Lazy Loading

```javascript
// Next.js App Router tự động code-split theo routes
// Mỗi page.jsx là 1 chunk riêng

// Manual lazy loading cho heavy components
import dynamic from 'next/dynamic';

const HeavyChart = dynamic(() => import('@/components/Chart'), {
  loading: () => <div>Loading chart...</div>,
  ssr: false, // Chỉ render client-side
});
```

### 8.2. Image Optimization

```javascript
// Không sử dụng Next.js <Image> component
// Thay vào đó dùng native <img> với lazy loading

<img
  src={doc.CoverImageUrl}
  alt={doc.Title}
  loading="lazy"
  className="w-full h-full object-cover"
/>
```

### 8.3. Debouncing & Throttling

```javascript
// Header Search Bar - Debounce 250ms
useEffect(() => {
  if (!query || query.length < 2) return;
  
  const timer = setTimeout(async () => {
    setLoading(true);
    const res = await fetch(`/api/search/quick?q=${query}`);
    // ...
    setLoading(false);
  }, 250);
  
  return () => clearTimeout(timer);
}, [query]);
```

### 8.4. Memoization (React.memo, useMemo, useCallback)

```javascript
// useMemo cho computed values
const sortedDocuments = useMemo(() => {
  return documents.sort((a, b) => b.createdAt - a.createdAt);
}, [documents]);

// useCallback cho stable function references
const fetchDocuments = useCallback(async () => {
  // ...
}, [dependency]);
```

### 8.5. Virtual Scrolling

**Chưa implement** - Danh sách hiện tại dùng pagination thay vì infinite scroll.

Nếu cần trong tương lai, có thể dùng:
- `react-window` hoặc `react-virtualized`
- Lazy load on scroll

---

## 9. ACCESSIBILITY (A11Y) CONSIDERATIONS

### 9.1. Semantic HTML

```html
<!-- ✅ GOOD: Semantic structure -->
<header>...</header>
<nav>...</nav>
<main>...</main>
<aside>...</aside>
<footer>...</footer>

<!-- ✅ GOOD: Button vs Link -->
<button onClick={handleAction}>Action</button>
<Link href="/page">Navigate</Link>
```

### 9.2. ARIA Attributes

```html
<!-- Modal -->
<div
  role="dialog"
  aria-modal="true"
  aria-labelledby="modal-title"
>
  <h2 id="modal-title">Modal Title</h2>
</div>

<!-- Toggle button -->
<button
  aria-pressed={isOpen}
  aria-label="Toggle sidebar"
>
  ☰
</button>

<!-- Live regions -->
<div aria-live="assertive" aria-atomic="true">
  {/* Toast notifications */}
</div>
```

### 9.3. Keyboard Navigation

```javascript
// Close modal on ESC
useEffect(() => {
  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      onClose();
    }
  };
  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
}, [onClose]);

// Tab trapping in modals
// Focus management khi mở/đóng
```

### 9.4. Focus Management

```javascript
// Auto-focus input khi modal opens
const inputRef = useRef(null);

useEffect(() => {
  if (isOpen && inputRef.current) {
    inputRef.current.focus();
  }
}, [isOpen]);
```

### 9.5. Color Contrast

Tất cả text colors đều meet WCAG AA standard (4.5:1 contrast ratio):
- Text trên background trắng: `#0F172A` (Slate 900)
- Muted text: `#64748B` (Slate 500) → 7:1 ratio
- Dark mode text: `#F8FAFC` (Slate 50) → 15:1 ratio

---

## 10. TESTING & QUALITY ASSURANCE

### 10.1. Testing Strategy

**Hiện tại CHƯA CÓ** automated tests, nhưng có thể implement:

```plaintext
📊 TESTING PYRAMID (Recommended)

           /\
          /E2E\         ← Cypress/Playwright (3-5 critical flows)
         /──────\
        /Integration\   ← React Testing Library (10-20 tests)
       /────────────\
      / Unit Tests   \  ← Jest (50+ tests)
     /────────────────\
```

**Suggested Test Coverage**:
- ✅ Unit tests: Utility functions, hooks
- ✅ Integration tests: Component interactions
- ✅ E2E tests: Login, Search, Document upload

### 10.2. Manual QA Checklist

```plaintext
✅ QA CHECKLIST

AUTHENTICATION:
□ Login với valid credentials
□ Login fail với wrong password
□ Token auto-refresh works
□ Logout clears session
□ Protected routes redirect to /login

LAYOUTS:
□ Sidebar toggle works (mobile + desktop)
□ Responsive breakpoints (sm, md, lg, xl)
□ Dark mode switches correctly
□ Language toggle (VI ↔ EN)
□ Notifications real-time polling

SEARCH:
□ Hybrid search returns results
□ BM25, Vector, Fulltext modes work
□ Top-K selector updates results
□ RAG Chat generates responses
□ Source citations display

FORMS:
□ Validation errors show
□ Success toasts on submit
□ Loading states display
□ File uploads work (PDF, Excel)

ACCESSIBILITY:
□ Keyboard navigation works
□ Screen reader compatible
□ Focus states visible
□ ARIA labels present
```

---

## 11. FUTURE UI/UX IMPROVEMENTS

### 11.1. Planned Enhancements

```plaintext
🚀 PHASE 7+ UI ROADMAP

1. ✨ Advanced Components:
   - Rich text editor (Quill/Tiptap)
   - File drag-and-drop zone
   - Multi-select with chips
   - Date range picker
   - Virtualized lists (react-window)

2. 🎨 Design System:
   - Storybook setup
   - Component documentation
   - Design tokens export (JSON)
   - Figma integration

3. 📱 Mobile App:
   - React Native companion app
   - Offline-first architecture
   - Push notifications

4. ♿ Accessibility:
   - WCAG 2.1 AAA compliance
   - Screen reader testing
   - Automated a11y checks (axe-core)

5. 🧪 Testing:
   - Jest + React Testing Library
   - Cypress E2E tests
   - Visual regression (Percy/Chromatic)

6. 🌍 Internationalization:
   - Full i18n with next-intl
   - 5+ languages support
   - RTL layout support (Arabic)
```

---

## 12. COMPONENT DEPENDENCY GRAPH

```plaintext
╔═════════════════════════════════════════════╗
║  COMPONENT DEPENDENCY TREE                  ║
╠═════════════════════════════════════════════╣
║                                             ║
║  ToastProvider (Root)                       ║
║    ├── AdminLayout                          ║
║    │    ├── HeaderSearchBar                 ║
║    │    ├── NotificationDropdown            ║
║    │    ├── ThemeLanguageToggle             ║
║    │    ├── UserProfileModal                ║
║    │    ├── EduLibLogo                      ║
║    │    └── useResponsiveSidebar            ║
║    ├── StudentLayout (similar structure)    ║
║    └── LibrarianLayout (similar structure)  ║
║                                             ║
║  TokenAutoRefresher (Standalone)            ║
║                                             ║
║  Feature Components (Independent):          ║
║    ├── UnifiedSearchPage                    ║
║    ├── DocumentProcessingModal              ║
║    ├── ImportDocumentsModal                 ║
║    └── ActivityHistoryPage                  ║
║                                             ║
╚═════════════════════════════════════════════╝
```