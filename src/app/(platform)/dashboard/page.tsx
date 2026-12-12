"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import {
  InstitutionStatusBadge,
  SubscriptionTierBadge,
} from "@/components/ui/StatusBadge";
import { ROLE_LABELS } from "@/config/navigation";
import { RegisterCollegeModal } from "@/features/institutions/components/RegisterCollegeModal";
import { computePlatformStats } from "@/features/institutions/service";
import { useErp } from "@/features/platform/erp-context";
import {
  getEffectiveRoles,
  hasModulePermission,
} from "@/lib/permissions/rbac";
import {
  formatCurrencyPkr,
  formatNumber,
  formatShortDate,
} from "@/lib/utils/cn";

export default function DashboardPage() {
  const { user, institutions, auditEvents, changeInstitutionStatus } = useErp();
  const [registerOpen, setRegisterOpen] = useState(false);

  const activeRoles = getEffectiveRoles(user);
  const isSuperAdmin = activeRoles.includes("platform_super_admin");

  const stats = computePlatformStats(institutions);
  const pendingInstitutions = institutions.filter((i) => i.status === "pending");
  const myInstitution = user.institutionId
    ? institutions.find((i) => i.id === user.institutionId)
    : null;

  if (!isSuperAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {myInstitution ? myInstitution.name : user.organization}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Role-scoped portal for{" "}
              <span className="font-semibold text-teal-700">
                {activeRoles.map((r) => ROLE_LABELS[r] ?? r).join(" + ")}
              </span>{" "}
              • Tenant ID:{" "}
              <span className="font-mono text-xs text-slate-700">
                {user.institutionId ?? "none"}
              </span>
            </p>
          </div>
          {hasModulePermission(user, "users_roles", "read") && (
            <Link
              href="/users"
              className="inline-flex items-center gap-2 self-start rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
            >
              Manage College Users
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="My College Students"
            value={formatNumber(myInstitution?.studentsCount ?? 0)}
            hint={`Active Session: ${myInstitution?.activeSession ?? "Fall 2026"}`}
            icon={<GraduationCap className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Departments & Faculty"
            value={`${myInstitution?.departmentsCount ?? 0} / ${myInstitution?.facultyCount ?? 0}`}
            hint="Strictly isolated to your assigned college"
            icon={<Users className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Tenant Isolation"
            value="Enforced"
            hint="Other colleges' data is hidden by RBAC & RLS"
            icon={<ShieldCheck className="h-5 w-5" />}
            accent="emerald"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Phase 3 Security Verification (Live Session)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Notice that while signed in as{" "}
            <span className="font-semibold text-slate-900">{user.fullName}</span>,
            platform-wide screens like <strong>Colleges Management</strong>,{" "}
            <strong>System Settings</strong>, and other colleges&apos; records are
            automatically hidden from the sidebar and blocked by the RBAC route guard.
            Try navigating directly to <code className="rounded bg-slate-100 px-1.5 py-0.5">/colleges</code> or{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5">/settings</code> to verify the 403 guard!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Super Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Central multi-college overview, onboarding queue, and real-time audit activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/colleges"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            Manage All Colleges
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Register College
          </button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Colleges"
          value={formatNumber(stats.totalColleges)}
          hint={`${stats.activeColleges} active • ${stats.pendingColleges} pending • ${stats.suspendedOrInactiveColleges} suspended/inactive`}
          icon={<Building2 className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Enrolled Students"
          value={formatNumber(stats.totalStudents)}
          hint={`Across ${stats.totalDepartments} academic departments`}
          icon={<GraduationCap className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Faculty & Staff"
          value={formatNumber(stats.totalFaculty)}
          hint="Combined teaching & academic staff across colleges"
          icon={<Users className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Monthly Fee Volume"
          value={formatCurrencyPkr(stats.totalMonthlyFeePkr)}
          hint="Aggregated monthly challan collection (PKR)"
          icon={<Banknote className="h-5 w-5" />}
          accent="amber"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                College Onboarding & Status Queue
              </h2>
              <p className="text-xs text-slate-500">
                Approve pending colleges or inspect active tenants in real time.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
              <Clock className="h-3.5 w-3.5" />
              {pendingInstitutions.length} Pending
            </span>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {institutions.slice(0, 5).map((inst) => (
              <div
                key={inst.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/colleges/${inst.id}`}
                      className="truncate text-sm font-semibold text-slate-900 hover:text-teal-700"
                    >
                      {inst.name}
                    </Link>
                    <InstitutionStatusBadge status={inst.status} />
                    <SubscriptionTierBadge tier={inst.subscriptionTier} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {inst.code} • {inst.city}, {inst.province} •{" "}
                    {formatNumber(inst.studentsCount)} students • Principal:{" "}
                    {inst.principalName}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {inst.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => changeInstitutionStatus(inst.id, "active")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  )}
                  <Link
                    href={`/colleges/${inst.id}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Inspect
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Recent Audit Trail
              </h2>
            </div>
            <span className="text-xs text-slate-400">Live updates</span>
          </div>

          <div className="mt-4 space-y-3.5">
            {auditEvents.slice(0, 6).map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {evt.action}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatShortDate(evt.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-teal-700">
                  {evt.targetName}
                </p>
                <p className="mt-1 text-xs text-slate-600">{evt.details}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <RegisterCollegeModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
      />
    </div>
  );
}
