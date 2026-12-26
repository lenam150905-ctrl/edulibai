"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";
import ImportDocumentsModal from "@/components/ImportDocumentsModal";
import DocumentAuthorsEditor from "@/components/DocumentAuthorsEditor";

export default function LibrarianDocumentsPage() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [documentTypes, setDocumentTypes] = useState([]);
  const [licenses, setLicenses] = useState([]);

  // Bộ lọc
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("ALL");
  const [selectedVisibility, setSelectedVisibility] = useState("ALL");

  // Modal tải lên tài liệu mới
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    authors: "",
    documentTypeId: "",
    publisher: "",
    publicationYear: new Date().getFullYear().toString(),
    isbn: "",
    pageCount: "",
    visibility: "SCHOOL",
    licenseId: "",
    description: "",
  });
const [pdfFile, setPdfFile] = useState(null);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null);
  const [editDocForm, setEditDocForm] = useState({
    title: "",
    documentTypeId: "",
    publisher: "",
    publicationYear: "",
    visibility: "SCHOOL",
    licenseId: "",
    description: "",
  });
  const [reuploadPdfFile, setReuploadPdfFile] = useState(null);
  const [savingEditDoc, setSavingEditDoc] = useState(false);
  const [deletingOldFile, setDeletingOldFile] = useState(false);
  // Modal thêm vào bộ sưu tập
  const [showAddToColModal, setShowAddToColModal] = useState(false);
  const [targetDoc, setTargetDoc] = useState(null);
  const [myCollections, setMyCollections] = useState([]);
  const [selectedColId, setSelectedColId] = useState("");
  const [addingToCol, setAddingToCol] = useState(false);

  const openEditDocModal = (doc) => {
    setEditingDoc(doc);
    setEditDocForm({
      title: doc.title || "",
      documentTypeId: doc.typeId || documentTypes[0]?.id || "",
      publisher: doc.publisher && doc.publisher !== "Chưa cập nhật" ? doc.publisher : "",
      publicationYear: doc.publicationYear ? String(doc.publicationYear) : "",
      visibility: doc.visibility || "SCHOOL",
      licenseId: doc.licenseId || "",
      description: doc.description || "",
    });
    setReuploadPdfFile(null);
  };

  const handleDeleteOldFile = async () => {
    if (!editingDoc || !editingDoc.fileInfo || deletingOldFile) return;
    setDeletingOldFile(true);
    try {
      const res = await fetch(`/api/documents/${editingDoc.id}/files`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(json.message || "Đã xóa tệp cũ thành công.");
        setEditingDoc((prev) => (prev ? { ...prev, fileInfo: null } : null));
        setDocuments((prev) =>
          prev.map((d) => (d.id === editingDoc.id ? { ...d, fileInfo: null } : d))
        );
      } else {
        toast.error(json.message || "Không thể xóa tệp cũ.");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa tệp cũ.");
    } finally {
      setDeletingOldFile(false);
    }
  };

  const handleSaveEditDoc = async (e) => {
    e.preventDefault();
    if (!editingDoc || !editDocForm.title.trim()) {
      toast.error("Tên học liệu không được để trống.");
      return;
    }
    setSavingEditDoc(true);
    try {
      const patchRes = await fetch(`/api/school-admin/documents/${editingDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editDocForm),
      });
      const patchJson = await patchRes.json();
      if (!patchRes.ok || !patchJson.success) {
        toast.error(patchJson.message || "Không thể cập nhật thông tin tài liệu.");
        return;
      }

      if (reuploadPdfFile) {
        const verPayload = new FormData();
        verPayload.append("file", reuploadPdfFile);
        verPayload.append("changeNote", "Cập nhật lại file PDF từ cổng Thủ thư");
        const verRes = await fetch(`/api/documents/${editingDoc.id}/versions`, {
          method: "POST",
          body: verPayload,
        });
        const verRaw = await verRes.text();
        let verJson = null;
        try {
          verJson = verRaw ? JSON.parse(verRaw) : null;
        } catch {
          verJson = null;
        }
        if (!verRes.ok || !verJson?.success) {
          toast.error(
            verJson?.message || `Đã lưu thông tin nhưng tải lại PDF thất bại (HTTP ${verRes.status}).`
          );
          loadDocuments();
          return;
        }
        toast.success("Đã cập nhật thông tin và tải lại file PDF mới thành công!");
      } else {
        toast.success("Đã cập nhật thông tin tài liệu thành công!");
      }

      setEditingDoc(null);
      setReuploadPdfFile(null);
      loadDocuments();
    } catch {
      toast.error("Lỗi kết nối máy chủ khi cập nhật tài liệu.");
    } finally {
      setSavingEditDoc(false);
    }
  };

  // 1. Tải danh sách tài liệu từ API
  const loadDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.append("search", search.trim());
      if (selectedType !== "ALL") params.append("typeId", selectedType);
      if (selectedVisibility !== "ALL") params.append("visibility", selectedVisibility);

      const res = await fetch(`/api/librarian/documents?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (json.success && json.data) {
        setDocuments(json.data.documents || []);
        setDocumentTypes(json.data.documentTypes || []);
        // Gán mặc định typeId đầu tiên cho form upload
        if (json.data.documentTypes?.length > 0 && !formData.documentTypeId) {
          setFormData((prev) => ({ ...prev, documentTypeId: json.data.documentTypes[0].id }));
        }
      } else {
        toast.error(json.message || "Không thể tải danh sách tài liệu.");
      }
    } catch (err) {
      console.error("Lỗi tải tài liệu:", err);
      toast.error("Lỗi kết nối khi tải danh sách tài liệu.");
    } finally {
      setLoading(false);
    }
  }, [search, selectedType, selectedVisibility, toast]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    fetch("/api/admin/licenses?activeOnly=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setLicenses(j.data || []);
      })
      .catch(() => {});
  }, []);

  // 2. Xử lý Toggle Bookmark
  const handleToggleBookmark = async (docId) => {
    try {
      const res = await fetch("/api/librarian/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        loadDocuments();
      } else {
        toast.error(data.message || "Không thể cập nhật đánh dấu.");
      }
    } catch {
      toast.error("Lỗi khi đánh dấu tài liệu.");
    }
  };

  // 3. Mở Modal thêm vào Bộ sưu tập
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
        loadDocuments();
      } else {
        toast.error(data.message || "Không thể thêm vào bộ sưu tập.");
      }
    } catch {
      toast.error("Lỗi hệ thống khi thêm vào bộ sưu tập.");
    } finally {
      setAddingToCol(false);
    }
  };

  // 5. Xử lý Tải lên / Tạo học liệu mới
   const handleCreateDocument = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error("Vui lòng nhập tên học liệu.");
      return;
    }

    setUploading(true);
    try {
      const formPayload = new FormData();
      formPayload.append("title", formData.title);
      formPayload.append("authors", formData.authors || "");
      formPayload.append("documentTypeId", formData.documentTypeId);
      formPayload.append("publisher", formData.publisher);
      formPayload.append("publicationYear", formData.publicationYear);
      formPayload.append("isbn", formData.isbn);
      formPayload.append("pageCount", formData.pageCount);
      formPayload.append("visibility", formData.visibility);
      formPayload.append("licenseId", formData.licenseId || "");
      formPayload.append("description", formData.description);
      if (pdfFile) {
        formPayload.append("file", pdfFile);
      }

      const res = await fetch("/api/librarian/documents", {
        method: "POST",
        body: formPayload,
      });
      const rawText = await res.text();
      let resJson = null;
      try {
        resJson = rawText ? JSON.parse(rawText) : null;
      } catch {
        resJson = null;
      }

      if (res.ok && resJson?.success) {
        toast.success(resJson.message);
        setShowUploadModal(false);
        setPdfFile(null);
        setFormData({
          title: "",
    authors: "",
          documentTypeId: documentTypes[0]?.id || "",
          publisher: "",
          publicationYear: new Date().getFullYear().toString(),
          isbn: "",
          pageCount: "",
          visibility: "SCHOOL",
          licenseId: "",
          description: "",
        });
        loadDocuments();
      } else {
        toast.error(
          resJson?.message ||
            (!res.ok
              ? `Tải lên thất bại (HTTP ${res.status}). Nếu file PDF quá lớn hoặc xử lý quá lâu, vui lòng thử lại.`
              : "Lỗi khi tạo học liệu.")
        );
      }
    } catch {
      toast.error("Lỗi kết nối khi gửi thông tin học liệu.");
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="space-y-6">
      {/* 1. HEADER & NÚT HÀNH ĐỘNG */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Kho Học liệu số & Tải lên</h1>
          <p className="text-xs text-gray-500 mt-1">
            Quản lý toàn bộ giáo trình, sách nghiên cứu và học liệu số lưu trữ trong trường.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <span>📥</span>
            <span>Import hàng loạt (Excel + PDF)</span>
          </button>

          <button
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <span>➕</span>
            <span>Tải lên học liệu mới</span>
          </button>
        </div>
      </div>

      {/* 2. THANH BỘ LỌC (SEARCH & FILTERS) */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col md:flex-row items-center gap-3">
        {/* Ô tìm kiếm */}
        <div className="relative flex-1 w-full">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          <input
            type="text"
            placeholder="Tìm theo tên học liệu, mã tài liệu, nhà xuất bản..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-blue-500 transition"
          />
        </div>

        {/* Lọc loại tài liệu */}
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="w-full md:w-48 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-blue-500"
        >
          <option value="ALL">Tất cả loại học liệu</option>
          {documentTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        {/* Lọc phạm vi chia sẻ */}
        <select
          value={selectedVisibility}
          onChange={(e) => setSelectedVisibility(e.target.value)}
          className="w-full md:w-44 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-blue-500"
        >
          <option value="ALL">Tất cả phạm vi</option>
          <option value="SCHOOL">🏛️ Nội bộ trường</option>
          <option value="PUBLIC">🌐 Toàn mạng liên trường</option>
          <option value="INTERNAL">🔒 Riêng tư</option>
        </select>
      </div>

      {/* 3. DANH SÁCH HỌC LIỆU (BẢNG DỮ LIỆU) */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400 text-xs">
            <span className="text-2xl animate-spin inline-block mr-2">⏳</span>
            Đang tải kho học liệu...
          </div>
        ) : documents.length === 0 ? (
          <div className="p-12 text-center text-gray-400 text-xs">
            Không tìm thấy học liệu nào phù hợp với bộ lọc.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/70 border-b border-gray-100 text-gray-500 font-semibold">
                  <th className="py-3 px-5">Mã</th>
                  <th className="py-3 px-5">Tên học liệu</th>
                  <th className="py-3 px-5">Loại tài liệu</th>
                  <th className="py-3 px-5">Nhà xuất bản</th>
                  <th className="py-3 px-5">Phạm vi</th>
                  <th className="py-3 px-5 text-center">Gán chuyên đề</th>
                  <th className="py-3 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-gray-50/50 transition">
                    <td className="py-3.5 px-5 font-mono font-bold text-blue-600">
                      {doc.code}
                    </td>
                    <td className="py-3.5 px-5 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-800 text-sm line-clamp-1">{doc.title}</span>
                        {doc.fileInfo?.url && (
                          <a
                            href={`/api/documents/${doc.id}/download?mode=view`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[10px] font-bold shrink-0"
                            title="Xem file PDF gốc"
                          >
                            <span>📄</span> PDF
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-400 mt-0.5 line-clamp-1">
                        {doc.description || "Chưa có mô tả tóm tắt"}
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 font-medium text-[11px]">
                        {doc.typeName}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-gray-600">
                      <div>{doc.publisher}</div>
                      <span className="text-[10px] text-gray-400">
                        {doc.publicationYear ? `Năm: ${doc.publicationYear}` : ""}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          doc.visibility === "PUBLIC"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : doc.visibility === "INTERNAL"
                              ? "bg-gray-100 text-gray-700 border border-gray-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                        }`}
                      >
                        {doc.visibility === "PUBLIC"
                          ? "🌐 Toàn mạng"
                          : doc.visibility === "INTERNAL"
                            ? "🔒 Riêng tư"
                            : "🏛️ Nội bộ"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                          {doc.inCollectionCount} bộ sưu tập
                        </span>
                        {doc.chunkCount > 0 && (
                          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded" title="Đoạn văn bản đã băm phục vụ AI RAG">
                            🧩 {doc.chunkCount} chunks
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => setViewingDoc(doc)}
                        title="Xem chi tiết & quản lý tác giả"
                        className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-medium transition cursor-pointer"
                      >
                        👁️ Chi tiết
                      </button>
                      <button
                        onClick={() => openEditDocModal(doc)}
                        title="Sửa thông tin & tải lại file PDF"
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-medium transition cursor-pointer"
                      >
                        ✏️ Sửa / PDF
                      </button>
                      {/* Nút Đánh dấu yêu thích */}
                      <button
                        onClick={() => handleToggleBookmark(doc.id)}
                        title="Đánh dấu tài liệu này"
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-medium transition cursor-pointer"
                      >
                        ⭐ Đánh dấu
                      </button>

                      {/* Nút Thêm vào Bộ sưu tập */}
                      <button
                        onClick={() => openAddToCollectionModal(doc)}
                        title="Thêm vào bộ sưu tập"
                        className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-medium transition cursor-pointer"
                      >
                        🗂️ + BST
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. MODAL TẢI LÊN / KHAI BÁO HỌC LIỆU MỚI */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-800">Tải lên Học liệu số mới</h3>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateDocument} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Tên học liệu / Giáo trình *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Giáo trình Trí tuệ nhân tạo nâng cao"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>
                            {/* Ô Tải lên file PDF thật */}
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Tác giả (nhiều tác giả cách nhau bởi dấu phẩy)
                </label>
                <input
                  type="text"
                  placeholder="VD: Nguyễn Văn A, Trần Thị B"
                  value={formData.authors}
                  onChange={(e) => setFormData({ ...formData, authors: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  File tài liệu PDF (Tự động trích xuất chữ & chia Chunk RAG)
                </label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-1.5 border border-dashed border-gray-300 rounded-xl bg-gray-50 text-xs file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  {pdfFile ? (
                    <span className="text-emerald-600 font-bold">✓ Đã chọn: {pdfFile.name}</span>
                  ) : (
                    "Hệ thống sẽ đọc file PDF, tự đếm số trang thật và băm thành các đoạn nhỏ cho AI."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Loại học liệu *</label>
                  <select
                    value={formData.documentTypeId}
                    onChange={(e) => setFormData({ ...formData, documentTypeId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                  >
                    {documentTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Phạm vi chia sẻ</label>
                  <select
                    value={formData.visibility}
                    onChange={(e) => setFormData({ ...formData, visibility: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                  >
                    <option value="SCHOOL">🏛️ Nội bộ trường</option>
                    <option value="PUBLIC">🌐 Công khai toàn mạng EduLib</option>
                    <option value="INTERNAL">🔒 Riêng tư</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Gói bản quyền / License (Quyền RAG & Tải)</label>
                <select
                  value={formData.licenseId}
                  onChange={(e) => setFormData({ ...formData, licenseId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                >
                  <option value="">-- Mặc định (Cho phép RAG & Tải) --</option>
                  {licenses.map((lic) => (
                    <option key={lic.licenseId} value={lic.licenseId}>
                      {lic.licenseName} ({lic.canUseForRAG ? "RAG: Có" : "RAG: Cấm"} | {lic.canDownload ? (lic.canShare ? "Tải: Mọi trường" : "Tải: Chỉ nội bộ") : "Tải: Cấm"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Nhà xuất bản</label>
                  <input
                    type="text"
                    placeholder="VD: NXB ĐHQG"
                    value={formData.publisher}
                    onChange={(e) => setFormData({ ...formData, publisher: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Năm XB</label>
                  <input
                    type="number"
                    value={formData.publicationYear}
                    onChange={(e) => setFormData({ ...formData, publicationYear: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Số trang</label>
                  <input
                    type="number"
                    placeholder="350"
                    value={formData.pageCount}
                    onChange={(e) => setFormData({ ...formData, pageCount: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Mô tả tóm tắt nội dung</label>
                <textarea
                  rows={3}
                  placeholder="Tóm tắt nội dung chính của tài liệu để hỗ trợ tìm kiếm AI..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 transition font-medium cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? "Đang xử lý..." : "Lưu vào Kho học liệu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL THÊM VÀO BỘ SƯU TẬP */}
      {showAddToColModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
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

      {/* 6. MODAL XEM CHI TIẾT & QUẢN LÝ TÁC GIẢ */}
      {viewingDoc && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <span className="text-[11px] font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                  {viewingDoc.code}
                </span>
                <h3 className="text-base font-bold text-gray-900 mt-1">{viewingDoc.title}</h3>
              </div>
              <button
                onClick={() => setViewingDoc(null)}
                className="text-gray-400 hover:text-gray-600 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl text-xs">
              <div>
                <span className="text-gray-400">Loại học liệu:</span>
                <p className="font-semibold text-gray-800">{viewingDoc.typeName}</p>
              </div>
              <div>
                <span className="text-gray-400">Nhà xuất bản:</span>
                <p className="font-semibold text-gray-800">{viewingDoc.publisher || "—"}</p>
              </div>
              <div>
                <span className="text-gray-400">Năm xuất bản:</span>
                <p className="font-semibold text-gray-800">{viewingDoc.publicationYear || "—"}</p>
              </div>
              <div>
                <span className="text-gray-400">Số trang / Chunks:</span>
                <p className="font-semibold text-emerald-700">
                  {viewingDoc.pageCount || "—"} trang ({viewingDoc.chunkCount || 0} chunks)
                </p>
              </div>
            </div>

            <DocumentAuthorsEditor
              documentId={viewingDoc.id}
              initialAuthors={viewingDoc.authors || []}
              onSaved={(nextAuthors) => {
                setViewingDoc((prev) => (prev ? { ...prev, authors: nextAuthors } : null));
                setDocuments((prev) =>
                  prev.map((d) => (d.id === viewingDoc.id ? { ...d, authors: nextAuthors } : d))
                );
              }}
            />

            <div className="text-xs">
              <span className="font-semibold text-gray-600">Mô tả tóm tắt:</span>
              <p className="mt-1 text-gray-600 italic bg-gray-50 border border-gray-100 p-3 rounded-xl">
                {viewingDoc.description || "Chưa có mô tả cho tài liệu này."}
              </p>
            </div>

            <div className="flex justify-end pt-2 border-t border-gray-100">
              <button
                onClick={() => setViewingDoc(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {editingDoc && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <span className="text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                  {editingDoc.code}
                </span>
                <h3 className="text-base font-bold text-gray-900 mt-1">
                  Sửa học liệu & Tải lại PDF
                </h3>
              </div>
              <button
                onClick={() => setEditingDoc(null)}
                className="text-gray-400 hover:text-gray-600 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditDoc} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Tên học liệu *</label>
                <input
                  type="text"
                  required
                  value={editDocForm.title}
                  onChange={(e) => setEditDocForm({ ...editDocForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Loại học liệu</label>
                  <select
                    value={editDocForm.documentTypeId}
                    onChange={(e) =>
                      setEditDocForm({ ...editDocForm, documentTypeId: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white focus:outline-none"
                  >
                    {documentTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Phạm vi chia sẻ</label>
                  <select
                    value={editDocForm.visibility}
                    onChange={(e) =>
                      setEditDocForm({ ...editDocForm, visibility: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white focus:outline-none"
                  >
                    <option value="SCHOOL">🏛️ Nội bộ trường</option>
                    <option value="PUBLIC">🌐 Toàn mạng (Công khai)</option>
                    <option value="INTERNAL">🔒 Riêng tư</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Nhà xuất bản</label>
                  <input
                    type="text"
                    value={editDocForm.publisher}
                    onChange={(e) =>
                      setEditDocForm({ ...editDocForm, publisher: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Năm xuất bản</label>
                  <input
                    type="number"
                    value={editDocForm.publicationYear}
                    onChange={(e) =>
                      setEditDocForm({ ...editDocForm, publicationYear: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Gói bản quyền / License (Quyền RAG & Tải)
                </label>
                <select
                  value={editDocForm.licenseId}
                  onChange={(e) =>
                    setEditDocForm({ ...editDocForm, licenseId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white focus:outline-none"
                >
                  <option value="">-- Mặc định (Cho phép RAG & Tải) --</option>
                  {licenses.map((lic) => (
                    <option key={lic.licenseId} value={lic.licenseId}>
                      {lic.licenseName} ({lic.canUseForRAG ? "RAG: Có" : "RAG: Cấm"} |{" "}
                      {lic.canDownload ? (lic.canShare ? "Tải: Mọi trường" : "Tải: Chỉ nội bộ") : "Tải: Cấm"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Mô tả tóm tắt</label>
                <textarea
                  rows={3}
                  value={editDocForm.description}
                  onChange={(e) =>
                    setEditDocForm({ ...editDocForm, description: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-1.5">
                <label className="block font-bold text-indigo-900">
                  📄 Tải lên lại / Thay thế file PDF (tùy chọn)
                </label>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-indigo-700 truncate">
                    File hiện tại: {editingDoc.fileInfo?.fileName || "Chưa có file đính kèm"}
                  </p>
                  {editingDoc.fileInfo && (
                    <button
                      type="button"
                      onClick={handleDeleteOldFile}
                      disabled={deletingOldFile}
                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      {deletingOldFile ? "Đang xóa..." : "🗑️ Xóa tệp cũ"}
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => setReuploadPdfFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"
                />
                {reuploadPdfFile && (
                  <p className="text-[11px] text-emerald-700 font-medium">
                    ✓ Đã chọn file mới: {reuploadPdfFile.name} (sẽ tự động lưu vào CSDL & chia chunk AI)
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEditDoc}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold disabled:opacity-50 cursor-pointer"
                >
                  {savingEditDoc ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImportDocumentsModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={() => loadDocuments()}
      />
    </div>
  );
}