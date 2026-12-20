"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/Toast";

export default function LicensesManagementPage() {
  const toast = useToast();
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    licenseName: "",
    licenseType: "CUSTOM",
    canView: true,
    canDownload: true,
    canShare: false,
    canUseForRAG: true,
    description: "",
  });

  const fetchLicenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/licenses");
      const json = await res.json();
      if (json.success) setLicenses(json.data);
    } catch (err) {
      console.error("Lỗi tải danh sách giấy phép:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLicenses();
  }, [fetchLicenses]);

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      licenseName: "",
      licenseType: "CUSTOM",
      canView: true,
      canDownload: true,
      canShare: false,
      canUseForRAG: true,
      description: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const url = editingId ? `/api/admin/licenses/${editingId}` : "/api/admin/licenses";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message);
        resetForm();
        fetchLicenses();
      } else {
        toast.error(json.message || "Không thể lưu giấy phép.");
      }
    } catch {
      toast.error("Không thể kết nối máy chủ.");
    }
  };

  const handleEdit = (lic) => {
    setEditingId(lic.licenseId);
    setFormData({
      licenseName: lic.licenseName || "",
      licenseType: lic.licenseType || "CUSTOM",
      canView: Boolean(lic.canView),
      canDownload: Boolean(lic.canDownload),
      canShare: Boolean(lic.canShare),
      canUseForRAG: Boolean(lic.canUseForRAG),
      description: lic.description || "",
    });
  };

  const handleQuickToggle = async (lic, field) => {
    try {
      const res = await fetch(`/api/admin/licenses/${lic.licenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !lic[field] }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Đã cập nhật quyền giấy phép.");
        fetchLicenses();
      } else {
        toast.error(json.message || "Không thể cập nhật.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    }
  };

  const handleDelete = async (lic) => {
    if (!window.confirm(`Xóa gói giấy phép "${lic.licenseName}"?`)) return;
    try {
      const res = await fetch(`/api/admin/licenses/${lic.licenseId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message);
        if (editingId === lic.licenseId) resetForm();
        fetchLicenses();
      } else {
        toast.error(json.message || "Không thể xóa giấy phép.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">
          Quản trị Bản quyền Học liệu & Cấu hình RAG
        </h1>
        <p className="text-xs text-gray-500">
          Thiết lập các chính sách cấp phép, quyền xem, chia sẻ, tải xuống và trích xuất AI (RAG) cho tài liệu
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* FORM THÊM / SỬA GÓI BẢN QUYỀN */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-2xs h-fit">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-gray-900">
              {editingId ? "Cập nhật Gói Giấy Phép" : "Tạo Gói Giấy Phép Mới"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] text-gray-500 hover:text-gray-800 underline cursor-pointer"
              >
                Hủy sửa
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Tên gói bản quyền / License (*)
              </label>
              <input
                type="text"
                placeholder="Ví dụ: Creative Commons CC-BY, Giáo trình Nội bộ..."
                value={formData.licenseName}
                onChange={(e) => setFormData({ ...formData, licenseName: e.target.value })}
                required
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-[#FF9800]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Loại giấy phép
              </label>
              <select
                value={formData.licenseType}
                onChange={(e) => setFormData({ ...formData, licenseType: e.target.value })}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-[#FF9800]"
              >
                <option value="OPEN">Mở (OPEN / Creative Commons)</option>
                <option value="INTERNAL">Nội bộ trường (INTERNAL)</option>
                <option value="RESTRICTED">Hạn chế (RESTRICTED)</option>
                <option value="CUSTOM">Tùy chỉnh (CUSTOM)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Mô tả chi tiết điều khoản
              </label>
              <textarea
                rows={3}
                placeholder="Quy định sử dụng tài liệu trong giảng dạy và nghiên cứu..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:border-[#FF9800]"
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.canUseForRAG}
                  onChange={(e) => setFormData({ ...formData, canUseForRAG: e.target.checked })}
                  className="rounded text-[#FF9800] focus:ring-[#FF9800]"
                />
                <span>🤖 Cho phép AI RAG trích xuất tri thức</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.canDownload}
                  onChange={(e) => setFormData({ ...formData, canDownload: e.target.checked })}
                  className="rounded text-[#FF9800] focus:ring-[#FF9800]"
                />
                <span>📥 Cho phép người dùng tải file gốc</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.canView}
                  onChange={(e) => setFormData({ ...formData, canView: e.target.checked })}
                  className="rounded text-[#FF9800] focus:ring-[#FF9800]"
                />
                <span>👁️ Cho phép xem trực tuyến</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.canShare}
                  onChange={(e) => setFormData({ ...formData, canShare: e.target.checked })}
                  className="rounded text-[#FF9800] focus:ring-[#FF9800]"
                />
                <span>🌐 Cho phép sinh viên trường khác tải xuống (Chia sẻ liên trường)</span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#FF9800] hover:bg-[#F57C00] text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer mt-2"
            >
              {editingId ? "💾 Lưu thay đổi License" : "+ Lưu Gói License Mới"}
            </button>
          </form>
        </div>

        {/* DANH SÁCH GÓI BẢN QUYỀN */}
        <div className="lg:col-span-2 bg-white border border-gray-100 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="text-sm font-bold text-gray-900">Danh Sách Chính Sách Bản Quyền</h2>
            <span className="text-xs text-gray-400">Tổng: {licenses.length} gói</span>
          </div>

          <div className="divide-y divide-gray-100">
            {loading ? (
              <div className="p-8 text-center text-xs text-gray-400">Đang tải danh sách giấy phép...</div>
            ) : licenses.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">Chưa có gói giấy phép nào.</div>
            ) : (
              licenses.map((lic) => (
                <div
                  key={lic.licenseId}
                  className={`p-4 flex flex-col sm:flex-row justify-between items-start gap-4 hover:bg-gray-50/70 transition ${
                    !lic.isActive ? "opacity-60" : ""
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                        {lic.licenseCode}
                      </span>
                      <span className="font-bold text-sm text-gray-900">{lic.licenseName}</span>
                      <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-semibold">
                        {lic.totalAssignedDocuments} tài liệu đang áp dụng
                      </span>
                      {!lic.isActive && (
                        <span className="text-[10px] bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full font-semibold">
                          Đã tắt
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      {lic.description || "Không có mô tả chi tiết."}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(lic, "canUseForRAG")}
                        title="Bấm để bật/tắt quyền RAG"
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                          lic.canUseForRAG
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {lic.canUseForRAG ? "🤖 RAG: Cho phép" : "🤖 RAG: Cấm"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(lic, "canDownload")}
                        title="Bấm để bật/tắt quyền tải"
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                          lic.canDownload
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {lic.canDownload ? "📥 Tải: Cho phép" : "📥 Tải: Cấm"}
                      </button>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          lic.canView
                            ? "bg-gray-100 text-gray-700"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {lic.canView ? "👁️ Xem: Có" : "👁️ Xem: Cấm"}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(lic, "canShare")}
                        title="Bấm để bật/tắt quyền chia sẻ tải liên trường"
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                          lic.canShare
                            ? "bg-purple-50 text-purple-700 border border-purple-200"
                            : "bg-gray-100 text-gray-600 border border-gray-200"
                        }`}
                      >
                        {lic.canShare ? "🌐 Chia sẻ tải: Liên trường" : "🏛️ Chỉ nội bộ tải"}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(lic)}
                      className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      ✏️ Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(lic, "isActive")}
                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      {lic.isActive ? "Tắt" : "Bật"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(lic)}
                      className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
