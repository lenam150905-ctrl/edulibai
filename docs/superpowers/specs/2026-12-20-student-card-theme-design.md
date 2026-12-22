# Thiết kế: Sửa màu nền card student để chữ không bị chìm (sáng + tối)

Ngày: 2026-12-20 · Phạm vi: chỉ khu vực student · Ngoài phạm vi: admin/school-admin/librarian (không sửa, không đổi giao diện)

## Vấn đề hiện tại

- `ThemeLanguageToggle` đặt class `dark` trên `<html>`; `app/globals.css` override dark mode chỉ phủ palette **gray** (`bg-white`, `bg-gray-50/100`, `text-gray-*`, `border-gray-*`) bằng `!important` toàn cục.
- Các trang student dùng chủ yếu palette **slate** (`bg-slate-50/100`, `text-slate-400–900`, `border-slate-200`, `hover:bg-slate-100`...) và một số màu trạng thái (amber/red/teal/blue/emerald) mà không có rule dark phủ.
- Hệ quả dark mode: nền card bị ép navy đậm (rule `.bg-white` ở globals) nhưng chữ `text-slate-500/600` vẫn xám đậm → chữ chìm; chip/thanh tiến độ `bg-slate-100` lại sáng loáng trên nền tối.
- Trang mẫu đúng chuẩn: `app/student/documents/[id]/page.jsx` dùng `dark:` variant đầy đủ.

## Cách tiếp cận đã chọn: Hybrid (cách 3)

1. **Lưới an toàn CSS riêng cho student** — file mới `app/student/student-theme.css`, chỉ import trong `app/student/layout.jsx`, mọi rule bọc trong một class wrapper ở layout student (vd `.student-scope`) + trạng thái `html.dark`. Phủ các cặp nền/chữ/border slate-gray và hover mà globals chưa phủ, dùng `!important` có chủ đích để thắng class cứng trong JSX và cả component dùng chung (NotificationDropdown, UserProfileModal, Toast...) khi hiển thị trong student — mà **không sửa file dùng chung**, nên admin không đổi.
2. **Sửa JSX các card chính sang `dark:` variant** theo mẫu trang chi tiết tài liệu: nền card dùng `bg-white dark:bg-slate-900`, border `border-slate-200 dark:border-slate-800`, chữ chính `text-slate-900 dark:text-slate-100`, chữ phụ `text-slate-600 dark:text-slate-300`, chữ mờ `text-slate-500 dark:text-slate-400`; chip/thanh tiến độ đổi kèm `dark:bg-slate-800`. Áp dụng cho các trang student dùng class cứng: trang chủ, `documents`, `ai-assistant`, `my-library`, `my-requests`, `notifications`, `personal`. Giữ nguyên các màu trạng thái có chủ đích (badge amber/emerald/rose...) trừ khi chúng gây chìm chữ.
3. Light mode: giữ nguyên như hiện tại (đã tương phản tốt), chỉ rà soát các chỗ nền trắng/chữ xám nhạt (`text-slate-400` trên card trắng) — chỉ nâng mức xám nếu chữ nội dung bị mờ quá (ví dụ metadata → tối thiểu slate-500).

## Tiêu chí đạt

- Mọi card student: chữ chính/phụ đọc rõ ở cả sáng và tối; không còn chữ xám đậm trên nền navy, không còn chip sáng loáng lạc tông.
- Admin/school-admin/librarian: không thay đổi file nào ảnh hưởng hiển thị (chỉ thêm: 1 file CSS mới trong student, wrapper class trong student layout, sửa class trong các page thuộc student).
- Không đổi logic, không đổi API, không đổi component dùng chung.

## Kiểm chứng

- Chạy app ở cả hai chế độ, soi từng trang student + mở thử dropdown thông báo/modal trong student.
- Kiểm tra chéo: mở một trang admin đảm bảo giao diện không đổi.
- `npx eslint` trên các file đã sửa (nếu thêm script test thì chạy test sẵn có, lưu ý test cosine hiện đã lệch với code từ trước — ngoài phạm vi).
