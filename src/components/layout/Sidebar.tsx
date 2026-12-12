"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Database,
  GraduationCap,
  LayoutDashboard,
  LibraryBig,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCircle,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  BRAND_CONFIG,
  MAIN_NAV_ITEMS,
  ROLE_LABELS,
  type NavItem,
} from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { cn } from "@/lib/utils/cn";

const ICON_MAP: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  colleges: Building2,
  college_setup: GraduationCap,
  academics: BookOpen,
  exams: ClipboardCheck,
  finance: Wallet,
  attendance: CalendarCheck,
  hr: Briefcase,
  library: LibraryBig,
  reports: BarChart3,
  students: UserCheck,
  users: Users,
  database: Database,
  profile: UserCircle,
  settings: Settings,
};

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { user, institutions, resetDemoState, clearAllDemoData } = useErp();
  const pendingCount = institutions.filter((i) => i.status === "pending").length;
  const activeRoles = getEffectiveRoles(user);

  const visibleNavItems = MAIN_NAV_ITEMS.filter((item) => {
    if (!item.requiredModule) return true;
    return hasModulePermission(user, item.requiredModule, "read");
  });

  const navContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">
              {BRAND_CONFIG.productName}
            </p>
            <p className="text-[11px] text-slate-400">Central Platform ERP</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4">
        <div className="rounded-xl border border-teal-500/20 bg-teal-500/10 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Multi-College RBAC Active</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
            Role:{" "}
            <span className="font-semibold text-white">
              {activeRoles.map((r) => ROLE_LABELS[r] ?? r).join(" + ")}
            </span>
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-400">
            Scope: {user.organization}
          </p>
        </div>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4">
        <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Authorized Workspace
        </p>
        {visibleNavItems.map((item) => {
          const Icon = ICON_MAP[item.icon];
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition",
                isActive
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white",
              )}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive
                      ? "text-white"
                      : "text-slate-400 group-hover:text-teal-400",
                  )}
                />
                <span>{item.label}</span>
              </span>
              {item.href === "/colleges" &&
                pendingCount > 0 &&
                activeRoles.includes("platform_super_admin") && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-amber-500/20 text-amber-300",
                    )}
                  >
                    {pendingCount}
                  </span>
                )}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-slate-800/80 p-4">
        {activeRoles.includes("platform_super_admin") && (
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Clear ALL demo colleges, students, academics, finance, HR, and library records to start fresh?",
                )
              ) {
                clearAllDemoData();
              }
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-900/60 bg-rose-950/50 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-900/60 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Demo Data
          </button>
        )}
        <button
          type="button"
          onClick={resetDemoState}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo Data
        </button>
        <p className="mt-3 text-center text-[11px] text-slate-500">
          {BRAND_CONFIG.companyName}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden w-68 shrink-0 lg:block">{navContent}</aside>
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
