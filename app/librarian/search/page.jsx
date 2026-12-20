"use client";

import { Suspense } from "react";
import UnifiedSearchPage from "@/components/UnifiedSearchPage";

export default function LibrarianSearchPage() {
  return (
    <Suspense fallback={<div className="p-6">Đang tải...</div>}>
      <UnifiedSearchPage basePath="/librarian" />
    </Suspense>
  );
}