"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ToastProvider, useToast } from "@/components/Toast";
import NotificationDropdown from "@/components/NotificationDropdown";
import HeaderSearchBar from "@/components/HeaderSearchBar";
import UserProfileModal from "@/components/UserProfileModal";
import EduLibLogo from "@/components/EduLibLogo";
import TokenAutoRefresher from "@/components/TokenAutoRefresher";
import ThemeLanguageToggle, { useThemeLanguage } from "@/components/ThemeLanguageToggle";
import { useResponsiveSidebar } from "@/components/useResponsiveSidebar";

function SchoolAdminLayoutContent({ children }) {
  const pathname = usePathname();
  const toast = useToast();
  const { t, colors, isDark } = useThemeLanguage();

  const [currentUser, setCurrentUser] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const { mobileOpen, desktopOpen, toggleSidebar, closeMobile } = useResponsiveSidebar(pathname);

  // 1. Tải thông tin người dùng đang đăng nhập từ /api/auth/me
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.user) {
          setCurrentUser(json.user);
        }
      })
      .catch((err) => console.error("Lỗi lấy thông tin user:", err));
  }, []);

  // Xử lý Đăng xuất
  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("auth:logout"));
    }
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        toast.success(t("Đăng xuất thành công. Đang chuyển về trang đăng nhập...", "Logged out successfully. Redirecting to login..."));
      }
    } catch {
      // Vẫn chuyển về trang đăng nhập để tránh kẹt phiên
    } finally {
      window.location.replace("/login");
    }
  };

  const navItems = [
    { name: t("Tổng quan trường", "School Dashboard"), href: "/school-admin", icon: "📊" },
    { name: t("Quản lý danh mục", "Category Management"), href: "/school-admin/categories", icon: "📂" },
    { name: t("Quản lý học liệu", "Document Management"), href: "/school-admin/documents", icon: "📚" },
    { name: t("Quản lý người dùng", "User Management"), href: "/school-admin/users", icon: "👥" },
    { name: t("Lịch sử & Hoạt động", "Activity Log"), href: "/school-admin/activity", icon: "🕒" },
    { name: t("Tra cứu & Tìm kiếm", "Smart Search"), href: "/school-admin/search", icon: "🔍" },
    { name: t("Trung tâm thông báo", "Notification Center"), href: "/school-admin/notifications", icon: "🔔" },
  ];

  const avatarText = (currentUser?.FullName || currentUser?.Username || "AD")
    .substring(0, 2)
    .toUpperCase();

  return (
    <div
      className="min-h-screen flex flex-col font-sans transition-colors duration-200"
      style={{
        backgroundColor: colors.page,
        color: colors.text,
      }}
    >
      {/* TỰ ĐỘNG LÀM MỚI ACCESS TOKEN KHI HẾT HẠN */}
      <TokenAutoRefresher />

      {/* TOP NAVBAR HEADER */}
      <header
        className="min-h-16 py-2 border-b flex items-center justify-between px-2.5 sm:px-4 lg:px-6 sticky top-0 z-40 gap-1.5 sm:gap-3 lg:gap-4 transition-colors"
        style={{
          backgroundColor: colors.surface,
          color: colors.text,
          borderColor: colors.border,
        }}
      >
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t("Bật/tắt thanh điều hướng", "Toggle navigation")}
            title={t("Bật/tắt thanh điều hướng", "Toggle navigation")}
            className="p-2 rounded-xl border transition cursor-pointer shrink-0 hover:opacity-80"
            style={{
              backgroundColor: colors.control,
              borderColor: colors.border,
              color: colors.text,
            }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* LOGO CHÍNH THỨC */}
          <EduLibLogo href="/school-admin" subtitle={t("Cổng Quản Trị Trường Học", "School Admin Portal")} />
        </div>

        {/* THANH TÌM KIẾM THỜI GIAN THỰC CHO TRƯỜNG */}
        <HeaderSearchBar
          basePath="/school-admin"
          selectedSchool={currentUser?.SchoolId ? currentUser.SchoolId.toString() : ""}
        />

        {/* RIGHT CONTROLS: BADGE TRƯỜNG, ĐỔI SÁNG/TỐI/NGÔN NGỮ, CHUÔNG THÔNG BÁO, USER PROFILE & NÚT ĐĂNG XUẤT */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          {/* BADGE TÊN TRƯỜNG TRỰC THUỘC */}
          <div
            className="hidden xl:flex items-center gap-2 border rounded-xl px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors"
            style={{
              backgroundColor: isDark ? "#1e1b18" : "#fff7ed",
              borderColor: isDark ? "#78350f" : "#fed7aa",
              color: isDark ? "#fed7aa" : "#7c2d12",
            }}
          >
            <span className="text-base">🎓</span>
            <span className="truncate max-w-xs">
              {currentUser?.School?.SchoolName || t("Đang kết nối trường học...", "Connecting school...")}
            </span>
            <span
              className="text-[10px] px-1.5 py-0.5 rounded font-bold"
              style={{
                backgroundColor: isDark ? "#78350f" : "#fed7aa",
                color: isDark ? "#fef3c7" : "#78350f",
              }}
            >
              {currentUser?.School?.SchoolCode || "CODE"}
            </span>
          </div>

          {/* CHUYỂN ĐỔI GIAO DIỆN SÁNG / TỐI VÀ NGÔN NGỮ */}
          <ThemeLanguageToggle />

          {/* CHUÔNG THÔNG BÁO (KÈM DROPDOWN) */}
          <NotificationDropdown basePath="/school-admin" />

          {/* USER PROFILE AVATAR CÓ MODAL ĐỔI MẬT KHẨU / HỒ SƠ */}
          <button
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-2 pl-1.5 sm:pl-2 border-l hover:opacity-80 transition cursor-pointer text-left"
            style={{ borderColor: colors.border }}
            title={t("Nhấn để xem thông tin cá nhân & Đổi mật khẩu", "Click to view profile & change password")}
          >
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">
              {avatarText}
            </div>
            <div className="hidden lg:block text-left text-xs">
              <div className="font-semibold leading-tight" style={{ color: colors.text }}>
                {currentUser?.FullName || currentUser?.Username || "School Admin"}
              </div>
              <div className="text-[10px] font-medium" style={{ color: colors.muted }}>
                {t("Quản trị viên trường 🎓", "School Administrator 🎓")}
              </div>
            </div>
          </button>

          {/* NÚT ĐĂNG XUẤT NỔI BẬT */}
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 ml-0.5 sm:ml-1 text-xs font-semibold rounded-xl transition duration-150 disabled:opacity-50 shadow-2xs cursor-pointer border"
            style={{
              color: isDark ? "#fca5a5" : "#be123c",
              backgroundColor: isDark ? "#450a0a" : "#fff1f2",
              borderColor: isDark ? "#991b1b" : "#fecdd3",
            }}
            title={t("Đăng xuất khỏi hệ thống", "Log out of system")}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            <span className="hidden sm:inline">{loggingOut ? t("Đang thoát...", "Logging out...") : t("Đăng xuất", "Logout")}</span>
          </button>
        </div>
      </header>

      {/* BODY WITH SIDEBAR */}
      <div className="flex flex-1 relative">
        {/* BACKDROP MOBILE */}
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={closeMobile}
            aria-hidden="true"
          />
        )}

        {/* SIDEBAR TRÁI - CÓ THỂ TẮT/BẬT CHO MỌI THIẾT BỊ */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 border-r flex flex-col justify-between py-5 px-4 shrink-0 transition-transform duration-200 overflow-y-auto lg:static lg:z-auto ${
            mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } ${desktopOpen ? "lg:flex" : "lg:hidden"}`}
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between px-3">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: colors.muted }}
              >
                {t("Bảng điều khiển trường", "School Admin Navigation")}
              </div>
              <button
                type="button"
                onClick={closeMobile}
                className="lg:hidden p-1 rounded-lg text-xs font-bold cursor-pointer"
                style={{ color: colors.muted }}
                aria-label={t("Đóng menu", "Close menu")}
              >
                ✕
              </button>
            </div>
            {/* Thông tin trường trực thuộc trên mobile/tablet */}
            <div
              className="xl:hidden flex items-center gap-2 border rounded-xl px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: isDark ? "#1e1b18" : "#fff7ed",
                borderColor: isDark ? "#78350f" : "#fed7aa",
                color: isDark ? "#fed7aa" : "#7c2d12",
              }}
            >
              <span className="text-base shrink-0">🎓</span>
              <div className="min-w-0 flex-1">
                <div className="truncate">
                  {currentUser?.School?.SchoolName || t("Đang kết nối trường học...", "Connecting school...")}
                </div>
                <div className="text-[10px] opacity-80">
                  {t("Mã trường", "School code")}: {currentUser?.School?.SchoolCode || "CODE"}
                </div>
              </div>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMobile}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      backgroundColor: isActive
                        ? isDark ? "#451a03" : "#FFF4E5"
                        : "transparent",
                      color: isActive
                        ? isDark ? "#fbbf24" : "#FF9800"
                        : colors.text,
                      fontWeight: isActive ? 700 : 500,
                    }}
                  >
                    <span className="text-base">{item.icon}</span>
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="school-tooltip-wrapper">
            <div
              className="school-badge border transition-colors"
              style={{
                backgroundColor: isDark ? "#172554" : "#eff6ff",
                borderColor: isDark ? "#1e40af" : "#bfdbfe",
                color: isDark ? "#bfdbfe" : "#1e40af",
              }}
            >
              <span aria-hidden="true">🎓</span>
              <span className="school-name">
                {currentUser?.School?.SchoolName || "EduLib University"}
              </span>
              <span
                className="school-code"
                style={{
                  backgroundColor: isDark ? "#1e3a8a" : "rgb(59 130 246 / 15%)",
                  color: isDark ? "#dbeafe" : "#1e40af",
                }}
              >
                {currentUser?.School?.SchoolCode || "QUẢN TRỊ TRƯỜNG"}
              </span>
            </div>

            <div
              className="school-tooltip border shadow-lg transition-colors"
              style={{
                backgroundColor: colors.surface,
                color: colors.text,
                borderColor: colors.border,
              }}
            >
              <p className="font-bold">
                {currentUser?.School?.SchoolName || "EduLib University"}
              </p>
              <p className="mt-2 text-xs" style={{ color: colors.muted }}>
                {t("Mã trường", "School code")}: {currentUser?.School?.SchoolCode || "N/A"}
              </p>
            </div>
          </div>
        </aside>

        {/* NỘI DUNG CHÍNH */}
        <main
          className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto max-w-[1600px] transition-colors"
          style={{
            backgroundColor: colors.page,
            color: colors.text,
          }}
        >
          {children}
        </main>
      </div>

      {/* MODAL XEM HỒ SƠ & ĐỔI MẬT KHẨU */}
      {showProfileModal && (
        <UserProfileModal
          user={currentUser}
          onClose={() => setShowProfileModal(false)}
          onUpdated={(updatedUser) => {
            setCurrentUser(updatedUser);
            setShowProfileModal(false);
          }}
        />
      )}
    </div>
  );
}

export default function SchoolAdminLayout({ children }) {
  return (
    <ToastProvider>
      <SchoolAdminLayoutContent>{children}</SchoolAdminLayoutContent>
    </ToastProvider>
  );
}
