"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  History,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { ROLE_LABELS } from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import { CreateUserModal } from "@/features/users/components/CreateUserModal";
import { EditUserRolesModal } from "@/features/users/components/EditUserRolesModal";
import { filterManagedUsers } from "@/features/users/service";
import type { ManagedUser } from "@/features/users/types";
import {
  getEffectiveRoles,
  hasModulePermission,
  ROLE_PERMISSION_MATRIX,
  type ErpModuleKey,
} from "@/lib/permissions/rbac";
import { cn, formatShortDate } from "@/lib/utils/cn";
import type { UserRole } from "@/types/erp";

const MODULE_LABELS: Array<{ key: ErpModuleKey; label: string }> = [
  { key: "platform_colleges", label: "Colleges & Platform" },
  { key: "users_roles", label: "Users & Role Assignment" },
  { key: "academics", label: "Academics & Study Schemes" },
  { key: "college_structure", label: "College Structure Setup" },
  { key: "admissions_students", label: "Admissions & Students" },
  { key: "examinations", label: "Exams & Marks Entry" },
  { key: "results_transcripts", label: "Results, DMC & Transcripts" },
  { key: "finance", label: "Finance & Fee Challans" },
  { key: "attendance", label: "Attendance Tracking" },
  { key: "hr_payroll", label: "HR, Leave & Payroll" },
  { key: "library", label: "Library Circulation" },
  { key: "audit_logs", label: "Audit Logs" },
  { key: "system_settings", label: "System Settings" },
];

export default function UsersPage() {
  const router = useRouter();
  const {
    user,
    institutions,
    managedUsers,
    loginHistory,
    toggleUserActive,
    deleteManagedUser,
    switchDemoUser,
  } = useErp();

  const [tab, setTab] = useState<"directory" | "matrix" | "history">("directory");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);

  const activeRoles = getEffectiveRoles(user);
  const isSuperAdmin = activeRoles.includes("platform_super_admin");
  const canManageUsers = hasModulePermission(user, "users_roles", "create");
  const canUpdateRoles = hasModulePermission(user, "users_roles", "update");

  // Enforce strict tenant isolation in UI directory:
  // Non-super-admin users see ONLY accounts belonging to their own college.
  const tenantScopedUsers = isSuperAdmin
    ? managedUsers
    : managedUsers.filter((u) => u.institutionId === user.institutionId);

  const filteredUsers = filterManagedUsers(tenantScopedUsers, {
    search,
    role: roleFilter,
  });

  const tenantScopedHistory = isSuperAdmin
    ? loginHistory
    : loginHistory.filter((h) => h.institutionId === user.institutionId);

  const handleTestAsUser = (targetId: string) => {
    const res = switchDemoUser(targetId);
    if (res.ok) {
      router.push("/dashboard");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Users & Role Management (RBAC)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isSuperAdmin
              ? `Platform-wide directory across ${institutions.length} colleges.`
              : `Tenant-isolated directory scoped to ${user.organization}.`}
          </p>
        </div>
        {canManageUsers && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Create User
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab("directory")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "directory"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <Users className="h-4 w-4" />
          User Directory ({tenantScopedUsers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("matrix")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "matrix"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <ShieldCheck className="h-4 w-4" />
          Effective Permissions Matrix
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "history"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <History className="h-4 w-4" />
          Login & Guard Log ({tenantScopedHistory.length})
        </button>
      </div>

      {tab === "directory" && (
        <>
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, role, or college..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-teal-600"
              />
            </div>

            <label className="block text-[10px] font-semibold text-slate-600">
              Role Filter
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as UserRole | "all")}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
              >
                <option value="all">All Roles</option>
                {Object.entries(ROLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Assigned Roles</th>
                    <th className="px-5 py-3.5">Tenant Scope</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((account) => (
                    <tr key={account.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {account.fullName}
                        </p>
                        <p className="text-xs text-slate-500">{account.email}</p>
                        <p className="text-[11px] text-slate-400">
                          {account.designation}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {account.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700"
                            >
                              {ROLE_LABELS[r] ?? r}
                            </span>
                          ))}
                        </div>
                        {account.departmentScope && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Dept: {account.departmentScope}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-700">
                        {account.institutionName}
                      </td>

                      <td className="px-5 py-4">
                        {account.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            <UserX className="h-3.5 w-3.5" />
                            Deactivated
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {account.isActive && account.id !== user.id && (
                            <button
                              type="button"
                              onClick={() => handleTestAsUser(account.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Test As User
                            </button>
                          )}
                          {canUpdateRoles && account.id !== user.id && (
                            <button
                              type="button"
                              onClick={() => setEditingUser(account)}
                              className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              Edit Roles
                            </button>
                          )}
                          {canManageUsers && account.id !== user.id && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleUserActive(account.id)}
                                className={cn(
                                  "rounded-lg px-2.5 py-1.5 text-xs font-semibold",
                                  account.isActive
                                    ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                                )}
                              >
                                {account.isActive ? "Deactivate" : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Delete user "${account.fullName}"?`,
                                    )
                                  ) {
                                    deleteManagedUser(account.id);
                                  }
                                }}
                                className="inline-flex items-center rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete User"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === "matrix" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Your Effective RBAC Permissions ({user.fullName})
            </h2>
            <p className="text-xs text-slate-500">
              Active roles:{" "}
              <span className="font-semibold text-teal-700">
                {activeRoles.map((r) => ROLE_LABELS[r] ?? r).join(" + ")}
              </span>{" "}
              (Multi-role users inherit the union of all assigned roles).
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODULE_LABELS.map((mod) => {
              const canRead = hasModulePermission(user, mod.key, "read");
              const grants = activeRoles
                .map((r) => ROLE_PERMISSION_MATRIX[r]?.[mod.key])
                .filter(Boolean);
              const actions = Array.from(
                new Set(grants.flatMap((g) => g?.actions ?? [])),
              );
              const scopes = Array.from(new Set(grants.map((g) => g?.scope)));

              return (
                <div
                  key={mod.key}
                  className={cn(
                    "rounded-xl border p-4",
                    canRead
                      ? "border-emerald-200 bg-emerald-50/30"
                      : "border-slate-200 bg-slate-50/70 opacity-70",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{mod.label}</p>
                    <KeyRound
                      className={cn(
                        "h-4 w-4",
                        canRead ? "text-emerald-600" : "text-slate-400",
                      )}
                    />
                  </div>
                  {canRead ? (
                    <div className="mt-2 space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-700">
                        Actions: {actions.join(", ").toUpperCase()}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Scope: {scopes.join(" / ")}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] font-medium text-slate-500">
                      No access for current role
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Outcome</th>
                <th className="px-5 py-3">Details</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenantScopedHistory.map((evt) => (
                <tr key={evt.id}>
                  <td className="px-5 py-3 text-xs font-semibold text-slate-900">
                    {evt.userName}
                    <p className="font-normal text-slate-500">{evt.email}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-700">
                    {ROLE_LABELS[evt.role] ?? evt.role}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        evt.outcome === "success"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700",
                      )}
                    >
                      {evt.outcome}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">{evt.details}</td>
                  <td className="px-5 py-3 text-xs text-slate-400">
                    {formatShortDate(evt.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <EditUserRolesModal
        key={editingUser?.id ?? "none"}
        targetUser={editingUser}
        onClose={() => setEditingUser(null)}
      />
    </div>
  );
}
