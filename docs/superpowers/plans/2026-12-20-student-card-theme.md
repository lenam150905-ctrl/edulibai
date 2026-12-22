# Student Card Theme (Sáng/Tối) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mọi card trong khu vực student đều có chữ đọc rõ ở cả light và dark mode, không chạm vào admin/school-admin/librarian.

**Architecture:** Hai lớp hybrid. Lớp 1 (Task 1): file CSS mới `app/student/student-theme.css` chỉ import trong student layout, mọi rule bọc trong class wrapper `.student-scope` cộng trạng thái `html.dark` — phủ các class màu slate mà `app/globals.css` bỏ sót, kể cả bên trong component dùng chung khi chúng hiển thị trong student. Lớp 2 (Task 2–4): sửa JSX các trang student sang `dark:` variant theo mẫu chuẩn sẵn có ở `app/student/documents/[id]/page.jsx`.

**Tech Stack:** Next.js 16 App Router, Tailwind CSS v4 (`@variant dark (&:where(.dark, .dark *))` đã khai báo ở `app/globals.css:3`), CSS thuần.

**Spec:** `docs/superpowers/specs/2026-12-20-student-card-theme-design.md`

## Global Constraints

- Chỉ sửa file trong `app/student/` (kể cả file CSS mới đặt trong đó). **Không sửa** `app/globals.css`, `app/admin/`, `app/school-admin/`, `app/librarian/`, và **không sửa component dùng chung** trong `components/` (đặc biệt `UnifiedSearchPage.jsx` — dùng chung cả 4 vùng theo `basePath`; trang `app/student/search/page.jsx` chỉ được phủ bằng CSS của Task 1).
- Không đổi logic, API, hay hành vi; chỉ đổi class màu/CSS.
- Màu trạng thái có chủ đích (badge amber/emerald/rose/blue/red...) giữ nguyên, trừ khi chữ trên đó bị chìm thật.
- Các nút trắng đặt trên ảnh bìa (vd `bg-white/90` trên cover) và hero text trắng trên gradient giữ nguyên — chúng không nằm trên nền card.
- Ánh xạ màu chuẩn xuyên suốt mọi task: nền card `bg-white → dark:bg-slate-900`; nền trang `bg-slate-50 → dark:bg-transparent` (kế thừa nền layout `#020617`); chip/vùng phụ `bg-slate-100|bg-gray-100 → dark:bg-slate-800`; border `border-slate-200|border-gray-100|border-gray-200 → dark:border-slate-800`; chữ chính `text-slate-800|900|gray-800|900 → dark:text-slate-100`; chữ phụ `text-slate-600|gray-600 → dark:text-slate-300`; chữ mờ `text-slate-500|gray-500 → dark:text-slate-400`; hover nền `hover:bg-slate-50|100|gray-100 → dark:hover:bg-slate-800`.

## Review Focus

- Component dùng chung (`NotificationDropdown`, `UserProfileModal`, `Toast`, `UnifiedSearchPage`) hiển thị trong student ở dark mode: chữ bên trong không được chìm — chỉ CSS Task 1 cứu được, không sửa component.
- Hover/focus ở dark mode: `hover:bg-slate-*` và `focus:bg-white` trong input không được để lại vệt sáng trên nền tối.
- Light mode: chữ metadata đang dùng `text-slate-400`/`text-gray-400` trên nền trắng phải tối thiểu lên slate-500 khi là nội dung đọc.
- Trang `student/search` (UnifiedSearchPage): toàn bộ card tìm kiếm đọc được ở dark mode **chỉ nhờ** CSS Task 1 — nếu rule thiếu selector cho class component này dùng thì trang vẫn chìm.
- Chuỗi class động/template literal (badge trạng thái trong `my-requests`, nút tab active): không được bỏ sót nhánh sáng bị hardcode.

---

### Task 1: Lớp CSS an toàn riêng cho student + wrapper ở layout

**Files:**
- Create: `app/student/student-theme.css`
- Modify: `app/student/layout.jsx` (dòng ~138: thêm class `student-scope` vào div gốc; thêm `import "./student-theme.css";` cùng nhóm import hiện có)

**Interfaces:**
- Produces: class wrapper `.student-scope` bao toàn bộ student (kể cả portal/modal render trong layout — dropdown thông báo, modal hồ sơ nằm trong cây này); file CSS mọi rule đều có tiền tố `.student-scope` và chỉ áp dụng khi `html.dark`.
- Consumes: trạng thái `html.dark` đã được `ThemeLanguageToggle` set; bảng màu nền/chữ của layout (`#0f172a` surface, `#f1f5f9` text, `#cbd5e1` muted, `#334155` border ở `layout.jsx:121-129`).

