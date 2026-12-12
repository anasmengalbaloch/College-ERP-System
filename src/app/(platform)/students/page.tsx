"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  CheckCircle2,
  ClipboardList,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useErp } from "@/features/platform/erp-context";
import {
  admissionApplicationSchema,
  registerStudentSchema,
} from "@/features/students/schemas";
import { filterStudents } from "@/features/students/service";
import type { StudentStatus } from "@/features/students/types";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { cn } from "@/lib/utils/cn";

type StudentTab = "directory" | "admissions" | "transfers";

const STUDENT_STATUS_BADGE: Record<StudentStatus, string> = {
  active: "bg-emerald-50 text-emerald-700",
  graduated: "bg-indigo-50 text-indigo-700",
  withdrawn: "bg-slate-100 text-slate-700",
  suspended: "bg-rose-50 text-rose-700",
  migrated: "bg-amber-50 text-amber-700",
};

export default function StudentsPage() {
  const {
    user,
    institutions,
    departments,
    programs,
    academicSessions,
    sections,
    students,
    admissionApplications,
    transferCredits,
    registerStudent,
    submitAdmissionApplication,
    reviewAdmissionApplication,
    deleteStudent,
    deleteAdmissionApplication,
  } = useErp();

  const isSuperAdmin = getEffectiveRoles(user).includes("platform_super_admin");
  const canCreate = hasModulePermission(user, "admissions_students", "create");
  const canApprove = hasModulePermission(user, "admissions_students", "approve");
  const canDelete = hasModulePermission(user, "admissions_students", "delete");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "inst-qgc-01",
  );
  const activeInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? selectedInstitutionId);

  const [tab, setTab] = useState<StudentTab>("directory");
  const [search, setSearch] = useState("");
  const [programFilter, setProgramFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StudentStatus | "all">("all");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [admissionOpen, setAdmissionOpen] = useState(false);

  // Registration modal fields
  const [fullName, setFullName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [cnic, setCnic] = useState("");
  const [dob, setDob] = useState("2006-05-15");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [domicile, setDomicile] = useState("Quetta");
  const [address, setAddress] = useState("");
  const [regProgramId, setRegProgramId] = useState("");
  const [regSessionId, setRegSessionId] = useState("");
  const [regSemester, setRegSemester] = useState("1");
  const [regSectionId, setRegSectionId] = useState("");
  const [isTransfer, setIsTransfer] = useState(false);
  const [prevInstitution, setPrevInstitution] = useState("");

  // Admission modal fields
  const [appSource, setAppSource] = useState<"online" | "manual">("online");
  const [appMarksObt, setAppMarksObt] = useState("850");
  const [appMarksTot, setAppMarksTot] = useState("1100");

  const scopedPrograms = programs.filter(
    (p) => p.institutionId === activeInstitutionId,
  );
  const scopedSessions = academicSessions.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedSections = sections.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedStudents = students.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedApplications = admissionApplications.filter(
    (a) => a.institutionId === activeInstitutionId,
  );

  const filteredStudents = filterStudents(scopedStudents, {
    search,
    programId: programFilter,
    status: statusFilter,
  });

  const transferStudents = scopedStudents.filter((s) => s.isTransferStudent);

  const handleRegisterStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenProgramId = regProgramId || scopedPrograms[0]?.id || "";
    const chosenProgram = scopedPrograms.find((p) => p.id === chosenProgramId);
    const chosenSessionId = regSessionId || scopedSessions[0]?.id || "";

    const parsed = registerStudentSchema.safeParse({
      institutionId: activeInstitutionId,
      fullName,
      fatherName,
      cnicOrBForm: cnic,
      dateOfBirth: dob,
      gender,
      email,
      phone,
      guardianPhone,
      domicileDistrict: domicile,
      address,
      departmentId:
        chosenProgram?.departmentId ??
        departments.find((d) => d.institutionId === activeInstitutionId)?.id ??
        "",
      programId: chosenProgramId,
      academicSessionId: chosenSessionId,
      currentSemesterNumber: regSemester,
      sectionId: regSectionId || null,
      isTransferStudent: isTransfer,
      previousInstitution: prevInstitution,
    });

    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Please verify student details.",
      });
      return;
    }

    try {
      const created = registerStudent(parsed.data);
      setRegisterOpen(false);
      setFullName("");
      setFatherName("");
      setCnic("");
      setEmail("");
      setPhone("");
      setGuardianPhone("");
      setAddress("");
      setPrevInstitution("");
      setIsTransfer(false);
      setFeedback({
        type: "success",
        text: `Enrolled ${created.fullName} — Reg#: ${created.registrationNumber}, Roll#: ${created.rollNumber}`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Registration failed.",
      });
    }
  };

  const handleSubmitAdmission = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenProgramId = regProgramId || scopedPrograms[0]?.id || "";
    const chosenSessionId = regSessionId || scopedSessions[0]?.id || "";

    const parsed = admissionApplicationSchema.safeParse({
      institutionId: activeInstitutionId,
      fullName,
      fatherName,
      cnicOrBForm: cnic,
      email,
      phone,
      gender,
      domicileDistrict: domicile,
      address,
      programId: chosenProgramId,
      academicSessionId: chosenSessionId,
      source: appSource,
      isTransferApplicant: isTransfer,
      previousInstitution: prevInstitution,
      previousMarksObtained: appMarksObt,
      previousMarksTotal: appMarksTot,
    });

    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Please verify application fields.",
      });
      return;
    }

    const app = submitAdmissionApplication(parsed.data);
    setAdmissionOpen(false);
    setFullName("");
    setFatherName("");
    setCnic("");
    setEmail("");
    setPhone("");
    setAddress("");
    setPrevInstitution("");
    setIsTransfer(false);
    setFeedback({
      type: "success",
      text: `Admission application ${app.applicationNo} submitted for ${app.fullName}.`,
    });
  };

  const handleReviewApplication = (
    id: string,
    decision: "approved" | "rejected",
  ) => {
    const enrolled = reviewAdmissionApplication(id, decision);
    if (decision === "approved" && enrolled) {
      setFeedback({
        type: "success",
        text: `Application approved! ${enrolled.fullName} enrolled as ${enrolled.registrationNumber} (${enrolled.rollNumber}).`,
      });
    } else {
      setFeedback({
        type: "error",
        text: "Admission application marked as rejected.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Student Management & Admissions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Phase 5 — Admissions intake, auto Reg# & Roll# generation, transfer
            credits, and student lifecycle records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select
              value={activeInstitutionId}
              onChange={(e) => setSelectedInstitutionId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.code} — {inst.name}
                </option>
              ))}
            </select>
          )}
          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => setAdmissionOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 bg-white px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50"
              >
                <ClipboardList className="h-4 w-4" />
                New Admission
              </button>
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <UserPlus className="h-4 w-4" />
                Register Student
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            "rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700",
          )}
        >
          {feedback.text}
        </div>
      )}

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
          Students Directory ({scopedStudents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("admissions")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "admissions"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <ClipboardList className="h-4 w-4" />
          Admissions Intake ({scopedApplications.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("transfers")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "transfers"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <ArrowRightLeft className="h-4 w-4" />
          Transfer & Migration ({transferStudents.length})
        </button>
      </div>

      {tab === "directory" && (
        <>
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, Reg#, Roll#, or CNIC..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-teal-600"
              />
            </div>

            <select
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              <option value="all">All Programs</option>
              {scopedPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as StudentStatus | "all")
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="graduated">Graduated</option>
              <option value="withdrawn">Withdrawn</option>
              <option value="suspended">Suspended</option>
              <option value="migrated">Migrated</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Reg # / Roll #</th>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Program & Semester</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => {
                    const prog = scopedPrograms.find(
                      (p) => p.id === student.programId,
                    );
                    return (
                      <tr key={student.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-bold text-teal-700">
                            {student.registrationNumber}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {student.rollNumber}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-xs font-semibold text-slate-900">
                            {student.fullName}
                            {student.isTransferStudent && (
                              <span className="ml-2 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                Transfer
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            S/O, D/O {student.fatherName} • {student.cnicOrBForm}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-700">
                          {prog?.code ?? "Program"} — Sem{" "}
                          {student.currentSemesterNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                              STUDENT_STATUS_BADGE[student.status],
                            )}
                          >
                            {student.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/students/${student.id}`}
                              className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                            >
                              View Profile
                            </Link>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Delete student "${student.fullName}"?`,
                                    )
                                  ) {
                                    deleteStudent(student.id);
                                  }
                                }}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Student"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === "admissions" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">App #</th>
                  <th className="px-5 py-3">Applicant</th>
                  <th className="px-5 py-3">Program & Marks</th>
                  <th className="px-5 py-3">Status</th>
                  {canApprove && (
                    <th className="px-5 py-3 text-right">Decision</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedApplications.map((app) => {
                  const prog = scopedPrograms.find(
                    (p) => p.id === app.programId,
                  );
                  return (
                    <tr key={app.id}>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">
                        {app.applicationNo}
                        <p className="font-sans text-[10px] font-normal uppercase text-slate-500">
                          {app.source}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {app.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {app.cnicOrBForm} • {app.domicileDistrict}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {prog?.code ?? "Program"} • {app.previousMarksObtained}/
                        {app.previousMarksTotal}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                            app.status === "approved"
                              ? "bg-emerald-50 text-emerald-700"
                              : app.status === "rejected"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-700",
                          )}
                        >
                          {app.status.replace("_", " ")}
                        </span>
                      </td>
                      {(canApprove || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canApprove &&
                            (app.status === "submitted" ||
                              app.status === "under_review") ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewApplication(app.id, "approved")
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve & Enroll
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewApplication(app.id, "rejected")
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Processed
                              </span>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteAdmissionApplication(app.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Application"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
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

      {tab === "transfers" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Reg # / Student</th>
                <th className="px-5 py-3">Previous Institution</th>
                <th className="px-5 py-3">Transferred Credits</th>
                <th className="px-5 py-3 text-right">Manage Credits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transferStudents.map((st) => {
                const credits = transferCredits.filter(
                  (c) => c.studentId === st.id,
                );
                const totalCr = credits.reduce(
                  (sum, c) => sum + c.creditHours,
                  0,
                );
                return (
                  <tr key={st.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-teal-700">
                        {st.registrationNumber}
                      </p>
                      <p className="text-xs font-semibold text-slate-900">
                        {st.fullName}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {st.previousInstitution ?? "Not specified"}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                      {credits.length} courses ({totalCr} Cr.Hrs)
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/students/${st.id}`}
                        className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        Open Transfer Record
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Direct Student Registration Modal */}
      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Register New Student"
        subtitle="Automatically generates unique Registration Number & Roll Number."
      >
        <form onSubmit={handleRegisterStudent} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Student Full Name"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={fatherName}
              onChange={(e) => setFatherName(e.target.value)}
              placeholder="Father / Guardian Name"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={cnic}
              onChange={(e) => setCnic(e.target.value)}
              placeholder="CNIC / B-Form (54400-1234567-1)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Student Email"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Student Phone"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder="Guardian Phone"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={domicile}
              onChange={(e) => setDomicile(e.target.value)}
              placeholder="Domicile District"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Residential Address"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={regProgramId || scopedPrograms[0]?.id || ""}
              onChange={(e) => setRegProgramId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
            >
              {scopedPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
            <select
              value={regSessionId || scopedSessions[0]?.id || ""}
              onChange={(e) => setRegSessionId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
            >
              {scopedSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <select
              value={regSectionId}
              onChange={(e) => setRegSectionId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
            >
              <option value="">No Section</option>
              {scopedSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name} ({sec.shift})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={gender}
              onChange={(e) =>
                setGender(e.target.value as "male" | "female" | "other")
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            <input
              type="number"
              min={1}
              max={16}
              value={regSemester}
              onChange={(e) => setRegSemester(e.target.value)}
              placeholder="Semester #"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isTransfer}
              onChange={(e) => setIsTransfer(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Migration / Transfer Student
          </label>
          {isTransfer && (
            <input
              type="text"
              value={prevInstitution}
              onChange={(e) => setPrevInstitution(e.target.value)}
              placeholder="Previous College / University Name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Enroll Student
            </button>
          </div>
        </form>
      </Modal>

      {/* Admission Application Modal */}
      <Modal
        open={admissionOpen}
        onClose={() => setAdmissionOpen(false)}
        title="Submit Admission Application"
        subtitle="Online or Manual admission intake queued for review & enrollment."
      >
        <form onSubmit={handleSubmitAdmission} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Applicant Full Name"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={fatherName}
              onChange={(e) => setFatherName(e.target.value)}
              placeholder="Father / Guardian Name"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={cnic}
              onChange={(e) => setCnic(e.target.value)}
              placeholder="CNIC / B-Form"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={domicile}
              onChange={(e) => setDomicile(e.target.value)}
              placeholder="Domicile District"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={regProgramId || scopedPrograms[0]?.id || ""}
              onChange={(e) => setRegProgramId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
            >
              {scopedPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
            <select
              value={appSource}
              onChange={(e) =>
                setAppSource(e.target.value as "online" | "manual")
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
            >
              <option value="online">Online Intake</option>
              <option value="manual">Manual Counter</option>
            </select>
            <div className="flex gap-1">
              <input
                type="number"
                value={appMarksObt}
                onChange={(e) => setAppMarksObt(e.target.value)}
                placeholder="Obt"
                className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-xs"
              />
              <input
                type="number"
                value={appMarksTot}
                onChange={(e) => setAppMarksTot(e.target.value)}
                placeholder="Tot"
                className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdmissionOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Submit Application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
