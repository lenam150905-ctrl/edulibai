"use client";

import { useState, useEffect, useCallback } from "react";

/**
 * Hook quản lý trạng thái đóng/mở thanh điều hướng (Sidebar/Navbar)
 * cho cả điện thoại (drawer trượt) và máy tính (thu gọn toàn phần).
 */
export function useResponsiveSidebar(pathname) {
  const [openMobilePath, setOpenMobilePath] = useState(null);
  const [desktopOpen, setDesktopOpen] = useState(true);

  const mobileOpen = openMobilePath === pathname;

  const setMobileOpen = useCallback(
    (next) => {
      setOpenMobilePath((prev) => {
        const current = prev === pathname;
        const resolved = typeof next === "function" ? next(current) : next;
        return resolved ? pathname : null;
      });
    },
    [pathname]
  );

  // Đóng menu mobile khi nhấn phím Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpenMobilePath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const toggleSidebar = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileOpen((prev) => !prev);
    } else {
      setDesktopOpen((prev) => !prev);
    }
  }, [setMobileOpen]);

  const closeMobile = useCallback(() => {
    setOpenMobilePath(null);
  }, []);

  const closeAll = useCallback(() => {
    setOpenMobilePath(null);
    setDesktopOpen(false);
  }, []);

  return {
    mobileOpen,
    desktopOpen,
    setMobileOpen,
    setDesktopOpen,
    toggleSidebar,
    closeMobile,
    closeAll,
  };
}
