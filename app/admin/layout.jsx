"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ToastProvider, useToast } from "@/components/Toast";
import NotificationDropdown from "@/components/NotificationDropdown";
import HeaderSearchBar from "@/components/HeaderSearchBar";
import UserProfileModal from "@/components/UserProfileModal";
import EduLibLogo from "@/components/EduLibLogo";
import TokenAutoRefresher from "@/components/TokenAutoRefresher";
import ThemeLanguageToggle, { useThemeLanguage } from "@/components/ThemeLanguageToggle";
import { useResponsiveSidebar } from "@/components/useResponsiveSidebar";

function AdminLayoutContent({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { t, colors, isDark } = useThemeLanguage();

  const [currentUser, setCurrentUser] = useState(null);
  const [schools, setSchools] = useState([]);
  const [selectedSchool, setSelectedSchool] = useState(searchParams.get("schoolId") || "all");
  const [loggingOut, setLoggingOut] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const { mobileOpen, desktopOpen, toggleSidebar, closeMobile } = useResponsiveSidebar(pathname);

  // 1. Tải thông tin người dùng đang đăng nhập từ /api/auth/me
  const fetchMe = () => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.user) {
          setCurrentUser(json.user);
        }
      })
      .catch((err) => console.error("Lỗi lấy thông tin user:", err));
  };

  useEffect(() => {
    fetchMe();
  }, []);

  // 2. Tải danh sách trường cho Combobox Header
  useEffect(() => {
    fetch("/api/admin/schools")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setSchools(json.data);
        }
      })
      .catch((err) => console.error("Lỗi lấy danh sách trường:", err));
  }, []);

  // 3. Đồng bộ khi URL thay đổi param schoolId
  useEffect(() => {
    const sId = searchParams.get("schoolId") || "all";
    setSelectedSchool(sId);
  }, [searchParams]);

  // Xử lý khi đổi lựa chọn trường trong Combobox
  const handleSchoolChange = (schoolId) => {
    setSelectedSchool(schoolId);

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("schoolChanged", { detail: { schoolId } })
      );
    }

    const currentParams = new URLSearchParams(searchParams.toString());
    if (schoolId === "all") {
      currentParams.delete("schoolId");
    } else {
      currentParams.set("schoolId", schoolId);
    }
    const query = currentParams.toString() ? `?${currentParams.toString()}` : "";
    router.push(`${pathname}${query}`);

    const targetSchool = schools.find((s) => s.schoolId === schoolId);
    const label = targetSchool ? targetSchool.schoolName : "Toàn bộ hệ thống";
    toast.info(`Đã đổi phạm vi lọc hệ thống: ${label}`);
  };

  const isSuperAdmin =
    currentUser?.roles?.includes("SUPER_ADMIN") ||
    currentUser?.role === "SUPER_ADMIN";

  // Xử lý Đăng xuất
  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("auth:logout"));
    }
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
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
    { name: t("Bảng điều khiển", "Dashboard"), href: "/admin", icon: "📊" },
    { name: t("Quản lý trường học", "School Management"), href: "/admin/schools", icon: "🏫" },
    { name: t("Quản lý người dùng", "User Management"), href: "/admin/users", icon: "👥" },
    { name: t("Quản lý học liệu", "Document Management"), href: "/admin/documents", icon: "📚" },
    { name: t("Lịch sử & Hoạt động", "Activity Log"), href: "/admin/activity", icon: "🕒" },
    { name: t("Tra cứu & Tìm kiếm", "Smart Search"), href: "/admin/search", icon: "🔍" },
    { name: t("Bản quyền & RAG", "Copyright & RAG"), href: "/admin/licenses", icon: "🔑" },
    { name: t("Thí nghiệm & Benchmark", "Experiments & Benchmark"), href: "/admin/benchmark", icon: "🧪" },
    { name: t("Trung tâm thông báo", "Notification Center"), href: "/admin/notifications", icon: "🔔" },
  ];

  const avatarText = isSuperAdmin
    ? "SA"
    : (currentUser?.FullName || currentUser?.Username || "AD")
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
          <EduLibLogo href="/admin" subtitle={t("Hệ Thống Quản Trị Cấp Cao", "Super Admin Panel")} />
        </div>

        {/* THANH TÌM KIẾM THỜI GIAN THỰC CÓ LIVE PREVIEW */}
        <HeaderSearchBar basePath="/admin" selectedSchool={selectedSchool} />

        {/* RIGHT CONTROLS: COMBOBOX CHỌN TRƯỜNG & CHUYỂN SÁNG/TỐI/NGÔN NGỮ & PROFILE & NÚT ĐĂNG XUẤT */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          {/* COMBOBOX CHỌN TRƯỜNG */}
          <div
            className="hidden lg:flex items-center border rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-medium transition"
            style={{
              backgroundColor: colors.control,
              borderColor: colors.border,
              color: colors.text,
            }}
          >
            <span className="mr-2">🏛️</span>
            <select
              value={selectedSchool}
              onChange={(e) => handleSchoolChange(e.target.value)}
              className="bg-transparent border-none outline-none cursor-pointer pr-2 text-xs font-semibold max-w-[170px] xl:max-w-[240px] truncate"
              style={{ color: colors.text, backgroundColor: colors.surface }}
              title={t("Lọc toàn bộ dữ liệu hệ thống theo trường", "Filter all system data by school")}
            >
              <option value="all" style={{ backgroundColor: colors.surface, color: colors.text }}>
                {t("🌐 Toàn bộ hệ thống (Tất cả trường)", "🌐 All System (All Schools)")}
              </option>
              {schools.map((s) => (
                <option key={s.schoolId} value={s.schoolId} style={{ backgroundColor: colors.surface, color: colors.text }}>
                  {s.schoolCode} - {s.schoolName}
                </option>
              ))}
            </select>
          </div>

          {/* CHUYỂN ĐỔI GIAO DIỆN SÁNG / TỐI VÀ NGÔN NGỮ */}
          <ThemeLanguageToggle />

          {/* CHUÔNG THÔNG BÁO THỜI GIAN THỰC */}
          <NotificationDropdown basePath="/admin" />

          {/* USER PROFILE AVATAR CÓ MODAL ĐỔI MẬT KHẨU / HỒ SƠ */}
          <button
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-2 pl-1.5 sm:pl-2 border-l hover:opacity-80 transition cursor-pointer text-left"
            style={{ borderColor: colors.border }}
            title={t("Nhấn để xem thông tin cá nhân & Đổi mật khẩu", "Click to view profile & change password")}
          >
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">
              {avatarText}
            </div>
            <div className="hidden lg:block text-left text-xs">
              <div className="font-semibold leading-tight" style={{ color: colors.text }}>
                {currentUser?.FullName || currentUser?.Username || "Super Admin"}
              </div>
              <div className="text-[10px] font-medium" style={{ color: colors.muted }}>
                {t("Quản trị viên tối cao ⚙️", "Super Administrator ⚙️")}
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
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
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
                {t("Bảng điều khiển Super Admin", "Super Admin Navigation")}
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

            {/* Bộ lọc trường trên mobile & tablet */}
            <div
              className="lg:hidden flex items-center border rounded-xl px-2.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: colors.control,
                borderColor: colors.border,
                color: colors.text,
              }}
            >
              <span className="mr-2">🏛️</span>
              <select
                value={selectedSchool}
                onChange={(e) => handleSchoolChange(e.target.value)}
                className="bg-transparent border-none outline-none cursor-pointer w-full text-xs font-semibold truncate"
                style={{ color: colors.text, backgroundColor: colors.surface }}
              >
                <option value="all" style={{ backgroundColor: colors.surface, color: colors.text }}>
                  {t("🌐 Toàn bộ hệ thống", "🌐 All System")}
                </option>
                {schools.map((s) => (
                  <option key={s.schoolId} value={s.schoolId} style={{ backgroundColor: colors.surface, color: colors.text }}>
                    {s.schoolCode} - {s.schoolName}
                  </option>
                ))}
              </select>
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

          {/* BANNER PHỤ TRANG TRÍ SIDEBAR */}
          <div
            className="border rounded-2xl p-4 text-center transition-colors"
            style={{
              backgroundColor: isDark ? "#1e1b18" : "#fffbeb",
              borderColor: isDark ? "#78350f" : "#fed7aa",
            }}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF9800] to-[#E65100] mx-auto flex items-center justify-center p-1.5 mb-2 shadow-xs">
              <svg viewBox="0 0 48 48" fill="none" className="w-full h-full" aria-hidden="true">
                <path d="M4 13 23 4l20 9v25L24 46 4 37V13Z" fill="#F7C844" />
                <path d="M24 12 8 19v17l16 7V12Z" fill="#FBE28A" />
                <path d="M24 12 40 19v17l-16 7V12Z" fill="#F29B17" />
                <path d="M24 12 8 19l16 8 16-8-16-7Z" fill="#FFF0B3" />
                <path d="M24 27v16" stroke="#D98512" strokeWidth="1.5" />
              </svg>
            </div>
            <p className="text-xs font-bold" style={{ color: colors.text }}>EduLib AI v2.0</p>
            <p className="text-[10px] mt-1 leading-relaxed" style={{ color: colors.muted }}>
              {t("Hệ thống thư viện số liên trường & nghiên cứu khoa học", "Inter-university Digital Library & Research Platform")}
            </p>
          </div>
        </aside>

        {/* KHÔNG GIAN NỘI DUNG CHÍNH (MAIN CONTENT) */}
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

      {/* MODAL PROFILE & ĐỔI MẬT KHẨU */}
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

export default function AdminLayout({ children }) {
  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </Suspense>
    </ToastProvider>
  );
}
