"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useErp } from "@/features/platform/erp-context";

export default function HomePage() {
  const router = useRouter();
  const { hydrated, isAuthenticated } = useErp();

  useEffect(() => {
    if (!hydrated) return;
    router.replace(isAuthenticated ? "/dashboard" : "/login");
  }, [hydrated, isAuthenticated, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
        <span className="text-sm font-medium text-slate-600">
          Loading Quick Campus ERP...
        </span>
      </div>
    </div>
  );
}
