import type { IdentityCountry } from "@/lib/pakistan-identity";

export type StudentStatus =
  | "active"
  | "graduated"
  | "withdrawn"
  | "suspended"
  | "migrated";

export type AdmissionStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected";

export type AdmissionSource = "online" | "manual";

export interface AdmissionApplication {
  id: string;
  institutionId: string;
  applicationNo: string;
  fullName: string;
  fatherName: string;
  cnicOrBForm: string;
  identityCountry?: IdentityCountry;
  email: string;
  phone: string;
  gender: "male" | "female" | "other";
  domicileDistrict: string;
  address: string;
  programId: string;
  academicSessionId: string;
  source: AdmissionSource;
  isTransferApplicant: boolean;
  previousInstitution?: string;
  previousQualificationTitle?: string;
  previousBoardOrUniversity?: string;
  previousPassingYear?: number;
  previousRollNumber?: string;
  previousMarksObtained?: number;
  previousMarksTotal?: number;
  previousGradeOrDivision?: string;
  status: AdmissionStatus;
  submittedAt: string;
}

export interface StudentRecord {
  id: string;
  institutionId: string;
  registrationNumber: string;
  rollNumber: string;
  fullName: string;
  fatherName: string;
  cnicOrBForm: string;
  identityCountry?: IdentityCountry;
  dateOfBirth: string;
  gender: "male" | "female" | "other";
  email: string;
  phone: string;
  guardianPhone: string;
  domicileDistrict: string;
  address: string;
  photoUrl?: string;
  departmentId: string;
  programId: string;
  academicSessionId: string;
  currentSemesterNumber: number;
  sectionId: string | null;
  admissionSource: AdmissionSource;
  isTransferStudent: boolean;
  previousInstitution?: string;
  status: StudentStatus;
  enrolledAt: string;
  updatedAt: string;
}

export interface StudentStatusHistoryEntry {
  id: string;
  institutionId: string;
  studentId: string;
  previousStatus: StudentStatus | null;
  newStatus: StudentStatus;
  reason: string;
  changedByName: string;
  changedAt: string;
}

export interface PreviousAcademicRecord {
  id: string;
  institutionId: string;
  studentId: string;
  qualificationTitle: string;
  boardOrUniversity: string;
  passingYear: number;
  rollNumber: string;
  obtainedMarks: number;
  totalMarks: number;
  gradeOrDivision: string;
}

export interface TransferCreditRecord {
  id: string;
  institutionId: string;
  studentId: string;
  sourceInstitution: string;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  gradeEarned: string;
  gradePoints: number;
  includedInCgpa: boolean;
  verifiedBy: string;
}

export interface StudentDocument {
  id: string;
  institutionId: string;
  studentId: string;
  documentType:
    | "photo"
    | "cnic_bform"
    | "domicile"
    | "matric_certificate"
    | "inter_certificate"
    | "migration_noc"
    | "other";
  title: string;
  fileName: string;
  verified: boolean;
  uploadedAt: string;
}
