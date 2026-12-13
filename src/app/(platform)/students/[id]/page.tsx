"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRightLeft,
  Award,
  FileCheck2,
  History,
  Plus,
  ShieldAlert,
  Trash2,
  UserCircle,
} from "lucide-react";
import { useErp } from "@/features/platform/erp-context";
import {
  previousAcademicSchema,
  transferCreditSchema,
} from "@/features/students/schemas";
import type {
  StudentDocument,
  StudentStatus,
} from "@/features/students/types";
import { getLibraryClearance } from "@/features/library/service";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { cn, formatCurrencyPkr, formatShortDate } from "@/lib/utils/cn";

export default function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    user,
    programs,
    academicSessions,
    sections,
    students,
    studentStatusHistory,
    previousAcademicRecords,
    transferCredits,
    studentDocuments,
    bookIssues,
    changeStudentStatus,
    addPreviousAcademicRecord,
    deletePreviousAcademicRecord,
    addTransferCredit,
    deleteTransferCredit,
    addStudentDocument,
    deleteStudentDocument,
  } = useErp();

  const isSuperAdmin = getEffectiveRoles(user).includes("platform_super_admin");
  const canUpdate = hasModulePermission(user, "admissions_students", "update");
  const canDelete = hasModulePermission(user, "admissions_students", "delete");

  const student = students.find((s) => s.id === id);

  const [nextStatus, setNextStatus] = useState<StudentStatus>(
    student?.status ?? "active",
  );
  const [statusReason, setStatusReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Previous academic record form
  const [qualTitle, setQualTitle] = useState("");
  const [boardName, setBoardName] = useState("");
  const [passYear, setPassYear] = useState("2025");
  const [boardRoll, setBoardRoll] = useState("");
  const [obtMarks, setObtMarks] = useState("");
  const [totMarks] = useState("1100");
  const [gradeDiv, setGradeDiv] = useState("A");

  // Transfer credit form
  const [tcSource, setTcSource] = useState(
    student?.previousInstitution ?? "",
  );
  const [tcCode, setTcCode] = useState("");
  const [tcTitle, setTcTitle] = useState("");
  const [tcCredits, setTcCredits] = useState("3");
  const [tcGrade, setTcGrade] = useState("B+");
  const [tcPoints, setTcPoints] = useState("3.3");
  const [tcIncludeCgpa, setTcIncludeCgpa] = useState(false);

  // Document form
  const [docType, setDocType] =
    useState<StudentDocument["documentType"]>("matric_certificate");
  const [docTitle, setDocTitle] = useState("");
  const [docFileName, setDocFileName] = useState("");

  if (!student) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <UserCircle className="mx-auto h-10 w-10 text-slate-300" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          Student Record Not Found
        </h2>
        <Link
          href="/students"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Students
        </Link>
      </div>
    );
  }

  if (!isSuperAdmin && student.institutionId !== user.institutionId) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
        <h1 className="mt-3 text-lg font-bold text-slate-900">
          Cross-Tenant Access Denied (403)
        </h1>
        <p className="mt-2 text-xs text-slate-600">
          This student belongs to a different college and is isolated from your
          institution&apos;s workspace.
        </p>
        <Link
          href="/students"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My College Students
        </Link>
      </div>
    );
  }

  const program = programs.find((p) => p.id === student.programId);
  const session = academicSessions.find(
    (s) => s.id === student.academicSessionId,
  );
  const section = sections.find((sec) => sec.id === student.sectionId);
  const history = studentStatusHistory.filter(
    (h) => h.studentId === student.id,
  );
  const prevAcademics = previousAcademicRecords.filter(
    (r) => r.studentId === student.id,
  );
  const credits = transferCredits.filter((c) => c.studentId === student.id);
  const docs = studentDocuments.filter((d) => d.studentId === student.id);
  const libraryClearance = getLibraryClearance({
    borrowerType: "student",
    borrowerId: student.id,
    issues: bookIssues,
    asOfDate: new Date().toISOString().slice(0, 10),
  });

  const handleStatusUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      changeStudentStatus(
        student.id,
        nextStatus,
        statusReason || `Status updated to ${nextStatus}`,
      );
      setStatusReason("");
      setFeedback(`Student status updated to "${nextStatus}".`);
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Could not update student status.",
      );
    }
  };

  const handleAddPrevAcademic = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = previousAcademicSchema.safeParse({
      institutionId: student.institutionId,
      studentId: student.id,
      qualificationTitle: qualTitle,
      boardOrUniversity: boardName,
      passingYear: passYear,
      rollNumber: boardRoll,
      obtainedMarks: obtMarks,
      totalMarks: totMarks,
      gradeOrDivision: gradeDiv,
    });
    if (!parsed.success) {
      setFeedback(parsed.error.issues[0]?.message ?? "Check academic fields.");
      return;
    }
    addPreviousAcademicRecord(parsed.data);
    setQualTitle("");
    setBoardName("");
    setBoardRoll("");
    setObtMarks("");
    setFeedback("Previous academic qualification added.");
  };

  const handleAddTransferCredit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = transferCreditSchema.safeParse({
      institutionId: student.institutionId,
      studentId: student.id,
      sourceInstitution: tcSource || student.previousInstitution || "Previous College",
      courseCode: tcCode,
      courseTitle: tcTitle,
      creditHours: tcCredits,
      gradeEarned: tcGrade,
      gradePoints: tcPoints,
      includedInCgpa: tcIncludeCgpa,
    });
    if (!parsed.success) {
      setFeedback(parsed.error.issues[0]?.message ?? "Check transfer credit fields.");
      return;
    }
    addTransferCredit(parsed.data);
    setTcCode("");
    setTcTitle("");
    setFeedback("Transferred course credit recorded.");
  };

  const handleAddDocument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docFileName.trim()) return;
    addStudentDocument({
      institutionId: student.institutionId,
      studentId: student.id,
      documentType: docType,
      title: docTitle.trim(),
      fileName: docFileName.trim(),
    });
    setDocTitle("");
    setDocFileName("");
    setFeedback("Student document logged and verified.");
  };

  const handleDeletePreviousAcademicRecord = (
    recordId: string,
    title: string,
  ) => {
    if (!window.confirm(`Delete the previous academic record "${title}"?`)) {
      return;
    }
    deletePreviousAcademicRecord(recordId);
    setFeedback(`Previous academic record "${title}" deleted.`);
  };

  const handleDeleteTransferCredit = (creditId: string, courseCode: string) => {
    if (!window.confirm(`Delete transferred credit "${courseCode}"?`)) return;
    deleteTransferCredit(creditId);
    setFeedback(`Transferred credit "${courseCode}" deleted.`);
  };

  const handleDeleteStudentDocument = (documentId: string, title: string) => {
    if (!window.confirm(`Delete student document "${title}"?`)) return;
    deleteStudentDocument(documentId);
    setFeedback(`Student document "${title}" deleted.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/students"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Students
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {student.fullName}
          </h1>
          <p className="text-xs text-slate-500">
            Reg#:{" "}
            <span className="font-mono font-bold text-teal-700">
              {student.registrationNumber}
            </span>{" "}
            • Roll#:{" "}
            <span className="font-mono font-semibold text-slate-800">
              {student.rollNumber}
            </span>{" "}
            • {program?.name ?? "Program"} ({session?.title ?? "Session"})
          </p>
        </div>
        <span className="self-start rounded-full bg-teal-50 px-3 py-1 text-xs font-bold capitalize text-teal-800">
          Status: {student.status}
        </span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {feedback}
        </div>
      )}

      <div
        className={cn(
          "rounded-xl border px-4 py-3 text-xs",
          libraryClearance.isCleared
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-amber-200 bg-amber-50 text-amber-900",
        )}
      >
        <p className="font-semibold">
          Library clearance: {libraryClearance.isCleared ? "Cleared" : "Pending"}
        </p>
        {libraryClearance.isCleared ? (
          <p className="mt-1">
            Student may receive official DMC / transcript and complete graduation
            or migration status changes.
          </p>
        ) : (
          <p className="mt-1">
            Return {libraryClearance.activeIssueCount} outstanding book(s) and
            settle {formatCurrencyPkr(libraryClearance.unpaidFinePkr)} in unpaid
            fines before official results are released or the student is graduated,
            migrated, or withdrawn.
          </p>
        )}
      </div>

      {/* Profile Overview & Status Control */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <h2 className="text-sm font-semibold text-slate-900">
            Personal, Guardian & Allocation Details
          </h2>
          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Father / Guardian</dt>
              <dd className="font-semibold text-slate-900">
                {student.fatherName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">CNIC / B-Form</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {student.cnicOrBForm}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Email & Phone</dt>
              <dd className="font-semibold text-slate-900">
                {student.email} • {student.phone}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Guardian Contact</dt>
              <dd className="font-semibold text-slate-900">
                {student.guardianPhone}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Domicile & Address</dt>
              <dd className="font-semibold text-slate-900">
                {student.domicileDistrict} — {student.address}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Semester & Section</dt>
              <dd className="font-semibold text-slate-900">
                Semester {student.currentSemesterNumber} •{" "}
                {section ? `${section.name} (${section.shift})` : "Unassigned"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <History className="h-4 w-4 text-teal-600" />
            Student Status Management
          </h2>
          {canUpdate && (
            <form onSubmit={handleStatusUpdate} className="mt-3 space-y-2.5">
              <div className="flex gap-2">
                <label className="block text-[10px] font-semibold text-slate-600">
                  New Student Status
                  <select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as StudentStatus)
                    }
                    className="mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-teal-600"
                  >
                    <option value="active">Active</option>
                    <option value="graduated">Graduated</option>
                    <option value="withdrawn">Withdrawn</option>
                    <option value="suspended">Suspended</option>
                    <option value="migrated">Migrated</option>
                  </select>
                </label>
                <input
                  type="text"
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="Reason for status change..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Update
                </button>
              </div>
            </form>
          )}
          <div className="mt-4 max-h-40 space-y-2 overflow-y-auto">
            {history.map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px]"
              >
                <p className="font-semibold text-slate-800">
                  {h.previousStatus ? `${h.previousStatus} → ` : ""}
                  {h.newStatus}
                </p>
                <p className="text-slate-600">{h.reason}</p>
                <p className="text-slate-400">
                  {h.changedByName} • {formatShortDate(h.changedAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Previous Academic Records */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Award className="h-4 w-4 text-teal-600" />
          Previous Academic Records (Matric / Intermediate / Prior Degree)
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Qualification</th>
                <th className="px-4 py-2.5">Board / University</th>
                <th className="px-4 py-2.5">Year & Roll#</th>
                <th className="px-4 py-2.5">Marks & Grade</th>
                {canDelete && (
                  <th className="px-4 py-2.5 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prevAcademics.map((rec) => (
                <tr key={rec.id}>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">
                    {rec.qualificationTitle}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {rec.boardOrUniversity}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {rec.passingYear} • {rec.rollNumber}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">
                    {rec.obtainedMarks}/{rec.totalMarks} ({rec.gradeOrDivision})
                  </td>
                  {canDelete && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          handleDeletePreviousAcademicRecord(
                            rec.id,
                            rec.qualificationTitle,
                          )
                        }
                        className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                        title="Delete previous academic record"
                        aria-label={`Delete ${rec.qualificationTitle} record`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canUpdate && (
          <form
            onSubmit={handleAddPrevAcademic}
            className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-7"
          >
            <input
              type="text"
              value={qualTitle}
              onChange={(e) => setQualTitle(e.target.value)}
              placeholder="Matric / HSSC"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              placeholder="Board"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              value={passYear}
              onChange={(e) => setPassYear(e.target.value)}
              placeholder="Year"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={boardRoll}
              onChange={(e) => setBoardRoll(e.target.value)}
              placeholder="Roll #"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              value={obtMarks}
              onChange={(e) => setObtMarks(e.target.value)}
              placeholder="Obtained"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={gradeDiv}
              onChange={(e) => setGradeDiv(e.target.value)}
              placeholder="Grade"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
        )}
      </div>

      {/* Transfer Credits & Documents */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ArrowRightLeft className="h-4 w-4 text-amber-600" />
            Transferred Course Credits ({credits.length})
          </h2>
          <div className="mt-3 space-y-2">
            {credits.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {c.courseCode} — {c.courseTitle}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {c.sourceInstitution} • {c.creditHours} Cr.Hrs • Grade{" "}
                    {c.gradeEarned} ({c.gradePoints})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-semibold",
                      c.includedInCgpa
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-200 text-slate-700",
                    )}
                  >
                    {c.includedInCgpa ? "In CGPA" : "Credit Only"}
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteTransferCredit(c.id, c.courseCode)
                      }
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      title="Delete transfer credit"
                      aria-label={`Delete transfer credit ${c.courseCode}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {canUpdate && (
            <form
              onSubmit={handleAddTransferCredit}
              className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-3"
            >
              <input
                type="text"
                value={tcSource}
                onChange={(e) => setTcSource(e.target.value)}
                placeholder="Previous University"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={tcCode}
                onChange={(e) => setTcCode(e.target.value)}
                placeholder="Course Code"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={tcTitle}
                onChange={(e) => setTcTitle(e.target.value)}
                placeholder="Course Title"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                step="0.5"
                value={tcCredits}
                onChange={(e) => setTcCredits(e.target.value)}
                placeholder="Credits"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tcGrade}
                  onChange={(e) => setTcGrade(e.target.value)}
                  placeholder="Grade"
                  className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  step="0.1"
                  value={tcPoints}
                  onChange={(e) => setTcPoints(e.target.value)}
                  placeholder="GP"
                  className="w-1/2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1 text-[11px] text-slate-700">
                  <input
                    type="checkbox"
                    checked={tcIncludeCgpa}
                    onChange={(e) => setTcIncludeCgpa(e.target.checked)}
                    className="accent-teal-600"
                  />
                  In CGPA
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Add Credit
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FileCheck2 className="h-4 w-4 text-teal-600" />
            Student Documents ({docs.length})
          </h2>
          <div className="mt-3 space-y-2">
            {docs.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">{d.title}</p>
                  <p className="text-[11px] text-slate-500">{d.fileName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Verified
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteStudentDocument(d.id, d.title)
                      }
                      className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      title="Delete student document"
                      aria-label={`Delete document ${d.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {canUpdate && (
            <form
              onSubmit={handleAddDocument}
              className="mt-4 space-y-2 border-t border-slate-100 pt-4"
            >
              <label className="block text-[10px] font-semibold text-slate-600">
                Document Type
                <select
                  value={docType}
                  onChange={(e) =>
                    setDocType(e.target.value as StudentDocument["documentType"])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="matric_certificate">Matric Certificate</option>
                  <option value="inter_certificate">Intermediate Marks Sheet</option>
                  <option value="cnic_bform">CNIC / B-Form</option>
                  <option value="domicile">Domicile</option>
                  <option value="migration_noc">Migration NOC</option>
                  <option value="photo">Photograph</option>
                </select>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document title"
                  className="w-1/2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={docFileName}
                  onChange={(e) => setDocFileName(e.target.value)}
                  placeholder="file.pdf"
                  className="w-1/2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Attach & Verify Document
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
