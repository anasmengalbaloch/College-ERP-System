import type { DegreeLevel } from "@/types/erp";

export type SemesterStatus = "upcoming" | "active" | "frozen" | "completed";
export type SectionShift = "morning" | "evening" | "weekend";

export interface Department {
  id: string;
  institutionId: string;
  code: string;
  name: string;
  facultyGroup: string;
  isActive: boolean;
  createdAt: string;
}

export interface DegreeProgram {
  id: string;
  institutionId: string;
  departmentId: string;
  code: string;
  name: string;
  degreeLevel: DegreeLevel;
  totalSemesters: number;
  durationYears: number;
  minCreditHours: number;
  isActive: boolean;
  createdAt: string;
}

export interface AcademicSession {
  id: string;
  institutionId: string;
  code: string;
  title: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  createdAt: string;
}

export interface Semester {
  id: string;
  institutionId: string;
  academicSessionId: string;
  programId: string | null;
  semesterNumber: number;
  title: string;
  startDate: string;
  endDate: string;
  status: SemesterStatus;
  createdAt: string;
}

export interface ClassSection {
  id: string;
  institutionId: string;
  programId: string;
  academicSessionId: string;
  name: string;
  shift: SectionShift;
  capacity: number;
  createdAt: string;
}
