"use client";

import { Suspense } from "react";
import ActivityHistoryPage from "@/components/ActivityHistoryPage";

export default function AdminActivityPage() {
  return (
    <Suspense fallback={<div className="p-6">Đang tải...</div>}>
      <ActivityHistoryPage roleType="super-admin" />
    </Suspense>
  );
}
