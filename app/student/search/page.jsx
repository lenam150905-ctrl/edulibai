"use client";

import { Suspense } from "react";
import UnifiedSearchPage from "@/components/UnifiedSearchPage";

export default function StudentSearchPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải trang tìm kiếm...</div>}>
      <UnifiedSearchPage basePath="/student" />
    </Suspense>
  );
}
