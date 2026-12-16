"use client";

import { useSyncExternalStore, useCallback } from "react";

// In-memory cache for fast, synchronous access
let currentTheme = "light";
let currentLanguage = "vi";

if (typeof window !== "undefined") {
  try {
    currentTheme = localStorage.getItem("edulib-theme") || "light";
    currentLanguage = localStorage.getItem("edulib-language") || "vi";
    document.documentElement.classList.toggle("dark", currentTheme === "dark");
    document.documentElement.dataset.theme = currentTheme;
    document.documentElement.lang = currentLanguage;
  } catch (e) {}
}

const listeners = new Set();

function notify() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (e) {}
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === "edulib-theme" && e.newValue) {
      currentTheme = e.newValue;
      document.documentElement.classList.toggle("dark", currentTheme === "dark");
      document.documentElement.dataset.theme = currentTheme;
      notify();
    }
    if (e.key === "edulib-language" && e.newValue) {
      currentLanguage = e.newValue;
      document.documentElement.lang = currentLanguage;
      notify();
    }
  });

  window.addEventListener("edulib-theme-changed", (e) => {
    if (e.detail?.theme && e.detail.theme !== currentTheme) {
      currentTheme = e.detail.theme;
      document.documentElement.classList.toggle("dark", currentTheme === "dark");
      document.documentElement.dataset.theme = currentTheme;
      notify();
    }
  });

  window.addEventListener("edulib-language-changed", (e) => {
    if (e.detail?.language && e.detail.language !== currentLanguage) {
      currentLanguage = e.detail.language;
      document.documentElement.lang = currentLanguage;
      notify();
    }
  });
}

function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getThemeSnapshot() {
  return currentTheme;
}

function getThemeServerSnapshot() {
  return "light";
}

function getLangSnapshot() {
  return currentLanguage;
}

function getLangServerSnapshot() {
  return "vi";
}

export function useThemeLanguage() {
  const theme = useSyncExternalStore(subscribe, getThemeSnapshot, getThemeServerSnapshot);
  const language = useSyncExternalStore(subscribe, getLangSnapshot, getLangServerSnapshot);

  const isDark = theme === "dark";

  const colors = {
    page: isDark ? "#020617" : "#F8F9FA",
    surface: isDark ? "#0F172A" : "#FFFFFF",
    text: isDark ? "#F8FAFC" : "#2D3748",
    muted: isDark ? "#94A3B8" : "#64748B",
    border: isDark ? "#1E293B" : "#E2E8F0",
    control: isDark ? "#1E293B" : "#F8FAFC",
    navHover: isDark ? "#1E293B" : "#F8FAFC",
  };

  const toggleTheme = useCallback(() => {
    const nextTheme = currentTheme === "dark" ? "light" : "dark";
    currentTheme = nextTheme;
    try {
      localStorage.setItem("edulib-theme", nextTheme);
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
      document.documentElement.dataset.theme = nextTheme;
      window.dispatchEvent(
        new CustomEvent("edulib-theme-changed", { detail: { theme: nextTheme } })
      );
    } catch (e) {}
    notify();
  }, []);

  const toggleLanguage = useCallback(() => {
    const nextLang = currentLanguage === "vi" ? "en" : "vi";
    currentLanguage = nextLang;
    try {
      localStorage.setItem("edulib-language", nextLang);
      document.documentElement.lang = nextLang;
      window.dispatchEvent(
        new CustomEvent("edulib-language-changed", { detail: { language: nextLang } })
      );
    } catch (e) {}
    notify();
  }, []);

  const t = useCallback((vi, en) => (language === "vi" ? vi : en), [language]);

  return {
    theme,
    isDark,
    toggleTheme,
    language,
    isEn: language === "en",
    toggleLanguage,
    t,
    colors,
    mounted: true,
  };
}

export default function ThemeLanguageToggle({ compact = false }) {
  const { isDark, toggleTheme, language, toggleLanguage, t } = useThemeLanguage();

  return (
    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
      {/* Nút chuyển chế độ Sáng / Tối */}
      <button
        type="button"
        onClick={toggleTheme}
        className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer shadow-2xs ${
          isDark
            ? "bg-slate-800 text-amber-300 border-slate-700 hover:bg-slate-700 hover:border-amber-400"
            : "bg-white text-gray-700 border-gray-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300"
        }`}
        title={t("Chuyển đổi giao diện Sáng / Tối", "Toggle Light / Dark mode")}
        aria-label="Toggle theme"
      >
        <span className="text-sm">{isDark ? "🌙" : "☀️"}</span>
        {!compact && (
          <span className="hidden sm:inline">
            {isDark ? t("Tối", "Dark") : t("Sáng", "Light")}
          </span>
        )}
      </button>

      {/* Nút chuyển đổi Ngôn ngữ */}
      <button
        type="button"
        onClick={toggleLanguage}
        className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
          isDark
            ? "bg-slate-800 text-blue-300 border-slate-700 hover:bg-slate-700 hover:border-blue-400"
            : "bg-white text-blue-700 border-gray-200 hover:bg-blue-50 hover:border-blue-300"
        }`}
        title={t("Đổi ngôn ngữ: Tiếng Việt / English", "Switch Language: Tiếng Việt / English")}
        aria-label="Switch language"
      >
        <span>{language === "vi" ? "🇻🇳" : "🇬🇧"}</span>
        <span className="hidden sm:inline font-mono">
          {language === "vi" ? "VIE" : "ENG"}
        </span>
      </button>
    </div>
  );
}
