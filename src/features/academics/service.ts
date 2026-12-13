import type {
  AcademicSession,
  ClassSection,
  DegreeProgram,
  Department,
  Semester,
} from "@/features/college-structure/types";
import type { ManagedUser } from "@/features/users/types";
import type { EmployeeRecord } from "@/features/attendance-hr/types";
import type {
  CreateAllocationInput,
  CreateCourseInput,
  CreateCourseOfferingInput,
  CreateStudySchemeInput,
  CreateTimetableSlotInput,
} from "./schemas";
import type {
  Course,
  CourseAllocation,
  CourseOffering,
  StudySchemeEntry,
  TimetableSlot,
} from "./types";

export function createCourseRecord(
  input: CreateCourseInput,
  existing: Course[],
  departments: Department[],
): Course {
  const dept = departments.find(
    (d) => d.id === input.departmentId && d.institutionId === input.institutionId,
  );
  if (!dept) {
    throw new Error("Selected department does not belong to this college.");
  }

  const normalizedCode = input.courseCode.trim().toUpperCase();
  const duplicate = existing.some(
    (c) =>
      c.institutionId === input.institutionId &&
      c.courseCode.toUpperCase() === normalizedCode,
  );
  if (duplicate) {
    throw new Error(
      `Course code "${normalizedCode}" already exists in this college.`,
    );
  }

  return {
    id: `crs-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    departmentId: input.departmentId,
    courseCode: normalizedCode,
    title: input.title.trim(),
    creditHours: input.theoryCredits + input.labCredits,
    theoryCredits: input.theoryCredits,
    labCredits: input.labCredits,
    prerequisiteCourseId: input.prerequisiteCourseId,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

export function updateCourseRecord(
  id: string,
  input: CreateCourseInput,
  existing: Course[],
  departments: Department[],
): Course {
  const course = existing.find((item) => item.id === id);
  if (!course || course.institutionId !== input.institutionId) {
    throw new Error("Course does not belong to this college.");
  }

  const updated = createCourseRecord(
    input,
    existing.filter((item) => item.id !== id),
    departments,
  );
  if (
    input.prerequisiteCourseId &&
    (input.prerequisiteCourseId === id ||
      !existing.some(
        (item) =>
          item.id === input.prerequisiteCourseId &&
          item.institutionId === input.institutionId,
      ))
  ) {
    throw new Error("Prerequisite course must belong to this college.");
  }

  return { ...updated, id, isActive: course.isActive, createdAt: course.createdAt };
}

export function createStudySchemeEntryRecord(
  input: CreateStudySchemeInput,
  existing: StudySchemeEntry[],
  programs: DegreeProgram[],
  sessions: AcademicSession[],
  courses: Course[],
): StudySchemeEntry {
  const validProgram = programs.some(
    (p) => p.id === input.programId && p.institutionId === input.institutionId,
  );
  const validSession = sessions.some(
    (s) =>
      s.id === input.academicSessionId &&
      s.institutionId === input.institutionId,
  );
  const validCourse = courses.some(
    (c) => c.id === input.courseId && c.institutionId === input.institutionId,
  );
  if (!validProgram || !validSession || !validCourse) {
    throw new Error(
      "Program, session, and course must belong to the same college.",
    );
  }

  const duplicate = existing.some(
    (e) =>
      e.institutionId === input.institutionId &&
      e.programId === input.programId &&
      e.academicSessionId === input.academicSessionId &&
      e.semesterNumber === input.semesterNumber &&
      e.courseId === input.courseId,
  );
  if (duplicate) {
    throw new Error(
      "This course is already mapped to the selected semester in the study scheme.",
    );
  }

  return {
    id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    ...input,
  };
}

export function updateStudySchemeEntryRecord(
  id: string,
  input: CreateStudySchemeInput,
  existing: StudySchemeEntry[],
  programs: DegreeProgram[],
  sessions: AcademicSession[],
  courses: Course[],
): StudySchemeEntry {
  const entry = existing.find((item) => item.id === id);
  if (!entry || entry.institutionId !== input.institutionId) {
    throw new Error("Study scheme entry does not belong to this college.");
  }

  const updated = createStudySchemeEntryRecord(
    input,
    existing.filter((item) => item.id !== id),
    programs,
    sessions,
    courses,
  );
  return { ...updated, id };
}

export function createCourseOfferingRecord(
  input: CreateCourseOfferingInput,
  existing: CourseOffering[],
  courses: Course[],
  semesters: Semester[],
): CourseOffering {
  const validCourse = courses.some(
    (c) => c.id === input.courseId && c.institutionId === input.institutionId,
  );
  const validSemester = semesters.some(
    (s) => s.id === input.semesterId && s.institutionId === input.institutionId,
  );
  if (!validCourse || !validSemester) {
    throw new Error("Course and semester must belong to the same college.");
  }

  const duplicate = existing.some(
    (o) =>
      o.institutionId === input.institutionId &&
      o.courseId === input.courseId &&
      o.semesterId === input.semesterId &&
      (o.sectionId ?? null) === (input.sectionId ?? null),
  );
  if (duplicate) {
    throw new Error("This course offering already exists for this semester/section.");
  }

  return {
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    courseId: input.courseId,
    semesterId: input.semesterId,
    sectionId: input.sectionId ?? null,
    maxMarks: input.maxMarks,
    status: "open",
  };
}

export function updateCourseOfferingRecord(
  id: string,
  input: CreateCourseOfferingInput,
  existing: CourseOffering[],
  courses: Course[],
  semesters: Semester[],
  sections: ClassSection[],
): CourseOffering {
  const offering = existing.find((item) => item.id === id);
  if (!offering || offering.institutionId !== input.institutionId) {
    throw new Error("Course offering does not belong to this college.");
  }
  if (
    input.sectionId &&
    !sections.some(
      (item) =>
        item.id === input.sectionId &&
        item.institutionId === input.institutionId,
    )
  ) {
    throw new Error("Selected section does not belong to this college.");
  }

  const updated = createCourseOfferingRecord(
    input,
    existing.filter((item) => item.id !== id),
    courses,
    semesters,
  );
  return { ...updated, id, status: offering.status };
}

export function createAllocationRecord(
  input: CreateAllocationInput,
  existing: CourseAllocation[],
  offerings: CourseOffering[],
  users: ManagedUser[],
  employees: EmployeeRecord[] = [],
): CourseAllocation {
  const hasTeacherUser = Boolean(input.teacherUserId);
  const hasTeacherEmployee = Boolean(input.teacherEmployeeId);
  if (hasTeacherUser === hasTeacherEmployee) {
    throw new Error("Select exactly one teacher account or faculty employee.");
  }

  const validOffering = offerings.some(
    (o) =>
      o.id === input.courseOfferingId &&
      o.institutionId === input.institutionId,
  );
  const validTeacher = hasTeacherUser
    ? users.some(
        (u) =>
          u.id === input.teacherUserId &&
          u.institutionId === input.institutionId &&
          u.isActive,
      )
    : employees.some(
        (employee) =>
          employee.id === input.teacherEmployeeId &&
          employee.institutionId === input.institutionId &&
          employee.employeeType === "faculty" &&
          employee.status === "active",
      );
  if (!validOffering || !validTeacher) {
    throw new Error(
      "Course offering and active teacher or faculty employee must belong to the same college.",
    );
  }

  const duplicate = existing.some(
    (a) =>
      a.courseOfferingId === input.courseOfferingId &&
      ((input.teacherUserId && a.teacherUserId === input.teacherUserId) ||
        (input.teacherEmployeeId &&
          a.teacherEmployeeId === input.teacherEmployeeId)),
  );
  if (duplicate) {
    throw new Error("Teacher is already allocated to this course offering.");
  }

  return {
    id: `alloc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    ...input,
    teacherUserId: input.teacherUserId ?? null,
    teacherEmployeeId: input.teacherEmployeeId ?? null,
  };
}

