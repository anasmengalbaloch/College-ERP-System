"use client";

import { useState } from "react";
import {
  BookOpen,
  CalendarClock,
  GraduationCap,
  Layers,
  Plus,
  Printer,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  createAllocationSchema,
  createCourseOfferingSchema,
  createCourseSchema,
  createStudySchemeSchema,
  createTimetableSlotSchema,
} from "@/features/academics/schemas";
import { useErp } from "@/features/platform/erp-context";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { cn } from "@/lib/utils/cn";

type AcademicTab = "courses" | "schemes" | "offerings" | "timetable";

const DAY_LABELS: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export default function AcademicsPage() {
  const {
    user,
    institutions,
    departments,
    programs,
    academicSessions,
    semesters,
    sections,
    managedUsers,
    courses,
    studySchemes,
    courseOfferings,
    courseAllocations,
    timetableSlots,
    addCourse,
    addStudySchemeEntry,
    addCourseOffering,
    transitionCourseOfferingStatus,
    allocateTeacherToOffering,
    addTimetableSlot,
    deleteCourse,
    deleteStudySchemeEntry,
    deleteCourseOffering,
    deleteTimetableSlot,
  } = useErp();

  const isSuperAdmin = getEffectiveRoles(user).includes("platform_super_admin");
  const canCreate = hasModulePermission(user, "academics", "create");
  const canUpdate = hasModulePermission(user, "academics", "update");
  const canDelete = hasModulePermission(user, "academics", "delete");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "inst-qgc-01",
  );
  const activeInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? selectedInstitutionId);

  const [tab, setTab] = useState<AcademicTab>("courses");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Course form
  const [crsDeptId, setCrsDeptId] = useState("");
  const [crsCode, setCrsCode] = useState("");
  const [crsTitle, setCrsTitle] = useState("");
  const [theoryCr, setTheoryCr] = useState("3");
  const [labCr, setLabCr] = useState("0");
  const [prereqId, setPrereqId] = useState("");

  // Study scheme form & filter
  const [ssProgramId, setSsProgramId] = useState("");
  const [ssSessionId, setSsSessionId] = useState("");
  const [ssSemester, setSsSemester] = useState("1");
  const [ssCourseId, setSsCourseId] = useState("");
  const [ssElective, setSsElective] = useState(false);
  const [schemeProgramFilter, setSchemeProgramFilter] = useState("all");

  // Offering & Allocation forms
  const [offCourseId, setOffCourseId] = useState("");
  const [offSemesterId, setOffSemesterId] = useState("");
  const [offSectionId, setOffSectionId] = useState("");
  const [allocOfferingId, setAllocOfferingId] = useState("");
  const [allocTeacherId, setAllocTeacherId] = useState("");

  // Timetable form
  const [ttOfferingId, setTtOfferingId] = useState("");
  const [ttDay, setTtDay] = useState("1");
  const [ttStart, setTtStart] = useState("09:00");
  const [ttEnd, setTtEnd] = useState("10:30");
  const [ttRoom, setTtRoom] = useState("");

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
  const scopedCourses = courses.filter(
    (c) => c.institutionId === activeInstitutionId,
  );
  const scopedSchemes = studySchemes.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedOfferings = courseOfferings.filter(
    (o) => o.institutionId === activeInstitutionId,
  );
  const scopedAllocations = courseAllocations.filter(
    (a) => a.institutionId === activeInstitutionId,
  );
  const scopedTimetable = timetableSlots.filter(
    (t) => t.institutionId === activeInstitutionId,
  );
  const scopedTeachers = managedUsers.filter(
    (u) =>
      u.institutionId === activeInstitutionId &&
      u.isActive &&
      (u.roles.includes("teacher") || u.roles.includes("hod")),
  );

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createCourseSchema.safeParse({
      institutionId: activeInstitutionId,
      departmentId: crsDeptId || scopedDepartments[0]?.id || "",
      courseCode: crsCode,
      title: crsTitle,
      theoryCredits: theoryCr,
      labCredits: labCr,
      prerequisiteCourseId: prereqId || null,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check course details.",
      });
      return;
    }
    try {
      const created = addCourse(parsed.data);
      setCrsCode("");
      setCrsTitle("");
      setPrereqId("");
      setFeedback({
        type: "success",
        text: `Course ${created.courseCode} — ${created.title} (${created.creditHours} Cr.Hrs) added.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to add course.",
      });
    }
  };

  const handleAddStudyScheme = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createStudySchemeSchema.safeParse({
      institutionId: activeInstitutionId,
      programId: ssProgramId || scopedPrograms[0]?.id || "",
      academicSessionId: ssSessionId || scopedSessions[0]?.id || "",
      semesterNumber: ssSemester,
      courseId: ssCourseId || scopedCourses[0]?.id || "",
      isElective: ssElective,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check study scheme fields.",
      });
      return;
    }
    try {
      addStudySchemeEntry(parsed.data);
      setFeedback({
        type: "success",
        text: "Course added to program study scheme.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to map course.",
      });
    }
  };

  const handleAddOffering = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createCourseOfferingSchema.safeParse({
      institutionId: activeInstitutionId,
      courseId: offCourseId || scopedCourses[0]?.id || "",
      semesterId: offSemesterId || scopedSemesters[0]?.id || "",
      sectionId: offSectionId || null,
      maxMarks: 100,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check offering fields.",
      });
      return;
    }
    try {
      addCourseOffering(parsed.data);
      setFeedback({ type: "success", text: "Course offering opened." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to open offering.",
      });
    }
  };

  const handleAllocateTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createAllocationSchema.safeParse({
      institutionId: activeInstitutionId,
      courseOfferingId: allocOfferingId || scopedOfferings[0]?.id || "",
      teacherUserId: allocTeacherId || scopedTeachers[0]?.id || "",
      isPrimary: true,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Select offering and teacher.",
      });
      return;
    }
    try {
      allocateTeacherToOffering(parsed.data);
      setFeedback({
        type: "success",
        text: "Teacher allocated to course offering.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Allocation failed.",
      });
    }
  };

  const handleAddTimetableSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createTimetableSlotSchema.safeParse({
      institutionId: activeInstitutionId,
      courseOfferingId: ttOfferingId || scopedOfferings[0]?.id || "",
      dayOfWeek: ttDay,
      startTime: ttStart,
      endTime: ttEnd,
      roomLabel: ttRoom,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check timetable slot fields.",
      });
      return;
    }
    try {
      addTimetableSlot(parsed.data);
      setTtRoom("");
      setFeedback({
        type: "success",
        text: `Scheduled ${DAY_LABELS[Number(ttDay)]} ${ttStart}–${ttEnd} in ${parsed.data.roomLabel}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Timetable clash detected.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Academic Management & Timetable
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Phase 6 — Course catalog, credit hours, study schemes, course
            offerings, teacher allocations, and timetable builder.
          </p>
        </div>

        {isSuperAdmin && (
          <select
            value={activeInstitutionId}
            onChange={(e) => {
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
              key: "courses",
              label: `Courses Catalog (${scopedCourses.length})`,
              icon: BookOpen,
            },
            {
              key: "schemes",
              label: `Study Schemes (${scopedSchemes.length})`,
              icon: Layers,
            },
            {
              key: "offerings",
              label: `Offerings & Teachers (${scopedOfferings.length})`,
              icon: UserCheck,
            },
            {
              key: "timetable",
              label: `Timetable (${scopedTimetable.length})`,
              icon: CalendarClock,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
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

      {tab === "courses" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {canCreate && (
            <form
              onSubmit={handleAddCourse}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                Add Course / Subject
              </h2>
              <select
                value={crsDeptId || scopedDepartments[0]?.id || ""}
                onChange={(e) => setCrsDeptId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
              >
                {scopedDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={crsCode}
                onChange={(e) => setCrsCode(e.target.value)}
                placeholder="Course Code (e.g. CS-201)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase outline-none focus:border-teal-600"
              />
              <input
                type="text"
                value={crsTitle}
                onChange={(e) => setCrsTitle(e.target.value)}
                placeholder="Course Title (e.g. Data Structures)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Theory Cr.Hrs
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={theoryCr}
                    onChange={(e) => setTheoryCr(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Lab Cr.Hrs
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={labCr}
                    onChange={(e) => setLabCr(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <select
                value={prereqId}
                onChange={(e) => setPrereqId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
              >
                <option value="">No Prerequisite</option>
                {scopedCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Prereq: {c.courseCode} — {c.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />
                Add Course
              </button>
            </form>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate ? "lg:col-span-8" : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Course Title</th>
                  <th className="px-5 py-3">Credit Hours</th>
                  <th className="px-5 py-3">Prerequisite</th>
                  {canDelete && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedCourses.map((crs) => {
                  const dept = scopedDepartments.find(
                    (d) => d.id === crs.departmentId,
                  );
                  const prereq = scopedCourses.find(
                    (c) => c.id === crs.prerequisiteCourseId,
                  );
                  return (
                    <tr key={crs.id}>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700">
                        {crs.courseCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {crs.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {dept?.name ?? "Department"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        <span className="font-semibold">{crs.creditHours}</span>{" "}
                        ({crs.theoryCredits}+{crs.labCredits})
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {prereq ? prereq.courseCode : "—"}
                      </td>
                      {canDelete && (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteCourse(crs.id)}
                            className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Delete Course"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      {tab === "schemes" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {canCreate && (
            <form
              onSubmit={handleAddStudyScheme}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                Map Course to Study Scheme
              </h2>
              <select
                value={ssProgramId || scopedPrograms[0]?.id || ""}
                onChange={(e) => setSsProgramId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {scopedPrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
              <select
                value={ssSessionId || scopedSessions[0]?.id || ""}
                onChange={(e) => setSsSessionId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {scopedSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={ssSemester}
                  onChange={(e) => setSsSemester(e.target.value)}
                  placeholder="Sem #"
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <select
                  value={ssCourseId || scopedCourses[0]?.id || ""}
                  onChange={(e) => setSsCourseId(e.target.value)}
                  className="col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.courseCode} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={ssElective}
                  onChange={(e) => setSsElective(e.target.checked)}
                  className="accent-teal-600"
                />
                Elective Course
              </label>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />
                Add to Study Scheme
              </button>
            </form>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate ? "lg:col-span-8" : "lg:col-span-12",
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/60 px-5 py-3">
              <span className="text-xs font-semibold text-slate-700">
                Program Study Schemes
              </span>
              <select
                value={schemeProgramFilter}
                onChange={(e) => setSchemeProgramFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-teal-600"
              >
                <option value="all">All Programs</option>
                {scopedPrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Program & Session</th>
                  <th className="px-5 py-3">Semester</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Type</th>
                  {canDelete && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedSchemes
                  .filter(
                    (entry) =>
                      schemeProgramFilter === "all" ||
                      entry.programId === schemeProgramFilter,
                  )
                  .sort((a, b) => a.semesterNumber - b.semesterNumber)
                  .map((entry) => {
                  const prog = scopedPrograms.find(
                    (p) => p.id === entry.programId,
                  );
                  const sess = scopedSessions.find(
                    (s) => s.id === entry.academicSessionId,
                  );
                  const crs = scopedCourses.find(
                    (c) => c.id === entry.courseId,
                  );
                  return (
                    <tr key={entry.id}>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-900">
                        {prog?.code ?? "Program"} ({sess?.title ?? "Session"})
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        Semester {entry.semesterNumber}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-800">
                        <span className="font-mono font-bold text-teal-700">
                          {crs?.courseCode}
                        </span>{" "}
                        — {crs?.title} ({crs?.creditHours} Cr.Hrs)
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {entry.isElective ? "Elective" : "Core"}
                        </span>
                      </td>
                      {canDelete && (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteStudySchemeEntry(entry.id)}
                            className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Remove from Study Scheme"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      {tab === "offerings" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            {canCreate && (
              <form
                onSubmit={handleAddOffering}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  Open Course Offering
                </h2>
                <select
                  value={offCourseId || scopedCourses[0]?.id || ""}
                  onChange={(e) => setOffCourseId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.courseCode} — {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={offSemesterId || scopedSemesters[0]?.id || ""}
                  onChange={(e) => setOffSemesterId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedSemesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
                <select
                  value={offSectionId}
                  onChange={(e) => setOffSectionId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">All Sections / Combined</option>
                  {scopedSections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} ({sec.shift})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Create Offering
                </button>
              </form>
            )}

            {canUpdate && (
              <form
                onSubmit={handleAllocateTeacher}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <GraduationCap className="h-4 w-4 text-teal-600" />
                  Allocate Teacher
                </h2>
                <select
                  value={allocOfferingId || scopedOfferings[0]?.id || ""}
                  onChange={(e) => setAllocOfferingId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedOfferings.map((o) => {
                    const c = scopedCourses.find((cr) => cr.id === o.courseId);
                    return (
                      <option key={o.id} value={o.id}>
                        {c?.courseCode} — {c?.title}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={allocTeacherId || scopedTeachers[0]?.id || ""}
                  onChange={(e) => setAllocTeacherId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.designation})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Assign Teacher
                </button>
              </form>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Course Offering</th>
                  <th className="px-5 py-3">Semester / Section</th>
                  <th className="px-5 py-3">Allocated Teacher(s)</th>
                  <th className="px-5 py-3">Status</th>
                  {canDelete && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedOfferings.map((off) => {
                  const crs = scopedCourses.find((c) => c.id === off.courseId);
                  const sem = scopedSemesters.find(
                    (s) => s.id === off.semesterId,
                  );
                  const sec = scopedSections.find(
                    (s) => s.id === off.sectionId,
                  );
                  const allocs = scopedAllocations.filter(
                    (a) => a.courseOfferingId === off.id,
                  );
                  return (
                    <tr key={off.id}>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-900">
                        <span className="font-mono font-bold text-teal-700">
                          {crs?.courseCode}
                        </span>{" "}
                        — {crs?.title}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {sem?.title ?? "Semester"}{" "}
                        {sec ? `• ${sec.name}` : ""}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        {allocs.length > 0 ? (
                          allocs.map((a) => {
                            const teacher = managedUsers.find(
                              (u) => u.id === a.teacherUserId,
                            );
                            return (
                              <span
                                key={a.id}
                                className="mr-1.5 inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                              >
                                {teacher?.fullName ?? a.teacherUserId}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        {canUpdate ? (
                          <select
                            value={off.status}
                            disabled={off.status === "locked"}
                            onChange={(e) => {
                              try {
                                transitionCourseOfferingStatus(
                                  off.id,
                                  e.target.value as typeof off.status,
                                );
                                setFeedback({
                                  type: "success",
                                  text: `${crs?.courseCode ?? "Offering"} status set to ${e.target.value}.`,
                                });
                              } catch (err) {
                                setFeedback({
                                  type: "error",
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : "Status update failed.",
                                });
                              }
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold capitalize text-slate-700 disabled:bg-slate-100"
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                            <option value="locked">Locked</option>
                          </select>
                        ) : (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                            {off.status.replace("_", " ")}
                          </span>
                        )}
                      </td>
                      {canDelete && (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteCourseOffering(off.id)}
                            className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Delete Offering"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      {tab === "timetable" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {canCreate && (
            <form
              onSubmit={handleAddTimetableSlot}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                Schedule Timetable Slot
              </h2>
              <select
                value={ttOfferingId || scopedOfferings[0]?.id || ""}
                onChange={(e) => setTtOfferingId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {scopedOfferings.map((o) => {
                  const c = scopedCourses.find((cr) => cr.id === o.courseId);
                  return (
                    <option key={o.id} value={o.id}>
                      {c?.courseCode} — {c?.title}
                    </option>
                  );
                })}
              </select>
              <select
                value={ttDay}
                onChange={(e) => setTtDay(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {Object.entries(DAY_LABELS).map(([num, label]) => (
                  <option key={num} value={num}>
                    {label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="time"
                  value={ttStart}
                  onChange={(e) => setTtStart(e.target.value)}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <input
                  type="time"
                  value={ttEnd}
                  onChange={(e) => setTtEnd(e.target.value)}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                value={ttRoom}
                onChange={(e) => setTtRoom(e.target.value)}
                placeholder="Room / Lab (e.g. Room 202)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Add Timetable Slot
              </button>
            </form>
          )}

          <div
            className={cn(
              "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs",
              canCreate ? "lg:col-span-8" : "lg:col-span-12",
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/60 px-5 py-3">
              <span className="text-xs font-semibold text-slate-700">
                Weekly Class Schedule (Room & Teacher Clash Guarded)
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Timetable
              </button>
            </div>
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Day</th>
                  <th className="px-5 py-3">Time</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Room</th>
                  {canDelete && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...scopedTimetable]
                  .sort((a, b) =>
                    a.dayOfWeek !== b.dayOfWeek
                      ? a.dayOfWeek - b.dayOfWeek
                      : a.startTime.localeCompare(b.startTime),
                  )
                  .map((slot) => {
                  const off = scopedOfferings.find(
                    (o) => o.id === slot.courseOfferingId,
                  );
                  const crs = scopedCourses.find(
                    (c) => c.id === off?.courseId,
                  );
                  return (
                    <tr key={slot.id}>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-900">
                        {DAY_LABELS[slot.dayOfWeek] ?? `Day ${slot.dayOfWeek}`}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                        {slot.startTime} – {slot.endTime}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-800">
                        <span className="font-mono font-bold text-teal-700">
                          {crs?.courseCode}
                        </span>{" "}
                        — {crs?.title}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {slot.roomLabel}
                        </span>
                      </td>
                      {canDelete && (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => deleteTimetableSlot(slot.id)}
                            className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                            title="Delete Timetable Slot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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
