"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  PauseCircle,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  InstitutionStatusBadge,
  SubscriptionTierBadge,
} from "@/components/ui/StatusBadge";
import { RegisterCollegeModal } from "@/features/institutions/components/RegisterCollegeModal";
import { filterInstitutions } from "@/features/institutions/service";
import { useErp } from "@/features/platform/erp-context";
import { formatCurrencyPkr, formatNumber } from "@/lib/utils/cn";
import type { DegreeLevel, InstitutionStatus } from "@/types/erp";

export default function CollegesPage() {
  const {
    institutions,
    changeInstitutionStatus,
    deleteInstitution,
    clearAllDemoData,
  } = useErp();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<InstitutionStatus | "all">("all");
  const [programFilter, setProgramFilter] = useState<DegreeLevel | "all">("all");
  const [registerOpen, setRegisterOpen] = useState(false);

  const filtered = useMemo(
    () =>
      filterInstitutions(institutions, {
        search,
        status: statusFilter,
        program: programFilter,
      }),
    [institutions, search, statusFilter, programFilter],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Colleges Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Register, approve, suspend, and configure independent tenant colleges.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {institutions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Delete ALL demo colleges and all sample data to start fresh?",
                  )
                ) {
                  clearAllDemoData();
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              Clear All Demo Data
            </button>
          )}
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Register New College
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by college name, code, city, principal, or affiliation..."
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <label className="block text-[10px] font-semibold text-slate-600">
            College Status
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as InstitutionStatus | "all")
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending Approval</option>
              <option value="suspended">Suspended</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>

          <label className="block text-[10px] font-semibold text-slate-600">
            Program Type
            <select
              value={programFilter}
              onChange={(e) =>
                setProgramFilter(e.target.value as DegreeLevel | "all")
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="all">All Programs</option>
              <option value="INTERMEDIATE">Intermediate / HSSC</option>
              <option value="BS">BS (4-Year)</option>
              <option value="ADP">ADP (2-Year)</option>
              <option value="MS">MS / Postgraduate</option>
              <option value="OTHER">Other Programs</option>
            </select>
          </label>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5">College</th>
                <th className="px-5 py-3.5">Affiliation & Programs</th>
                <th className="px-5 py-3.5">Campus Stats</th>
                <th className="px-5 py-3.5">Status & Plan</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Building2 className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      No matching colleges found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing your search query or register a new college.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((inst) => (
                  <tr key={inst.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <Link
                        href={`/colleges/${inst.id}`}
                        className="font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {inst.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {inst.code} • {inst.city}, {inst.province}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Principal: {inst.principalName}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-xs font-medium text-slate-800">
                        {inst.affiliation}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {inst.supportedPrograms.map((deg) => (
                          <span
                            key={deg}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                          >
                            {deg}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-xs text-slate-600">
                      <p>
                        <span className="font-semibold text-slate-900">
                          {formatNumber(inst.studentsCount)}
                        </span>{" "}
                        students
                      </p>
                      <p className="mt-0.5">
                        {inst.departmentsCount} depts • {inst.facultyCount} faculty
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        Fee: {formatCurrencyPkr(inst.monthlyFeeCollectedPkr)}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <InstitutionStatusBadge status={inst.status} />
                        <SubscriptionTierBadge tier={inst.subscriptionTier} />
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {inst.status !== "active" && (
                          <button
                            type="button"
                            onClick={() =>
                              changeInstitutionStatus(inst.id, "active")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {inst.status === "pending" ? "Approve" : "Activate"}
                          </button>
                        )}
                        {inst.status === "active" && (
                          <button
                            type="button"
                            onClick={() =>
                              changeInstitutionStatus(inst.id, "suspended")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <PauseCircle className="h-3.5 w-3.5" />
                            Suspend
                          </button>
                        )}
                        <Link
                          href={`/colleges/${inst.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Profile
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete "${inst.name}" and all its records?`,
                              )
                            ) {
                              deleteInstitution(inst.id);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          title="Delete College"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <RegisterCollegeModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
      />
    </div>
  );
}