export function updateAllocationRecord(
  id: string,
  input: CreateAllocationInput,
  existing: CourseAllocation[],
  offerings: CourseOffering[],
  users: ManagedUser[],
  employees: EmployeeRecord[] = [],
): CourseAllocation {
  const allocation = existing.find((item) => item.id === id);
  if (!allocation || allocation.institutionId !== input.institutionId) {
    throw new Error("Teacher allocation does not belong to this college.");
  }

  const updated = createAllocationRecord(
    input,
    existing.filter((item) => item.id !== id),
    offerings,
    users,
    employees,
  );
  return { ...updated, id };
}

export function transitionCourseOfferingStatusRecord(
  offering: CourseOffering,
  nextStatus: CourseOffering["status"],
): CourseOffering {
  if (offering.status === "locked" && nextStatus !== "locked") {
    throw new Error("Locked course offerings cannot be reverted.");
  }
  return {
    ...offering,
    status: nextStatus,
  };
}

export function updateTimetableSlotRecord(
  id: string,
  input: CreateTimetableSlotInput,
  existing: TimetableSlot[],
  offerings: CourseOffering[],
  allocations: CourseAllocation[] = [],
): TimetableSlot {
  const slot = existing.find((item) => item.id === id);
  if (!slot || slot.institutionId !== input.institutionId) {
    throw new Error("Timetable slot does not belong to this college.");
  }

  const updated = createTimetableSlotRecord(
    input,
    existing.filter((item) => item.id !== id),
    offerings,
    allocations,
  );
  return { ...updated, id };
}

