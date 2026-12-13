"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
  LogOut,
  Menu,
  User,
} from "lucide-react";
import { BRAND_CONFIG, ROLE_LABELS } from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import { cn, formatShortDate } from "@/lib/utils/cn";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const router = useRouter();
  const {
    user,
    managedUsers,
    switchDemoUser,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
    platformSettings,
  } = useErp();
  const [notifOpen, setNotifOpen] = useState(false);

  const isSuperAdmin = (user.roles ?? [user.role]).includes("platform_super_admin");
  const visibleNotifications = notifications.filter(
    (n) =>
      isSuperAdmin ||
      !n.institutionId ||
      n.institutionId === user.institutionId,
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const handleSwitchPersona = (userId: string) => {
    const res = switchDemoUser(userId);
    if (res.ok) {
      router.push("/dashboard");
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3 shadow-xs backdrop-blur-md sm:gap-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-slate-900">
              {platformSettings.platformName}
            </span>
            {platformSettings.maintenanceMode && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Maintenance Mode
              </span>
            )}
          </div>
          <p className="hidden truncate text-xs text-slate-500 lg:block">
            {BRAND_CONFIG.tagline} • Session {platformSettings.defaultSessionLabel}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <div className="hidden items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 md:flex">
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
          <select
            aria-label="Switch active test role"
            value={user.id}
            onChange={(e) => handleSwitchPersona(e.target.value)}
            className="max-w-44 bg-transparent text-xs font-semibold text-indigo-900 outline-none focus-visible:outline-none"
          >
            {managedUsers.map((u) => (
              <option key={u.id} value={u.id} disabled={!u.isActive}>
                {u.fullName} — {u.roles.map((r) => ROLE_LABELS[r] ?? r).join("+")}
                {!u.isActive ? " (Inactive)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Toggle notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-xs font-semibold text-slate-900">
                  Platform Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-800"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {visibleNotifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    No notifications yet.
                  </p>
                ) : (
                  visibleNotifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className={cn(
                        "block w-full px-4 py-3 text-left transition hover:bg-slate-50",
                        !n.read && "bg-teal-50/40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900">
                          {n.title}
                        </p>
                        {!n.read && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {formatShortDate(n.createdAt)}
                      </p>
                    </button>
                  ))
                )}
              </div>
              {user.role !== "student" && (
                <div className="border-t border-slate-100 px-4 py-2.5 text-right">
                  <Link
                    href="/reports"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Open Reports & Alerts Center →
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        <Link
          href="/profile"
          className="hidden items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 transition hover:border-slate-300 hover:bg-slate-100 lg:flex"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-700 text-xs font-semibold text-white">
            <User className="h-3.5 w-3.5" />
          </div>
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-[11px] text-slate-500">
              {ROLE_LABELS[user.role] ?? user.role}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title="Sign out"
          aria-label="Sign out"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:w-auto sm:gap-1.5 sm:px-3"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
