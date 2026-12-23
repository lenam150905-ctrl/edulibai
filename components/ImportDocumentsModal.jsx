"use client";

import { useState, useRef } from "react";
import { useToast } from "@/components/Toast";

export default function ImportDocumentsModal({
  isOpen,
  onClose,
  onSuccess,
  schoolId = null,
}) {
  const toast = useToast();
  const excelInputRef = useRef(null);
  const pdfInputRef = useRef(null);

  const [excelFile, setExcelFile] = useState(null);
  const [pdfFiles, setPdfFiles] = useState([]);
  const [importing, setImporting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleExcelChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setExcelFile(file);
      setResult(null);
    }
  };

  const handlePdfChange = (e) => {
    const newFiles = Array.from(e.target.files || []);
    if (newFiles.length > 0) {
      setPdfFiles((prev) => {
        const merged = [...prev];
        for (const f of newFiles) {
          const exists = merged.some(
            (x) => x.name === f.name && x.size === f.size
          );
          if (!exists) merged.push(f);
        }
        return merged;
      });
      setResult(null);
    }
    if (pdfInputRef.current) pdfInputRef.current.value = "";
  };

  const removePdfAt = (idx) => {
    setPdfFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!excelFile) {
      toast.error("Vui lòng chọn file Excel danh sách học liệu.");
      return;
    }

    setImporting(true);
    setUploadProgress("Đang đọc file Excel và tạo danh sách học liệu...");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", excelFile);
      if (schoolId && schoolId !== "all") {
        formData.append("schoolId", schoolId);
      }

      const res = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });

      const rawText = await res.text();
      let json = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {
        json = null;
      }

      if (!res.ok || !json?.success) {
        const fallbackMsg =
          res.status === 413
            ? "Dung lượng file tải lên vượt quá giới hạn cho phép của máy chủ."
            : res.status === 504
            ? "Máy chủ xử lý quá thời gian (Timeout). Vui lòng chia nhỏ số lượng sách mỗi lần nhập."
            : `Lỗi máy chủ (${res.status}). Vui lòng thử lại.`;
        toast.error(json?.message || fallbackMsg);
        if (json?.errors) {
          setResult({
            errors: json.errors,
            importedCount: 0,
            skippedCount: json.errors.length,
          });
        }
        return;
      }

      const importData = json.data || {};
      const createdDocs = Array.isArray(importData.createdDocs) ? importData.createdDocs : [];
      const errorsList = Array.isArray(importData.errors) ? [...importData.errors] : [];
      let uploadedPdfCount = 0;

      if (pdfFiles.length > 0 && createdDocs.length > 0) {
        const pdfMap = new Map();
        for (const pdf of pdfFiles) {
          const norm = pdf.name.normalize("NFC").trim().toLowerCase();
          pdfMap.set(norm, pdf);
          const withoutExt = norm.replace(/\.pdf$/i, "");
          if (withoutExt && !pdfMap.has(withoutExt)) {
            pdfMap.set(withoutExt, pdf);
          }
        }

        const docsWithPdf = createdDocs.filter((d) => d.pdfFileName);
        for (let i = 0; i < docsWithPdf.length; i++) {
          const doc = docsWithPdf[i];
          const key = doc.pdfFileName.normalize("NFC").trim().toLowerCase();
          const matchedPdf =
            pdfMap.get(key) || pdfMap.get(key.replace(/\.pdf$/i, ""));

          if (!matchedPdf) {
            errorsList.push(
              `Sách "${doc.title}": Không tìm thấy file PDF "${doc.pdfFileName}" trong danh sách đã chọn.`
            );
            continue;
          }

          setUploadProgress(
            `Đang tải file PDF (${i + 1}/${docsWithPdf.length}): ${matchedPdf.name}...`
          );

          const verPayload = new FormData();
          verPayload.append("file", matchedPdf);
          verPayload.append("changeNote", "Đính kèm PDF khi nhập hàng loạt từ Excel");

          try {
            const verRes = await fetch(`/api/documents/${doc.documentId}/versions`, {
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

            if (verRes.ok && verJson?.success) {
              uploadedPdfCount++;
            } else {
              const reason =
                verRes.status === 413
                  ? "File vượt quá 4.5 MB (giới hạn máy chủ Vercel)."
                  : verJson?.message || `Lỗi máy chủ (HTTP ${verRes.status}).`;
              errorsList.push(`Sách "${doc.title}" (${matchedPdf.name}): ${reason}`);
            }
          } catch {
            errorsList.push(
              `Sách "${doc.title}" (${matchedPdf.name}): Lỗi kết nối khi tải file PDF.`
            );
          }
        }
      }

      const finalResult = {
        ...importData,
        matchedPdfCount: uploadedPdfCount,
        skippedCount: errorsList.length,
        errors: errorsList,
      };
      setResult(finalResult);
      toast.success(
        `Đã nhập ${importData.importedCount || 0} học liệu${
          uploadedPdfCount > 0 ? ` và đính kèm ${uploadedPdfCount} file PDF` : ""
        }!`
      );
      if (onSuccess) onSuccess();
    } catch {
      toast.error("Lỗi kết nối máy chủ khi nhập học liệu.");
    } finally {
      setImporting(false);
      setUploadProgress("");
    }
  };

  const handleClose = () => {
    setExcelFile(null);
    setPdfFiles([]);
    setResult(null);
    if (excelInputRef.current) excelInputRef.current.value = "";
    if (pdfInputRef.current) pdfInputRef.current.value = "";
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">📚</span>
            <div>
              <h3 className="text-base font-bold text-gray-800">
                Nhập Hàng Loạt Sách / Học Liệu Từ Excel
              </h3>
              <p className="text-xs text-gray-500">
                Hỗ trợ nhập nhiều đầu sách cùng lúc và ghép tự động với nhiều file PDF
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="text-gray-400 hover:text-gray-600 disabled:opacity-50 font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleUpload} className="space-y-4 overflow-y-auto pr-1">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-3">
            <div className="text-xs text-emerald-900">
              <p className="font-semibold">Bước 1: Tải file Excel mẫu</p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                Điền thông tin sách, mã trường (nếu là Super Admin) và tên file PDF nếu có.
              </p>
            </div>
            <a
              href="/api/documents/import"
              download="EduLib_Mau_Nhap_Hoc_Lieu.xlsx"
              className="shrink-0 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition"
            >
              ⬇ Tải mẫu Excel
            </a>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Bước 2: Chọn file Excel (.xlsx, .xls, .csv) *
            </label>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelChange}
              className="w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-orange-50 file:text-[#FF9800] hover:file:bg-orange-100 border border-gray-200 rounded-xl p-1.5 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Bước 3 (Tùy chọn): Chọn nhiều file PDF đính kèm
            </label>
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={handlePdfChange}
              className="w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100 border border-gray-200 rounded-xl p-1.5 cursor-pointer"
            />
            {pdfFiles.length > 0 && (
              <div className="mt-2 space-y-1">
                <p className="text-[11px] text-blue-600 font-medium">
                  Đã chọn {pdfFiles.length} file PDF (từng file sẽ được tải lên và ghép theo tên trong Excel):
                </p>
                <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
                  {pdfFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${f.size}`}
                      className="flex items-center justify-between gap-2 text-[11px] bg-blue-50/70 px-2.5 py-1 rounded-lg text-blue-900"
                    >
                      <span className="truncate">
                        📄 {f.name} ({(f.size / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                      <button
                        type="button"
                        onClick={() => removePdfAt(idx)}
                        disabled={importing}
                        className="text-rose-600 hover:text-rose-800 font-bold shrink-0 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {result && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2 text-xs">
              <div className="flex flex-wrap gap-3 font-semibold">
                <span className="text-emerald-600">
                  ✓ Thành công: {result.importedCount || 0}
                </span>
                {result.matchedPdfCount > 0 && (
                  <span className="text-blue-600">
                    📄 Ghép PDF: {result.matchedPdfCount}
                  </span>
                )}
                <span className="text-amber-600">
                  ⚠ Bỏ qua: {result.skippedCount || 0}
                </span>
              </div>
              {result.errors && result.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 text-[11px] text-red-600 bg-red-50/70 p-2 rounded-lg">
                  {result.errors.map((err, idx) => (
                    <div key={idx}>• {err}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={importing || !excelFile}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#FF9800] hover:bg-orange-600 disabled:opacity-50 rounded-xl cursor-pointer transition"
            >
              {importing ? uploadProgress || "Đang xử lý & băm dữ liệu..." : "Bắt đầu Import"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
