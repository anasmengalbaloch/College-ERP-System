"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ROLE_LABELS } from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import { canAccessRoute, getEffectiveRoles } from "@/lib/permissions/rbac";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { hydrated, isAuthenticated, user, recordAccessDenied } = useErp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastDeniedRef = useRef<string | null>(null);

  const access = canAccessRoute(user, pathname);
  const activeRoles = getEffectiveRoles(user);

  useEffect(() => {
    if (hydrated && !isAuthenticated) {
      router.replace("/login");
    }
  }, [hydrated, isAuthenticated, router]);

  useEffect(() => {
    if (!hydrated || !isAuthenticated || access.allowed) {
      lastDeniedRef.current = null;
      return;
    }
    const deniedKey = `${user.id}:${pathname}`;
    if (lastDeniedRef.current === deniedKey) return;
    lastDeniedRef.current = deniedKey;
    recordAccessDenied(pathname, access.requiredModule ?? "restricted_module");
  }, [
    hydrated,
    isAuthenticated,
    access.allowed,
    access.requiredModule,
    pathname,
    user.id,
    recordAccessDenied,
  ]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
          <span className="text-sm font-medium text-slate-600">
            Initializing platform workspace...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {access.allowed && pathname !== "/dashboard" && (
            <div className="mb-4">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Dashboard
              </Link>
            </div>
          )}
          {access.allowed ? (
            children
          ) : (
            <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Access Denied (403 — RBAC Guard)
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Your active role(s){" "}
                <span className="font-semibold text-slate-900">
                  {activeRoles.map((r) => ROLE_LABELS[r] ?? r).join(", ")}
                </span>{" "}
                do not have permission to open{" "}
                <span className="font-semibold text-slate-900">
                  {access.routeLabel ?? pathname}
                </span>
                .
              </p>
              <p className="mt-2 font-mono text-xs text-rose-700">
                Required capability: {access.requiredModule}.read
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Return to Dashboard
                </Link>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
