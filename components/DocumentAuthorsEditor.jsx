"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/components/Toast";

export default function DocumentAuthorsEditor({
  documentId,
  initialAuthors = [],
  onSaved,
}) {
  const toast = useToast();
  const [authors, setAuthors] = useState(initialAuthors || []);
  const [newAuthor, setNewAuthor] = useState("");
  const [editingIdx, setEditingIdx] = useState(null);
  const [editingValue, setEditingValue] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAuthors(initialAuthors || []);
    setEditingIdx(null);
    setNewAuthor("");
  }, [documentId, initialAuthors]);

  const persistAuthors = async (nextAuthors, successMsg) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/school-admin/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authors: nextAuthors }),
      });
      const json = await res.json();
      if (json.success) {
        setAuthors(nextAuthors);
        toast.success(successMsg || "Đã cập nhật tác giả!");
        if (onSaved) onSaved(nextAuthors);
      } else {
        toast.error(json.message || "Không thể cập nhật tác giả.");
      }
    } catch {
      toast.error("Lỗi kết nối khi cập nhật tác giả.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddAuthor = () => {
    const parts = newAuthor
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const seen = new Set(authors.map((a) => a.toLowerCase()));
    const next = [...authors];
    for (const p of parts) {
      if (!seen.has(p.toLowerCase())) {
        seen.add(p.toLowerCase());
        next.push(p);
      }
    }
    setNewAuthor("");
    persistAuthors(next, "Đã thêm tác giả!");
  };

  const handleRemoveAuthor = (idx) => {
    const next = authors.filter((_, i) => i !== idx);
    persistAuthors(next, "Đã xóa tác giả!");
  };

  const handleSaveEdit = (idx) => {
    const trimmed = editingValue.trim();
    if (!trimmed) {
      handleRemoveAuthor(idx);
      setEditingIdx(null);
      return;
    }
    const next = authors.map((a, i) => (i === idx ? trimmed : a));
    setEditingIdx(null);
    persistAuthors(next, "Đã sửa tên tác giả!");
  };

  return (
    <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-gray-700 text-xs">
          ✍️ Tác giả ({authors.length})
        </span>
        {saving && (
          <span className="text-[10px] text-amber-600 font-semibold">
            Đang lưu...
          </span>
        )}
      </div>

      {authors.length === 0 ? (
        <p className="text-[11px] text-gray-400 italic">
          Chưa có tác giả nào được gắn cho tài liệu này.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {authors.map((author, idx) =>
            editingIdx === idx ? (
              <div key={idx} className="flex items-center gap-1">
                <input
                  type="text"
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSaveEdit(idx);
                    } else if (e.key === "Escape") {
                      setEditingIdx(null);
                    }
                  }}
                  className="px-2 py-0.5 text-[11px] border border-blue-400 rounded-lg bg-white outline-none w-36"
                  autoFocus
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveEdit(idx)}
                  className="px-1.5 py-0.5 text-[10px] bg-blue-600 text-white rounded-md cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            ) : (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-medium text-gray-800"
              >
                <button
                  type="button"
                  onClick={() => {
                    setEditingIdx(idx);
                    setEditingValue(author);
                  }}
                  title="Bấm để sửa tên tác giả"
                  className="hover:text-blue-600 cursor-pointer"
                >
                  {author}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleRemoveAuthor(idx)}
                  title="Xóa tác giả này"
                  className="text-gray-400 hover:text-rose-600 font-bold cursor-pointer"
                >
                  ×
                </button>
              </span>
            )
          )}
        </div>
      )}

      <div className="flex gap-1.5 pt-1">
        <input
          type="text"
          value={newAuthor}
          onChange={(e) => setNewAuthor(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddAuthor();
            }
          }}
          placeholder="Thêm tác giả (nhiều tên cách nhau bởi dấu phẩy)..."
          className="flex-1 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-[11px] outline-none focus:border-blue-500"
        />
        <button
          type="button"
          disabled={saving || !newAuthor.trim()}
          onClick={handleAddAuthor}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-semibold cursor-pointer shrink-0"
        >
          + Thêm
        </button>
      </div>
    </div>
  );
}
