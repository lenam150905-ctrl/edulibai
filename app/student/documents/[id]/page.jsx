"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useToast } from "@/components/Toast";

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return "Không rõ dung lượng";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let idx = 0;
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024;
    idx += 1;
  }
  return `${size.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export default function StudentDocumentDetailPage() {
  const params = useParams();
  const toast = useToast();
  const documentId = params?.id ? String(params.id) : "";

  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState(null);
  const [restrictedInfo, setRestrictedInfo] = useState(null);
  const [error, setError] = useState("");

  // Favorite & reading progress
  const [isFavorited, setIsFavorited] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [readPercent, setReadPercent] = useState(0);
  const [savingProgress, setSavingProgress] = useState(false);

  // Access request (for restricted inter-school documents)
  const [borrowReason, setBorrowReason] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);

  const loadDocument = useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    setError("");
    setRestrictedInfo(null);

    try {
      const res = await fetch(`/api/student/documents/${encodeURIComponent(documentId)}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (res.status === 403 && json.isRestricted) {
        setRestrictedInfo({
          documentId: json.data?.DocumentId || documentId,
          title: json.data?.Title || "Tài liệu nội bộ trường khác",
          ownerSchool: json.data?.OwnerSchool || "Trường đối tác",
          message: json.message,
        });
        setDoc(null);
        return;
      }

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Không thể tải chi tiết học liệu.");
      }

      const data = json.data;
      setDoc(data);
      setIsFavorited(Boolean(data?.UserInteraction?.IsFavorited));
      setCurrentPage(Number(data?.UserInteraction?.LastPageRead) || 1);
      setReadPercent(Number(data?.UserInteraction?.ReadPercent) || 0);
    } catch (err) {
      console.error("Lỗi tải chi tiết tài liệu:", err);
      setError(err.message || "Không thể tải chi tiết học liệu.");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  const handleToggleFavorite = async () => {
    if (!doc || favLoading) return;
    setFavLoading(true);
    try {
      const res = await fetch("/api/student/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: doc.DocumentId }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const nextFav =
          typeof json.isFavorited === "boolean" ? json.isFavorited : !isFavorited;
        setIsFavorited(nextFav);
        toast.success(
          json.message ||
            (nextFav ? "Đã thêm vào yêu thích." : "Đã bỏ khỏi danh sách yêu thích.")
        );
      } else {
        toast.error(json.message || "Không thể cập nhật yêu thích.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setFavLoading(false);
    }
  };

  const handleSaveProgress = async (e) => {
    e.preventDefault();
    if (!doc || savingProgress) return;

    const totalPages = Number(doc.PageCount) || 0;
    const safePage = Math.max(1, Number(currentPage) || 1);

    setSavingProgress(true);
    try {
      const res = await fetch("/api/student/history/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: doc.DocumentId,
          currentPage: safePage,
          totalPages: totalPages > 0 ? totalPages : undefined,
        }),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        const nextPercent =
          totalPages > 0
            ? Math.min(100, Math.round((safePage / totalPages) * 100 * 100) / 100)
            : readPercent;
        setReadPercent(nextPercent);
        toast.success(`Đã lưu tiến độ đọc tại trang ${safePage}.`);
      } else {
        toast.error(json.message || "Không thể lưu tiến độ đọc.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSavingProgress(false);
    }
  };

  const handleSubmitAccessRequest = async (e) => {
    e.preventDefault();
    if (!restrictedInfo || submittingRequest) return;

    setSubmittingRequest(true);
    try {
      const res = await fetch("/api/student/access-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: restrictedInfo.documentId,
          reason: borrowReason.trim() || "Xin cấp quyền đọc phục vụ học tập và nghiên cứu.",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setRequestSubmitted(true);
        toast.success(json.message || "Đã gửi phiếu yêu cầu mượn tài liệu.");
      } else {
        toast.error(json.message || "Không thể gửi yêu cầu mượn.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmittingRequest(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
        <div className="h-6 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (restrictedInfo) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
        <Link
          href="/student/documents"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Quay lại kho học liệu
        </Link>

        <div className="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm dark:border-amber-800/60 dark:bg-slate-900 md:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-3xl dark:bg-amber-950/60">
              🔒
            </div>
            <div className="space-y-2">
              <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                Tài liệu nội bộ liên trường
              </span>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 md:text-2xl">
                {restrictedInfo.title}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Đơn vị sở hữu: <strong>{restrictedInfo.ownerSchool}</strong>
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {restrictedInfo.message}
              </p>
            </div>
          </div>

          {requestSubmitted ? (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/40">
              <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                ✅ Phiếu yêu cầu mượn tài liệu đã được gửi thành công!
              </p>
              <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
                Quản trị viên trường sở hữu sẽ xem xét và phản hồi yêu cầu của bạn.
              </p>
              <Link
                href="/student/my-requests"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Theo dõi phiếu mượn →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmitAccessRequest} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Lý do mượn / mục đích sử dụng
                </label>
                <textarea
                  rows={3}
                  value={borrowReason}
                  onChange={(e) => setBorrowReason(e.target.value)}
                  placeholder="Ví dụ: Tham khảo tài liệu phục vụ đồ án môn học..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {submittingRequest ? "Đang gửi yêu cầu..." : "📨 Gửi yêu cầu mượn tài liệu"}
                </button>
                <Link
                  href="/student/my-requests"
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Xem danh sách phiếu mượn
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
        <Link
          href="/student/documents"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Quay lại kho học liệu
        </Link>

        <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center dark:border-rose-900 dark:bg-slate-900">
          <p className="font-semibold text-rose-600">
            {error || "Không tìm thấy thông tin tài liệu."}
          </p>
          <button
            type="button"
            onClick={loadDocument}
            className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Thử tải lại
          </button>
        </div>
      </div>
    );
  }

  const authorsText =
    doc.Authors?.map((a) => a.FullName).filter(Boolean).join(", ") ||
    "Chưa cập nhật tác giả";

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-2 md:p-4">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/student/documents"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Quay lại kho học liệu
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/student/my-library"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            📖 Lịch sử đọc
          </Link>
          <Link
            href="/student/personal"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            ⭐ Yêu thích
          </Link>
        </div>
      </div>

      {/* Main Detail Card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row">
          {/* Cover */}
          <div className="flex h-64 w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-100 bg-gradient-to-br from-blue-50 to-indigo-50 dark:border-slate-800 dark:from-slate-800 dark:to-slate-800 md:w-48">
            {doc.CoverImageUrl ? (
              <img
                src={doc.CoverImageUrl}
                alt={doc.Title}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-6xl">📚</span>
            )}
          </div>

          {/* Metadata */}
          <div className="flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {doc.DocumentType || "Học liệu"}
              </span>
              {doc.DocumentCode && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Mã: {doc.DocumentCode}
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  doc.Visibility === "PUBLIC"
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                }`}
              >
                {doc.Visibility === "PUBLIC" ? "🌐 Liên trường" : "🏫 Nội bộ trường"}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 md:text-3xl">
              {doc.Title}
            </h1>

            <div className="grid gap-2 text-sm text-slate-600 dark:text-slate-300 sm:grid-cols-2">
              <p>
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Tác giả:{" "}
                </span>
                {authorsText}
              </p>
              <p>
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Trường:{" "}
                </span>
                {doc.School?.SchoolName || "EduLib AI"}
              </p>
              {doc.Publisher && (
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Nhà xuất bản:{" "}
                  </span>
                  {doc.Publisher}
                </p>
              )}
              {doc.PublicationYear && (
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Năm xuất bản:{" "}
                  </span>
                  {doc.PublicationYear}
                </p>
              )}
              {doc.PageCount && (
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Số trang:{" "}
                  </span>
                  {doc.PageCount} trang
                </p>
              )}
              {doc.ISBN && (
                <p>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    ISBN:{" "}
                  </span>
                  {doc.ISBN}
                </p>
              )}
            </div>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {doc.Description || "Chưa có mô tả chi tiết cho tài liệu này."}
            </p>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleToggleFavorite}
                disabled={favLoading}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  isFavorited
                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <span>{isFavorited ? "❤️" : "🤍"}</span>
                {isFavorited ? "Đã yêu thích" : "Thêm vào yêu thích"}
              </button>

              <Link
                href="/student/ai-assistant"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:brightness-110"
              >
                <span>🤖</span> Hỏi RAG AI về học liệu này
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Grid: Reading Progress + Files/License */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Reading Progress Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              📖 Tiến độ đọc của bạn
            </h2>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              {readPercent}%
            </span>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, readPercent))}%` }}
            />
          </div>

          <form onSubmit={handleSaveProgress} className="mt-5 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[140px]">
              <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Đang đọc đến trang {doc.PageCount ? `(tối đa ${doc.PageCount})` : ""}
              </label>
              <input
                type="number"
                min={1}
                max={doc.PageCount || undefined}
                value={currentPage}
                onChange={(e) => setCurrentPage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={savingProgress}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {savingProgress ? "Đang lưu..." : "Lưu tiến độ"}
            </button>
          </form>
        </section>

        {/* Files & License Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              📎 Tệp tài liệu & Bản quyền
            </h2>
            <div className="flex gap-2 text-xs font-semibold">
              <span
                className={`rounded-lg px-2.5 py-1 ${
                  doc.Permissions?.CanView
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {doc.Permissions?.CanView ? "✓ Được xem" : "✕ Không được xem"}
              </span>
              <span
                className={`rounded-lg px-2.5 py-1 ${
                  doc.Permissions?.CanDownload
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                }`}
              >
                {doc.Permissions?.CanDownload ? "⬇ Cho phép tải" : "🔒 Chỉ đọc trực tuyến"}
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {!doc.Files || doc.Files.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-700">
                Tài liệu này chưa đính kèm tệp trực tiếp. Bạn vẫn có thể tra cứu nội dung qua Trợ lý RAG AI.
              </div>
            ) : (
              doc.Files.map((file) => {
                const isExternalHttp =
                  typeof file.StorageKey === "string" &&
                  (file.StorageKey.startsWith("http://") ||
                    file.StorageKey.startsWith("https://"));
                const viewHref = isExternalHttp
                  ? file.StorageKey
                  : `/api/documents/${doc.DocumentId}/download?mode=view`;
                const downloadHref = isExternalHttp
                  ? file.StorageKey
                  : `/api/documents/${doc.DocumentId}/download`;

                return (
                  <div
                    key={file.DocumentFileId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {file.FileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {file.FileExtension?.toUpperCase()} · {formatFileSize(file.FileSizeBytes)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {doc.Permissions?.CanView && (
                        <a
                          href={viewHref}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
                        >
                          Mở xem
                        </a>
                      )}
                      {doc.Permissions?.CanDownload && (
                        <a
                          href={downloadHref}
                          download={file.FileName}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          Tải xuống
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
