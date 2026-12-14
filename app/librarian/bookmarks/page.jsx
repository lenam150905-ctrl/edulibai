"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

export default function LibrarianBookmarksPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState([]);
  const [search, setSearch] = useState("");
  const [unbookmarkingId, setUnbookmarkingId] = useState(null);

  // Modal thêm vào Bộ sưu tập
  const [showAddToColModal, setShowAddToColModal] = useState(false);
  const [targetDoc, setTargetDoc] = useState(null);
  const [myCollections, setMyCollections] = useState([]);
  const [selectedColId, setSelectedColId] = useState("");
  const [addingToCol, setAddingToCol] = useState(false);

  // 1. Tải danh sách đánh dấu từ API
  const loadBookmarks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/librarian/bookmarks", { cache: "no-store" });
      const json = await res.json();

      if (json.success && json.data) {
        setBookmarks(json.data);
      } else {
        toast.error(json.message || "Không thể tải danh sách tài liệu đánh dấu.");
      }
    } catch (err) {
      console.error("Lỗi tải bookmarks:", err);
      toast.error("Lỗi kết nối khi tải danh sách đánh dấu.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  // 2. Bỏ đánh dấu tài liệu
  const handleRemoveBookmark = async (docId, docTitle) => {
    setUnbookmarkingId(docId);
    try {
      const res = await fetch(`/api/librarian/bookmarks?documentId=${docId}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (data.success) {
        toast.success(`Đã bỏ đánh dấu "${docTitle}"`);
        setBookmarks((prev) => prev.filter((b) => b.document.id !== docId));
      } else {
        toast.error(data.message || "Không thể bỏ đánh dấu.");
      }
    } catch {
      toast.error("Lỗi máy chủ khi bỏ đánh dấu.");
    } finally {
      setUnbookmarkingId(null);
    }
  };

  // 3. Mở modal thêm vào Bộ sưu tập
  const openAddToCollectionModal = async (doc) => {
    setTargetDoc(doc);
    try {
      const res = await fetch("/api/librarian/collections", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setMyCollections(json.data);
        if (json.data.length > 0) setSelectedColId(json.data[0].id);
      }
      setShowAddToColModal(true);
    } catch {
      toast.error("Không thể lấy danh sách bộ sưu tập.");
    }
  };

  // 4. Lưu tài liệu vào Bộ sưu tập
  const handleConfirmAddToCollection = async () => {
    if (!selectedColId || !targetDoc) return;
    setAddingToCol(true);
    try {
      const res = await fetch(`/api/librarian/collections/${selectedColId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: targetDoc.id }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setShowAddToColModal(false);
      } else {
        toast.error(data.message || "Không thể thêm vào bộ sưu tập.");
      }
    } catch {
      toast.error("Lỗi khi thêm vào bộ sưu tập.");
    } finally {
      setAddingToCol(false);
    }
  };

  // Lọc tìm kiếm phía client
  const filteredBookmarks = bookmarks.filter((item) => {
    const q = search.toLowerCase();
    const doc = item.document;
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.code.toLowerCase().includes(q) ||
      (doc.publisher && doc.publisher.toLowerCase().includes(q)) ||
      doc.authors.some((a) => a.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Tài liệu Đánh dấu & Ghim yêu thích</h1>
          <p className="text-xs text-gray-500 mt-1">
            Không gian lưu trữ các tài liệu, giáo trình và bài báo quan trọng bạn đã đánh dấu để tham khảo.
          </p>
        </div>

        <Link
          href="/librarian/documents"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
        >
          <span>📚</span>
          <span>Khám phá thêm học liệu</span>
        </Link>
      </div>

      {/* 2. THANH TÌM KIẾM NHANH */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between gap-3">
        <div className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input
            type="text"
            placeholder="Lọc trong các tài liệu đã đánh dấu (theo tên, mã, tác giả...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-amber-500 transition"
          />
        </div>
        <div className="text-xs text-gray-500 font-semibold px-2 whitespace-nowrap">
          Đang lưu: <span className="text-amber-600 font-bold">{bookmarks.length}</span> tài liệu
        </div>
      </div>

      {/* 3. DANH SÁCH TÀI LIỆU ĐÁNH DẤU */}
      {loading ? (
        <div className="p-16 text-center text-gray-400 text-xs">
          <span className="text-2xl animate-spin inline-block mr-2">⏳</span>
          Đang tải danh sách tài liệu đánh dấu...
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="bg-white p-16 rounded-2xl border border-gray-100 text-center space-y-3">
          <div className="text-4xl">⭐</div>
          <h3 className="text-base font-bold text-gray-700">Chưa có tài liệu nào được đánh dấu</h3>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            Khi duyệt kho tài liệu trường hoặc tra cứu AI, hãy bấm nút &quot;⭐ Đánh dấu&quot; để lưu học liệu vào đây.
          </p>
          <Link
            href="/librarian/documents"
            className="inline-block px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition"
          >
            Đến Kho học liệu ngay →
          </Link>
        </div>
      ) : filteredBookmarks.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-gray-100 text-center text-xs text-gray-400">
          Không tìm thấy tài liệu phù hợp với từ khóa &quot;{search}&quot;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBookmarks.map((item) => {
            const doc = item.document;
            const isRemoving = unbookmarkingId === doc.id;

            return (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs hover:border-amber-200 transition flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
                      {doc.code}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        doc.visibility === "PUBLIC"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-blue-50 text-blue-700 border border-blue-200"
                      }`}
                    >
                      {doc.visibility === "PUBLIC" ? "🌐 Toàn mạng" : "🏛️ Nội bộ"}
                    </span>
                  </div>

                  <h3 className="font-bold text-gray-800 text-base line-clamp-2">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                    {doc.description || "Chưa có mô tả tóm tắt."}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-gray-500">
                    <span className="bg-gray-100 px-2 py-0.5 rounded-md font-medium text-gray-700">
                      📖 {doc.typeName}
                    </span>
                    {doc.publisher && (
                      <span className="bg-gray-50 px-2 py-0.5 rounded-md border border-gray-200">
                        NXB: {doc.publisher}
                      </span>
                    )}
                    {doc.publicationYear && (
                      <span className="bg-gray-50 px-2 py-0.5 rounded-md border border-gray-200">
                        Năm: {doc.publicationYear}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-50 flex items-center justify-between text-xs">
                  <span className="text-[10px] text-gray-400">
                    Đã ghim: {item.savedAt ? new Date(item.savedAt).toLocaleDateString("vi-VN") : "N/A"}
                  </span>

                  <div className="flex items-center gap-2">
                    {/* Thêm vào BST */}
                    <button
                      onClick={() => openAddToCollectionModal(doc)}
                      className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg font-semibold transition cursor-pointer text-xs"
                    >
                      🗂️ + BST
                    </button>

                    {/* Bỏ đánh dấu */}
                    <button
                      onClick={() => handleRemoveBookmark(doc.id, doc.title)}
                      disabled={isRemoving}
                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-semibold transition cursor-pointer text-xs disabled:opacity-50"
                    >
                      {isRemoving ? "Đang gỡ..." : "❌ Bỏ ghim"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. MODAL THÊM VÀO BỘ SƯU TẬP */}
      {showAddToColModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Thêm vào Bộ sưu tập</h3>
              <button
                onClick={() => setShowAddToColModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-gray-400">Tài liệu đã chọn:</span>
                <p className="font-bold text-gray-800 text-sm mt-0.5 line-clamp-2">
                  {targetDoc?.title}
                </p>
              </div>

              {myCollections.length === 0 ? (
                <div className="p-4 bg-purple-50 text-purple-700 rounded-xl text-center">
                  <p>Bạn chưa có bộ sưu tập nào.</p>
                  <Link
                    href="/librarian/collections"
                    className="inline-block mt-2 font-bold underline"
                  >
                    Tạo bộ sưu tập ngay →
                  </Link>
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Chọn Bộ sưu tập chuyên đề:
                  </label>
                  <select
                    value={selectedColId}
                    onChange={(e) => setSelectedColId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none"
                  >
                    {myCollections.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.name} ({col.docCount} tài liệu)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 text-xs">
              <button
                type="button"
                onClick={() => setShowAddToColModal(false)}
                className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 transition cursor-pointer"
              >
                Đóng
              </button>
              {myCollections.length > 0 && (
                <button
                  type="button"
                  disabled={addingToCol}
                  onClick={handleConfirmAddToCollection}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition disabled:opacity-50 cursor-pointer"
                >
                  {addingToCol ? "Đang thêm..." : "Xác nhận thêm"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}