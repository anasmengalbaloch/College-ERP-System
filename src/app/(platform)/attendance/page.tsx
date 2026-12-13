"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Lock,
  Printer,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { buildStudentAttendanceSummaries } from "@/features/attendance-hr/service";
import type { AttendanceStatus } from "@/features/attendance-hr/types";
import { useErp } from "@/features/platform/erp-context";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import { cn } from "@/lib/utils/cn";

type AttendanceTab = "student_register" | "shortage" | "staff_attendance";

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  late: "bg-amber-50 text-amber-700 border-amber-200",
  leave: "bg-sky-50 text-sky-700 border-sky-200",
  absent: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function AttendancePage() {
  const {
    user,
    institutions,
    programs,
    courses,
    courseOfferings,
    courseAllocations,
    students,
    employees,
    attendanceRecords,
    markStudentAttendance,
    setAttendanceSessionLock,
    deleteAttendanceRecord,
    markEmployeeAttendance,
  } = useErp();

  const roles = getEffectiveRoles(user);
  const isSuperAdmin = roles.includes("platform_super_admin");
  const isStudentOnly =
    roles.includes("student") &&
    !roles.some((r) =>
      [
        "platform_super_admin",
        "college_admin",
        "principal",
        "hod",
        "teacher",
        "exam_controller",
      ].includes(r),
    );
  const isTeacherOnly =
    roles.includes("teacher") &&
    !roles.some((r) =>
      ["platform_super_admin", "college_admin", "principal", "hod"].includes(r),
    );

  const canMarkAttendance = hasModulePermission(user, "attendance", "create");
  const canLockAttendance = hasModulePermission(user, "attendance", "update");
  const canDeleteAttendance = hasModulePermission(user, "attendance", "delete");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "inst-qgc-01",
  );
  const activeInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? selectedInstitutionId);

  const activeInstitution =
    institutions.find((i) => i.id === activeInstitutionId) ?? institutions[0];

  const [tab, setTab] = useState<AttendanceTab>(
    isStudentOnly ? "shortage" : "student_register",
  );
  const [selectedDate, setSelectedDate] = useState("2026-12-12");
  const [selectedOfferingId, setSelectedOfferingId] = useState("");
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, AttendanceStatus>
  >({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const scopedOfferings = useMemo(() => {
    const all = courseOfferings.filter(
      (o) => o.institutionId === activeInstitutionId,
    );
    if (!isTeacherOnly) return all;
    const allocatedIds = new Set(
      courseAllocations
        .filter((a) => a.teacherUserId === user.id)
        .map((a) => a.courseOfferingId),
    );
    return allocatedIds.size > 0
      ? all.filter((o) => allocatedIds.has(o.id))
      : all;
  }, [courseOfferings, activeInstitutionId, isTeacherOnly, courseAllocations, user.id]);

  const effectiveOfferingId = scopedOfferings.some(
    (o) => o.id === selectedOfferingId,
  )
    ? selectedOfferingId
    : (scopedOfferings[0]?.id ?? "");

  const scopedStudents = students.filter(
    (s) => s.institutionId === activeInstitutionId && s.status === "active",
  );

  const ownStudent = useMemo(() => {
    if (!isStudentOnly) return null;
    return (
      scopedStudents.find(
        (s) => s.email.toLowerCase() === user.email.toLowerCase(),
      ) ??
      scopedStudents[0] ??
      null
    );
  }, [isStudentOnly, scopedStudents, user.email]);

  const scopedEmployees = employees.filter(
    (e) => e.institutionId === activeInstitutionId && e.status === "active",
  );

  const sessionRecords = attendanceRecords.filter(
    (r) =>
      r.institutionId === activeInstitutionId &&
      r.subjectType === "student" &&
      r.attendanceDate === selectedDate &&
      r.courseOfferingId === effectiveOfferingId,
  );
  const isSessionLocked =
    sessionRecords.length > 0 && sessionRecords.some((r) => r.isLocked);

  const summaries = useMemo(() => {
    if (!activeInstitution) return [];
    const all = buildStudentAttendanceSummaries({
      institution: activeInstitution,
      records: attendanceRecords,
      students,
      programs,
      offerings: courseOfferings,
      courses,
    });
    return ownStudent
      ? all.filter((row) => row.studentId === ownStudent.id)
      : all;
  }, [
    activeInstitution,
    attendanceRecords,
    students,
    programs,
    courseOfferings,
    courses,
    ownStudent,
  ]);

  const shortageCount = summaries.filter((s) => s.isShortage).length;
  const thresholdPct =
    activeInstitution?.gradingPolicy.minAttendancePercentage ?? 75;

  const getStudentStatusForDate = (studentId: string): AttendanceStatus => {
    const draftKey = `${selectedDate}::${effectiveOfferingId}::${studentId}`;
    if (draftStatuses[draftKey]) return draftStatuses[draftKey];
    const saved = sessionRecords.find((r) => r.studentId === studentId);
    return saved?.status ?? "present";
  };

  const handleSaveRegister = () => {
    setFeedback(null);
    if (!effectiveOfferingId) {
      setFeedback({ type: "error", text: "Select a course offering first." });
      return;
    }
    try {
      markStudentAttendance({
        institutionId: activeInstitutionId,
        attendanceDate: selectedDate,
        courseOfferingId: effectiveOfferingId,
        entries: scopedStudents.map((st) => ({
          studentId: st.id,
          status: getStudentStatusForDate(st.id),
        })),
      });
      setFeedback({
        type: "success",
        text: `Saved attendance register for ${selectedDate} (${scopedStudents.length} students).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to save attendance.",
      });
    }
  };

  const handleToggleLock = () => {
    if (!effectiveOfferingId) return;
    setFeedback(null);
    try {
      setAttendanceSessionLock({
        institutionId: activeInstitutionId,
        attendanceDate: selectedDate,
        courseOfferingId: effectiveOfferingId,
        locked: !isSessionLocked,
      });
      setFeedback({
        type: "success",
        text: !isSessionLocked
          ? `Locked attendance for ${selectedDate}.`
          : `Unlocked attendance for ${selectedDate}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update attendance lock.",
      });
    }
  };

  const handleDeleteAttendance = (recordId: string, label: string) => {
    if (!window.confirm(`Delete attendance record for ${label}?`)) return;
    setFeedback(null);
    try {
      deleteAttendanceRecord(recordId);
      setFeedback({
        type: "success",
        text: `Deleted attendance record for ${label}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to delete attendance.",
      });
    }
  };

  const handleMarkStaff = (employeeId: string, status: AttendanceStatus) => {
    setFeedback(null);
    try {
      markEmployeeAttendance({
        institutionId: activeInstitutionId,
        attendanceDate: selectedDate,
        employeeId,
        status,
      });
      setFeedback({
        type: "success",
        text: `Updated staff attendance (${status}) for ${selectedDate}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update staff attendance.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Attendance & Eligibility Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeInstitution?.name ?? "College"} · Exam Eligibility Threshold:{" "}
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {thresholdPct}%
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSuperAdmin && (
            <select
              aria-label="Select college for attendance"
              value={activeInstitutionId}
              onChange={(e) => setSelectedInstitutionId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.code} — {inst.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void openPrintablePdf("Attendance Register")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Preview / Save PDF
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tracked Course Enrollments</span>
            <CalendarCheck className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summaries.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Subject-wise student attendance rollups
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Attendance Shortage Alerts</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {shortageCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Below {thresholdPct}% institutional eligibility bar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Staff & Faculty</span>
            <Users className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {scopedEmployees.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Daily campus attendance register
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            "no-print flex items-center gap-2 rounded-xl border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800",
          )}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5">
        {!isStudentOnly && (
          <button
            type="button"
            onClick={() => setTab("student_register")}
            className={cn(
              "rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
              tab === "student_register"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            Subject Attendance Register
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab("shortage")}
          className={cn(
            "rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "shortage"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          {isStudentOnly ? "My Attendance & Eligibility" : "Shortage & Percentage Report"}
        </button>
        {!isStudentOnly && (
          <button
            type="button"
            onClick={() => setTab("staff_attendance")}
            className={cn(
              "rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
              tab === "staff_attendance"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            Staff & Faculty Attendance
          </button>
        )}
      </div>

      {/* TAB 1: STUDENT REGISTER */}
      {tab === "student_register" && !isStudentOnly && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="no-print flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Course Offering
                </label>
                <select
                  value={effectiveOfferingId}
                  onChange={(e) => setSelectedOfferingId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                >
                  {scopedOfferings.map((off) => {
                    const crs = courses.find((c) => c.id === off.courseId);
                    return (
                      <option key={off.id} value={off.id}>
                        {crs?.courseCode ?? "Course"} — {crs?.title ?? off.id}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Lecture Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canLockAttendance && sessionRecords.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleLock}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                >
                  {isSessionLocked ? (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      Unlock Sheet
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Lock Sheet
                    </>
                  )}
                </button>
              )}

              {canMarkAttendance && (
                <button
                  type="button"
                  disabled={isSessionLocked}
                  onClick={handleSaveRegister}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isSessionLocked ? "Locked" : "Save Attendance"}
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Roll #</th>
                  <th className="px-4 py-2.5 font-semibold">Student Name</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Mark Attendance</th>
                  {canDeleteAttendance && (
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedStudents.map((st) => {
                  const savedRecord = sessionRecords.find(
                    (record) => record.studentId === st.id,
                  );
                  const status = getStudentStatusForDate(st.id);
                  const draftKey = `${selectedDate}::${effectiveOfferingId}::${st.id}`;
                  return (
                    <tr key={st.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                        {st.rollNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {st.fullName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize",
                            STATUS_STYLE[status],
                          )}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            ["present", "absent", "late", "leave"] as const
                          ).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={!canMarkAttendance || isSessionLocked}
                              onClick={() =>
                                setDraftStatuses((prev) => ({
                                  ...prev,
                                  [draftKey]: opt,
                                }))
                              }
                              className={cn(
                                "rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize transition",
                                status === opt
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                              )}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </td>
                      {canDeleteAttendance && (
                        <td className="px-4 py-3 text-right">
                          {savedRecord ? (
                            <button
                              type="button"
                              disabled={savedRecord.isLocked}
                              onClick={() =>
                                handleDeleteAttendance(
                                  savedRecord.id,
                                  `${st.fullName} on ${selectedDate}`,
                                )
                              }
                              className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                              title={
                                savedRecord.isLocked
                                  ? "Unlock the attendance sheet before deleting"
                                  : "Delete attendance record"
                              }
                              aria-label={`Delete attendance for ${st.fullName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SHORTAGE & PERCENTAGE REPORT */}
      {tab === "shortage" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-base font-bold text-slate-900">
              Attendance Percentage & Shortage Report
            </h2>
            <p className="text-xs text-slate-500">
              Minimum required threshold: {thresholdPct}% (configurable in College Settings)
            </p>
          </div>

          {summaries.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No attendance records recorded yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-4 py-2.5 font-semibold">Course</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Classes</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Present</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Late</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Absent</th>
                    <th className="px-4 py-2.5 text-right font-semibold">%</th>
                    <th className="px-4 py-2.5 font-semibold">Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summaries.map((row) => (
                    <tr key={`${row.studentId}-${row.courseOfferingId}`}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{row.fullName}</p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {row.rollNumber} · {row.programCode}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{row.courseLabel}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {row.totalClasses}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                        {row.presentCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-700 tabular-nums">
                        {row.lateCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-rose-700 tabular-nums">
                        {row.absentCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {row.attendancePercentage.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                            row.isShortage
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700",
                          )}
                        >
                          {row.isShortage
                            ? `Shortage (<${row.thresholdPercentage}%)`
                            : "Eligible"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STAFF & FACULTY ATTENDANCE */}
      {tab === "staff_attendance" && !isStudentOnly && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Faculty & Staff Daily Attendance
              </h2>
              <p className="text-xs text-slate-500">
                Daily attendance tracking for {selectedDate}
              </p>
            </div>
            <label className="text-[11px] font-medium text-slate-700">
              Attendance Date
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="mt-1 block rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-800"
              />
            </label>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Emp Code</th>
                  <th className="px-4 py-2.5 font-semibold">Name & Designation</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Mark Daily Status</th>
                  {canDeleteAttendance && (
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedEmployees.map((emp) => {
                  const rec = attendanceRecords.find(
                    (r) =>
                      r.institutionId === activeInstitutionId &&
                      r.subjectType === "employee" &&
                      r.attendanceDate === selectedDate &&
                      r.employeeId === emp.id,
                  );
                  const currentStatus = rec?.status;
                  return (
                    <tr key={emp.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                        {emp.employeeCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{emp.fullName}</p>
                        <p className="text-[11px] text-slate-500">{emp.designation}</p>
                      </td>
                      <td className="px-4 py-3">
                        {currentStatus ? (
                          <span
                            className={cn(
                              "inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize",
                              STATUS_STYLE[currentStatus],
                            )}
                          >
                            {currentStatus}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not marked</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {(["present", "absent", "late", "leave"] as const).map(
                            (stOpt) => (
                              <button
                                key={stOpt}
                                type="button"
                                disabled={!canMarkAttendance || Boolean(rec?.isLocked)}
                                onClick={() => handleMarkStaff(emp.id, stOpt)}
                                title={
                                  rec?.isLocked
                                    ? "Locked attendance cannot be edited"
                                    : undefined
                                }
                                className={cn(
                                  "rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize transition disabled:cursor-not-allowed disabled:opacity-50",
                                  currentStatus === stOpt
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                                )}
                              >
                                {stOpt}
                              </button>
                            ),
                          )}
                        </div>
                      </td>
                      {canDeleteAttendance && (
                        <td className="px-4 py-3 text-right">
                          {rec ? (
                            <button
                              type="button"
                              disabled={rec.isLocked}
                              onClick={() =>
                                handleDeleteAttendance(
                                  rec.id,
                                  `${emp.fullName} on ${selectedDate}`,
                                )
                              }
                              className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                              title={
                                rec.isLocked
                                  ? "Locked attendance cannot be deleted"
                                  : "Delete attendance record"
                              }
                              aria-label={`Delete attendance for ${emp.fullName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
