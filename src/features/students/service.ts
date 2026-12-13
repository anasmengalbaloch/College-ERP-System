import type {
  AcademicSession,
  DegreeProgram,
} from "@/features/college-structure/types";
import type { Institution } from "@/types/erp";
import { assertValidIdentityNumber } from "@/lib/pakistan-identity";
import type {
  AdmissionApplicationInput,
  PreviousAcademicInput,
  RegisterStudentInput,
  TransferCreditInput,
} from "./schemas";
import type {
  AdmissionApplication,
  PreviousAcademicRecord,
  StudentRecord,
  StudentStatus,
  StudentStatusHistoryEntry,
  TransferCreditRecord,
} from "./types";

export function generateRegistrationNumber(
  collegeCode: string,
  year: number,
  existingStudents: StudentRecord[],
  institutionId: string,
): string {
  const prefix = `${collegeCode.toUpperCase()}-${year}-`;
  const count = existingStudents.filter(
    (s) =>
      s.institutionId === institutionId &&
      s.registrationNumber.startsWith(prefix),
  ).length;
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export function generateRollNumber(
  programCode: string,
  sessionCode: string,
  existingStudents: StudentRecord[],
  institutionId: string,
  programId: string,
): string {
  const cleanProg = programCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const shortSession = sessionCode
    .replace(/FALL-/i, "F")
    .replace(/SPRING-/i, "S")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 5)
    .toUpperCase();
  const normalizedShort =
    shortSession.length >= 4
      ? `${shortSession[0]}${shortSession.slice(-2)}`
      : shortSession;

  const prefix = `${cleanProg}-${normalizedShort}-`;
  const count = existingStudents.filter(
    (s) => s.institutionId === institutionId && s.programId === programId,
  ).length;
  return `${prefix}${String(count + 1).padStart(3, "0")}`;
}

export function createAdmissionApplicationRecord(
  input: AdmissionApplicationInput,
  existing: AdmissionApplication[],
  institutions: Institution[],
): AdmissionApplication {
  assertValidIdentityNumber(input.identityCountry, input.cnicOrBForm);
  const college = institutions.find((i) => i.id === input.institutionId);
  const code = college?.code ?? "COL";
  const seq =
    existing.filter((a) => a.institutionId === input.institutionId).length + 101;

  return {
    id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    applicationNo: `ADM-${code}-${new Date().getFullYear()}-${seq}`,
    fullName: input.fullName,
    fatherName: input.fatherName,
    cnicOrBForm: input.cnicOrBForm,
    identityCountry: input.identityCountry,
    email: input.email.toLowerCase(),
    phone: input.phone,
    gender: input.gender,
    domicileDistrict: input.domicileDistrict,
    address: input.address,
    programId: input.programId,
    academicSessionId: input.academicSessionId,
    source: input.source,
    isTransferApplicant: input.isTransferApplicant,
    previousInstitution: input.previousInstitution || undefined,
    previousQualificationTitle: input.previousQualificationTitle,
    previousBoardOrUniversity: input.previousBoardOrUniversity,
    previousPassingYear: input.previousPassingYear,
    previousRollNumber: input.previousRollNumber,
    previousMarksObtained: input.previousMarksObtained,
    previousMarksTotal: input.previousMarksTotal,
    previousGradeOrDivision: input.previousGradeOrDivision,
    status: "submitted",
    submittedAt: new Date().toISOString(),
  };
}

