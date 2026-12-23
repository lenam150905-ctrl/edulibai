"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

export default function StudentDocumentsPage() {
  const toast = useToast();
  const [documents, setDocuments] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal đọc PDF trực tiếp
  const [viewingDoc, setViewingDoc] = useState(null);

  // Modal xin mượn tài liệu liên trường
  const [borrowingDoc, setBorrowingDoc] = useState(null);
  const [borrowReason, setBorrowReason] = useState("");
  const [submittingBorrow, setSubmittingBorrow] = useState(false);

  const loadDocuments = useCallback(async (query = "") => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        limit: "50",
        page: "1",
      });

      if (query.trim()) params.set("search", query.trim());

      const response = await fetch(
        `/api/student/documents?${params.toString()}`,
        { credentials: "same-origin", cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Không tải được học liệu.");
      }

      const items = Array.isArray(result.data)
        ? result.data
        : Array.isArray(result.data?.documents)
          ? result.data.documents
          : [];

      setDocuments(items);
    } catch (err) {
      console.error("Lỗi tải kho học liệu:", err);
      setError(err.message || "Không thể tải kho học liệu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  function handleSearch(event) {
    event.preventDefault();
    setSearch(keyword.trim());
    loadDocuments(keyword.trim());
  }

  function getAuthors(doc) {
    const authors =
      doc.Authors ??
      doc.DocumentAuthor?.map((item) => item.Author) ??
      [];

    return authors
      .map((author) =>
        typeof author === "string"
          ? author
          : author?.FullName || author?.fullName || ""
      )
      .filter(Boolean)
      .join(", ");
  }

  async function handleOpenViewer(doc) {
    setViewingDoc(doc);
    try {
      await fetch("/api/student/history/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: doc.DocumentId, lastPage: 1 }),
      });
    } catch {
      // Bỏ qua lỗi ghi lịch sử đọc không làm gián đoạn việc xem
    }
  }

  async function handleToggleFavorite(doc) {
    try {
      const res = await fetch("/api/student/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: doc.DocumentId }),
      });
      const json = await res.json();
      if (json.success) {
        setDocuments((prev) =>
          prev.map((d) =>
            d.DocumentId === doc.DocumentId
              ? { ...d, IsFavorite: !d.IsFavorite }
              : d
          )
        );
        toast.success(json.message || "Đã cập nhật yêu thích.");
      } else {
        toast.error(json.message || "Không thể cập nhật yêu thích.");
      }
    } catch {
      toast.error("Lỗi kết nối khi cập nhật yêu thích.");
    }
  }

  async function handleSubmitBorrow(e) {
    e.preventDefault();
    if (!borrowingDoc || submittingBorrow) return;

    setSubmittingBorrow(true);
    try {
      const res = await fetch("/api/student/access-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: borrowingDoc.DocumentId,
          reason: borrowReason.trim() || "Xin mượn tài liệu phục vụ học tập và nghiên cứu.",
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message || "Đã gửi yêu cầu mượn tài liệu!");
        setDocuments((prev) =>
          prev.map((d) =>
            d.DocumentId === borrowingDoc.DocumentId
              ? { ...d, AccessRequestStatus: "PENDING" }
              : d
          )
        );
        setBorrowingDoc(null);
        setBorrowReason("");
      } else {
        toast.error(json.message || "Không thể gửi yêu cầu mượn.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ khi gửi yêu cầu mượn.");
    } finally {
      setSubmittingBorrow(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-transparent p-5 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/student"
            className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-300"
          >
            ← Trang chủ sinh viên
          </Link>
          <Link
            href="/student/my-requests"
            className="rounded-xl border border-teal-200 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition dark:border-teal-800 dark:text-teal-300 dark:hover:bg-slate-800"
          >
            📋 Phiếu mượn của tôi →
          </Link>
        </div>

        <div className="mb-7 mt-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
            EDUlib AI
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            Kho học liệu liên trường
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Khám phá, đọc trực tuyến, tải xuống hoặc gửi yêu cầu mượn tài liệu từ các trường trong mạng lưới.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="mb-6 flex flex-col gap-3 sm:flex-row"
        >
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="Nhập tên sách, tài liệu..."
            className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-slate-900 dark:text-slate-100 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 dark:focus:ring-teal-900"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            Tìm học liệu
          </button>
        </form>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100">
            {search ? `Kết quả: "${search}"` : "Tất cả học liệu"}
          </h2>
          <span className="text-sm text-slate-500 dark:text-slate-400">
            {documents.length} tài liệu
          </span>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-10 text-center text-slate-500 dark:text-slate-400">
            Đang tải học liệu...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white dark:bg-slate-900 p-6 dark:border-red-900">
            <p className="text-red-600 dark:text-red-400">{error}</p>
            <button
              onClick={() => loadDocuments(search)}
              className="mt-3 font-semibold text-teal-700 hover:underline cursor-pointer dark:text-teal-300"
            >
              Thử tải lại
            </button>
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 p-10 text-center">
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Chưa tìm thấy học liệu
            </p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Thử từ khóa khác hoặc kiểm tra dữ liệu trong thư viện.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {documents.map((doc) => (
              <article
                key={String(doc.DocumentId)}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:shadow-md"
              >
                <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-teal-50 to-amber-50 dark:from-slate-800 dark:to-slate-900">
                  {doc.CoverImageUrl ? (
                    <img
                      src={doc.CoverImageUrl}
                      alt={doc.Title || "Bìa tài liệu"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl">📚</span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(doc)}
                    title={doc.IsFavorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-sm shadow-xs hover:bg-white cursor-pointer"
                  >
                    {doc.IsFavorite ? "❤️" : "🤍"}
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                      {doc.DocumentType?.TypeName || "Chưa phân loại"}
                    </span>
                    {doc.AccessRequestStatus === "APPROVED" ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        ✓ Đã duyệt mượn
                      </span>
                    ) : doc.Visibility === "PUBLIC" ? (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        🌐 Công khai
                      </span>
                    ) : doc.CanAccess ? (
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                        🏛️ Trường bạn
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                        🔒 Nội bộ trường khác
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 line-clamp-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                    <Link
                      href={`/student/documents/${doc.DocumentId}`}
                      className="hover:text-teal-700 dark:hover:text-teal-400 transition"
                    >
                      {doc.Title || "Chưa có tiêu đề"}
                    </Link>
                  </h3>

                  <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                    {getAuthors(doc) || "Chưa cập nhật tác giả"}
                  </p>

                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {doc.School?.SchoolName || "Thư viện liên trường"}
                    {doc.PublicationYear ? ` · ${doc.PublicationYear}` : ""}
                  </p>

                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                    {doc.Description || "Chưa có mô tả cho tài liệu này."}
                  </p>

                  {/* THANH HÀNH ĐỘNG */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {doc.CanAccess ? (
                      <>
                        {doc.HasFile ? (
                          <>
                            {doc.CanView ? (
                              <button
                                type="button"
                                onClick={() => handleOpenViewer(doc)}
                                className="flex-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition cursor-pointer"
                              >
                                👁️ Xem giáo trình
                              </button>
                            ) : (
                              <span className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                                🔒 Bản quyền cấm xem
                              </span>
                            )}
                            {doc.CanDownload ? (
                              <a
                                href={`/api/documents/${doc.DocumentId}/download`}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                              >
                                📥 Tải PDF
                              </a>
                            ) : (
                              <span
                                className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-700"
                                title="Giấy phép bản quyền không cho phép tải xuống"
                              >
                                🔒 Chỉ đọc
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                            Chưa có file PDF đính kèm
                          </span>
                        )}
                      </>
                    ) : doc.AccessRequestStatus === "PENDING" ? (
                      <span className="w-full rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-700">
                        ⏳ Đang chờ thư viện duyệt mượn
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setBorrowingDoc(doc);
                          setBorrowReason("");
                        }}
                        className="w-full rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition cursor-pointer"
                      >
                        📩 Xin mượn tài liệu
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* MODAL ĐỌC GIÁO TRÌNH PDF TRỰC TIẾP */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 md:p-6">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div className="min-w-0 pr-4">
                <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                  📖 {viewingDoc.Title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {viewingDoc.School?.SchoolName} · {viewingDoc.DocumentCode}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {viewingDoc.CanDownload && (
                  <a
                    href={`/api/documents/${viewingDoc.DocumentId}/download`}
                    className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition"
                  >
                    📥 Tải PDF
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setViewingDoc(null)}
                  className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Đóng ✕
                </button>
              </div>
            </div>
            <iframe
              src={`/api/documents/${viewingDoc.DocumentId}/download?mode=view`}
              title={viewingDoc.Title}
              className="w-full flex-1 bg-slate-100 dark:bg-slate-800"
            />
          </div>
        </div>
      )}

      {/* MODAL XIN MƯỢN TÀI LIỆU LIÊN TRƯỜNG */}
      {borrowingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              📩 Gửi yêu cầu mượn tài liệu
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tài liệu: <strong>{borrowingDoc.Title}</strong> ({borrowingDoc.School?.SchoolName})
            </p>
            <form onSubmit={handleSubmitBorrow} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Lý do xin mượn / mục đích học tập
                </label>
                <textarea
                  rows={3}
                  value={borrowReason}
                  onChange={(e) => setBorrowReason(e.target.value)}
                  placeholder="Ví dụ: Em cần tham khảo giáo trình cho môn đồ án chuyên ngành..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-600 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBorrowingDoc(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingBorrow}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
                >
                  {submittingBorrow ? "Đang gửi..." : "Gửi yêu cầu mượn"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