- [ ] **Step 1: Viết script kiểm tra thất bại trước**

Tạo file tạm `scripts/check-student-theme.mjs` (xóa sau khi xong việc, không commit): đọc `app/student/student-theme.css`, assert tồn tại và chứa các selector `.student-scope .bg-slate-50`, `.student-scope .text-slate-600`, `.student-scope .border-slate-200`, `html.dark`; đọc `app/student/layout.jsx` assert có `student-scope` và import file css. Chạy: `node scripts/check-student-theme.mjs` → Expected: FAIL (chưa có file).

- [ ] **Step 2: Tạo `app/student/student-theme.css`**

Chỉ chứa rule dark-mode, mọi selector tiền tố `.student-scope`, ghép với `html.dark` (globals đã dùng tiền tố này). Phủ tối thiểu các nhóm sau với cặp màu: nền `bg-slate-50`→transparent, `bg-slate-100`→`#1e293b`, `bg-slate-200`→`#334155`; chữ `text-slate-400`→`#94a3b8`, `text-slate-500`→`#94a3b8`, `text-slate-600`→`#cbd5e1`, `text-slate-700`→`#e2e8f0`, `text-slate-800`→`#f1f5f9`, `text-slate-900`→`#f8fafc`; border `border-slate-100|200|300`→`#1e293b`; hover `hover:bg-slate-50|100` và `hover:bg-gray-*` → nền `#1e293b` (chỉ khi không kèm `dark:` trong JSX — CSS thắng bằng `!important` như cách globals đang làm). Thêm cùng bộ rule cho palette gray còn thiếu border (`border-gray-300`). Không đụng class màu trạng thái (amber/red/teal/blue/emerald).

- [ ] **Step 3: Gắn vào layout**

Trong `app/student/layout.jsx`: thêm `import "./student-theme.css";` và thêm `student-scope` vào `className` của div gốc (dòng ~139).

- [ ] **Step 4: Chạy lại script kiểm tra + lint**

`node scripts/check-student-theme.mjs` → PASS. `npx eslint app/student/layout.jsx` → không lỗi mới. Xóa script tạm.

- [ ] **Step 5: Commit**

```bash
git add app/student/student-theme.css app/student/layout.jsx
git commit -m "feat(student): dark-mode safety-net CSS scoped riêng cho student"
```

### Task 2: Trang chủ + danh sách tài liệu

**Files:**
- Modify: `app/student/page.jsx`, `app/student/documents/page.jsx`
- Test: script quét class (tái tạo từ Step 1 của Task 1 hoặc `grep`): không còn dòng chứa `bg-white|bg-slate-|text-slate-|border-slate-` mà thiếu `dark:` — ngoại trừ các nút trắng trên ảnh bìa/hero (giữ nguyên, ghi chú trong commit).

**Interfaces:**
- Consumes: ánh xạ màu chuẩn (Global Constraints); CSS Task 1 làm lưới an toàn cho phần sót.
- Produces: hai trang dùng `dark:` variant đầy đủ trên card, chip trạng thái, thanh tiến độ, nút, modal xem tài liệu (trong `documents/page.jsx`).

- [ ] **Step 1: Quét các dòng vi phạm hiện tại** — tìm trong hai file các class theo ánh xạ chuẩn chưa kèm `dark:` (kỳ vọng: còn ~52 dòng).
- [ ] **Step 2: Áp dụng ánh xạ chuẩn** cho nền card/trang/chip, border, chữ chính/phụ/mờ, hover; nút trắng trên ảnh bìa giữ nguyên; `text-gray-400` dạng nội dung (gợi ý rỗng) nâng lên `text-slate-500` ở light.
- [ ] **Step 3: Chạy lại quét** → 0 dòng vi phạm (trừ ngoại lệ đã ghi chú). Chạy dev server, mở `/student` và `/student/documents` ở cả hai chế độ, toggle qua lại — chữ đọc rõ, không vệt sáng lạc tông.
- [ ] **Step 4: Commit** — `git add app/student/page.jsx app/student/documents/page.jsx`, message `fix(student): dark variant cho card trang chủ và kho tài liệu`.

### Task 3: Thư viện cá nhân, phiếu mượn, thông báo, trang cá nhân

