"use client";

import { Suspense } from "react";
import UnifiedSearchPage from "@/components/UnifiedSearchPage";

export default function AdminSearchPage() {
  return (
    <Suspense fallback={<div>Đang tải...</div>}>
      <UnifiedSearchPage basePath="/admin" />
    </Suspense>
  );
}
