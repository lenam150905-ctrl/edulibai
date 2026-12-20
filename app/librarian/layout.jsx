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

function LibrarianLayoutContent({ children }) {
  const pathname = usePathname();
  const toast = useToast();
  const { t, colors, isDark } = useThemeLanguage();

  const [currentUser, setCurrentUser] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const { mobileOpen, desktopOpen, toggleSidebar, closeMobile } = useResponsiveSidebar(pathname);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json.user) {
          setCurrentUser(json.user);
        }
      })
      .catch(() => {});
  }, []);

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
    { name: t("Tổng quan hoạt động", "Dashboard Overview"), href: "/librarian", icon: "📊" },
    { name: t("Kho học liệu & Tải lên", "Materials Repository & Upload"), href: "/librarian/documents", icon: "📚" },
    { name: t("Bộ sưu tập tài liệu", "Collections"), href: "/librarian/collections", icon: "🗂️" },
    { name: t("Tài liệu đánh dấu", "Bookmarked Materials"), href: "/librarian/bookmarks", icon: "⭐" },
    { name: t("Duyệt yêu cầu mượn", "Borrow Requests"), href: "/librarian/requests", icon: "📩" },
    { name: t("Tra cứu & Đánh giá Search", "Smart Search & Feedback"), href: "/librarian/search", icon: "🔍" },
    { name: t("Thông báo hoạt động", "Notification Center"), href: "/librarian/notifications", icon: "🔔" },
  ];

  return (
    <div
      className="min-h-screen flex flex-col font-sans transition-colors duration-200"
      style={{
        backgroundColor: colors.page,
        color: colors.text,
      }}
    >
      {/* 1. Tự động gia hạn Token */}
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

          <EduLibLogo href="/librarian" subtitle={t("Cổng Quản lý thư viện", "Library Portal")} />
        </div>
        <HeaderSearchBar basePath="/librarian" />

        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <div
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors"
            style={{
              backgroundColor: isDark ? "#172554" : "#eff6ff",
              color: isDark ? "#93c5fd" : "#1e40af",
              borderColor: isDark ? "#1e40af" : "#bfdbfe",
            }}
          >
            <span>🏛️</span>
            <span className="truncate max-w-[140px] xl:max-w-[220px]">{currentUser?.School?.SchoolName || "EduLib University"}</span>
          </div>

          {/* CHUYỂN ĐỔI GIAO DIỆN SÁNG / TỐI VÀ NGÔN NGỮ */}
          <ThemeLanguageToggle />

          {/* CHUÔNG THÔNG BÁO */}
          <NotificationDropdown basePath="/librarian" />

          {/* USER PROFILE AVATAR CÓ MODAL ĐỔI MẬT KHẨU / HỒ SƠ */}
          <button
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-2 pl-1.5 sm:pl-2 border-l cursor-pointer hover:opacity-80 transition text-left"
            style={{ borderColor: colors.border }}
            title={t("Xem hồ sơ & đổi mật khẩu", "View profile & change password")}
          >
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">
              {(currentUser?.FullName || currentUser?.Username || "TT").substring(0, 2).toUpperCase()}
            </div>
            <div className="hidden lg:block text-left text-xs">
              <div
                className="font-semibold leading-tight"
                style={{ color: colors.text }}
              >
                {currentUser?.FullName || currentUser?.Username || "Thủ thư"}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: colors.muted }}
              >
                {t("Cán bộ thư viện 📖", "Librarian / Teacher 📖")}
              </div>
            </div>
          </button>

          {/* NÚT ĐĂNG XUẤT */}
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-50 border"
            style={{
              color: isDark ? "#fca5a5" : "#be123c",
              backgroundColor: isDark ? "#450a0a" : "#fff1f2",
              borderColor: isDark ? "#991b1b" : "#fecdd3",
            }}
            title={t("Đăng xuất khỏi hệ thống", "Log out of system")}
          >
            <span>🚪</span>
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

        {/* SIDEBAR BÊN TRÁI - CÓ THỂ TẮT/BẬT CHO MỌI THIẾT BỊ */}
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
                {t("Không gian thủ thư", "Librarian Navigation")}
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

            {/* Thông tin trường trực thuộc trên mobile */}
            <div
              className="md:hidden flex items-center gap-2 border rounded-xl px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: isDark ? "#172554" : "#eff6ff",
                borderColor: isDark ? "#1e40af" : "#bfdbfe",
                color: isDark ? "#93c5fd" : "#1e40af",
              }}
            >
              <span className="text-base shrink-0">🏛️</span>
              <div className="min-w-0 flex-1">
                <div className="truncate">
                  {currentUser?.School?.SchoolName || "EduLib University"}
                </div>
                {currentUser?.School?.SchoolCode && (
                  <div className="text-[10px] opacity-80">
                    {t("Mã trường", "School code")}: {currentUser.School.SchoolCode}
                  </div>
                )}
              </div>
            </div>

            {/* Vòng lặp vẽ Menu */}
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
                        ? isDark ? "#172554" : "#eff6ff"
                        : "transparent",
                      color: isActive
                        ? isDark ? "#60a5fa" : "#2563eb"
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

          {/* Thẻ phụ trang trí góc dưới Sidebar */}
          <div
            className="border rounded-2xl p-3.5 text-center transition-colors"
            style={{
              backgroundColor: isDark ? "#0f1f38" : "#eff6ff",
              borderColor: isDark ? "#1e3a8a" : "#dbeafe",
            }}
          >
            <p
              className="text-xs font-bold"
              style={{ color: isDark ? "#93c5fd" : "#1e3a8a" }}
            >
              EduLib Thư Viện
            </p>
            <p
              className="text-[10px] mt-0.5"
              style={{ color: isDark ? "#60a5fa" : "#2563eb" }}
            >
              {t("Quản lý kho học liệu số", "Digital Library Management")}
            </p>
          </div>
        </aside>

        {/* NỘI DUNG CHÍNH (MAIN CONTENT) */}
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

export default function LibrarianLayout({ children }) {
  return (
    <ToastProvider>
      <LibrarianLayoutContent>{children}</LibrarianLayoutContent>
    </ToastProvider>
  );
}
