# Librarian Role and Toast Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow `TEACHER` role to access librarian portal and fix the infinite toast loop.

**Architecture:** 
1. Update API route guards to allow `TEACHER`.
2. Ensure `schoolId` validation exists for `TEACHER` (or any librarian role) to prevent 500 errors.
3. Use `useMemo` in `ToastProvider` to prevent unnecessary re-renders.

**Tech Stack:** Next.js (App Router), React, Prisma

**Spec:** Derived from conversation about `TEACHER` permissions in `Librarian` portal.

## Global Constraints
- Only `SUPER_ADMIN`, `SCHOOL_ADMIN`, `LIBRARIAN`, and `TEACHER` are allowed in the librarian portal.
- Toast loop must be resolved.

## Review Focus
1. Does `TEACHER` without a `SchoolId` now return 400 instead of 500?
2. Are all `/api/librarian/` routes updated?
3. Is `Toast` loop resolved?

---

### Task 1: Sửa lỗi Vòng lặp Toast
**Files:** 
- Modify: `components/Toast.jsx`

- [ ] **Step 1: Gói object `toast` bằng `useMemo`**
Locate `const toast = { ... }` and wrap it in `useMemo`.

- [ ] **Step 2: Commit**
`git add components/Toast.jsx && git commit -m "fix: prevent toast loop with useMemo"`

### Task 2: Cập nhật Phân quyền và xử lý dữ liệu
**Files:**
- Modify: `app/api/librarian/collections/route.js`
- Modify: `app/api/librarian/collections/[id]/route.js`
- Modify: `app/api/librarian/collections/[id]/documents/route.js`
- Modify: `app/api/librarian/dashboard/route.js`
- Modify: `app/api/librarian/bookmarks/route.js`
- Modify: `app/api/librarian/access-requests/route.js`

- [ ] **Step 1: Thêm `TEACHER` vào danh sách `isAuthorized` trong 6 file API**
Replace `["LIBRARIAN", "SCHOOL_ADMIN", "SUPER_ADMIN"]` with `["LIBRARIAN", "SCHOOL_ADMIN", "SUPER_ADMIN", "TEACHER"]`.

- [ ] **Step 2: Thêm kiểm tra `schoolId` an toàn**
Ensure `schoolId` is validated in `GET` routes for the files above if necessary.

- [ ] **Step 3: Commit**
`git add app/api/librarian/ && git commit -m "feat: allow TEACHER access to librarian portal and add school check"`
