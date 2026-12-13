export type RepeatCourseRule =
  | "latest_attempt"
  | "highest_grade"
  | "average_attempts";

export interface GradingScaleRule {
  id: string;
  minPercentage: number;
  maxPercentage: number;
  letterGrade: string;
  gradePoint: number;
  gradePointIncrement?: number;
  isPassing: boolean;
  remarks?: string;
}

export type PercentageRounding = "two_decimals" | "nearest_integer";

export interface GradingPolicy {
  id: string;
  institutionId: string;
  programId: string | null;
  name: string;
  cgpaScale: number;
  passingPercentage: number;
  percentageRounding?: PercentageRounding;
  repeatCourseRule: RepeatCourseRule;
  includeTransferInCgpa: boolean;
  requireSeparateMidFinalPass: boolean;
  reportMarksOnTranscript?: boolean;
  promotionCgpaBySemester?: number[];
  isActive: boolean;
  scaleRules: GradingScaleRule[];
}

export type ExamType =
  | "midterm"
  | "final"
  | "practical"
  | "supplementary"
  | "consolidated";

export type ExamStatus =
  | "draft"
  | "scheduled"
  | "marks_open"
  | "verified"
  | "published"
  | "locked";

export interface Examination {
  id: string;
  institutionId: string;
  semesterId: string;
  gradingPolicyId: string;
  title: string;
  examType: ExamType;
  startDate: string;
  endDate: string;
  status: ExamStatus;
  createdByName: string;
  approvedByName: string | null;
  createdAt: string;
}

export type AssessmentComponentType =
  | "midterm"
  | "final"
  | "practical"
  | "sessional"
  | "quiz"
  | "assignment"
  | "viva";

export interface Assessment {
  id: string;
  institutionId: string;
  examinationId: string;
  courseOfferingId: string;
  componentType: AssessmentComponentType;
  title: string;
  maxMarks: number;
  weightagePct: number;
  passingMarks: number;
  examDate: string;
}

export type MarksVerificationStatus =
  | "draft"
  | "submitted"
  | "verified"
  | "locked";

export interface MarkEntry {
  id: string;
  institutionId: string;
  assessmentId: string;
  courseOfferingId: string;
  studentId: string;
  obtainedMarks: number;
  isAbsent: boolean;
  isExempted: boolean;
  verificationStatus: MarksVerificationStatus;
  enteredByName: string;
  verifiedByName: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}

export type ResultStatus = "compiled" | "verified" | "published" | "locked";

export interface CompiledResult {
  id: string;
  institutionId: string;
  examinationId: string;
  semesterId: string;
  courseOfferingId: string;
  courseId: string;
  studentId: string;
  totalMaxMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  letterGrade: string;
  gradePoint: number;
  creditHours: number;
  qualityPoints: number;
  semesterGpa: number;
  cumulativeCgpa: number;
  isRepeat: boolean;
  isPass: boolean;
  status: ResultStatus;
  publishedAt: string | null;
  approvedByName: string | null;
  updatedAt: string;
}

export interface ResultCorrectionEntry {
  id: string;
  institutionId: string;
  markId: string | null;
  resultId: string | null;
  studentId: string;
  courseCode: string;
  assessmentTitle: string;
  oldMarks: number;
  newMarks: number;
  oldGrade: string;
  newGrade: string;
  reason: string;
  requestedByName: string;
  approvedByName: string;
  createdAt: string;
}

export interface GazetteCourseCell {
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  obtainedMarks: number;
  maxMarks: number;
  percentage: number;
  letterGrade: string;
  gradePoint: number;
  isPass: boolean;
}

export interface GazetteStudentRow {
  studentId: string;
  rollNumber: string;
  registrationNumber: string;
  fullName: string;
  fatherName: string;
  courses: GazetteCourseCell[];
  totalCredits: number;
  semesterGpa: number;
  cumulativeCgpa: number;
  failedCourses: number;
  standing: "Pass" | "Probation / Reappear";
}

export interface TranscriptSemesterBlock {
  semesterId: string;
  semesterTitle: string;
  semesterNumber: number;
  courses: Array<{
    courseCode: string;
    courseTitle: string;
    creditHours: number;
    totalObtainedMarks: number;
    totalMaxMarks: number;
    percentage: number;
    letterGrade: string;
    gradePoint: number;
    qualityPoints: number;
    isRepeat: boolean;
    isPass: boolean;
  }>;
  semesterCredits: number;
  semesterQualityPoints: number;
  semesterGpa: number;
}