**Files:**
- Modify: `app/student/my-library/page.jsx`, `app/student/my-requests/page.jsx`, `app/student/notifications/page.jsx`, `app/student/personal/page.jsx`

**Interfaces:**
- Consumes: ánh xạ màu chuẩn; lưu ý `my-requests` có object cấu hình badge trạng thái theo chuỗi class (`bg-slate-100 text-slate-600 ring-slate-200`...) — phải thêm nhánh `dark:` cho từng entry, không chỉ sửa JSX tĩnh.
- Produces: 4 trang đọc rõ hai chế độ, badge trạng thái không chìm.

- [ ] **Step 1: Quét vi phạm** trong 4 file (kỳ vọng ~80 dòng) và liệt kê object badge ở `my-requests`.
- [ ] **Step 2: Áp dụng ánh xạ chuẩn** kể cả object badge; tab/nút active dùng chuỗi điều kiện — bổ sung `dark:` ở cả hai nhánh sáng/tối; chữ xám nhạt dạng nội dung nâng slate-500 ở light.
- [ ] **Step 3: Chạy lại quét** → 0 vi phạm; mở 4 trang ở hai chế độ kiểm tra trực quan (kể cả trạng thái rỗng/lỗi/thanh tiến độ).
- [ ] **Step 4: Commit** — message `fix(student): dark variant cho thư viện, phiếu mượn, thông báo, cá nhân`.

### Task 4: Trợ lý AI chat

**Files:**
- Modify: `app/student/ai-assistant/page.jsx`

**Interfaces:**
- Consumes: ánh xạ màu chuẩn. Đây là trang không có `dark:` nào (30 dòng vi phạm) và chứa bong bóng chat/phần trích dẫn nguồn — vùng dễ chìm chữ nhất.
- Produces: bong bóng user/assistant, trích dẫn, sidebar lịch sử, ô nhập đều có `dark:` variant.

- [ ] **Step 1: Quét vi phạm** hiện tại.
- [ ] **Step 2: Áp dụng ánh xạ chuẩn**: container `bg-slate-50` → `dark:bg-transparent`; bong bóng assistant `bg-white` → `dark:bg-slate-900`; bong bóng user (màu indigo đang dùng) giữ màu chủ đạo nhưng đảm bảo chữ trắng tương phản; trích dẫn `bg-slate-50` → `dark:bg-slate-800`; ô nhập `bg-slate-50` → `dark:bg-slate-800` kèm `dark:text-slate-100` và focus không để vệt trắng.
- [ ] **Step 3: Chạy lại quét** → 0 vi phạm; mở `/student/ai-assistant` ở hai chế độ, gửi một câu hỏi có trích dẫn nguồn, kiểm tra bong bóng + trích dẫn đọc rõ.
- [ ] **Step 4: Commit** — message `fix(student): dark variant cho trợ lý AI`.

### Task 5: Dọn nốt trang chi tiết + kiểm chứng toàn cục & không chạm admin

**Files:**
- Modify: `app/student/documents/[id]/page.jsx` (trang mẫu chuẩn — chỉ xử lý 2 dòng vi phạm sót lại theo kết quả quét)
- Không tạo/sửa file khác ngoài các file đã liệt kê ở Task 1–4.

**Interfaces:**
- Consumes: CSS Task 1 (đặc biệt cho `app/student/search/page.jsx` dùng `UnifiedSearchPage`) và toàn bộ JSX đã sửa.
- Produces: bằng chứng kiểm chứng cuối: quét toàn `app/student` = 0 vi phạm (trừ ngoại lệ ảnh bìa/hero đã ghi chú), `git diff --stat` chỉ chứa file student + file CSS mới.

- [ ] **Step 1: Quét toàn bộ `app/student`** bằng script của Task 1 mở rộng → xử lý nốt các dòng sót trong trang chi tiết.
- [ ] **Step 2: Kiểm chứng trực quan đủ 9 trang student** (trang chủ, documents, documents/[id], ai-assistant, my-library, my-requests, notifications, personal, search) ở **cả hai chế độ**, gồm mở dropdown thông báo và modal hồ sơ trong student ở dark mode.
- [ ] **Step 3: Kiểm chứng không chạm admin** — `git diff --name-only` (và các commit của plan): mọi path đều thuộc `app/student/`; mở thử một trang admin ở dark mode xác nhận không đổi. Chạy `npx eslint app/student` → không lỗi mới.
- [ ] **Step 4: Commit** — message `fix(student): dọn sót dark variant trang chi tiết, kiểm chứng không chạm admin`.
