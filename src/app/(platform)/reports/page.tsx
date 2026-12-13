"use client";

import { useState } from "react";
import {
  Bell,
  BookOpen,
  CheckCheck,
  GraduationCap,
  Printer,
  Send,
  Users,
  Wallet,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import { buildStudentAttendanceSummaries } from "@/features/attendance-hr/service";
import { buildOutstandingDuesReport } from "@/features/finance/service";
import { buildLibrarySummary } from "@/features/library/service";
import { useErp } from "@/features/platform/erp-context";
import {
  buildAcademicPassSummary,
  buildAdmissionsStrengthReport,
  buildFinanceCollectionSummary,
  buildTeacherWorkloadReport,
} from "@/features/reports/service";
import { getEffectiveRoles } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import {
  cn,
  formatCurrencyPkr,
  formatNumber,
  formatShortDate,
} from "@/lib/utils/cn";
import type { PlatformNotification } from "@/types/erp";

type ReportTab =
  | "strength"
  | "finance"
  | "academics"
  | "attendance_library"
  | "notifications";

export default function ReportsPage() {
  const {
    user,
    institutions,
    departments,
    programs,
    students,
    admissionApplications,
    courses,
    courseOfferings,
    courseAllocations,
    timetableSlots,
    managedUsers,
    employees,
    results,
    feeVouchers,
    feePayments,
    attendanceRecords,
    libraryBooks,
    bookIssues,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    publishNotification,
  } = useErp();

  const activeRoles = getEffectiveRoles(user);
  const isSuperAdmin = activeRoles.includes("platform_super_admin");
  const activeInstitutions = institutions.filter((i) => i.status === "active");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? activeInstitutions[0]?.id ?? "",
  );
  const effectiveInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? activeInstitutions[0]?.id ?? "");
  const institution =
    institutions.find((i) => i.id === effectiveInstitutionId) ?? null;

  const [tab, setTab] = useState<ReportTab>("strength");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifCategory, setNotifCategory] =
    useState<PlatformNotification["category"]>("academic");
  const [notifFilter, setNotifFilter] = useState<"all" | "unread">("all");
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayIso = "2026-12-12";

  const strengthReport = buildAdmissionsStrengthReport({
    institutionId: effectiveInstitutionId,
    applications: admissionApplications,
    students,
    programs,
    departments,
  });

  const workloadRows = buildTeacherWorkloadReport({
    institutionId: effectiveInstitutionId,
    allocations: courseAllocations,
    offerings: courseOfferings,
    courses,
    timetableSlots,
    users: managedUsers,
    employees,
  });

  const academicSummary = buildAcademicPassSummary({
    institutionId: effectiveInstitutionId,
    results,
  });

  const financeSummary = buildFinanceCollectionSummary({
    institutionId: effectiveInstitutionId,
    vouchers: feeVouchers,
    payments: feePayments,
  });

  const outstandingRows = buildOutstandingDuesReport({
    institutionId: effectiveInstitutionId,
    vouchers: feeVouchers,
    students,
    programs,
    asOfDate: todayIso,
  });

  const shortageRows = institution
    ? buildStudentAttendanceSummaries({
        institution,
        records: attendanceRecords,
        students,
        programs,
        offerings: courseOfferings,
        courses,
      }).filter((s) => s.isShortage)
    : [];

  const librarySummary = buildLibrarySummary({
    institutionId: effectiveInstitutionId,
    books: libraryBooks,
    issues: bookIssues,
    asOfDate: todayIso,
  });

  const scopedNotifications = notifications
    .filter(
      (n) =>
        isSuperAdmin ||
        !n.institutionId ||
        n.institutionId === effectiveInstitutionId,
    )
    .filter((n) => (notifFilter === "unread" ? !n.read : true));

  const handlePublishNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    publishNotification({
      institutionId: effectiveInstitutionId || null,
      title: notifTitle,
      message: notifMessage,
      category: notifCategory,
    });
    setNotifTitle("");
    setNotifMessage("");
    setFeedback("Campus notification published.");
  };

  return (
    <div className="space-y-6">
      {/* Print Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4">
        <h1 className="text-xl font-bold text-slate-900">
          {institution?.name ?? "Quick Campus ERP"}
        </h1>
        <p className="text-xs text-slate-600">
          Official Institutional Report · {institution?.city}, {institution?.province} · Generated {todayIso}
        </p>
      </div>

      {/* Screen Header */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Institutional Reports & Campus Alerts
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {institution?.name ?? user.organization} · Printable A4 Reports & Notification Center
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select
              aria-label="Select college for reports"
              value={effectiveInstitutionId}
              onChange={(e) => setSelectedInstitutionId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              {activeInstitutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() =>
              void openPrintablePdf(
                `${institution?.name ?? "College"} - Institutional Report`,
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Preview / Save PDF
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <section className="no-print grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Enrolled Strength"
          value={formatNumber(strengthReport.totalStudents)}
          hint={`${strengthReport.activeStudents} active · ${strengthReport.transferStudents} transfer`}
          icon={<Users className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Fee Collection"
          value={formatCurrencyPkr(financeSummary.totalCollectedPkr)}
          hint={`Pending: ${formatCurrencyPkr(financeSummary.totalPendingPkr)}`}
          icon={<Wallet className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Academic Pass Rate"
          value={`${academicSummary.passRatePercentage.toFixed(1)}%`}
          hint={`${academicSummary.totalCompiled} compiled results`}
          icon={<GraduationCap className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Alerts & Shortages"
          value={`${shortageRows.length} / ${librarySummary.overdueIssuesCount}`}
          hint="Attendance shortages / library overdues"
          icon={<Bell className="h-5 w-5" />}
          accent="amber"
        />
      </section>

      {/* Report Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 w-fit">
        {(
          [
            ["strength", "Admissions & Strength"],
            ["finance", "Finance & Defaulters"],
            ["academics", "Academics & Workload"],
            ["attendance_library", "Attendance & Library"],
            ["notifications", "Notifications Center"],
          ] as Array<[ReportTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition",
              tab === key
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Admissions & Student Strength */}
      {tab === "strength" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Applications Received</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {strengthReport.totalApplications}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Pending Review</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
                {strengthReport.pendingApplications}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Male / Female Ratio</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {strengthReport.maleCount} / {strengthReport.femaleCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Transfer Intake</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-indigo-700">
                {strengthReport.transferStudents}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Program-Wise Student Strength Report
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Program Code</th>
                  <th className="py-2.5 pr-4 font-semibold">Program Title</th>
                  <th className="py-2.5 pr-4 font-semibold">Department</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Active</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Transfer</th>
                  <th className="py-2.5 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {strengthReport.byProgram.map((row) => (
                  <tr key={row.programId}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                      {row.programCode}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-800">{row.programTitle}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{row.departmentName}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {row.activeCount}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {row.transferCount}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                      {row.totalStudents}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Finance & Defaulters */}
      {tab === "finance" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Total Net Billed</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatCurrencyPkr(financeSummary.totalBilledPkr)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Concessions Granted</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-indigo-700">
                {formatCurrencyPkr(financeSummary.totalConcessionsPkr)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Total Collected</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-700">
                {formatCurrencyPkr(financeSummary.totalCollectedPkr)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Outstanding Dues</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-rose-700">
                {formatCurrencyPkr(financeSummary.totalPendingPkr)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Fee Defaulters & Pending Challans ({outstandingRows.length})
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Voucher No</th>
                  <th className="py-2.5 pr-4 font-semibold">Student</th>
                  <th className="py-2.5 pr-4 font-semibold">Due Date</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Net Fee</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Paid</th>
                  <th className="py-2.5 font-semibold text-right">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outstandingRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No unpaid challans found for this college.
                    </td>
                  </tr>
                ) : (
                  outstandingRows.map((row) => (
                    <tr key={row.voucherId}>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                        {row.voucherNo}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="font-medium text-slate-900">{row.studentName}</span>{" "}
                        <span className="font-mono text-slate-500">
                          ({row.rollNumber})
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">
                        {row.dueDate}{" "}
                        {row.isOverdue && (
                          <span className="font-sans font-semibold text-rose-700">
                            · Overdue
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                        {formatCurrencyPkr(row.netAmountPkr)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                        {formatCurrencyPkr(row.paidAmountPkr)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-rose-700">
                        {formatCurrencyPkr(row.balanceDuePkr)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Academics & Teacher Workload */}
      {tab === "academics" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Compiled Course Results</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {academicSummary.totalCompiled}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Published / Locked</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-teal-700">
                {academicSummary.publishedOrLocked}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Pass / Fail Count</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {academicSummary.passCount} / {academicSummary.failCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-slate-500">Average Score</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-indigo-700">
                {academicSummary.averagePercentage.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Faculty Teaching Workload Report ({workloadRows.length})
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Faculty Member</th>
                  <th className="py-2.5 pr-4 font-semibold">Allocated Courses</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Courses</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Credit Hours</th>
                  <th className="py-2.5 font-semibold text-right">Weekly Slots</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workloadRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No course allocations recorded yet.
                    </td>
                  </tr>
                ) : (
                  workloadRows.map((row) => (
                    <tr key={row.teacherUserId}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{row.teacherName}</p>
                        <p className="text-slate-500">{row.designation}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {row.courseLabels.join(" · ") || "—"}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">
                        {row.coursesCount}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums text-teal-700">
                        {row.totalCreditHours}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums">
                        {row.weeklySlotsCount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 4: Attendance & Library Summary */}
      {tab === "attendance_library" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Attendance Shortage Report (Threshold:{" "}
              {institution?.gradingPolicy.minAttendancePercentage ?? 75}%)
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Roll No</th>
                    <th className="py-2.5 pr-4 font-semibold">Student</th>
                    <th className="py-2.5 pr-4 font-semibold">Course</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Attended / Total</th>
                    <th className="py-2.5 font-semibold text-right">Percentage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shortageRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        All students meet the institutional attendance threshold.
                      </td>
                    </tr>
                  ) : (
                    shortageRows.map((row) => (
                      <tr key={`${row.studentId}-${row.courseOfferingId}`}>
                        <td className="py-2.5 pr-4 font-mono font-semibold">
                          {row.rollNumber}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-900">{row.fullName}</td>
                        <td className="py-2.5 pr-4 text-slate-700">{row.courseLabel}</td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                          {row.presentCount + row.lateCount} / {row.totalClasses}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-rose-700">
                          {row.attendancePercentage.toFixed(1)}% (Shortage)
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-teal-600" />
              Library Circulation & Overdue Summary
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-4 text-xs">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-slate-500">Catalog Titles / Copies</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {librarySummary.totalTitles} / {librarySummary.totalCopies}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-slate-500">Available Copies</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700">
                  {librarySummary.availableCopies}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-slate-500">Active / Overdue Issues</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-700">
                  {librarySummary.activeIssuesCount} / {librarySummary.overdueIssuesCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-slate-500">Unpaid Overdue Fines</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-700">
                  {formatCurrencyPkr(librarySummary.unpaidFinesPkr)}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tab 5: Campus Notifications Center */}
      {tab === "notifications" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <FormDisclosure
            title="Publish Campus Announcement"
            className="no-print lg:col-span-1"
          >
          <form
            onSubmit={handlePublishNotification}
            className="no-print rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              Publish Campus Announcement
            </h2>
            {feedback && (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {feedback}
              </p>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Category
              </label>
              <select
                value={notifCategory}
                onChange={(e) =>
                  setNotifCategory(
                    e.target.value as PlatformNotification["category"],
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="academic">Academic Notice</option>
                <option value="finance">Fee & Finance Notice</option>
                <option value="library">Library Alert</option>
                <option value="system">System Announcement</option>
                <option value="approval">Administrative Approval</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Headline *
              </label>
              <input
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Final Exam Date Sheet Published"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Message *
              </label>
              <textarea
                rows={3}
                value={notifMessage}
                onChange={(e) => setNotifMessage(e.target.value)}
                placeholder="Students with >=75% attendance may collect admit cards from Examination Branch."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Send className="h-3.5 w-3.5" />
              Send Notification
            </button>
          </form>
          </FormDisclosure>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Notifications Feed ({scopedNotifications.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Tenant-scoped platform and college alerts
                </p>
              </div>
              <div className="no-print flex items-center gap-2">
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setNotifFilter("all")}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-semibold",
                      notifFilter === "all" ? "bg-white text-slate-900" : "text-slate-600",
                    )}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifFilter("unread")}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-semibold",
                      notifFilter === "unread" ? "bg-white text-slate-900" : "text-slate-600",
                    )}
                  >
                    Unread
                  </button>
                </div>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-slate-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark All Read
                </button>
              </div>
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              {scopedNotifications.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No notifications matching filter.
                </p>
              ) : (
                scopedNotifications.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "flex items-start justify-between gap-4 py-3.5",
                      !n.read && "bg-teal-50/30 px-3 rounded-xl",
                    )}
                  >
                    <div>
                      <p className="text-xs text-slate-500 capitalize">
                        {n.category} · {formatShortDate(n.createdAt)} ·{" "}
                        {n.read ? "Read" : "Unread"}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="no-print shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
