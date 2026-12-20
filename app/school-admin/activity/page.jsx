"use client";

import { Suspense } from "react";
import ActivityHistoryPage from "@/components/ActivityHistoryPage";

export default function SchoolAdminActivityPage() {
  return (
    <Suspense fallback={<div>Đang tải...</div>}>
      <ActivityHistoryPage roleType="school-admin" />
    </Suspense>
  );
}
