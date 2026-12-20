"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

export default function LibrarianCollectionsPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [collections, setCollections] = useState([]);
  const [search, setSearch] = useState("");

  // Modal tạo / sửa bộ sưu tập
  const [showModal, setShowModal] = useState(false);
  const [editingCol, setEditingCol] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    isPublic: false,
  });

  // Modal xem chi tiết tài liệu trong bộ sưu tập
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [activeCollection, setActiveCollection] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [removingDocId, setRemovingDocId] = useState(null);

  // 1. Tải danh sách bộ sưu tập từ API
  const loadCollections = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.append("search", search.trim());

      const res = await fetch(`/api/librarian/collections?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (json.success && json.data) {
        setCollections(json.data);
      } else {
        toast.error(json.message || "Không thể tải danh sách bộ sưu tập.");
      }
    } catch (err) {
      console.error("Lỗi tải bộ sưu tập:", err);
      toast.error("Lỗi kết nối khi tải danh sách bộ sưu tập.");
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  // 2. Mở modal tạo mới
  const handleOpenCreateModal = () => {
    setEditingCol(null);
    setFormData({ name: "", description: "", isPublic: false });
    setShowModal(true);
  };

  // 3. Mở modal chỉnh sửa
  const handleOpenEditModal = (col) => {
    setEditingCol(col);
    setFormData({
      name: col.name,
      description: col.description || "",
      isPublic: col.isPublic,
    });
    setShowModal(true);
  };

  // 4. Lưu Bộ sưu tập (Tạo mới hoặc Sửa)
  const handleSaveCollection = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Tên bộ sưu tập không được để trống.");
      return;
    }

    setSaving(true);
    try {
      const url = editingCol
        ? `/api/librarian/collections/${editingCol.id}`
        : "/api/librarian/collections";
      const method = editingCol ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (data.success) {
        toast.success(data.message);
        setShowModal(false);
        loadCollections();
      } else {
        toast.error(data.message || "Lỗi khi lưu bộ sưu tập.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  };

  // 5. Xóa bộ sưu tập
  const handleDeleteCollection = async (colId, colName) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa bộ sưu tập "${colName}"?`)) return;

    try {
      const res = await fetch(`/api/librarian/collections/${colId}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (data.success) {
        toast.success(data.message);
        loadCollections();
      } else {
        toast.error(data.message || "Không thể xóa bộ sưu tập.");
      }
    } catch {
      toast.error("Lỗi máy chủ khi xóa bộ sưu tập.");
    }
  };

  // 6. Mở xem chi tiết tài liệu trong bộ sưu tập
  const handleViewCollectionDetails = async (colId) => {
    setShowDetailModal(true);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/librarian/collections/${colId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && json.data) {
        setActiveCollection(json.data);
      } else {
        toast.error(json.message || "Không thể tải chi tiết bộ sưu tập.");
        setShowDetailModal(false);
      }
    } catch {
      toast.error("Lỗi kết nối khi tải chi tiết.");
      setShowDetailModal(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // 7. Gỡ tài liệu khỏi bộ sưu tập
  const handleRemoveDocFromCollection = async (docId) => {
    if (!activeCollection) return;
    setRemovingDocId(docId);
    try {
      const res = await fetch(
        `/api/librarian/collections/${activeCollection.id}/documents?documentId=${docId}`,
        { method: "DELETE" }
      );
      const data = await res.json();

      if (data.success) {
        toast.success(data.message);
        // Cập nhật lại danh sách tài liệu trong modal
        setActiveCollection((prev) => ({
          ...prev,
          documents: prev.documents.filter((d) => d.documentId !== docId),
        }));
        loadCollections();
      } else {
        toast.error(data.message || "Không thể gỡ tài liệu.");
      }
    } catch {
      toast.error("Lỗi khi gỡ tài liệu khỏi bộ sưu tập.");
    } finally {
      setRemovingDocId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. HEADER & NÚT HÀNH ĐỘNG */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Bộ sưu tập Tài liệu & Chuyên đề</h1>
          <p className="text-xs text-gray-500 mt-1">
            Gom nhóm học liệu theo đề tài, môn học hoặc dự án nghiên cứu số để chia sẻ và tra cứu tập trung.
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
        >
          <span>➕</span>
          <span>Tạo Bộ sưu tập mới</span>
        </button>
      </div>

      {/* 2. THANH TÌM KIẾM BỘ SƯU TẬP */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3">
        <div className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input
            type="text"
            placeholder="Tìm theo tên bộ sưu tập, mã số, mô tả..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-purple-500 transition"
          />
        </div>
      </div>

      {/* 3. LƯỚI DANH SÁCH BỘ SƯU TẬP (CARDS GRID) */}
      {loading ? (
        <div className="p-16 text-center text-gray-400 text-xs">
          <span className="text-2xl animate-spin inline-block mr-2">⏳</span>
          Đang tải danh sách bộ sưu tập...
        </div>
      ) : collections.length === 0 ? (
        <div className="bg-white p-16 rounded-2xl border border-gray-100 text-center space-y-3">
          <div className="text-4xl">🗂️</div>
          <h3 className="text-base font-bold text-gray-700">Chưa có bộ sưu tập nào</h3>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            Tạo bộ sưu tập đầu tiên để bắt đầu lưu trữ tài liệu theo các nhóm chuyên đề học tập.
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
          >
            + Tạo Bộ sưu tập ngay
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {collections.map((col) => (
            <div
              key={col.id}
              className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[11px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-md">
                    {col.code}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      col.isPublic
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {col.isPublic ? "🌐 Toàn mạng" : "🔒 Riêng tư"}
                  </span>
                </div>

                <h3 className="font-bold text-gray-800 text-base line-clamp-1">{col.name}</h3>
                <p className="text-xs text-gray-500 mt-1 line-clamp-2 min-h-[32px]">
                  {col.description || "Không có mô tả chi tiết."}
                </p>
              </div>

              <div className="pt-3 border-t border-gray-50 flex items-center justify-between text-xs">
                <div className="text-gray-400">
                  <span className="font-bold text-gray-800 text-sm">{col.docCount}</span> tài liệu
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleViewCollectionDetails(col.id)}
                    className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg font-semibold transition cursor-pointer text-xs"
                  >
                    Xem tài liệu
                  </button>

                  {col.isOwner && (
                    <>
                      <button
                        onClick={() => handleOpenEditModal(col)}
                        title="Sửa bộ sưu tập"
                        className="px-2 py-1 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-lg transition cursor-pointer text-xs"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => handleDeleteCollection(col.id, col.name)}
                        title="Xóa bộ sưu tập"
                        className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition cursor-pointer text-xs"
                      >
                        🗑️
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. MODAL TẠO / CHỈNH SỬA BỘ SƯU TẬP */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">
                {editingCol ? "Chỉnh sửa Bộ sưu tập" : "Tạo Bộ sưu tập mới"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCollection} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Tên bộ sưu tập *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Giáo trình Khoa học máy tính K65"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Mô tả chuyên đề</label>
                <textarea
                  rows={3}
                  placeholder="Mô tả mục tiêu của bộ sưu tập hoặc chuyên ngành liên quan..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isPublic"
                  checked={formData.isPublic}
                  onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                  className="rounded text-purple-600 focus:ring-purple-500"
                />
                <label htmlFor="isPublic" className="font-semibold text-gray-700 cursor-pointer">
                  Chia sẻ công khai toàn mạng EduLib (cho sinh viên & giảng viên trường khác xem)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 transition cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Đang lưu..." : editingCol ? "Cập nhật" : "Tạo mới"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL CHI TIẾT TÀI LIỆU TRONG BỘ SƯU TẬP */}
      {showDetailModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded">
                  {activeCollection?.code}
                </span>
                <h3 className="text-base font-bold text-gray-800 mt-1">
                  {activeCollection?.name}
                </h3>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {detailLoading ? (
                <div className="p-8 text-center text-gray-400">
                  <span className="text-xl animate-spin inline-block mr-2">⏳</span> Đang mở danh mục tài liệu...
                </div>
              ) : activeCollection?.documents?.length === 0 ? (
                <div className="p-8 text-center text-gray-400 space-y-2">
                  <p>Bộ sưu tập này chưa có tài liệu nào.</p>
                  <Link
                    href="/librarian/documents"
                    className="inline-block px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl font-bold hover:bg-blue-100 transition"
                  >
                    Vào Kho học liệu để gán tài liệu vào đây →
                  </Link>
                </div>
              ) : (
                activeCollection?.documents?.map((doc) => (
                  <div
                    key={doc.documentId}
                    className="p-3.5 rounded-xl border border-gray-100 hover:bg-gray-50/60 transition flex items-center justify-between gap-3"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-blue-600 font-bold bg-blue-50 px-1.5 py-0.5 rounded">
                          {doc.code}
                        </span>
                        <span className="font-semibold text-gray-800 text-sm line-clamp-1">
                          {doc.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-400 mt-1">
                        Loại: <span className="text-gray-600 font-medium">{doc.typeName}</span> | NXB:{" "}
                        <span className="text-gray-600">{doc.publisher || "Không rõ"}</span>
                      </div>
                    </div>

                    {activeCollection.isOwner && (
                      <button
                        onClick={() => handleRemoveDocFromCollection(doc.documentId)}
                        disabled={removingDocId === doc.documentId}
                        className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded-lg font-semibold transition text-xs border border-rose-100 disabled:opacity-50 cursor-pointer"
                      >
                        {removingDocId === doc.documentId ? "Đang gỡ..." : "Gỡ"}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
              <span className="text-gray-400">
                Tổng cộng: <b>{activeCollection?.documents?.length || 0}</b> tài liệu
              </span>
              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}