"use client";

import { useState, useRef } from "react";
import { useToast } from "@/components/Toast";

export default function ImportUsersModal({ isOpen, onClose, onSuccess, schoolId = null }) {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setResult(null);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Vui lòng chọn file Excel trước khi bấm nhập.");
      return;
    }

    setImporting(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (schoolId) formData.append("schoolId", schoolId);

      const res = await fetch("/api/admin/users/import", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();

      if (json.success) {
        toast.success(json.message);
        setResult(json.data);
        if (onSuccess) onSuccess();
      } else {
        toast.error(json.message || "Lỗi khi nhập dữ liệu từ file Excel.");
        if (json.errors) {
          setResult({ errors: json.errors, importedCount: 0, skippedCount: json.errors.length });
        }
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ khi tải lên file Excel.");
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">📊</span>
            <div>
              <h3 className="text-base font-bold text-gray-800">
                Nhập Danh Sách Người Dùng Từ Excel
              </h3>
              <p className="text-[11px] text-gray-400">
                Hỗ trợ thêm hàng loạt tài khoản Sinh viên, Giảng viên và Thủ thư
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Nội dung form */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
          {/* Bước 1: Tải file mẫu */}
          <div className="p-3.5 bg-blue-50/60 border border-blue-100 rounded-xl flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-blue-900">1. Tải file Excel mẫu chuẩn</div>
              <p className="text-[11px] text-blue-700 mt-0.5">
                Chứa sẵn các cột tiêu chuẩn và hướng dẫn định dạng vai trò.
              </p>
            </div>
            <a
              href="/api/admin/users/import"
              download
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition whitespace-nowrap text-[11px]"
            >
              📥 Tải file mẫu
            </a>
          </div>

          {/* Bước 2: Chọn file tải lên */}
          <form onSubmit={handleUpload} className="space-y-3">
            <div>
              <label className="block font-bold text-gray-700 mb-1">
                2. Chọn file Excel danh sách (.xlsx, .xls)
              </label>
              <div className="border-2 border-dashed border-gray-200 hover:border-emerald-400 rounded-xl p-5 text-center transition cursor-pointer bg-gray-50/50">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  className="hidden"
                  id="excelFileInput"
                />
                <label htmlFor="excelFileInput" className="cursor-pointer block">
                  <div className="text-2xl mb-1">📁</div>
                  <div className="font-semibold text-gray-700">
                    {selectedFile ? (
                      <span className="text-emerald-600 font-bold">{selectedFile.name}</span>
                    ) : (
                      "Bấm để chọn file hoặc kéo thả file vào đây"
                    )}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    Định dạng hỗ trợ: .xlsx, .xls (dung lượng tối đa 10MB)
                  </p>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={importing || !selectedFile}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition disabled:opacity-50 cursor-pointer shadow-xs text-xs"
            >
              {importing ? "Đang xử lý và tạo tài khoản..." : "🚀 Tiến hành Nhập dữ liệu"}
            </button>
          </form>

          {/* Báo cáo kết quả sau khi import */}
          {result && (
            <div className="p-4 bg-gray-50 border border-gray-100 rounded-xl space-y-2.5">
              <div className="font-bold text-gray-800 flex items-center justify-between">
                <span>Kết quả nhập:</span>
                <div className="space-x-2">
                  <span className="text-emerald-600 font-bold">
                    ✓ Thành công: {result.importedCount || 0}
                  </span>
                  <span className="text-amber-600 font-bold">
                    ⚠ Bỏ qua: {result.skippedCount || 0}
                  </span>
                </div>
              </div>

              {result.errors && result.errors.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-500 font-semibold">
                    Chi tiết các dòng bị bỏ qua:
                  </span>
                  <div className="max-h-32 overflow-y-auto p-2 bg-white rounded border border-gray-200 text-[10px] text-rose-600 space-y-0.5">
                    {result.errors.map((err, idx) => (
                      <div key={idx}>• {err}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-gray-100 flex justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition text-xs cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}