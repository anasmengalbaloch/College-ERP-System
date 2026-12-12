import type {
  CreateAcademicSessionInput,
  CreateDepartmentInput,
  CreateProgramInput,
  CreateSectionInput,
  CreateSemesterInput,
} from "./schemas";
import type {
  AcademicSession,
  ClassSection,
  DegreeProgram,
  Department,
  Semester,
  SemesterStatus,
} from "./types";

export function createDepartmentRecord(
  input: CreateDepartmentInput,
  existing: Department[],
): Department {
  const normalizedCode = input.code.trim().toUpperCase();
  const duplicate = existing.some(
    (d) =>
      d.institutionId === input.institutionId &&
      d.code.toUpperCase() === normalizedCode,
  );
  if (duplicate) {
    throw new Error(
      `Department code "${normalizedCode}" already exists in this college.`,
    );
  }

  return {
    id: `dept-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    code: normalizedCode,
    name: input.name.trim(),
    facultyGroup: input.facultyGroup.trim(),
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

export function createProgramRecord(
  input: CreateProgramInput,
  existing: DegreeProgram[],
  departments: Department[],
): DegreeProgram {
  const dept = departments.find(
    (d) =>
      d.id === input.departmentId && d.institutionId === input.institutionId,
  );
  if (!dept) {
    throw new Error("Selected department does not belong to this college.");
  }

  const normalizedCode = input.code.trim().toUpperCase();
  const duplicate = existing.some(
    (p) =>
      p.institutionId === input.institutionId &&
      p.code.toUpperCase() === normalizedCode,
  );
  if (duplicate) {
    throw new Error(
      `Program code "${normalizedCode}" already exists in this college.`,
    );
  }

  return {
    id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    departmentId: input.departmentId,
    code: normalizedCode,
    name: input.name.trim(),
    degreeLevel: input.degreeLevel,
    totalSemesters: input.totalSemesters,
    durationYears: input.durationYears,
    minCreditHours: input.minCreditHours,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

export function createAcademicSessionRecord(
  input: CreateAcademicSessionInput,
  existing: AcademicSession[],
): AcademicSession {
  const normalizedCode = input.code.trim().toUpperCase();
  const duplicate = existing.some(
    (s) =>
      s.institutionId === input.institutionId &&
      s.code.toUpperCase() === normalizedCode,
  );
  if (duplicate) {
    throw new Error(
      `Academic session "${normalizedCode}" already exists in this college.`,
    );
  }

  return {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    code: normalizedCode,
    title: input.title.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    isCurrent: input.isCurrent,
    createdAt: new Date().toISOString(),
  };
}

export function createSemesterRecord(
  input: CreateSemesterInput,
  sessions: AcademicSession[],
): Semester {
  const session = sessions.find(
    (s) =>
      s.id === input.academicSessionId &&
      s.institutionId === input.institutionId,
  );
  if (!session) {
    throw new Error("Selected academic session does not belong to this college.");
  }

  return {
    id: `sem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    academicSessionId: input.academicSessionId,
    programId: input.programId,
    semesterNumber: input.semesterNumber,
    title: input.title.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    status: "upcoming",
    createdAt: new Date().toISOString(),
  };
}

export function transitionSemesterStatusRecord(
  semester: Semester,
  nextStatus: SemesterStatus,
): Semester {
  return {
    ...semester,
    status: nextStatus,
  };
}

export function createSectionRecord(
  input: CreateSectionInput,
  existing: ClassSection[],
  programs: DegreeProgram[],
  sessions: AcademicSession[],
): ClassSection {
  const programOk = programs.some(
    (p) => p.id === input.programId && p.institutionId === input.institutionId,
  );
  const sessionOk = sessions.some(
    (s) =>
      s.id === input.academicSessionId &&
      s.institutionId === input.institutionId,
  );
  if (!programOk || !sessionOk) {
    throw new Error(
      "Program and academic session must belong to the selected college.",
    );
  }

  const normalizedName = input.name.trim();
  const duplicate = existing.some(
    (sec) =>
      sec.institutionId === input.institutionId &&
      sec.programId === input.programId &&
      sec.academicSessionId === input.academicSessionId &&
      sec.name.toLowerCase() === normalizedName.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(
      `Section "${normalizedName}" already exists for this program and session.`,
    );
  }

  return {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    programId: input.programId,
    academicSessionId: input.academicSessionId,
    name: normalizedName,
    shift: input.shift,
    capacity: input.capacity,
    createdAt: new Date().toISOString(),
  };
}