export function createStudentRecord(params: {
  input: RegisterStudentInput;
  existingStudents: StudentRecord[];
  institutions: Institution[];
  programs: DegreeProgram[];
  sessions: AcademicSession[];
  admissionSource?: "online" | "manual";
}): StudentRecord {
  const {
    input,
    existingStudents,
    institutions,
    programs,
    sessions,
    admissionSource = "manual",
  } = params;

  assertValidIdentityNumber(input.identityCountry, input.cnicOrBForm);
  const college = institutions.find((i) => i.id === input.institutionId);
  const program = programs.find(
    (p) => p.id === input.programId && p.institutionId === input.institutionId,
  );
  const session = sessions.find(
    (s) =>
      s.id === input.academicSessionId &&
      s.institutionId === input.institutionId,
  );

  if (!college || !program || !session) {
    throw new Error(
      "College, program, and academic session must belong to the same tenant.",
    );
  }

  const duplicateCnic = existingStudents.some(
    (s) =>
      s.institutionId === input.institutionId &&
      (s.identityCountry ?? "PK") === input.identityCountry &&
      s.cnicOrBForm === input.cnicOrBForm,
  );
  if (duplicateCnic) {
    throw new Error(
      `A student with this identity number "${input.cnicOrBForm}" is already registered in this college.`,
    );
  }

  const year = new Date().getFullYear();
  const registrationNumber = generateRegistrationNumber(
    college.code,
    year,
    existingStudents,
    input.institutionId,
  );
  const rollNumber = generateRollNumber(
    program.code,
    session.code,
    existingStudents,
    input.institutionId,
    input.programId,
  );
  const now = new Date().toISOString();

  return {
    id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    registrationNumber,
    rollNumber,
    fullName: input.fullName,
    fatherName: input.fatherName,
    cnicOrBForm: input.cnicOrBForm,
    identityCountry: input.identityCountry,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    email: input.email.toLowerCase(),
    phone: input.phone,
    guardianPhone: input.guardianPhone,
    domicileDistrict: input.domicileDistrict,
    address: input.address,
    departmentId: input.departmentId,
    programId: input.programId,
    academicSessionId: input.academicSessionId,
    currentSemesterNumber: input.currentSemesterNumber,
    sectionId: input.sectionId,
    admissionSource,
    isTransferStudent: input.isTransferStudent,
    previousInstitution: input.previousInstitution || undefined,
    status: "active",
    enrolledAt: now,
    updatedAt: now,
  };
}

export function transitionStudentStatusRecord(params: {
  student: StudentRecord;
  nextStatus: StudentStatus;
  reason: string;
  actorName: string;
}): {
  updatedStudent: StudentRecord;
  historyEntry: StudentStatusHistoryEntry;
} {
  const { student, nextStatus, reason, actorName } = params;
  const now = new Date().toISOString();
  return {
    updatedStudent: {
      ...student,
      status: nextStatus,
      updatedAt: now,
    },
    historyEntry: {
      id: `ssh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      institutionId: student.institutionId,
      studentId: student.id,
      previousStatus: student.status,
      newStatus: nextStatus,
      reason: reason.trim() || `Status updated to ${nextStatus}`,
      changedByName: actorName,
      changedAt: now,
    },
  };
}

export function createPreviousAcademicRecord(
  input: PreviousAcademicInput,
): PreviousAcademicRecord {
  return {
    id: `par-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    ...input,
  };
}

export function createTransferCreditRecord(
  input: TransferCreditInput,
  verifiedBy: string,
): TransferCreditRecord {
  return {
    id: `tc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    ...input,
    courseCode: input.courseCode.toUpperCase(),
    verifiedBy,
  };
}

export function filterStudents(
  students: StudentRecord[],
  criteria: {
    search?: string;
    programId?: string | "all";
    status?: StudentStatus | "all";
  },
): StudentRecord[] {
  const query = (criteria.search ?? "").trim().toLowerCase();
  const programId = criteria.programId ?? "all";
  const status = criteria.status ?? "all";

  return students.filter((s) => {
    if (programId !== "all" && s.programId !== programId) return false;
    if (status !== "all" && s.status !== status) return false;
    if (query.length > 0) {
      const haystack = [
        s.fullName,
        s.fatherName,
        s.registrationNumber,
        s.rollNumber,
        s.cnicOrBForm,
        s.email,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}
