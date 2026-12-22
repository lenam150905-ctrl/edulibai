"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

export default function StudentNotificationsPage() {
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // 'all' | 'unread' | 'read'

  const fetchNotifications = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      const json = await res.json();
      if (json.success) {
        setNotifications(json.data || []);
      }
    } catch (err) {
      console.error("Lỗi cập nhật thông báo:", err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications(true);

    // Tự động làm mới thông báo mỗi 4 giây
    const interval = setInterval(() => {
      fetchNotifications(false);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const handleMarkAsRead = async (id) => {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: id }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Đã đánh dấu là đã đọc!");
        fetchNotifications(false);
      } else {
        toast.error(json.message);
      }
    } catch {
      toast.error("Lỗi khi cập nhật thông báo.");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Đã đánh dấu tất cả thông báo là đã đọc!");
        fetchNotifications(false);
      } else {
        toast.error(json.message);
      }
    } catch {
      toast.error("Lỗi khi cập nhật thông báo.");
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      const res = await fetch(`/api/notifications?id=${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Đã xóa thông báo!");
        fetchNotifications(false);
      } else {
        toast.error(json.message);
      }
    } catch {
      toast.error("Lỗi khi xóa thông báo.");
    }
  };

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.isRead;
    if (filter === "read") return n.isRead;
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">Hộp Thư Thông Báo Sinh Viên</h1>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Thời gian thực
            </span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-700 rounded-full">
                {unreadCount} mới
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
            Theo dõi thông tin biến động tài khoản, tài liệu học tập mới và tin tức từ nhà trường.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-3.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition shadow-2xs cursor-pointer flex items-center gap-1"
            >
              <span>✓</span> Đánh dấu tất cả đã đọc
            </button>
          )}
        </div>
      </div>

      {/* FILTER TABS */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilter("all")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
            filter === "all"
              ? "bg-[#FF9800] text-white shadow-xs"
              : "bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200 dark:border-slate-800"
          }`}
        >
          Tất cả ({notifications.length})
        </button>
        <button
          onClick={() => setFilter("unread")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
            filter === "unread"
              ? "bg-[#FF9800] text-white shadow-xs"
              : "bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200 dark:border-slate-800"
          }`}
        >
          Chưa đọc ({unreadCount})
        </button>
        <button
          onClick={() => setFilter("read")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
            filter === "read"
              ? "bg-[#FF9800] text-white shadow-xs"
              : "bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-200 dark:border-slate-800"
          }`}
        >
          Đã đọc ({notifications.length - unreadCount})
        </button>
      </div>

      {/* DANH SÁCH THÔNG BÁO */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-xs">
            <span className="text-xl animate-spin inline-block mr-2">⏳</span>
            Đang tải thông báo...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center text-slate-500 dark:text-slate-400 text-xs space-y-2">
            <div className="text-3xl">📭</div>
            <p className="font-semibold text-gray-600 dark:text-slate-300">Không có thông báo nào</p>
            <p className="text-[11px]">Hộp thư của bạn đang trống.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-slate-800">
            {filtered.map((n) => (
              <div
                key={n.notificationId}
                className={`p-4 flex items-start justify-between gap-4 transition ${
                  !n.isRead ? "bg-amber-50/20" : "hover:bg-gray-50/50 dark:hover:bg-slate-800/50"
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="shrink-0 mt-0.5">
                    {n.type === "SUCCESS" && (
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs shadow-2xs">
                        ✓
                      </div>
                    )}
                    {n.type === "WARNING" && (
                      <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold text-xs shadow-2xs">
                        ⚠️
                      </div>
                    )}
                    {n.type === "ERROR" && (
                      <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs shadow-2xs">
                        ✕
                      </div>
                    )}
                    {(n.type === "INFO" || n.type === "SYSTEM") && (
                      <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs shadow-2xs">
                        🔔
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3
                        className={`text-xs ${
                          !n.isRead ? "font-bold text-gray-900 dark:text-slate-100" : "font-semibold text-gray-700 dark:text-slate-200"
                        }`}
                      >
                        {n.title}
                      </h3>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#FF9800] shrink-0"></span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {n.message}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                      <span>
                        {new Date(n.createdAt).toLocaleDateString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </span>
                      {n.link && (
                        <Link
                          href={n.link}
                          className="font-bold text-[#FF9800] hover:underline flex items-center gap-1"
                        >
                          Xem chi tiết →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!n.isRead && (
                    <button
                      onClick={() => handleMarkAsRead(n.notificationId)}
                      className="px-2.5 py-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition cursor-pointer"
                      title="Đánh dấu đã đọc"
                    >
                      Đã đọc
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteNotification(n.notificationId)}
                    className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer text-xs"
                    title="Xóa thông báo"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
