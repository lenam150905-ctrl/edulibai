"use client";

import { Suspense } from "react";
import UnifiedSearchPage from "@/components/UnifiedSearchPage";

export default function SchoolAdminSearchPage() {
  return (
    <Suspense fallback={<div>Đang tải...</div>}>
      <UnifiedSearchPage basePath="/school-admin" />
    </Suspense>
  );
}
