"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { ROLE_LABELS } from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import {
  ROLE_PORTAL_META,
  buildCollegePortalData,
  resolveAuthorizedPortalRoles,
} from "@/features/portals/service";
import { cn, formatCurrencyPkr, formatNumber } from "@/lib/utils/cn";
import type { UserRole } from "@/types/erp";

export function RolePortalWorkspace() {
  const erp = useErp();
  const authorizedRoles = resolveAuthorizedPortalRoles(erp.user);
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    authorizedRoles[0] ?? erp.user.role,
  );

  const activePortalRole = authorizedRoles.includes(selectedRole)
    ? selectedRole
    : (authorizedRoles[0] ?? erp.user.role);

  const meta = ROLE_PORTAL_META[activePortalRole];

  const data = useMemo(
    () =>
      buildCollegePortalData({
        user: erp.user,
        institutions: erp.institutions,
        departments: erp.departments,
        programs: erp.programs,
        semesters: erp.semesters,
        students: erp.students,
        admissionApplications: erp.admissionApplications,
        courses: erp.courses,
        courseOfferings: erp.courseOfferings,
        courseAllocations: erp.courseAllocations,
        timetableSlots: erp.timetableSlots,
        examinations: erp.examinations,
        marks: erp.marks,
        results: erp.results,
        resultCorrections: erp.resultCorrections,
        feeVouchers: erp.feeVouchers,
        feePayments: erp.feePayments,
        employees: erp.employees,
        attendanceRecords: erp.attendanceRecords,
        leaveRequests: erp.leaveRequests,
        salaryRecords: erp.salaryRecords,
      }),
    [erp],
  );

  const ownBalancePkr = data.ownStudentVouchers.reduce(
    (sum, v) => sum + Math.max(v.netAmountPkr - v.paidAmountPkr, 0),
    0,
  );
  const latestCgpa = data.ownStudentResults[0]?.cumulativeCgpa;

  return (
    <div className="space-y-6">
      {/* Header + Multi-role Portal Switcher */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-teal-700">
            {data.institution?.name ?? erp.user.organization}
            {" · "}
            {data.institution?.activeSession ?? "Fall 2026"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 text-balance">
            {meta.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{meta.subtitle}</p>
        </div>

        {authorizedRoles.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
            {authorizedRoles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRole(r)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition",
                  activePortalRole === r
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {ROLE_LABELS[r] ?? r}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Role-Specific Live KPI Cards */}
      {activePortalRole === "student" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="My CGPA"
            value={latestCgpa !== undefined ? latestCgpa.toFixed(2) : "—"}
            hint={`${data.ownStudentResults.length} published course result(s)`}
            icon={<GraduationCap className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Attendance Courses"
            value={String(data.ownStudentAttendance.length)}
            hint={`${data.ownStudentAttendance.filter((a) => a.isShortage).length} shortage warning(s)`}
            icon={<CalendarCheck className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Fee Balance Due"
            value={formatCurrencyPkr(ownBalancePkr)}
            hint={`${data.ownStudentVouchers.length} challan(s) issued`}
            icon={<Banknote className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Enrollment"
            value={data.ownStudent?.rollNumber ?? "Active"}
            hint={data.ownStudent?.registrationNumber ?? "Tenant Scoped"}
            icon={<ShieldCheck className="h-5 w-5" />}
            accent="emerald"
          />
        </div>
      )}

      {activePortalRole === "teacher" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Allocated Offerings"
            value={String(data.assignedOfferings.length)}
            hint="Assigned courses in active session"
            icon={<BookOpen className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Weekly Slots"
            value={String(
              data.assignedOfferings.reduce((s, o) => s + o.slots.length, 0),
            )}
            hint="Scheduled timetable classes"
            icon={<CalendarCheck className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Shortage Students"
            value={String(data.shortageRows.length)}
            hint="Below institutional attendance bar"
            icon={<AlertTriangle className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Active Examinations"
            value={String(data.scopedExams.length)}
            hint="Open for marks entry & submission"
            icon={<ClipboardCheck className="h-5 w-5" />}
            accent="emerald"
          />
        </div>
      )}

      {(activePortalRole === "principal" ||
        activePortalRole === "college_admin") && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="College Students"
            value={formatNumber(data.institution?.studentsCount ?? data.scopedStudents.length)}
            hint={`${data.scopedDepartments.length} depts · ${data.scopedPrograms.length} programs`}
            icon={<GraduationCap className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Fee Collected"
            value={formatCurrencyPkr(data.collectedTotalPkr)}
            hint={`Outstanding: ${formatCurrencyPkr(data.outstandingTotalPkr)}`}
            icon={<Banknote className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Pending Leaves & Admissions"
            value={`${data.pendingLeaves.length} / ${data.pendingApplications.length}`}
            hint="Awaiting principal/officer review"
            icon={<Users className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Shortage Alerts"
            value={String(data.shortageRows.length)}
            hint={`Threshold: ${data.institution?.gradingPolicy.minAttendancePercentage ?? 75}%`}
            icon={<AlertTriangle className="h-5 w-5" />}
            accent="indigo"
          />
        </div>
      )}

      {activePortalRole === "accountant" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Fee Collected"
            value={formatCurrencyPkr(data.collectedTotalPkr)}
            hint="Across verified challans & receipts"
            icon={<Banknote className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Outstanding Dues"
            value={formatCurrencyPkr(data.outstandingTotalPkr)}
            hint={`${data.outstandingDuesCount} unpaid/partial challan(s)`}
            icon={<AlertTriangle className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Pending Payroll"
            value={String(data.pendingPayrollCount)}
            hint="Draft/approved salary slips"
            icon={<Users className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Challan Prefix"
            value={data.institution?.challanPrefix ?? "—"}
            hint="College-specific challan series"
            icon={<ShieldCheck className="h-5 w-5" />}
            accent="teal"
          />
        </div>
      )}

      {activePortalRole === "exam_controller" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Active Examinations"
            value={String(data.scopedExams.length)}
            hint="Scheduled & ongoing exams"
            icon={<ClipboardCheck className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Marks Awaiting Verification"
            value={String(data.submittedMarksCount)}
            hint="Submitted by teachers for review"
            icon={<AlertTriangle className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Correction Audit Entries"
            value={String(data.correctionsCount)}
            hint="Immutable result correction trail"
            icon={<ShieldCheck className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Shortage Cases"
            value={String(data.shortageRows.length)}
            hint="Review before admit card/exam sit"
            icon={<Users className="h-5 w-5" />}
            accent="emerald"
          />
        </div>
      )}

      {activePortalRole === "admission_officer" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Pending Applications"
            value={String(data.pendingApplications.length)}
            hint="Submitted or under review"
            icon={<Users className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Enrolled Students"
            value={String(data.scopedStudents.length)}
            hint={`${data.scopedStudents.filter((s) => s.isTransferStudent).length} transfer student(s)`}
            icon={<GraduationCap className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Active Programs"
            value={String(data.scopedPrograms.length)}
            hint="BS / ADP intakes open"
            icon={<BookOpen className="h-5 w-5" />}
            accent="indigo"
          />
        </div>
      )}

      {activePortalRole === "hod" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Active Course Offerings"
            value={String(data.assignedOfferings.length)}
            hint="Allocated in current semester"
            icon={<BookOpen className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Submitted Marks Queue"
            value={String(data.submittedMarksCount)}
            hint="Awaiting HOD verification"
            icon={<ClipboardCheck className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Attendance Shortages"
            value={String(data.shortageRows.length)}
            hint="Students below minimum threshold"
            icon={<AlertTriangle className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Pending Leaves"
            value={String(data.pendingLeaves.length)}
            hint="Staff/faculty leave requests"
            icon={<Users className="h-5 w-5" />}
            accent="emerald"
          />
        </div>
      )}

      {activePortalRole === "librarian" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Eligible Student Members"
            value={String(data.scopedStudents.filter((s) => s.status === "active").length)}
            hint="Active enrolled students"
            icon={<GraduationCap className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Staff & Faculty Members"
            value={String(data.scopedEmployees.length)}
            hint="Registered college employees"
            icon={<Users className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Tenant Isolation"
            value="Enforced"
            hint="College-scoped library access"
            icon={<ShieldCheck className="h-5 w-5" />}
            accent="emerald"
          />
        </div>
      )}

      {/* Quick Authorized Actions Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">
            Authorized Workspace Shortcuts
          </h2>
          <p className="text-xs text-slate-500">
            Direct routes scoped to your active role ({ROLE_LABELS[activePortalRole] ?? activePortalRole}) and college
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {meta.links.map((link) => (
            <Link
              key={link.href + link.label}
              href={link.href}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-teal-500/40 hover:bg-teal-50/40"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 group-hover:text-teal-700">
                  {link.label}
                </p>
                <p className="mt-1 text-xs text-slate-500">{link.description}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                Open Module
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Role-Specific Live Detail Panels */}
      {activePortalRole === "teacher" && data.assignedOfferings.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            My Teaching Schedule & Course Offerings
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.assignedOfferings.map(({ offering, course, slots }) => (
              <div
                key={offering.id}
                className="rounded-xl border border-slate-200 p-4 text-xs"
              >
                <p className="font-semibold text-slate-900">
                  {course?.courseCode ?? "Course"} — {course?.title ?? offering.id}
                </p>
                <p className="mt-1 text-slate-500">
                  Status: <span className="capitalize font-medium">{offering.status}</span> · Max Marks:{" "}
                  <span className="font-mono tabular-nums">{offering.maxMarks}</span>
                </p>
                {slots.length > 0 && (
                  <p className="mt-2 font-mono text-[11px] text-teal-700">
                    {slots
                      .map((s) => {
                        const dayNames = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                        return `${dayNames[s.dayOfWeek] ?? s.dayOfWeek} ${s.startTime}-${s.endTime} (${s.roomLabel})`;
                      })
                      .join(" · ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {activePortalRole === "student" && data.ownStudent && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            My Academic & Financial Summary
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 text-xs">
              <p className="font-semibold text-slate-900">Recent Fee Challans</p>
              {data.ownStudentVouchers.length === 0 ? (
                <p className="mt-2 text-slate-500">No challans issued yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {data.ownStudentVouchers.slice(0, 4).map((v) => (
                    <div key={v.id} className="flex justify-between">
                      <span className="font-mono text-slate-700">{v.voucherNo}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatCurrencyPkr(v.netAmountPkr)} ({v.status})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 p-4 text-xs">
              <p className="font-semibold text-slate-900">Attendance Status</p>
              {data.ownStudentAttendance.length === 0 ? (
                <p className="mt-2 text-slate-500">No attendance recorded yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {data.ownStudentAttendance.map((att) => (
                    <div key={att.courseOfferingId ?? att.courseLabel} className="flex justify-between">
                      <span className="text-slate-700">{att.courseLabel}</span>
                      <span
                        className={cn(
                          "font-mono font-semibold tabular-nums",
                          att.isShortage ? "text-rose-700" : "text-emerald-700",
                        )}
                      >
                        {att.attendancePercentage.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
