export interface Course {
  id: string;
  institutionId: string;
  departmentId: string;
  courseCode: string;
  title: string;
  creditHours: number;
  theoryCredits: number;
  labCredits: number;
  prerequisiteCourseId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface StudySchemeEntry {
  id: string;
  institutionId: string;
  programId: string;
  academicSessionId: string;
  semesterNumber: number;
  courseId: string;
  isElective: boolean;
}

export type OfferingStatus = "open" | "in_progress" | "completed" | "locked";

export interface CourseOffering {
  id: string;
  institutionId: string;
  courseId: string;
  semesterId: string;
  sectionId: string | null;
  maxMarks: number;
  status: OfferingStatus;
}

export interface CourseAllocation {
  id: string;
  institutionId: string;
  courseOfferingId: string;
  teacherUserId: string | null;
  teacherEmployeeId?: string | null;
  isPrimary: boolean;
}

export interface TimetableSlot {
  id: string;
  institutionId: string;
  courseOfferingId: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6;
  startTime: string;
  endTime: string;
  roomLabel: string;
}
