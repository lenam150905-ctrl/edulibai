"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function LibrarianDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    stats: {
      totalSchoolDocs: 0,
      totalCollections: 0,
      totalBookmarks: 0,
      publicDocs: 0,
    },
    recentDocs: [],
    recentCollections: [],
  });

  // Tải dữ liệu thống kê từ API thật
  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        const res = await fetch("/api/librarian/dashboard", { cache: "no-store" });
        const json = await res.json();
        if (json.success && json.data) {
          setData(json.data);
        }
      } catch (err) {
        console.error("Lỗi tải dashboard thủ thư:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-500 space-y-3">
        <span className="text-3xl animate-spin">⏳</span>
        <p className="text-sm font-medium">Đang đồng bộ số liệu thư viện số...</p>
      </div>
    );
  }

  const { stats, recentDocs, recentCollections } = data;

  return (
    <div className="space-y-8">
      {/* 1. TIÊU ĐỀ TRANG & CÁC NÚT HÀNH ĐỘNG NHANH */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">
            Không gian Quản lý & Nghiên cứu
          </span>
          <h1 className="text-2xl font-bold text-gray-800 mt-1">
            Bảng điều khiển Học liệu số
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Quản trị kho tài liệu số của trường, tạo bộ sưu tập chuyên đề và nghiên cứu học liệu liên trường.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/librarian/documents"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
          >
            <span>+</span>
            <span>Kho & Tải lên học liệu</span>
          </Link>

          <Link
            href="/librarian/collections"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-semibold transition shadow-2xs"
          >
            <span>🗂️</span>
            <span>Tạo Bộ sưu tập</span>
          </Link>

          <Link
            href="/librarian/search"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold transition"
          >
            <span>🔍</span>
            <span>Tra cứu AI</span>
          </Link>
        </div>
      </div>

      {/* 2. LƯỚI 4 THẺ THỐNG KÊ (KPI STATS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Thẻ 1: Tổng học liệu trường */}
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Kho học liệu trường
            </span>
            <div className="text-2xl font-black text-gray-800 mt-1.5">
              {stats.totalSchoolDocs}
            </div>
            <span className="text-[10px] text-emerald-600 font-medium">Tài liệu số đang lưu trữ</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">
            📚
          </div>
        </div>

        {/* Thẻ 2: Bộ sưu tập của bạn */}
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Bộ sưu tập của tôi
            </span>
            <div className="text-2xl font-black text-purple-600 mt-1.5">
              {stats.totalCollections}
            </div>
            <span className="text-[10px] text-purple-600 font-medium">Chuyên đề nghiên cứu</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl">
            🗂️
          </div>
        </div>

        {/* Thẻ 3: Đánh dấu yêu thích */}
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Tài liệu đánh dấu
            </span>
            <div className="text-2xl font-black text-amber-600 mt-1.5">
              {stats.totalBookmarks}
            </div>
            <span className="text-[10px] text-amber-600 font-medium">Học liệu quan trọng</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
            ⭐
          </div>
        </div>

        {/* Thẻ 4: Chia sẻ liên trường */}
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Chia sẻ liên trường
            </span>
            <div className="text-2xl font-black text-emerald-600 mt-1.5">
              {stats.publicDocs}
            </div>
            <span className="text-[10px] text-emerald-600 font-medium">Học liệu công khai</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
            🌐
          </div>
        </div>
      </div>

      {/* 3. KHỐI NỘI DUNG CHÍNH: 2 CỘT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CỘT TRÁI (2 Cột): TÀI LIỆU MỚI TẢI LÊN GẦN ĐÂY CỦA TRƯỜNG */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-800">Học liệu trường mới tải lên</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">Các tài liệu học tập, giáo trình vừa cập nhật vào kho</p>
            </div>
            <Link
              href="/librarian/documents"
              className="text-xs font-bold text-blue-600 hover:text-blue-700"
            >
              Xem tất cả ({stats.totalSchoolDocs}) →
            </Link>
          </div>

          <div className="overflow-x-auto">
            {recentDocs.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-xs">
                Chưa có tài liệu nào trong trường. Bấm &quot;Kho &amp; Tải lên học liệu&quot; để thêm mới!
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50/70 border-b border-gray-100 text-gray-500 font-semibold">
                    <th className="py-3 px-5">Mã</th>
                    <th className="py-3 px-5">Tên học liệu</th>
                    <th className="py-3 px-5">Loại</th>
                    <th className="py-3 px-5">Phạm vi</th>
                    <th className="py-3 px-5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50/50 transition">
                      <td className="py-3.5 px-5 font-mono font-bold text-blue-600">
                        {doc.code}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-gray-800 line-clamp-1">{doc.title}</div>
                        <div className="text-[10px] text-gray-400">{doc.publisher}</div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-medium text-[11px]">
                          {doc.typeName}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            doc.visibility === "PUBLIC"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          {doc.visibility === "PUBLIC" ? "🌐 Toàn mạng" : "🏛️ Nội bộ"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          href={`/librarian/documents`}
                          className="inline-block px-3 py-1 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold transition"
                        >
                          Chi tiết
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* CỘT PHẢI (1 Cột): BỘ SƯU TẬP CỦA BẠN */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between overflow-hidden">
          <div>
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-800">Bộ sưu tập chuyên đề</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">Tủ sách và danh mục do bạn tạo</p>
              </div>
              <Link
                href="/librarian/collections"
                className="text-xs font-bold text-purple-600 hover:text-purple-700"
              >
                Tất cả →
              </Link>
            </div>

            <div className="p-5 space-y-3">
              {recentCollections.length === 0 ? (
                <div className="p-6 text-center border-2 border-dashed border-gray-100 rounded-xl">
                  <div className="text-2xl mb-1">🗂️</div>
                  <p className="text-xs text-gray-500 font-medium">Bạn chưa tạo bộ sưu tập nào</p>
                  <Link
                    href="/librarian/collections"
                    className="inline-block mt-3 px-3 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-xl text-xs font-bold transition"
                  >
                    + Tạo bộ sưu tập đầu tiên
                  </Link>
                </div>
              ) : (
                recentCollections.map((col) => (
                  <div
                    key={col.id}
                    className="p-3.5 rounded-xl border border-gray-100 hover:border-purple-200 hover:bg-purple-50/20 transition flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-xs text-gray-800 line-clamp-1">
                        {col.name}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-gray-400">
                          {col.docCount} tài liệu
                        </span>
                        <span className="text-gray-300">•</span>
                        <span className="text-[10px] font-medium text-purple-600">
                          {col.isPublic ? "🌐 Công khai" : "🔒 Riêng tư"}
                        </span>
                      </div>
                    </div>
                    <Link
                      href="/librarian/collections"
                      className="px-2.5 py-1 bg-gray-50 hover:bg-purple-50 text-gray-600 hover:text-purple-700 rounded-lg text-[11px] font-semibold transition"
                    >
                      Mở
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-4 bg-gray-50/60 border-t border-gray-100 text-center">
            <Link
              href="/librarian/collections"
              className="text-xs font-semibold text-purple-700 hover:underline"
            >
              + Quản lý toàn bộ {stats.totalCollections} bộ sưu tập
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}