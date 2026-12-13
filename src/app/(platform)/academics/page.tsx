"use client";

import { useState } from "react";
import {
  BookOpen,
  CalendarClock,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Printer,
  Trash2,
  UserCheck,
} from "lucide-react";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import {
  createAllocationSchema,
  createCourseOfferingSchema,
  createCourseSchema,
  createStudySchemeSchema,
  createTimetableSlotSchema,
} from "@/features/academics/schemas";
import { useErp } from "@/features/platform/erp-context";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import { cn } from "@/lib/utils/cn";

type AcademicTab = "courses" | "schemes" | "offerings" | "timetable";

interface TeacherOption {
  value: string;
  kind: "user" | "employee";
  id: string;
  fullName: string;
  designation: string;
}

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
    employees,
    courses,
    studySchemes,
    courseOfferings,
    courseAllocations,
    timetableSlots,
    addCourse,
    updateCourse,
    addStudySchemeEntry,
    updateStudySchemeEntry,
    addCourseOffering,
    updateCourseOffering,
    transitionCourseOfferingStatus,
    allocateTeacherToOffering,
    updateTeacherAllocation,
    addTimetableSlot,
    updateTimetableSlot,
    deleteCourse,
    deleteStudySchemeEntry,
    deleteCourseOffering,
    deleteTeacherAllocation,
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
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null);
  const [editingOfferingId, setEditingOfferingId] = useState<string | null>(null);
  const [editingAllocationId, setEditingAllocationId] = useState<string | null>(null);
  const [editingTimetableSlotId, setEditingTimetableSlotId] = useState<string | null>(null);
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
  const [offMaxMarks, setOffMaxMarks] = useState("100");
  const [allocOfferingId, setAllocOfferingId] = useState("");
  const [allocTeacherId, setAllocTeacherId] = useState("");
  const [allocIsPrimary, setAllocIsPrimary] = useState(true);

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
  const scopedTeacherUsers = managedUsers.filter(
    (u) =>
      u.institutionId === activeInstitutionId &&
      u.isActive &&
      (u.roles.includes("teacher") || u.roles.includes("hod")),
  );
  const linkedTeacherUserIds = new Set(
    scopedTeacherUsers.map((teacher) => teacher.id),
  );
  const teacherOptions: TeacherOption[] = [
    ...scopedTeacherUsers.map((teacher) => ({
      value: `user:${teacher.id}`,
      kind: "user" as const,
      id: teacher.id,
      fullName: teacher.fullName,
      designation: teacher.designation,
    })),
    ...employees
      .filter(
        (employee) =>
          employee.institutionId === activeInstitutionId &&
          employee.employeeType === "faculty" &&
          employee.status === "active" &&
          (!employee.userId || !linkedTeacherUserIds.has(employee.userId)),
      )
      .map((employee) => ({
        value: `employee:${employee.id}`,
        kind: "employee" as const,
        id: employee.id,
        fullName: employee.fullName,
        designation: employee.designation,
      })),
  ];

  const startEditingCourse = (id: string) => {
    const course = scopedCourses.find((item) => item.id === id);
    if (!course) return;
    setEditingCourseId(id);
    setCrsDeptId(course.departmentId);
    setCrsCode(course.courseCode);
    setCrsTitle(course.title);
    setTheoryCr(String(course.theoryCredits));
    setLabCr(String(course.labCredits));
    setPrereqId(course.prerequisiteCourseId ?? "");
    setFeedback(null);
  };

  const startEditingScheme = (id: string) => {
    const entry = scopedSchemes.find((item) => item.id === id);
    if (!entry) return;
    setEditingSchemeId(id);
    setSsProgramId(entry.programId);
    setSsSessionId(entry.academicSessionId);
    setSsSemester(String(entry.semesterNumber));
    setSsCourseId(entry.courseId);
    setSsElective(entry.isElective);
    setFeedback(null);
  };

  const startEditingOffering = (id: string) => {
    const offering = scopedOfferings.find((item) => item.id === id);
    if (!offering) return;
    setEditingOfferingId(id);
    setOffCourseId(offering.courseId);
    setOffSemesterId(offering.semesterId);
    setOffSectionId(offering.sectionId ?? "");
    setOffMaxMarks(String(offering.maxMarks));
    setFeedback(null);
  };

  const startEditingAllocation = (id: string) => {
    const allocation = scopedAllocations.find((item) => item.id === id);
    if (!allocation) return;
    setEditingAllocationId(id);
    setAllocOfferingId(allocation.courseOfferingId);
    setAllocTeacherId(
      allocation.teacherUserId
        ? `user:${allocation.teacherUserId}`
        : allocation.teacherEmployeeId
          ? `employee:${allocation.teacherEmployeeId}`
          : "",
    );
    setAllocIsPrimary(allocation.isPrimary);
    setFeedback(null);
  };

  const startEditingTimetableSlot = (id: string) => {
    const slot = scopedTimetable.find((item) => item.id === id);
    if (!slot) return;
    setEditingTimetableSlotId(id);
    setTtOfferingId(slot.courseOfferingId);
    setTtDay(String(slot.dayOfWeek));
    setTtStart(slot.startTime);
    setTtEnd(slot.endTime);
    setTtRoom(slot.roomLabel);
    setFeedback(null);
  };

  const cancelCourseEdit = () => {
    setEditingCourseId(null);
    setCrsDeptId("");
    setCrsCode("");
    setCrsTitle("");
    setTheoryCr("3");
    setLabCr("0");
    setPrereqId("");
  };

  const cancelSchemeEdit = () => {
    setEditingSchemeId(null);
    setSsProgramId("");
    setSsSessionId("");
    setSsSemester("1");
    setSsCourseId("");
    setSsElective(false);
  };

  const cancelOfferingEdit = () => {
    setEditingOfferingId(null);
    setOffCourseId("");
    setOffSemesterId("");
    setOffSectionId("");
    setOffMaxMarks("100");
  };

  const cancelAllocationEdit = () => {
    setEditingAllocationId(null);
    setAllocOfferingId("");
    setAllocTeacherId("");
    setAllocIsPrimary(true);
  };

  const cancelTimetableEdit = () => {
    setEditingTimetableSlotId(null);
    setTtOfferingId("");
    setTtDay("1");
    setTtStart("09:00");
    setTtEnd("10:30");
    setTtRoom("");
  };

  const handleDeleteAllocation = (id: string) => {
    deleteTeacherAllocation(id);
    if (editingAllocationId === id) cancelAllocationEdit();
  };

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
      const created = editingCourseId
        ? updateCourse(editingCourseId, parsed.data)
        : addCourse(parsed.data);
      const wasEditing = Boolean(editingCourseId);
      setEditingCourseId(null);
      setCrsCode("");
      setCrsTitle("");
      setPrereqId("");
      setFeedback({
        type: "success",
        text: `Course ${created.courseCode} — ${created.title} (${created.creditHours} Cr.Hrs) ${wasEditing ? "updated" : "added"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save course.",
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
      if (editingSchemeId) {
        updateStudySchemeEntry(editingSchemeId, parsed.data);
      } else {
        addStudySchemeEntry(parsed.data);
      }
      const wasEditing = Boolean(editingSchemeId);
      cancelSchemeEdit();
      setFeedback({
        type: "success",
        text: wasEditing
          ? "Study scheme entry updated."
          : "Course added to program study scheme.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save study scheme entry.",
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
      maxMarks: offMaxMarks,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check offering fields.",
      });
      return;
    }
    try {
      if (editingOfferingId) {
        updateCourseOffering(editingOfferingId, parsed.data);
      } else {
        addCourseOffering(parsed.data);
      }
      const wasEditing = Boolean(editingOfferingId);
      cancelOfferingEdit();
      setFeedback({
        type: "success",
        text: wasEditing ? "Course offering updated." : "Course offering opened.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save offering.",
      });
    }
  };

  const handleAllocateTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedTeacher =
      teacherOptions.find((teacher) => teacher.value === allocTeacherId) ??
      teacherOptions[0];
    const parsed = createAllocationSchema.safeParse({
      institutionId: activeInstitutionId,
      courseOfferingId: allocOfferingId || scopedOfferings[0]?.id || "",
      teacherUserId:
        selectedTeacher?.kind === "user" ? selectedTeacher.id : undefined,
      teacherEmployeeId:
        selectedTeacher?.kind === "employee" ? selectedTeacher.id : undefined,
      isPrimary: allocIsPrimary,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Select offering and teacher.",
      });
      return;
    }
    try {
      if (editingAllocationId) {
        updateTeacherAllocation(editingAllocationId, parsed.data);
      } else {
        allocateTeacherToOffering(parsed.data);
      }
      const wasEditing = Boolean(editingAllocationId);
      cancelAllocationEdit();
      setFeedback({
        type: "success",
        text: wasEditing
          ? "Teacher allocation updated."
          : "Teacher allocated to course offering.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save teacher allocation.",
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
      if (editingTimetableSlotId) {
        updateTimetableSlot(editingTimetableSlotId, parsed.data);
      } else {
        addTimetableSlot(parsed.data);
      }
      const wasEditing = Boolean(editingTimetableSlotId);
      cancelTimetableEdit();
      setFeedback({
        type: "success",
        text: `${wasEditing ? "Updated" : "Scheduled"} ${DAY_LABELS[Number(ttDay)]} ${ttStart}–${ttEnd} in ${parsed.data.roomLabel}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save timetable slot.",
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
          <label className="block text-[11px] font-semibold text-slate-600">
            Active College
            <select
              value={activeInstitutionId}
              onChange={(e) => {
                setSelectedInstitutionId(e.target.value);
                cancelCourseEdit();
                cancelSchemeEdit();
                cancelOfferingEdit();
                cancelAllocationEdit();
                cancelTimetableEdit();
                setFeedback(null);
              }}
              className="mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.code} — {inst.name}
                </option>
              ))}
            </select>
          </label>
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
          {(canCreate || (canUpdate && editingCourseId !== null)) && (
            <FormDisclosure
              title="Course / Subject Details"
              defaultOpen={editingCourseId !== null}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddCourse}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editingCourseId ? "Edit Course / Subject" : "Add Course / Subject"}
              </h2>
              <label className="block text-[11px] font-semibold text-slate-600">
                Department
                <select
                  value={crsDeptId || scopedDepartments[0]?.id || ""}
                  onChange={(e) => setCrsDeptId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
                >
                  {scopedDepartments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </label>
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
              <label className="block text-[11px] font-semibold text-slate-600">
                Prerequisite Course
                <select
                  value={prereqId}
                  onChange={(e) => setPrereqId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-teal-600"
                >
                  <option value="">No Prerequisite</option>
                  {scopedCourses
                    .filter((course) => course.id !== editingCourseId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        Prereq: {c.courseCode} — {c.title}
                      </option>
                    ))}
                </select>
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editingCourseId ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editingCourseId ? "Save Course" : "Add Course"}
                </button>
                {editingCourseId && (
                  <button
                    type="button"
                    onClick={cancelCourseEdit}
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
              canCreate || (canUpdate && editingCourseId !== null)
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Course Title</th>
                  <th className="px-5 py-3">Credit Hours</th>
                  <th className="px-5 py-3">Prerequisite</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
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
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingCourse(crs.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Course"
                                aria-label={`Edit ${crs.courseCode}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteCourse(crs.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Course"
                                aria-label={`Delete ${crs.courseCode}`}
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

      {tab === "schemes" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editingSchemeId !== null)) && (
            <FormDisclosure
              title="Study Scheme Entry"
              defaultOpen={editingSchemeId !== null}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddStudyScheme}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editingSchemeId
                  ? "Edit Study Scheme Entry"
                  : "Map Course to Study Scheme"}
              </h2>
              <label className="block text-[11px] font-semibold text-slate-600">
                Degree Program
                <select
                  value={ssProgramId || scopedPrograms[0]?.id || ""}
                  onChange={(e) => setSsProgramId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedPrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[11px] font-semibold text-slate-600">
                Academic Session
                <select
                  value={ssSessionId || scopedSessions[0]?.id || ""}
                  onChange={(e) => setSsSessionId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block text-[10px] font-semibold text-slate-600">
                  Semester #
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={ssSemester}
                    onChange={(e) => setSsSemester(e.target.value)}
                    placeholder="e.g. 1"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </label>
                <label className="col-span-2 block text-[10px] font-semibold text-slate-600">
                  Course
                  <select
                    value={ssCourseId || scopedCourses[0]?.id || ""}
                    onChange={(e) => setSsCourseId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {scopedCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.courseCode} — {c.title}
                      </option>
                    ))}
                  </select>
                </label>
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
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editingSchemeId ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editingSchemeId ? "Save Scheme Entry" : "Add to Study Scheme"}
                </button>
                {editingSchemeId && (
                  <button
                    type="button"
                    onClick={cancelSchemeEdit}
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
              canCreate || (canUpdate && editingSchemeId !== null)
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/60 px-5 py-3">
              <span className="text-xs font-semibold text-slate-700">
                Program Study Schemes
              </span>
              <select
                value={schemeProgramFilter}
                onChange={(e) => setSchemeProgramFilter(e.target.value)}
                aria-label="Filter study schemes by program"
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
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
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
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingScheme(entry.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Study Scheme Entry"
                                aria-label={`Edit study scheme ${crs?.courseCode ?? entry.courseId}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteStudySchemeEntry(entry.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Remove from Study Scheme"
                                aria-label={`Remove ${crs?.courseCode ?? entry.courseId} from study scheme`}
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

      {tab === "offerings" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            {(canCreate || (canUpdate && editingOfferingId !== null)) && (
              <FormDisclosure
                title="Course Offering Details"
                defaultOpen={editingOfferingId !== null}
              >
              <form
                onSubmit={handleAddOffering}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  {editingOfferingId ? "Edit Course Offering" : "Open Course Offering"}
                </h2>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Course
                  <select
                    value={offCourseId || scopedCourses[0]?.id || ""}
                    onChange={(e) => setOffCourseId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {scopedCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.courseCode} — {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Semester
                  <select
                    value={offSemesterId || scopedSemesters[0]?.id || ""}
                    onChange={(e) => setOffSemesterId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {scopedSemesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Section
                  <select
                    value={offSectionId}
                    onChange={(e) => setOffSectionId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">All Sections / Combined</option>
                    {scopedSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name} ({sec.shift})
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Maximum Marks
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={offMaxMarks}
                    onChange={(e) => setOffMaxMarks(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    {editingOfferingId ? "Save Offering" : "Create Offering"}
                  </button>
                  {editingOfferingId && (
                    <button
                      type="button"
                      onClick={cancelOfferingEdit}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
              </FormDisclosure>
            )}

            {(canUpdate || editingAllocationId !== null) && (
              <FormDisclosure
                title="Teacher Allocation Details"
                defaultOpen={editingAllocationId !== null}
              >
              <form
                onSubmit={handleAllocateTeacher}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <GraduationCap className="h-4 w-4 text-teal-600" />
                  {editingAllocationId
                    ? "Edit Teacher Allocation"
                    : "Allocate Teacher"}
                </h2>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Course Offering
                  <select
                    value={allocOfferingId || scopedOfferings[0]?.id || ""}
                    onChange={(e) => setAllocOfferingId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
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
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Teacher
                  <select
                    value={allocTeacherId || teacherOptions[0]?.value || ""}
                    onChange={(e) => setAllocTeacherId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {teacherOptions.length === 0 ? (
                      <option value="">
                        No active teaching faculty — add faculty in HR
                      </option>
                    ) : (
                      teacherOptions.map((teacher) => (
                        <option key={teacher.value} value={teacher.value}>
                          {teacher.fullName} ({teacher.designation})
                        </option>
                      ))
                    )}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={allocIsPrimary}
                    onChange={(e) => setAllocIsPrimary(e.target.checked)}
                    className="accent-teal-600"
                  />
                  Primary teacher
                </label>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {editingAllocationId ? "Save Allocation" : "Assign Teacher"}
                </button>
                {editingAllocationId && (
                  <button
                    type="button"
                    onClick={cancelAllocationEdit}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </form>
              </FormDisclosure>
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
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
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
                            const teacher = a.teacherUserId
                              ? managedUsers.find(
                                  (u) => u.id === a.teacherUserId,
                                )
                              : employees.find(
                                  (employee) =>
                                    employee.id === a.teacherEmployeeId,
                                );
                            const teacherName =
                              teacher?.fullName ??
                              a.teacherEmployeeId ??
                              a.teacherUserId ??
                              "Unassigned teacher";
                            return (
                              <span
                                key={a.id}
                                className="mr-1.5 inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                              >
                                {teacherName}
                                {canUpdate && (
                                  <button
                                    type="button"
                                    onClick={() => startEditingAllocation(a.id)}
                                    className="rounded p-0.5 hover:bg-indigo-100"
                                    title="Edit Teacher Allocation"
                                    aria-label={`Edit allocation for ${teacherName}`}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAllocation(a.id)}
                                    className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
                                    title="Remove Teacher Allocation"
                                    aria-label={`Remove allocation for ${teacherName}`}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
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
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingOffering(off.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Offering"
                                aria-label={`Edit offering ${crs?.courseCode ?? off.id}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteCourseOffering(off.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Offering"
                                aria-label={`Delete offering ${crs?.courseCode ?? off.id}`}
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

      {tab === "timetable" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {(canCreate || (canUpdate && editingTimetableSlotId !== null)) && (
            <FormDisclosure
              title="Timetable Slot Details"
              defaultOpen={editingTimetableSlotId !== null}
              className="lg:col-span-4"
            >
            <form
              onSubmit={handleAddTimetableSlot}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {editingTimetableSlotId
                  ? "Edit Timetable Slot"
                  : "Schedule Timetable Slot"}
              </h2>
              <label className="block text-[11px] font-semibold text-slate-600">
                Course Offering
                <select
                  value={ttOfferingId || scopedOfferings[0]?.id || ""}
                  onChange={(e) => setTtOfferingId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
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
              </label>
              <label className="block text-[11px] font-semibold text-slate-600">
                Day of Week
                <select
                  value={ttDay}
                  onChange={(e) => setTtDay(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {Object.entries(DAY_LABELS).map(([num, label]) => (
                    <option key={num} value={num}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Start Time
                  <input
                    type="time"
                    value={ttStart}
                    onChange={(e) => setTtStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  End Time
                  <input
                    type="time"
                    value={ttEnd}
                    onChange={(e) => setTtEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </label>
              </div>
              <input
                type="text"
                value={ttRoom}
                onChange={(e) => setTtRoom(e.target.value)}
                placeholder="Room / Lab (e.g. Room 202)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {editingTimetableSlotId ? "Save Slot" : "Add Timetable Slot"}
                </button>
                {editingTimetableSlotId && (
                  <button
                    type="button"
                    onClick={cancelTimetableEdit}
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
              canCreate || (canUpdate && editingTimetableSlotId !== null)
                ? "lg:col-span-8"
                : "lg:col-span-12",
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/60 px-5 py-3">
              <span className="text-xs font-semibold text-slate-700">
                Weekly Class Schedule (Room & Teacher Clash Guarded)
              </span>
              <button
                type="button"
                onClick={() => void openPrintablePdf("Academic Timetable")}
                className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Preview / Save PDF
              </button>
            </div>
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Day</th>
                  <th className="px-5 py-3">Time</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Room</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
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
                      {(canUpdate || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => startEditingTimetableSlot(slot.id)}
                                className="rounded-lg bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-100"
                                title="Edit Timetable Slot"
                                aria-label={`Edit timetable slot ${slot.dayOfWeek} ${slot.startTime}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteTimetableSlot(slot.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete Timetable Slot"
                                aria-label={`Delete timetable slot ${slot.dayOfWeek} ${slot.startTime}`}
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
