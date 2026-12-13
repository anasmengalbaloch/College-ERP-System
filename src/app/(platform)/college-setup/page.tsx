"use client";

import { useState } from "react";
import {
  BookOpen,
  Building,
  Calendar,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import {
  createAcademicSessionSchema,
  createDepartmentSchema,
  createProgramSchema,
  createSectionSchema,
  createSemesterSchema,
} from "@/features/college-structure/schemas";
import type { SemesterStatus } from "@/features/college-structure/types";
import { useErp } from "@/features/platform/erp-context";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { cn } from "@/lib/utils/cn";
import type { DegreeLevel } from "@/types/erp";

type SetupTab = "departments" | "programs" | "sessions" | "semesters" | "sections";
type EditingRecord = { kind: SetupTab; id: string } | null;

const SEMESTER_STATUS_BADGE: Record<SemesterStatus, string> = {
  upcoming: "bg-slate-100 text-slate-700",
  active: "bg-emerald-50 text-emerald-700",
  frozen: "bg-amber-50 text-amber-700",
  completed: "bg-indigo-50 text-indigo-700",
};

const PROGRAM_DEFAULTS: Record<
  DegreeLevel,
  { totalSemesters: string; durationYears: string; minCreditHours: string }
> = {
  BS: { totalSemesters: "8", durationYears: "4", minCreditHours: "132" },
  ADP: { totalSemesters: "4", durationYears: "2", minCreditHours: "66" },
  MS: { totalSemesters: "4", durationYears: "2", minCreditHours: "30" },
  OTHER: { totalSemesters: "2", durationYears: "1", minCreditHours: "12" },
  INTERMEDIATE: {
    totalSemesters: "2",
    durationYears: "2",
    minCreditHours: "0",
  },
};

export default function CollegeSetupPage() {
  const {
    user,
    institutions,
    departments,
    programs,
    academicSessions,
    semesters,
    sections,
    addDepartment,
    updateDepartment,
    toggleDepartmentActive,
    addProgram,
    updateProgram,
    addAcademicSession,
    updateAcademicSession,
    setCurrentAcademicSession,
    addSemester,
    updateSemester,
    transitionSemesterStatus,
    addSection,
    updateSection,
    deleteDepartment,
    deleteProgram,
    deleteAcademicSession,
    deleteSemester,
    deleteSection,
  } = useErp();

  const isSuperAdmin = getEffectiveRoles(user).includes("platform_super_admin");
  const canCreate = hasModulePermission(user, "college_structure", "create");
  const canUpdate = hasModulePermission(user, "college_structure", "update");
  const canDelete = hasModulePermission(user, "college_structure", "delete");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "inst-qgc-01",
  );
  const activeInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? selectedInstitutionId);

  const activeCollege = institutions.find((i) => i.id === activeInstitutionId);

  const scopedDepartments = departments.filter(
    (d) => d.institutionId === activeInstitutionId,
  );
  const scopedPrograms = programs.filter(
    (p) => p.institutionId === activeInstitutionId,
  );
  const scopedSessions = academicSessions.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedSemesters = semesters.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedSections = sections.filter(
    (s) => s.institutionId === activeInstitutionId,
  );

  const [tab, setTab] = useState<SetupTab>("departments");
  const [editing, setEditing] = useState<EditingRecord>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Department form state
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [facultyGroup, setFacultyGroup] = useState("");

  // Program form state
  const [progDeptId, setProgDeptId] = useState("");
  const [progCode, setProgCode] = useState("");
  const [progName, setProgName] = useState("");
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>("BS");
  const [totalSemesters, setTotalSemesters] = useState("8");
  const [durationYears, setDurationYears] = useState("4");
  const [minCreditHours, setMinCreditHours] = useState("132");
  const isIntermediateProgram = degreeLevel === "INTERMEDIATE";

  // Session form state
  const [sessCode, setSessCode] = useState("");
  const [sessTitle, setSessTitle] = useState("");
  const [sessStart, setSessStart] = useState("2027-02-01");
  const [sessEnd, setSessEnd] = useState("2027-06-30");
  const [sessCurrent, setSessCurrent] = useState(false);

  // Semester form state
  const [semSessionId, setSemSessionId] = useState("");
  const [semProgramId, setSemProgramId] = useState("");
  const [semNumber, setSemNumber] = useState("1");
  const [semTitle, setSemTitle] = useState("");
  const [semStart, setSemStart] = useState("2026-09-01");
  const [semEnd, setSemEnd] = useState("2027-01-31");

  // Section form state
  const [secProgramId, setSecProgramId] = useState("");
  const [secSessionId, setSecSessionId] = useState("");
  const [secName, setSecName] = useState("");
  const [secShift, setSecShift] = useState<"morning" | "evening" | "weekend">(
    "morning",
  );
  const [secCapacity, setSecCapacity] = useState("50");

  const cancelEditing = () => {
    if (editing?.kind === "departments") {
      setDeptCode("");
      setDeptName("");
      setFacultyGroup("");
    } else if (editing?.kind === "programs") {
      setProgDeptId("");
      setProgCode("");
      setProgName("");
      setDegreeLevel("BS");
      setTotalSemesters("8");
      setDurationYears("4");
      setMinCreditHours("132");
    } else if (editing?.kind === "sessions") {
      setSessCode("");
      setSessTitle("");
      setSessStart("2027-02-01");
      setSessEnd("2027-06-30");
      setSessCurrent(false);
    } else if (editing?.kind === "semesters") {
      setSemSessionId("");
      setSemProgramId("");
      setSemNumber("1");
      setSemTitle("");
      setSemStart("2026-09-01");
      setSemEnd("2027-01-31");
    } else if (editing?.kind === "sections") {
      setSecProgramId("");
      setSecSessionId("");
      setSecName("");
      setSecShift("morning");
      setSecCapacity("50");
    }
    setEditing(null);
  };

  const startEditingDepartment = (id: string) => {
    const department = scopedDepartments.find((item) => item.id === id);
    if (!department) return;
    setEditing({ kind: "departments", id });
    setDeptCode(department.code);
    setDeptName(department.name);
    setFacultyGroup(department.facultyGroup);
    setFeedback(null);
  };

  const startEditingProgram = (id: string) => {
    const program = scopedPrograms.find((item) => item.id === id);
    if (!program) return;
    setEditing({ kind: "programs", id });
    setProgDeptId(program.departmentId);
    setProgCode(program.code);
    setProgName(program.name);
    setDegreeLevel(program.degreeLevel);
    setTotalSemesters(String(program.totalSemesters));
    setDurationYears(String(program.durationYears));
    setMinCreditHours(String(program.minCreditHours));
    setFeedback(null);
  };

  const startEditingSession = (id: string) => {
    const session = scopedSessions.find((item) => item.id === id);
    if (!session) return;
    setEditing({ kind: "sessions", id });
    setSessCode(session.code);
    setSessTitle(session.title);
    setSessStart(session.startDate);
    setSessEnd(session.endDate);
    setSessCurrent(session.isCurrent);
    setFeedback(null);
  };

  const startEditingSemester = (id: string) => {
    const semester = scopedSemesters.find((item) => item.id === id);
    if (!semester) return;
    setEditing({ kind: "semesters", id });
    setSemSessionId(semester.academicSessionId);
    setSemProgramId(semester.programId ?? "all");
    setSemNumber(String(semester.semesterNumber));
    setSemTitle(semester.title);
    setSemStart(semester.startDate);
    setSemEnd(semester.endDate);
    setFeedback(null);
  };

  const startEditingSection = (id: string) => {
    const section = scopedSections.find((item) => item.id === id);
    if (!section) return;
    setEditing({ kind: "sections", id });
    setSecProgramId(section.programId);
    setSecSessionId(section.academicSessionId);
    setSecName(section.name);
    setSecShift(section.shift);
    setSecCapacity(String(section.capacity));
    setFeedback(null);
  };

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createDepartmentSchema.safeParse({
      institutionId: activeInstitutionId,
      code: deptCode,
      name: deptName,
      facultyGroup,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid department fields.",
      });
      return;
    }
    try {
      const created = editing?.kind === "departments"
        ? updateDepartment(editing.id, parsed.data)
        : addDepartment(parsed.data);
      const wasEditing = editing?.kind === "departments";
      if (wasEditing) setEditing(null);
      setDeptCode("");
      setDeptName("");
      setFacultyGroup("");
      setFeedback({
        type: "success",
        text: `Department ${created.code} — ${created.name} ${wasEditing ? "updated" : "created"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save department.",
      });
    }
  };

  const handleAddProgram = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createProgramSchema.safeParse({
      institutionId: activeInstitutionId,
      departmentId: progDeptId || scopedDepartments[0]?.id || "",
      code: progCode,
      name: progName,
      degreeLevel,
      totalSemesters,
      durationYears,
      minCreditHours: isIntermediateProgram ? "0" : minCreditHours,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid program fields.",
      });
      return;
    }
    try {
      const created = editing?.kind === "programs"
        ? updateProgram(editing.id, parsed.data)
        : addProgram(parsed.data);
      const wasEditing = editing?.kind === "programs";
      if (wasEditing) setEditing(null);
      setProgCode("");
      setProgName("");
      setFeedback({
        type: "success",
        text: `Degree program ${created.code} — ${created.name} ${wasEditing ? "updated" : "added"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save program.",
      });
    }
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createAcademicSessionSchema.safeParse({
      institutionId: activeInstitutionId,
      code: sessCode,
      title: sessTitle,
      startDate: sessStart,
      endDate: sessEnd,
      isCurrent: sessCurrent,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid session fields.",
      });
      return;
    }
    try {
      const created = editing?.kind === "sessions"
        ? updateAcademicSession(editing.id, parsed.data)
        : addAcademicSession(parsed.data);
      const wasEditing = editing?.kind === "sessions";
      if (wasEditing) setEditing(null);
      setSessCode("");
      setSessTitle("");
      setSessCurrent(false);
      setFeedback({
        type: "success",
        text: `Academic session ${created.title} ${wasEditing ? "updated" : "created"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save session.",
      });
    }
  };

  const handleAddSemester = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createSemesterSchema.safeParse({
      institutionId: activeInstitutionId,
      academicSessionId: semSessionId || scopedSessions[0]?.id || "",
      programId:
        semProgramId === "all"
          ? null
          : semProgramId || scopedPrograms[0]?.id || null,
      semesterNumber: semNumber,
      title: semTitle,
      startDate: semStart,
      endDate: semEnd,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid semester fields.",
      });
      return;
    }
    try {
      const created = editing?.kind === "semesters"
        ? updateSemester(editing.id, parsed.data)
        : addSemester(parsed.data);
      const wasEditing = editing?.kind === "semesters";
      if (wasEditing) setEditing(null);
      setSemTitle("");
      setFeedback({
        type: "success",
        text: `Semester "${created.title}" ${wasEditing ? "updated" : "added"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save semester.",
      });
    }
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createSectionSchema.safeParse({
      institutionId: activeInstitutionId,
      programId: secProgramId || scopedPrograms[0]?.id || "",
      academicSessionId: secSessionId || scopedSessions[0]?.id || "",
      name: secName,
      shift: secShift,
      capacity: secCapacity,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid section fields.",
      });
      return;
    }
    try {
      const created = editing?.kind === "sections"
        ? updateSection(editing.id, parsed.data)
        : addSection(parsed.data);
      const wasEditing = editing?.kind === "sections";
      if (wasEditing) setEditing(null);
      setSecName("");
      setFeedback({
        type: "success",
        text: `Section "${created.name}" (${created.shift}) ${wasEditing ? "updated" : "added"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save section.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            College Structure & Academic Setup
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Phase 4 — Manage departments, BS/ADP programs, academic sessions,
            semesters, and class sections for{" "}
            <span className="font-semibold text-slate-800">
              {activeCollege?.name ?? "Selected College"}
            </span>
            .
          </p>
        </div>

        {isSuperAdmin && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">
              Active College:
            </label>
            <select
              value={activeInstitutionId}
              onChange={(e) => {
                cancelEditing();
                setSelectedInstitutionId(e.target.value);
                setFeedback(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.code} — {inst.name}
                </option>
              ))}
            </select>
          </div>
        )}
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
        {(
          [
            {
              key: "departments",
              label: `Departments (${scopedDepartments.length})`,
              icon: Building,
            },
            {
              key: "programs",
              label: `Degree Programs (${scopedPrograms.length})`,
              icon: BookOpen,
            },
            {
              key: "sessions",
              label: `Academic Sessions (${scopedSessions.length})`,
              icon: Calendar,
            },
            {
              key: "semesters",
              label: `Semesters (${scopedSemesters.length})`,
              icon: Layers,
            },
            {
              key: "sections",
              label: `Class Sections (${scopedSections.length})`,
              icon: Users,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                if (editing && editing.kind !== item.key) cancelEditing();
                setTab(item.key);
                setFeedback(null);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
                tab === item.key
                  ? "bg-teal-600 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "departments" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editing?.kind === "departments")) && (
            <FormDisclosure
              title="Department Details"
              defaultOpen={editing?.kind === "departments"}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddDepartment}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editing?.kind === "departments" ? "Edit Department" : "Add Department"}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department Code
                </label>
                <input
                  type="text"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  placeholder="e.g. ENG"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department Name
                </label>
                <input
                  type="text"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="e.g. English Literature"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Faculty Group
                </label>
                <input
                  type="text"
                  value={facultyGroup}
                  onChange={(e) => setFacultyGroup(e.target.value)}
                  placeholder="e.g. Faculty of Arts & Humanities"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editing?.kind === "departments" ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editing?.kind === "departments"
                    ? "Save Department"
                    : "Create Department"}
                </button>
                {editing?.kind === "departments" && (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            </FormDisclosure>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate || (canUpdate && editing?.kind === "departments")
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Faculty Group</th>
                  <th className="px-5 py-3">Status</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedDepartments.map((dept) => (
                  <tr key={dept.id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">
                      {dept.code}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-slate-900">
                      {dept.name}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {dept.facultyGroup}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          dept.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {dept.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {(canUpdate || canDelete) && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => startEditingDepartment(dept.id)}
                              className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                              title="Edit Department"
                              aria-label={`Edit ${dept.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => toggleDepartmentActive(dept.id)}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              {dept.isActive ? "Deactivate" : "Activate"}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => deleteDepartment(dept.id)}
                              className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                              title="Delete Department"
                              aria-label={`Delete ${dept.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "programs" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editing?.kind === "programs")) && (
            <FormDisclosure
              title="Degree Program Details"
              defaultOpen={editing?.kind === "programs"}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddProgram}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editing?.kind === "programs" ? "Edit Degree Program" : "Add Degree Program"}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <select
                  value={progDeptId || scopedDepartments[0]?.id || ""}
                  onChange={(e) => setProgDeptId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  {scopedDepartments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Code
                  </label>
                  <input
                    type="text"
                    value={progCode}
                    onChange={(e) => setProgCode(e.target.value)}
                    placeholder="BS-ENG"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Program Level
                  </label>
                  <select
                    value={degreeLevel}
                    onChange={(e) => {
                      const level = e.target.value as DegreeLevel;
                      const defaults = PROGRAM_DEFAULTS[level];
                      setDegreeLevel(level);
                      setTotalSemesters(defaults.totalSemesters);
                      setDurationYears(defaults.durationYears);
                      setMinCreditHours(defaults.minCreditHours);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                  >
                    <option value="BS">BS</option>
                    <option value="ADP">ADP</option>
                    <option value="MS">MS</option>
                    <option value="OTHER">OTHER</option>
                    <option value="INTERMEDIATE">Intermediate / HSSC</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Program Title
                </label>
                <input
                  type="text"
                  value={progName}
                  onChange={(e) => setProgName(e.target.value)}
                  placeholder={
                    isIntermediateProgram
                      ? "Intermediate Pre-Medical"
                      : "BS English"
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div
                className={`grid gap-2 ${
                  isIntermediateProgram ? "grid-cols-2" : "grid-cols-3"
                }`}
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">
                    {isIntermediateProgram ? "Annual Parts" : "Semesters"}
                  </label>
                  <input
                    type="number"
                    value={totalSemesters}
                    onChange={(e) => setTotalSemesters(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Years
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={durationYears}
                    onChange={(e) => setDurationYears(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                {!isIntermediateProgram && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Min Credits
                    </label>
                    <input
                      type="number"
                      value={minCreditHours}
                      onChange={(e) => setMinCreditHours(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                )}
                {isIntermediateProgram && (
                  <p className="col-span-2 text-[11px] text-slate-500">
                    Annual Part I and Part II; credit hours are not used.
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editing?.kind === "programs" ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editing?.kind === "programs" ? "Save Program" : "Create Program"}
                </button>
                {editing?.kind === "programs" && (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            </FormDisclosure>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate || (canUpdate && editing?.kind === "programs")
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Program</th>
                  <th className="px-5 py-3">Level</th>
                  <th className="px-5 py-3">Structure</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedPrograms.map((prog) => {
                  const dept = scopedDepartments.find(
                    (d) => d.id === prog.departmentId,
                  );
                  return (
                    <tr key={prog.id}>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">
                        {prog.code}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {prog.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {dept?.name ?? "Department"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                          {prog.degreeLevel}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {prog.degreeLevel === "INTERMEDIATE"
                        ? "Part I & II • 2 Yrs • Annual"
                        : `${prog.totalSemesters} Semesters • ${prog.durationYears} Yrs • ${prog.minCreditHours} Cr.Hrs`}
                      </td>
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingProgram(prog.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Program"
                                aria-label={`Edit ${prog.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteProgram(prog.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Program"
                                aria-label={`Delete ${prog.name}`}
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

      {tab === "sessions" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editing?.kind === "sessions")) && (
            <FormDisclosure
              title="Academic Session Details"
              defaultOpen={editing?.kind === "sessions"}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddSession}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editing?.kind === "sessions"
                  ? "Edit Academic Session"
                  : "Add Academic Session"}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Session Code
                </label>
                <input
                  type="text"
                  value={sessCode}
                  onChange={(e) => setSessCode(e.target.value)}
                  placeholder="SPRING-2027"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Session Title
                </label>
                <input
                  type="text"
                  value={sessTitle}
                  onChange={(e) => setSessTitle(e.target.value)}
                  placeholder="Spring 2027"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={sessStart}
                    onChange={(e) => setSessStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={sessEnd}
                    onChange={(e) => setSessEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-teal-600"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={sessCurrent}
                  onChange={(e) => setSessCurrent(e.target.checked)}
                  className="h-3.5 w-3.5 accent-teal-600"
                />
                Set as active current session
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editing?.kind === "sessions" ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editing?.kind === "sessions" ? "Save Session" : "Create Session"}
                </button>
                {editing?.kind === "sessions" && (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            </FormDisclosure>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate || (canUpdate && editing?.kind === "sessions")
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Duration</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedSessions.map((sess) => (
                  <tr key={sess.id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">
                      {sess.code}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-slate-900">
                      {sess.title}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {sess.startDate} → {sess.endDate}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {sess.isCurrent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Current Session
                          </span>
                        ) : (
                          canUpdate && (
                            <button
                              type="button"
                              onClick={() => setCurrentAcademicSession(sess.id)}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              Set Current
                            </button>
                          )
                        )}
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => startEditingSession(sess.id)}
                            className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                            title="Edit Session"
                            aria-label={`Edit ${sess.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteAcademicSession(sess.id)}
                            className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Delete Session"
                            aria-label={`Delete ${sess.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "semesters" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editing?.kind === "semesters")) && (
            <FormDisclosure
              title="Semester Details"
              defaultOpen={editing?.kind === "semesters"}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddSemester}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editing?.kind === "semesters" ? "Edit Semester" : "Add Semester"}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Academic Session
                </label>
                <select
                  value={semSessionId || scopedSessions[0]?.id || ""}
                  onChange={(e) => setSemSessionId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  {scopedSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Degree Program
                </label>
                <select
                  value={
                    semProgramId === "all"
                      ? "all"
                      : semProgramId || scopedPrograms[0]?.id || ""
                  }
                  onChange={(e) => setSemProgramId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  <option value="all">All Programs</option>
                  {scopedPrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Sem #
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={semNumber}
                    onChange={(e) => setSemNumber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Title
                  </label>
                  <input
                    type="text"
                    value={semTitle}
                    onChange={(e) => setSemTitle(e.target.value)}
                    placeholder="Semester 2 (Spring 2027)"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Start
                  </label>
                  <input
                    type="date"
                    value={semStart}
                    onChange={(e) => setSemStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    End
                  </label>
                  <input
                    type="date"
                    value={semEnd}
                    onChange={(e) => setSemEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-teal-600"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editing?.kind === "semesters" ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editing?.kind === "semesters" ? "Save Semester" : "Create Semester"}
                </button>
                {editing?.kind === "semesters" && (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            </FormDisclosure>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate || (canUpdate && editing?.kind === "semesters")
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Semester</th>
                  <th className="px-5 py-3">Program</th>
                  <th className="px-5 py-3">Status</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedSemesters.map((sem) => {
                  const prog = scopedPrograms.find((p) => p.id === sem.programId);
                  return (
                    <tr key={sem.id}>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {sem.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Sem #{sem.semesterNumber} • {sem.startDate} → {sem.endDate}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {prog?.code ?? "All Programs"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                            SEMESTER_STATUS_BADGE[sem.status],
                          )}
                        >
                          {sem.status}
                        </span>
                      </td>
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingSemester(sem.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Semester"
                                aria-label={`Edit ${sem.title}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canUpdate && (
                              <select
                                value={sem.status}
                                onChange={(e) =>
                                  transitionSemesterStatus(
                                    sem.id,
                                    e.target.value as SemesterStatus,
                                  )
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                              >
                                <option value="upcoming">upcoming</option>
                                <option value="active">active</option>
                                <option value="frozen">frozen</option>
                                <option value="completed">completed</option>
                              </select>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteSemester(sem.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Semester"
                                aria-label={`Delete ${sem.title}`}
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

      {tab === "sections" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editing?.kind === "sections")) && (
            <FormDisclosure
              title="Class Section Details"
              defaultOpen={editing?.kind === "sections"}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddSection}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editing?.kind === "sections" ? "Edit Class Section" : "Add Class Section"}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Program
                </label>
                <select
                  value={secProgramId || scopedPrograms[0]?.id || ""}
                  onChange={(e) => setSecProgramId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  {scopedPrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Academic Session
                </label>
                <select
                  value={secSessionId || scopedSessions[0]?.id || ""}
                  onChange={(e) => setSecSessionId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  {scopedSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Section Name
                </label>
                <input
                  type="text"
                  value={secName}
                  onChange={(e) => setSecName(e.target.value)}
                  placeholder="Section C"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Shift
                  </label>
                  <select
                    value={secShift}
                    onChange={(e) =>
                      setSecShift(
                        e.target.value as "morning" | "evening" | "weekend",
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                  >
                    <option value="morning">Morning</option>
                    <option value="evening">Evening</option>
                    <option value="weekend">Weekend</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Capacity
                  </label>
                  <input
                    type="number"
                    value={secCapacity}
                    onChange={(e) => setSecCapacity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editing?.kind === "sections" ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editing?.kind === "sections" ? "Save Section" : "Create Section"}
                </button>
                {editing?.kind === "sections" && (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            </FormDisclosure>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate || (canUpdate && editing?.kind === "sections")
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Section</th>
                  <th className="px-5 py-3">Program</th>
                  <th className="px-5 py-3">Shift</th>
                  <th className="px-5 py-3">Capacity</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedSections.map((sec) => {
                  const prog = scopedPrograms.find((p) => p.id === sec.programId);
                  const sess = scopedSessions.find(
                    (s) => s.id === sec.academicSessionId,
                  );
                  return (
                    <tr key={sec.id}>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-900">
                        {sec.name}
                        <p className="text-[11px] font-normal text-slate-500">
                          {sess?.title ?? "Session"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {prog?.code ?? "Program"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize text-slate-700">
                          {sec.shift}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                        {sec.capacity} seats
                      </td>
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingSection(sec.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Section"
                                aria-label={`Edit ${sec.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteSection(sec.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Section"
                                aria-label={`Delete ${sec.name}`}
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
    </div>
  );
}