export function createTimetableSlotRecord(
  input: CreateTimetableSlotInput,
  existing: TimetableSlot[],
  offerings: CourseOffering[],
  allocations: CourseAllocation[] = [],
): TimetableSlot {
  const validOffering = offerings.some(
    (o) =>
      o.id === input.courseOfferingId &&
      o.institutionId === input.institutionId,
  );
  if (!validOffering) {
    throw new Error("Course offering does not belong to this college.");
  }

  const normalizedRoom = input.roomLabel.trim().toLowerCase();
  const roomClash = existing.some(
    (slot) =>
      slot.institutionId === input.institutionId &&
      slot.dayOfWeek === input.dayOfWeek &&
      slot.roomLabel.trim().toLowerCase() === normalizedRoom &&
      input.startTime < slot.endTime &&
      input.endTime > slot.startTime,
  );
  if (roomClash) {
    throw new Error(
      `Room "${input.roomLabel}" already has a scheduled class during ${input.startTime}–${input.endTime}.`,
    );
  }

  if (allocations.length > 0) {
    const targetTeachers = new Set(
      allocations
        .filter(
          (a) =>
            a.institutionId === input.institutionId &&
            a.courseOfferingId === input.courseOfferingId,
        )
        .map((allocation) =>
          allocation.teacherUserId
            ? `user:${allocation.teacherUserId}`
            : allocation.teacherEmployeeId
              ? `employee:${allocation.teacherEmployeeId}`
              : null,
        )
        .filter((teacher): teacher is string => teacher !== null),
    );
    if (targetTeachers.size > 0) {
      const teacherClash = existing.some((slot) => {
        if (
          slot.institutionId !== input.institutionId ||
          slot.dayOfWeek !== input.dayOfWeek ||
          !(input.startTime < slot.endTime && input.endTime > slot.startTime)
        ) {
          return false;
        }
        return allocations.some(
          (allocation) => {
            if (allocation.courseOfferingId !== slot.courseOfferingId) {
              return false;
            }
            const teacherKey = allocation.teacherUserId
              ? `user:${allocation.teacherUserId}`
              : allocation.teacherEmployeeId
                ? `employee:${allocation.teacherEmployeeId}`
                : null;
            return teacherKey !== null && targetTeachers.has(teacherKey);
          },
        );
      });
      if (teacherClash) {
        throw new Error(
          `Assigned teacher already has a clash on this day between ${input.startTime}–${input.endTime}.`,
        );
      }
    }
  }

  return {
    id: `tt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    courseOfferingId: input.courseOfferingId,
    dayOfWeek: input.dayOfWeek as TimetableSlot["dayOfWeek"],
    startTime: input.startTime,
    endTime: input.endTime,
    roomLabel: input.roomLabel.trim(),
  };
}
