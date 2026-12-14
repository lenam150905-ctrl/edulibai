"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/Toast";

export default function LibrarianAccessRequestsPage() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [processingId, setProcessingId] = useState(null);

  const fetchRequests = useCallback(async (status = statusFilter) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/librarian/access-requests?status=${status}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        setRequests(json.data || []);
      } else {
        toast.error(json.message || "Không thể tải danh sách yêu cầu mượn.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    fetchRequests(statusFilter);
  }, [statusFilter, fetchRequests]);

  const handleReview = async (accessRequestId, action) => {
    setProcessingId(accessRequestId);
    try {
      const res = await fetch("/api/librarian/access-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessRequestId, action }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message);
        fetchRequests(statusFilter);
      } else {
        toast.error(json.message || "Không thể xử lý yêu cầu.");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Duyệt Yêu Cầu Mượn Sách Liên Trường</h1>
          <p className="text-xs text-gray-500 mt-1">
            Phê duyệt hoặc từ chối yêu cầu mượn học liệu nội bộ từ sinh viên các trường khác.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: "Tất cả" },
            { key: "PENDING", label: "Chờ duyệt" },
            { key: "APPROVED", label: "Đã duyệt" },
            { key: "REJECTED", label: "Từ chối" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                statusFilter === tab.key
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-gray-400">Đang tải danh sách yêu cầu...</div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center text-xs text-gray-400">
            Không có yêu cầu mượn tài liệu nào trong mục này.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {requests.map((req) => (
              <div
                key={req.accessRequestId}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/70 transition"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">
                      {req.document.documentCode}
                    </span>
                    <span className="font-bold text-sm text-gray-900">{req.document.title}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        req.status === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700"
                          : req.status === "REJECTED"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {req.status === "APPROVED"
                        ? "Đã duyệt"
                        : req.status === "REJECTED"
                        ? "Từ chối"
                        : "Chờ duyệt"}
                    </span>
                  </div>

                  <p className="text-xs text-gray-600">
                    👤 Người xin mượn: <strong>{req.requester.fullName}</strong> ({req.requester.username}) — 🏛️{" "}
                    {req.requesterSchool.schoolName}
                  </p>

                  {req.reason && (
                    <p className="text-xs text-gray-500 italic">
                      &ldquo;{req.reason}&rdquo;
                    </p>
                  )}

                  <p className="text-[11px] text-gray-400">
                    Gửi lúc: {req.createdAt ? new Date(req.createdAt).toLocaleString("vi-VN") : ""}
                    {req.reviewedBy ? ` · Duyệt bởi: ${req.reviewedBy}` : ""}
                  </p>
                </div>

                {req.status === "PENDING" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={processingId === req.accessRequestId}
                      onClick={() => handleReview(req.accessRequestId, "APPROVE")}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      ✓ Duyệt cho mượn
                    </button>
                    <button
                      type="button"
                      disabled={processingId === req.accessRequestId}
                      onClick={() => handleReview(req.accessRequestId, "REJECT")}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      ✕ Từ chối
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
