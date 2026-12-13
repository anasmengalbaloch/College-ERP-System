"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type {
  Institution,
  InstitutionStatus,
  PlatformAuditEvent,
  PlatformNotification,
  PlatformSettings,
  SessionUser,
  UserRole,
} from "@/types/erp";
import {
  DEFAULT_DEMO_USER,
  DEFAULT_PLATFORM_SETTINGS,
  MOCK_AUDIT_EVENTS,
  MOCK_INSTITUTIONS,
  MOCK_NOTIFICATIONS,
} from "@/features/institutions/mock-data";
import {
  createInstitutionRecord,
  transitionInstitutionStatus,
  updateInstitutionPolicy,
} from "@/features/institutions/service";
import type {
  CreateInstitutionInput,
  UpdateInstitutionSettingsInput,
} from "@/features/institutions/schemas";
import type { ProfileUpdateInput } from "@/features/auth/schemas";
import {
  MOCK_LOGIN_HISTORY,
  MOCK_MANAGED_USERS,
} from "@/features/users/mock-data";
import type { CreateUserInput } from "@/features/users/schemas";
import {
  createManagedUserRecord,
  toSessionUser,
} from "@/features/users/service";
import type { LoginHistoryEntry, ManagedUser } from "@/features/users/types";
import {
  MOCK_ACADEMIC_SESSIONS,
  MOCK_DEPARTMENTS,
  MOCK_PROGRAMS,
  MOCK_SECTIONS,
  MOCK_SEMESTERS,
} from "@/features/college-structure/mock-data";
import {
  MOCK_COURSE_ALLOCATIONS,
  MOCK_COURSE_OFFERINGS,
  MOCK_COURSES,
  MOCK_STUDY_SCHEMES,
  MOCK_TIMETABLE_SLOTS,
} from "@/features/academics/mock-data";
import type {
  CreateAllocationInput,
  CreateCourseInput,
  CreateCourseOfferingInput,
  CreateStudySchemeInput,
  CreateTimetableSlotInput,
} from "@/features/academics/schemas";
import {
  createAllocationRecord,
  createCourseOfferingRecord,
  createCourseRecord,
  createStudySchemeEntryRecord,
  createTimetableSlotRecord,
  transitionCourseOfferingStatusRecord,
  updateAllocationRecord,
  updateCourseOfferingRecord,
  updateCourseRecord,
  updateStudySchemeEntryRecord,
  updateTimetableSlotRecord,
} from "@/features/academics/service";
import type {
  Course,
  CourseAllocation,
  CourseOffering,
  StudySchemeEntry,
  TimetableSlot,
} from "@/features/academics/types";
import type {
  CreateAcademicSessionInput,
  CreateDepartmentInput,
  CreateProgramInput,
  CreateSectionInput,
  CreateSemesterInput,
} from "@/features/college-structure/schemas";
import {
  createAcademicSessionRecord,
  createDepartmentRecord,
  createProgramRecord,
  createSectionRecord,
  createSemesterRecord,
  transitionSemesterStatusRecord,
  updateAcademicSessionRecord,
  updateDepartmentRecord,
  updateProgramRecord,
  updateSectionRecord,
  updateSemesterRecord,
} from "@/features/college-structure/service";
import type {
  AcademicSession,
  ClassSection,
  DegreeProgram,
  Department,
  Semester,
  SemesterStatus,
} from "@/features/college-structure/types";
import {
  MOCK_ADMISSION_APPLICATIONS,
  MOCK_PREVIOUS_ACADEMIC_RECORDS,
  MOCK_STUDENT_DOCUMENTS,
  MOCK_STUDENT_STATUS_HISTORY,
  MOCK_STUDENTS,
  MOCK_TRANSFER_CREDITS,
} from "@/features/students/mock-data";
import { previousAcademicSchema } from "@/features/students/schemas";
import type {
  AdmissionApplicationInput,
  PreviousAcademicInput,
  RegisterStudentInput,
  TransferCreditInput,
} from "@/features/students/schemas";
import {
  createAdmissionApplicationRecord,
  createPreviousAcademicRecord,
  createStudentRecord,
  createTransferCreditRecord,
  transitionStudentStatusRecord,
} from "@/features/students/service";
import type {
  AdmissionApplication,
  PreviousAcademicRecord,
  StudentDocument,
  StudentRecord,
  StudentStatus,
  StudentStatusHistoryEntry,
  TransferCreditRecord,
} from "@/features/students/types";
import {
  MOCK_ASSESSMENTS,
  MOCK_COMPILED_RESULTS,
  MOCK_EXAMINATIONS,
  MOCK_GRADING_POLICIES,
  MOCK_MARKS,
  MOCK_RESULT_CORRECTIONS,
} from "@/features/exams/mock-data";
import type {
  CreateAssessmentInput,
  CreateExaminationInput,
  ResultCorrectionInput,
  UpdateAssessmentInput,
  UpdateExaminationInput,
  UpdateGradingPolicyInput,
  UpsertMarkEntryInput,
} from "@/features/exams/schemas";
import {
  applyResultCorrectionRecord,
  compileExaminationResults,
  createAssessmentRecord,
  createAssessmentRecords,
  createExaminationRecord,
  recalculateAllStudentGpaCgpa,
  transitionExaminationStatusRecord,
  transitionMarkVerificationRecord,
  transitionResultStatusForExam,
  updateAssessmentRecord,
  updateExaminationRecord,
  updateGradingPolicyRecord,
  upsertMarkEntryRecord,
} from "@/features/exams/service";
import type {
  Assessment,
  CompiledResult,
  ExamStatus,
  Examination,
  GradingPolicy,
  MarkEntry,
  MarksVerificationStatus,
  ResultCorrectionEntry,
  ResultStatus,
} from "@/features/exams/types";
import {
  MOCK_FEE_CONCESSIONS,
  MOCK_FEE_PAYMENTS,
  MOCK_FEE_STRUCTURES,
  MOCK_FEE_VOUCHERS,
} from "@/features/finance/mock-data";
import type {
  CreateFeeConcessionInput,
  CreateFeeStructureInput,
  GenerateFeeVoucherInput,
  RecordFeePaymentInput,
} from "@/features/finance/schemas";
import {
  applyLateFeeToVoucherRecord,
  approveFeeVoucherRecord,
  cancelFeeVoucherRecord,
  createFeeConcessionRecord,
  createFeeStructureRecord,
  generateFeeVoucherRecord,
  recordFeePaymentRecord,
} from "@/features/finance/service";
import type {
  FeeConcession,
  FeePayment,
  FeeStructure,
  FeeVoucher,
} from "@/features/finance/types";
import {
  MOCK_ATTENDANCE_RECORDS,
  MOCK_EMPLOYEES,
  MOCK_EMPLOYEE_SERVICE_HISTORY,
  MOCK_LEAVE_REQUESTS,
  MOCK_SALARY_RECORDS,
} from "@/features/attendance-hr/mock-data";
import type {
  CreateEmployeeInput,
  CreateSalaryRecordInput,
  MarkEmployeeAttendanceInput,
  MarkStudentAttendanceInput,
  SubmitLeaveRequestInput,
} from "@/features/attendance-hr/schemas";
import {
  createEmployeeRecord,
  createSalaryRecord,
  deleteAttendanceRecord as removeAttendanceRecord,
  deleteEmployeeRecord as removeEmployeeRecord,
  markEmployeeAttendanceRecord,
  markStudentAttendanceBatch,
  reviewLeaveRequestRecord,
  submitLeaveRequestRecord,
  toggleAttendanceSessionLock,
  updateEmployeeRecord,
  transitionEmployeeStatusRecord,
  transitionSalaryStatusRecord,
} from "@/features/attendance-hr/service";
import type {
  AttendanceRecord,
  EmployeeRecord,
  EmployeeServiceHistoryEntry,
  EmployeeStatus,
  LeaveRequest,
  SalaryRecord,
  SalaryStatus,
} from "@/features/attendance-hr/types";
import {
  MOCK_BOOK_ISSUES,
  MOCK_LIBRARY_BOOKS,
} from "@/features/library/mock-data";
import type {
  CreateLibraryBookInput,
  IssueLibraryBookInput,
} from "@/features/library/schemas";
import {
  assertLibraryClearance,
  createLibraryBookRecord,
  issueLibraryBookRecord,
  markLibraryFinePaidRecord,
  returnLibraryBookRecord,
  updateLibraryBookRecord,
} from "@/features/library/service";
import type { BookIssueRecord, LibraryBook } from "@/features/library/types";
import {
  assertTenantPermission,
  AuthorizationError,
  hasModulePermission,
} from "@/lib/permissions/rbac";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnvConfig } from "@/lib/supabase/config";

const STORAGE_KEY = "quick-campus-erp-phase3-v1";

interface PersistedErpState {
  isAuthenticated: boolean;
  user: SessionUser;
  institutions: Institution[];
  managedUsers: ManagedUser[];
  loginHistory: LoginHistoryEntry[];
  auditEvents: PlatformAuditEvent[];
  notifications: PlatformNotification[];
  platformSettings: PlatformSettings;
  departments: Department[];
  programs: DegreeProgram[];
  academicSessions: AcademicSession[];
  semesters: Semester[];
  sections: ClassSection[];
  admissionApplications: AdmissionApplication[];
  students: StudentRecord[];
  studentStatusHistory: StudentStatusHistoryEntry[];
  previousAcademicRecords: PreviousAcademicRecord[];
  transferCredits: TransferCreditRecord[];
  studentDocuments: StudentDocument[];
  courses: Course[];
  studySchemes: StudySchemeEntry[];
  courseOfferings: CourseOffering[];
  courseAllocations: CourseAllocation[];
  timetableSlots: TimetableSlot[];
  gradingPolicies: GradingPolicy[];
  examinations: Examination[];
  assessments: Assessment[];
  marks: MarkEntry[];
  results: CompiledResult[];
  resultCorrections: ResultCorrectionEntry[];
  feeStructures: FeeStructure[];
  feeConcessions: FeeConcession[];
  feeVouchers: FeeVoucher[];
  feePayments: FeePayment[];
  employees: EmployeeRecord[];
  employeeServiceHistory: EmployeeServiceHistoryEntry[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  salaryRecords: SalaryRecord[];
  libraryBooks: LibraryBook[];
  bookIssues: BookIssueRecord[];
}

interface ErpContextValue extends PersistedErpState {
  hydrated: boolean;
  login: (email: string) => { ok: boolean; error?: string };
  switchDemoUser: (userId: string) => { ok: boolean; error?: string };
  logout: () => void;
  updateProfile: (input: ProfileUpdateInput) => void;
  registerInstitution: (input: CreateInstitutionInput) => Institution;
  changeInstitutionStatus: (id: string, nextStatus: InstitutionStatus) => void;
  saveInstitutionSettings: (id: string, input: UpdateInstitutionSettingsInput) => void;
  updateInstitutionLogo: (id: string, logoUrl: string) => void;
  addDepartment: (input: CreateDepartmentInput) => Department;
  updateDepartment: (id: string, input: CreateDepartmentInput) => Department;
  toggleDepartmentActive: (id: string) => void;
  addProgram: (input: CreateProgramInput) => DegreeProgram;
  updateProgram: (id: string, input: CreateProgramInput) => DegreeProgram;
  addAcademicSession: (input: CreateAcademicSessionInput) => AcademicSession;
  updateAcademicSession: (
    id: string,
    input: CreateAcademicSessionInput,
  ) => AcademicSession;
  setCurrentAcademicSession: (id: string) => void;
  addSemester: (input: CreateSemesterInput) => Semester;
  updateSemester: (id: string, input: CreateSemesterInput) => Semester;
  transitionSemesterStatus: (id: string, nextStatus: SemesterStatus) => void;
  addSection: (input: CreateSectionInput) => ClassSection;
  updateSection: (id: string, input: CreateSectionInput) => ClassSection;
  submitAdmissionApplication: (
    input: AdmissionApplicationInput,
  ) => AdmissionApplication;
  reviewAdmissionApplication: (
    id: string,
    decision: "approved" | "rejected",
  ) => StudentRecord | null;
  registerStudent: (input: RegisterStudentInput) => StudentRecord;
  changeStudentStatus: (
    studentId: string,
    nextStatus: StudentStatus,
    reason: string,
  ) => void;
  addPreviousAcademicRecord: (
    input: PreviousAcademicInput,
  ) => PreviousAcademicRecord;
  deletePreviousAcademicRecord: (id: string) => void;
  addTransferCredit: (input: TransferCreditInput) => TransferCreditRecord;
  deleteTransferCredit: (id: string) => void;
  addStudentDocument: (doc: {
    institutionId: string;
    studentId: string;
    documentType: StudentDocument["documentType"];
    title: string;
    fileName: string;
  }) => void;
  deleteStudentDocument: (id: string) => void;
  addCourse: (input: CreateCourseInput) => Course;
  updateCourse: (id: string, input: CreateCourseInput) => Course;
  addStudySchemeEntry: (input: CreateStudySchemeInput) => StudySchemeEntry;
  updateStudySchemeEntry: (
    id: string,
    input: CreateStudySchemeInput,
  ) => StudySchemeEntry;
  addCourseOffering: (input: CreateCourseOfferingInput) => CourseOffering;
  updateCourseOffering: (
    id: string,
    input: CreateCourseOfferingInput,
  ) => CourseOffering;
  transitionCourseOfferingStatus: (
    id: string,
    nextStatus: CourseOffering["status"],
  ) => void;
  allocateTeacherToOffering: (
    input: CreateAllocationInput,
  ) => CourseAllocation;
  updateTeacherAllocation: (
    id: string,
    input: CreateAllocationInput,
  ) => CourseAllocation;
  addTimetableSlot: (input: CreateTimetableSlotInput) => TimetableSlot;
  updateTimetableSlot: (
    id: string,
    input: CreateTimetableSlotInput,
  ) => TimetableSlot;
  updateGradingPolicy: (input: UpdateGradingPolicyInput) => void;
  addExamination: (input: CreateExaminationInput) => Examination;
  updateExamination: (input: UpdateExaminationInput) => Examination;
  deleteExamination: (id: string) => void;
  transitionExaminationStatus: (id: string, nextStatus: ExamStatus) => void;
  addAssessment: (input: CreateAssessmentInput) => Assessment;
  addAssessments: (inputs: CreateAssessmentInput[]) => Assessment[];
  updateAssessment: (input: UpdateAssessmentInput) => Assessment;
  deleteAssessment: (id: string) => void;
  saveMarkEntry: (input: UpsertMarkEntryInput) => MarkEntry;
  deleteMarkEntry: (id: string) => void;
  transitionMarkVerification: (
    markId: string,
    nextStatus: MarksVerificationStatus,
  ) => void;
  compileResultsForExam: (examinationId: string) => CompiledResult[];
  transitionExamResultsStatus: (
    examinationId: string,
    nextStatus: ResultStatus,
  ) => void;
  deleteCompiledResult: (id: string) => void;
  applyResultCorrection: (input: ResultCorrectionInput) => ResultCorrectionEntry;
  addFeeStructure: (input: CreateFeeStructureInput) => FeeStructure;
  toggleFeeStructureActive: (id: string) => void;
  addFeeConcession: (input: CreateFeeConcessionInput) => FeeConcession;
  toggleFeeConcessionActive: (id: string) => void;
  generateFeeVoucher: (input: GenerateFeeVoucherInput) => FeeVoucher;
  bulkGenerateSemesterVouchers: (params: {
    institutionId: string;
    programId: string;
    semesterId: string;
    issueDate: string;
    dueDate: string;
  }) => FeeVoucher[];
  applyVoucherLateFee: (voucherId: string, lateFeePkr: number) => void;
  cancelFeeVoucher: (voucherId: string) => void;
  approveFeeVoucher: (
    voucherId: string,
    decision: "approved" | "rejected",
  ) => void;
  recordFeePayment: (input: RecordFeePaymentInput) => FeePayment;
  markStudentAttendance: (input: MarkStudentAttendanceInput) => AttendanceRecord[];
  setAttendanceSessionLock: (params: {
    institutionId: string;
    attendanceDate: string;
    courseOfferingId: string;
    locked: boolean;
  }) => void;
  deleteAttendanceRecord: (recordId: string) => void;
  markEmployeeAttendance: (input: MarkEmployeeAttendanceInput) => AttendanceRecord[];
  addEmployee: (input: CreateEmployeeInput) => EmployeeRecord;
  updateEmployee: (employeeId: string, input: CreateEmployeeInput) => void;
  deleteEmployee: (employeeId: string) => void;
  changeEmployeeStatus: (
    employeeId: string,
    nextStatus: EmployeeStatus,
    note: string,
  ) => void;
  generateRelievingCertificate: (employeeId: string) => string;
  submitLeaveRequest: (input: SubmitLeaveRequestInput) => LeaveRequest;
  reviewLeaveRequest: (
    leaveId: string,
    decision: "approved" | "rejected",
  ) => void;
  addSalaryRecord: (input: CreateSalaryRecordInput) => SalaryRecord;
  transitionSalaryStatus: (salaryId: string, nextStatus: SalaryStatus) => void;
  addLibraryBook: (input: CreateLibraryBookInput) => LibraryBook;
  updateLibraryBook: (
    bookId: string,
    input: CreateLibraryBookInput,
  ) => LibraryBook;
  issueLibraryBook: (input: IssueLibraryBookInput) => BookIssueRecord;
  returnLibraryBook: (params: {
    issueId: string;
    returnedAt: string;
    fineWaived?: boolean;
  }) => void;
  markLibraryFinePaid: (issueId: string) => void;
  publishNotification: (input: {
    institutionId?: string | null;
    title: string;
    message: string;
    category: PlatformNotification["category"];
  }) => PlatformNotification;
  registerUser: (input: CreateUserInput) => ManagedUser;
  toggleUserActive: (userId: string) => void;
  updateUserRoles: (userId: string, roles: UserRole[]) => void;
  recordAccessDenied: (pathname: string, missingModule: string) => void;
  savePlatformSettings: (nextSettings: PlatformSettings) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoState: () => void;
  clearAllDemoData: () => void;
  deleteInstitution: (id: string) => void;
  deleteDepartment: (id: string) => void;
  deleteProgram: (id: string) => void;
  deleteAcademicSession: (id: string) => void;
  deleteSemester: (id: string) => void;
  deleteSection: (id: string) => void;
  deleteStudent: (id: string) => void;
  deleteAdmissionApplication: (id: string) => void;
  deleteCourse: (id: string) => void;
  deleteStudySchemeEntry: (id: string) => void;
  deleteCourseOffering: (id: string) => void;
  deleteTeacherAllocation: (id: string) => void;
  deleteTimetableSlot: (id: string) => void;
  deleteManagedUser: (id: string) => void;
}

const DEFAULT_STATE: PersistedErpState = {
  isAuthenticated: true,
  user: {
    ...DEFAULT_DEMO_USER,
    roles: ["platform_super_admin"],
    isActive: true,
  },
  institutions: MOCK_INSTITUTIONS,
  managedUsers: MOCK_MANAGED_USERS,
  loginHistory: MOCK_LOGIN_HISTORY,
  auditEvents: MOCK_AUDIT_EVENTS,
  notifications: MOCK_NOTIFICATIONS,
  platformSettings: DEFAULT_PLATFORM_SETTINGS,
  departments: MOCK_DEPARTMENTS,
  programs: MOCK_PROGRAMS,
  academicSessions: MOCK_ACADEMIC_SESSIONS,
  semesters: MOCK_SEMESTERS,
  sections: MOCK_SECTIONS,
  admissionApplications: MOCK_ADMISSION_APPLICATIONS,
  students: MOCK_STUDENTS,
  studentStatusHistory: MOCK_STUDENT_STATUS_HISTORY,
  previousAcademicRecords: MOCK_PREVIOUS_ACADEMIC_RECORDS,
  transferCredits: MOCK_TRANSFER_CREDITS,
  studentDocuments: MOCK_STUDENT_DOCUMENTS,
  courses: MOCK_COURSES,
  studySchemes: MOCK_STUDY_SCHEMES,
  courseOfferings: MOCK_COURSE_OFFERINGS,
  courseAllocations: MOCK_COURSE_ALLOCATIONS,
  timetableSlots: MOCK_TIMETABLE_SLOTS,
  gradingPolicies: MOCK_GRADING_POLICIES,
  examinations: MOCK_EXAMINATIONS,
  assessments: MOCK_ASSESSMENTS,
  marks: MOCK_MARKS,
  results: MOCK_COMPILED_RESULTS,
  resultCorrections: MOCK_RESULT_CORRECTIONS,
  feeStructures: MOCK_FEE_STRUCTURES,
  feeConcessions: MOCK_FEE_CONCESSIONS,
  feeVouchers: MOCK_FEE_VOUCHERS,
  feePayments: MOCK_FEE_PAYMENTS,
  employees: MOCK_EMPLOYEES,
  employeeServiceHistory: MOCK_EMPLOYEE_SERVICE_HISTORY,
  attendanceRecords: MOCK_ATTENDANCE_RECORDS,
  leaveRequests: MOCK_LEAVE_REQUESTS,
  salaryRecords: MOCK_SALARY_RECORDS,
  libraryBooks: MOCK_LIBRARY_BOOKS,
  bookIssues: MOCK_BOOK_ISSUES,
};

const ErpContext = createContext<ErpContextValue | null>(null);

function makeAuditEvent(
  user: SessionUser,
  action: string,
  targetType: PlatformAuditEvent["targetType"],
  targetName: string,
  details: string,
): PlatformAuditEvent {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: user.fullName,
    actorRole: user.role,
    action,
    targetType,
    targetName,
    details,
    createdAt: new Date().toISOString(),
  };
}

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedErpState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedErpState>;
          setState({
            isAuthenticated: parsed.isAuthenticated ?? true,
            user: parsed.user ?? DEFAULT_STATE.user,
            institutions: parsed.institutions ?? MOCK_INSTITUTIONS,
            managedUsers: parsed.managedUsers ?? MOCK_MANAGED_USERS,
            loginHistory: parsed.loginHistory ?? MOCK_LOGIN_HISTORY,
            auditEvents: parsed.auditEvents ?? MOCK_AUDIT_EVENTS,
            notifications: parsed.notifications ?? MOCK_NOTIFICATIONS,
            platformSettings: parsed.platformSettings ?? DEFAULT_PLATFORM_SETTINGS,
            departments: parsed.departments ?? MOCK_DEPARTMENTS,
            programs: parsed.programs ?? MOCK_PROGRAMS,
            academicSessions: parsed.academicSessions ?? MOCK_ACADEMIC_SESSIONS,
            semesters: parsed.semesters ?? MOCK_SEMESTERS,
            sections: parsed.sections ?? MOCK_SECTIONS,
            admissionApplications:
              parsed.admissionApplications ?? MOCK_ADMISSION_APPLICATIONS,
            students: parsed.students ?? MOCK_STUDENTS,
            studentStatusHistory:
              parsed.studentStatusHistory ?? MOCK_STUDENT_STATUS_HISTORY,
            previousAcademicRecords:
              parsed.previousAcademicRecords ?? MOCK_PREVIOUS_ACADEMIC_RECORDS,
            transferCredits: parsed.transferCredits ?? MOCK_TRANSFER_CREDITS,
            studentDocuments:
              parsed.studentDocuments ?? MOCK_STUDENT_DOCUMENTS,
            courses: parsed.courses ?? MOCK_COURSES,
            studySchemes: parsed.studySchemes ?? MOCK_STUDY_SCHEMES,
            courseOfferings: parsed.courseOfferings ?? MOCK_COURSE_OFFERINGS,
            courseAllocations:
              parsed.courseAllocations ?? MOCK_COURSE_ALLOCATIONS,
            timetableSlots: parsed.timetableSlots ?? MOCK_TIMETABLE_SLOTS,
            gradingPolicies: parsed.gradingPolicies ?? MOCK_GRADING_POLICIES,
            examinations: parsed.examinations ?? MOCK_EXAMINATIONS,
            assessments: parsed.assessments ?? MOCK_ASSESSMENTS,
            marks: parsed.marks ?? MOCK_MARKS,
            results: parsed.results ?? MOCK_COMPILED_RESULTS,
            resultCorrections:
              parsed.resultCorrections ?? MOCK_RESULT_CORRECTIONS,
            feeStructures: parsed.feeStructures ?? MOCK_FEE_STRUCTURES,
            feeConcessions: parsed.feeConcessions ?? MOCK_FEE_CONCESSIONS,
            feeVouchers: parsed.feeVouchers ?? MOCK_FEE_VOUCHERS,
            feePayments: parsed.feePayments ?? MOCK_FEE_PAYMENTS,
            employees: parsed.employees ?? MOCK_EMPLOYEES,
            employeeServiceHistory:
              parsed.employeeServiceHistory ?? MOCK_EMPLOYEE_SERVICE_HISTORY,
            attendanceRecords:
              parsed.attendanceRecords ?? MOCK_ATTENDANCE_RECORDS,
            leaveRequests: parsed.leaveRequests ?? MOCK_LEAVE_REQUESTS,
            salaryRecords: parsed.salaryRecords ?? MOCK_SALARY_RECORDS,
            libraryBooks: parsed.libraryBooks ?? MOCK_LIBRARY_BOOKS,
            bookIssues: parsed.bookIssues ?? MOCK_BOOK_ISSUES,
          });
        }
      } catch {
        // Fall back to clean defaults if localStorage is unavailable or malformed
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }, [state, hydrated]);

  const login = (email: string): { ok: boolean; error?: string } => {
    const normalized = email.trim().toLowerCase();
    const matched = state.managedUsers.find(
      (u) => u.email.toLowerCase() === normalized,
    );

    if (matched && !matched.isActive) {
      setState((prev) => ({
        ...prev,
        loginHistory: [
          {
            id: `lh-${Date.now()}`,
            userId: matched.id,
            userName: matched.fullName,
            email: matched.email,
            role: matched.roles[0] ?? "student",
            institutionId: matched.institutionId,
            outcome: "blocked_inactive",
            details: "Blocked sign-in attempt for deactivated account.",
            createdAt: new Date().toISOString(),
          },
          ...prev.loginHistory,
        ],
      }));
      return {
        ok: false,
        error: "This account is deactivated. Contact your College Admin or Super Admin.",
      };
    }

    const nextUser: SessionUser = matched
      ? toSessionUser(matched)
      : {
          ...state.user,
          email: normalized || state.user.email,
        };

    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user: nextUser,
      managedUsers: prev.managedUsers.map((u) =>
        u.id === nextUser.id ? { ...u, lastLoginAt: now } : u,
      ),
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          userId: nextUser.id,
          userName: nextUser.fullName,
          email: nextUser.email,
          role: nextUser.role,
          institutionId: nextUser.institutionId,
          outcome: "success",
          details: `Signed in as ${nextUser.role} (${nextUser.organization}).`,
          createdAt: now,
        },
        ...prev.loginHistory,
      ],
      auditEvents: [
        makeAuditEvent(
          nextUser,
          "Signed In",
          "auth",
          nextUser.email,
          `Authenticated as ${nextUser.role} (${nextUser.organization}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const switchDemoUser = (userId: string): { ok: boolean; error?: string } => {
    const target = state.managedUsers.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: "Demo user not found." };
    }
    if (!target.isActive) {
      return {
        ok: false,
        error: `${target.fullName} is deactivated. Re-activate the account first.`,
      };
    }
    const nextUser = toSessionUser(target);
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user: nextUser,
      managedUsers: prev.managedUsers.map((u) =>
        u.id === target.id ? { ...u, lastLoginAt: now } : u,
      ),
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          userId: nextUser.id,
          userName: nextUser.fullName,
          email: nextUser.email,
          role: nextUser.role,
          institutionId: nextUser.institutionId,
          outcome: "success",
          details: `Switched active RBAC persona to ${nextUser.roles?.join(", ") ?? nextUser.role}.`,
          createdAt: now,
        },
        ...prev.loginHistory,
      ],
      auditEvents: [
        makeAuditEvent(
          nextUser,
          "Switched Active Role Persona",
          "auth",
          nextUser.fullName,
          `Active session switched to ${nextUser.roles?.join(" + ") ?? nextUser.role} (${nextUser.organization}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const logout = () => {
    if (getSupabaseEnvConfig().isConfigured) {
      try {
        void createSupabaseBrowserClient().auth.signOut();
      } catch {
        // Ignore signOut errors if client is unavailable
      }
    }
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
    }));
  };

  const updateProfile = (input: ProfileUpdateInput) => {
    setState((prev) => {
      const nextUser: SessionUser = {
        ...prev.user,
        fullName: input.fullName,
        phone: input.phone,
        designation: input.designation,
      };
      return {
        ...prev,
        user: nextUser,
        managedUsers: prev.managedUsers.map((u) =>
          u.id === nextUser.id
            ? {
                ...u,
                fullName: input.fullName,
                phone: input.phone,
                designation: input.designation,
              }
            : u,
        ),
        auditEvents: [
          makeAuditEvent(
            nextUser,
            "Updated Profile",
            "profile",
            nextUser.fullName,
            "Updated user profile information.",
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const registerInstitution = (input: CreateInstitutionInput): Institution => {
    assertTenantPermission({
      actor: state.user,
      module: "platform_colleges",
      action: "create",
    });
    const created = createInstitutionRecord(input, state.institutions);
    setState((prev) => ({
      ...prev,
      institutions: [created, ...prev.institutions],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Registered College",
          "institution",
          created.name,
          `Registered ${created.code} (${created.city}, ${created.province}) with status "${created.status}".`,
        ),
        ...prev.auditEvents,
      ],
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: `New College Added: ${created.code}`,
          message: `${created.name} was registered with status ${created.status}.`,
          category: "approval",
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));
    return created;
  };

  const changeInstitutionStatus = (id: string, nextStatus: InstitutionStatus) => {
    assertTenantPermission({
      actor: state.user,
      module: "platform_colleges",
      action: "approve",
    });
    setState((prev) => {
      const target = prev.institutions.find((inst) => inst.id === id);
      if (!target) return prev;
      return {
        ...prev,
        institutions: prev.institutions.map((inst) =>
          inst.id === id ? transitionInstitutionStatus(inst, nextStatus) : inst,
        ),
        auditEvents: [
          makeAuditEvent(
            prev.user,
            `Changed Status to ${nextStatus}`,
            "institution",
            target.name,
            `College ${target.code} transitioned from "${target.status}" to "${nextStatus}".`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const saveInstitutionSettings = (
    id: string,
    input: UpdateInstitutionSettingsInput,
  ) => {
    assertTenantPermission({
      actor: state.user,
      module: "college_settings",
      action: "update",
      targetInstitutionId: id,
    });
    setState((prev) => {
      const target = prev.institutions.find((inst) => inst.id === id);
      if (!target) return prev;
      return {
        ...prev,
        institutions: prev.institutions.map((inst) =>
          inst.id === id ? updateInstitutionPolicy(inst, input) : inst,
        ),
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Updated College Settings",
            "institution",
            target.name,
            `Updated contact/academic policy (${input.scaleName}, attendance ${input.minAttendancePercentage}%).`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const registerUser = (input: CreateUserInput): ManagedUser => {
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createManagedUserRecord(
      input,
      state.managedUsers,
      state.institutions,
    );
    setState((prev) => ({
      ...prev,
      managedUsers: [created, ...prev.managedUsers],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created User Account",
          "auth",
          created.email,
          `Assigned roles [${created.roles.join(", ")}] for ${created.institutionName}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const toggleUserActive = (userId: string) => {
    const target = state.managedUsers.find((u) => u.id === userId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.map((u) =>
        u.id === userId ? { ...u, isActive: !u.isActive } : u,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          target.isActive ? "Deactivated User" : "Activated User",
          "auth",
          target.email,
          `${target.fullName} account ${target.isActive ? "deactivated" : "re-activated"}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const updateUserRoles = (userId: string, roles: UserRole[]) => {
    if (roles.length === 0) return;
    const target = state.managedUsers.find((u) => u.id === userId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => {
      const nextUsers = prev.managedUsers.map((u) =>
        u.id === userId ? { ...u, roles } : u,
      );
      const updatedSession =
        prev.user.id === userId
          ? { ...prev.user, role: roles[0], roles }
          : prev.user;
      return {
        ...prev,
        user: updatedSession,
        managedUsers: nextUsers,
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Updated User Roles",
            "auth",
            target.email,
            `Updated roles for ${target.fullName} to [${roles.join(", ")}].`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const recordAccessDenied = (pathname: string, missingModule: string) => {
    setState((prev) => ({
      ...prev,
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          userId: prev.user.id,
          userName: prev.user.fullName,
          email: prev.user.email,
          role: prev.user.role,
          institutionId: prev.user.institutionId,
          outcome: "denied_permission",
          details: `RBAC guard blocked route ${pathname} (missing "${missingModule}").`,
          createdAt: new Date().toISOString(),
        },
        ...prev.loginHistory,
      ],
    }));
  };

  const savePlatformSettings = (nextSettings: PlatformSettings) => {
    assertTenantPermission({
      actor: state.user,
      module: "system_settings",
      action: "update",
    });
    setState((prev) => ({
      ...prev,
      platformSettings: nextSettings,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated System Settings",
          "settings",
          nextSettings.platformName,
          "Updated central Quick Campus configuration and default academic thresholds.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const publishNotification = (input: {
    institutionId?: string | null;
    title: string;
    message: string;
    category: PlatformNotification["category"];
  }): PlatformNotification => {
    assertTenantPermission({
      actor: state.user,
      module: "reports",
      action: "read",
      targetInstitutionId: input.institutionId ?? undefined,
    });
    const created: PlatformNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      institutionId: input.institutionId ?? state.user.institutionId ?? null,
      title: input.title.trim(),
      message: input.message.trim(),
      category: input.category,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      notifications: [created, ...prev.notifications],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Published Notification",
          "institution",
          created.title,
          created.message,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateInstitutionLogo = (id: string, logoUrl: string) => {
    assertTenantPermission({
      actor: state.user,
      module: "college_settings",
      action: "update",
      targetInstitutionId: id,
    });
    const target = state.institutions.find((i) => i.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      institutions: prev.institutions.map((i) =>
        i.id === id ? { ...i, logoUrl, updatedAt: new Date().toISOString() } : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated College Logo",
          "institution",
          target.name,
          "Uploaded new institutional branding logo.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addDepartment = (input: CreateDepartmentInput): Department => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createDepartmentRecord(input, state.departments);
    setState((prev) => ({
      ...prev,
      departments: [created, ...prev.departments],
      institutions: prev.institutions.map((i) =>
        i.id === input.institutionId
          ? { ...i, departmentsCount: i.departmentsCount + 1 }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Department",
          "institution",
          `${created.code} — ${created.name}`,
          `Added department under ${created.facultyGroup}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateDepartment = (
    id: string,
    input: CreateDepartmentInput,
  ): Department => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateDepartmentRecord(id, input, state.departments);
    setState((prev) => ({
      ...prev,
      departments: prev.departments.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Department",
          "institution",
          `${updated.code} — ${updated.name}`,
          `Updated department under ${updated.facultyGroup}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const toggleDepartmentActive = (id: string) => {
    const target = state.departments.find((d) => d.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) =>
        d.id === id ? { ...d, isActive: !d.isActive } : d,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          target.isActive ? "Deactivated Department" : "Activated Department",
          "institution",
          target.name,
          `Department ${target.code} marked ${target.isActive ? "inactive" : "active"}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addProgram = (input: CreateProgramInput): DegreeProgram => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createProgramRecord(input, state.programs, state.departments);
    setState((prev) => ({
      ...prev,
      programs: [created, ...prev.programs],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Degree Program",
          "institution",
          `${created.code} — ${created.name}`,
          created.degreeLevel === "INTERMEDIATE"
            ? "INTERMEDIATE (Part I and Part II, annual system)."
            : `${created.degreeLevel} (${created.totalSemesters} semesters, ${created.minCreditHours} credit hrs).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateProgram = (
    id: string,
    input: CreateProgramInput,
  ): DegreeProgram => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateProgramRecord(
      id,
      input,
      state.programs,
      state.departments,
    );
    setState((prev) => ({
      ...prev,
      programs: prev.programs.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Degree Program",
          "institution",
          `${updated.code} — ${updated.name}`,
          updated.degreeLevel === "INTERMEDIATE"
            ? "INTERMEDIATE (Part I and Part II, annual system)."
            : `${updated.degreeLevel} (${updated.totalSemesters} semesters, ${updated.minCreditHours} credit hrs).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const addAcademicSession = (
    input: CreateAcademicSessionInput,
  ): AcademicSession => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createAcademicSessionRecord(input, state.academicSessions);
    setState((prev) => ({
      ...prev,
      academicSessions: [
        created,
        ...prev.academicSessions.map((s) =>
          created.isCurrent && s.institutionId === created.institutionId
            ? { ...s, isCurrent: false }
            : s,
        ),
      ],
      institutions: created.isCurrent
        ? prev.institutions.map((i) =>
            i.id === created.institutionId
              ? { ...i, activeSession: created.title }
              : i,
          )
        : prev.institutions,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Academic Session",
          "institution",
          created.title,
          `Session ${created.code} (${created.startDate} to ${created.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateAcademicSession = (
    id: string,
    input: CreateAcademicSessionInput,
  ): AcademicSession => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateAcademicSessionRecord(
      id,
      input,
      state.academicSessions,
    );
    setState((prev) => ({
      ...prev,
      academicSessions: prev.academicSessions.map((item) => {
        if (item.institutionId !== updated.institutionId) return item;
        if (item.id === id) return updated;
        return updated.isCurrent ? { ...item, isCurrent: false } : item;
      }),
      institutions: updated.isCurrent
        ? prev.institutions.map((item) =>
            item.id === updated.institutionId
              ? { ...item, activeSession: updated.title }
              : item,
          )
        : prev.institutions,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Academic Session",
          "institution",
          updated.title,
          `Updated session ${updated.code} (${updated.startDate} to ${updated.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const setCurrentAcademicSession = (id: string) => {
    const target = state.academicSessions.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      academicSessions: prev.academicSessions.map((s) =>
        s.institutionId === target.institutionId
          ? { ...s, isCurrent: s.id === id }
          : s,
      ),
      institutions: prev.institutions.map((i) =>
        i.id === target.institutionId
          ? { ...i, activeSession: target.title }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Set Active Academic Session",
          "institution",
          target.title,
          `Switched active session to ${target.code}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addSemester = (input: CreateSemesterInput): Semester => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createSemesterRecord(input, state.academicSessions);
    setState((prev) => ({
      ...prev,
      semesters: [created, ...prev.semesters],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Semester",
          "institution",
          created.title,
          `Semester #${created.semesterNumber} (${created.startDate} to ${created.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateSemester = (
    id: string,
    input: CreateSemesterInput,
  ): Semester => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateSemesterRecord(
      id,
      input,
      state.semesters,
      state.academicSessions,
      state.programs,
    );
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Semester",
          "institution",
          updated.title,
          `Updated semester #${updated.semesterNumber} (${updated.startDate} to ${updated.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const transitionSemesterStatus = (id: string, nextStatus: SemesterStatus) => {
    const target = state.semesters.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((s) =>
        s.id === id ? transitionSemesterStatusRecord(s, nextStatus) : s,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Semester Status",
          "institution",
          target.title,
          `Transitioned semester from ${target.status} to ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addSection = (input: CreateSectionInput): ClassSection => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createSectionRecord(
      input,
      state.sections,
      state.programs,
      state.academicSessions,
    );
    setState((prev) => ({
      ...prev,
      sections: [created, ...prev.sections],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Class Section",
          "institution",
          `${created.name} (${created.shift})`,
          `Added section with capacity ${created.capacity}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateSection = (
    id: string,
    input: CreateSectionInput,
  ): ClassSection => {
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateSectionRecord(
      id,
      input,
      state.sections,
      state.programs,
      state.academicSessions,
    );
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Class Section",
          "institution",
          `${updated.name} (${updated.shift})`,
          `Updated section with capacity ${updated.capacity}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const submitAdmissionApplication = (
    input: AdmissionApplicationInput,
  ): AdmissionApplication => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createAdmissionApplicationRecord(
      input,
      state.admissionApplications,
      state.institutions,
    );
    setState((prev) => ({
      ...prev,
      admissionApplications: [created, ...prev.admissionApplications],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Submitted Admission Application",
          "institution",
          created.applicationNo,
          `${created.fullName} (${created.source}) applied.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const reviewAdmissionApplication = (
    id: string,
    decision: "approved" | "rejected",
  ): StudentRecord | null => {
    const app = state.admissionApplications.find((a) => a.id === id);
    if (!app) return null;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "approve",
      targetInstitutionId: app.institutionId,
    });

    if (decision === "rejected") {
      setState((prev) => ({
        ...prev,
        admissionApplications: prev.admissionApplications.map((a) =>
          a.id === id ? { ...a, status: "rejected" } : a,
        ),
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Rejected Admission Application",
            "institution",
            app.applicationNo,
            `Application for ${app.fullName} rejected.`,
          ),
          ...prev.auditEvents,
        ],
      }));
      return null;
    }

    const program = state.programs.find((p) => p.id === app.programId);
    const createdStudent = createStudentRecord({
      input: {
        institutionId: app.institutionId,
        fullName: app.fullName,
        fatherName: app.fatherName,
        cnicOrBForm: app.cnicOrBForm,
        identityCountry: app.identityCountry ?? "PK",
        dateOfBirth: "2006-01-01",
        gender: app.gender,
        email: app.email,
        phone: app.phone,
        guardianPhone: app.phone,
        domicileDistrict: app.domicileDistrict,
        address: app.address,
        departmentId: program?.departmentId ?? "",
        programId: app.programId,
        academicSessionId: app.academicSessionId,
        currentSemesterNumber: 1,
        sectionId: null,
        isTransferStudent: app.isTransferApplicant,
        previousInstitution: app.previousInstitution,
      },
      existingStudents: state.students,
      institutions: state.institutions,
      programs: state.programs,
      sessions: state.academicSessions,
      admissionSource: app.source,
    });

    const previousAcademicResult = previousAcademicSchema.safeParse({
      institutionId: app.institutionId,
      studentId: createdStudent.id,
      qualificationTitle: app.previousQualificationTitle,
      boardOrUniversity: app.previousBoardOrUniversity,
      passingYear: app.previousPassingYear,
      rollNumber: app.previousRollNumber,
      obtainedMarks: app.previousMarksObtained,
      totalMarks: app.previousMarksTotal,
      gradeOrDivision: app.previousGradeOrDivision,
    });
    if (!previousAcademicResult.success && app.isTransferApplicant) {
      throw new Error(
        previousAcademicResult.error.issues[0]?.message ??
          "Complete the applicant's previous academic record before approval.",
      );
    }
    const previousAcademicRecord = previousAcademicResult.success
      ? createPreviousAcademicRecord(previousAcademicResult.data)
      : null;

    const historyEntry: StudentStatusHistoryEntry = {
      id: `ssh-${Date.now()}`,
      institutionId: createdStudent.institutionId,
      studentId: createdStudent.id,
      previousStatus: null,
      newStatus: "active",
      reason: `Admitted via application ${app.applicationNo}`,
      changedByName: state.user.fullName,
      changedAt: createdStudent.enrolledAt,
    };

    setState((prev) => ({
      ...prev,
      admissionApplications: prev.admissionApplications.map((a) =>
        a.id === id ? { ...a, status: "approved" } : a,
      ),
      students: [createdStudent, ...prev.students],
      previousAcademicRecords: previousAcademicRecord
        ? [previousAcademicRecord, ...prev.previousAcademicRecords]
        : prev.previousAcademicRecords,
      studentStatusHistory: [historyEntry, ...prev.studentStatusHistory],
      institutions: prev.institutions.map((i) =>
        i.id === createdStudent.institutionId
          ? { ...i, studentsCount: i.studentsCount + 1 }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Approved Admission & Enrolled Student",
          "institution",
          createdStudent.registrationNumber,
          `${createdStudent.fullName} enrolled (${createdStudent.rollNumber}).`,
        ),
        ...prev.auditEvents,
      ],
    }));

    return createdStudent;
  };

  const registerStudent = (input: RegisterStudentInput): StudentRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createStudentRecord({
      input,
      existingStudents: state.students,
      institutions: state.institutions,
      programs: state.programs,
      sessions: state.academicSessions,
      admissionSource: "manual",
    });
    let previousAcademicRecord: PreviousAcademicRecord | null = null;
    if (created.isTransferStudent) {
      const previousAcademicResult = previousAcademicSchema.safeParse({
        institutionId: created.institutionId,
        studentId: created.id,
        qualificationTitle: input.previousQualificationTitle,
        boardOrUniversity: input.previousBoardOrUniversity,
        passingYear: input.previousPassingYear,
        rollNumber: input.previousRollNumber,
        obtainedMarks: input.previousMarksObtained,
        totalMarks: input.previousMarksTotal,
        gradeOrDivision: input.previousGradeOrDivision,
      });
      if (!previousAcademicResult.success) {
        throw new Error(
          previousAcademicResult.error.issues[0]?.message ??
            "Complete the transfer student's previous academic record.",
        );
      }
      previousAcademicRecord = createPreviousAcademicRecord(
        previousAcademicResult.data,
      );
    }
    const historyEntry: StudentStatusHistoryEntry = {
      id: `ssh-${Date.now()}`,
      institutionId: created.institutionId,
      studentId: created.id,
      previousStatus: null,
      newStatus: "active",
      reason: created.isTransferStudent
        ? `Transfer student registered from ${created.previousInstitution ?? "previous college"}`
        : "Direct manual student registration",
      changedByName: state.user.fullName,
      changedAt: created.enrolledAt,
    };
    setState((prev) => ({
      ...prev,
      students: [created, ...prev.students],
      previousAcademicRecords: previousAcademicRecord
        ? [previousAcademicRecord, ...prev.previousAcademicRecords]
        : prev.previousAcademicRecords,
      studentStatusHistory: [historyEntry, ...prev.studentStatusHistory],
      institutions: prev.institutions.map((i) =>
        i.id === created.institutionId
          ? { ...i, studentsCount: i.studentsCount + 1 }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Registered Student",
          "institution",
          created.registrationNumber,
          `${created.fullName} (${created.rollNumber}) registered.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const changeStudentStatus = (
    studentId: string,
    nextStatus: StudentStatus,
    reason: string,
  ) => {
    const target = state.students.find((s) => s.id === studentId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    if (
      ["graduated", "migrated", "withdrawn"].includes(nextStatus)
    ) {
      assertLibraryClearance({
        borrowerType: "student",
        borrowerId: target.id,
        issues: state.bookIssues,
        asOfDate: new Date().toISOString().slice(0, 10),
        action: "changing the student's status",
      });
    }
    const { updatedStudent, historyEntry } = transitionStudentStatusRecord({
      student: target,
      nextStatus,
      reason,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? updatedStudent : s,
      ),
      studentStatusHistory: [historyEntry, ...prev.studentStatusHistory],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Student Status",
          "institution",
          target.registrationNumber,
          `${target.fullName}: ${target.status} -> ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addPreviousAcademicRecord = (
    input: PreviousAcademicInput,
  ): PreviousAcademicRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const created = createPreviousAcademicRecord(input);
    setState((prev) => ({
      ...prev,
      previousAcademicRecords: [created, ...prev.previousAcademicRecords],
    }));
    return created;
  };

  const deletePreviousAcademicRecord = (id: string) => {
    const target = state.previousAcademicRecords.find(
      (record) => record.id === id,
    );
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      previousAcademicRecords: prev.previousAcademicRecords.filter(
        (record) => record.id !== id,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Previous Academic Record",
          "institution",
          target.qualificationTitle,
          `Removed ${target.qualificationTitle} record for student ${target.studentId}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addTransferCredit = (
    input: TransferCreditInput,
  ): TransferCreditRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const created = createTransferCreditRecord(input, state.user.fullName);
    setState((prev) => ({
      ...prev,
      transferCredits: [created, ...prev.transferCredits],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Added Transfer Credit",
          "institution",
          created.courseCode,
          `${created.courseTitle} (${created.creditHours} Cr.Hrs, ${created.gradeEarned}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const deleteTransferCredit = (id: string) => {
    const target = state.transferCredits.find((credit) => credit.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      transferCredits: prev.transferCredits.filter((credit) => credit.id !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Transfer Credit",
          "institution",
          target.courseCode,
          `Removed ${target.courseTitle} (${target.creditHours} Cr.Hrs) for student ${target.studentId}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addStudentDocument = (doc: {
    institutionId: string;
    studentId: string;
    documentType: StudentDocument["documentType"];
    title: string;
    fileName: string;
  }) => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: doc.institutionId,
    });
    const entry: StudentDocument = {
      id: `sdoc-${Date.now()}`,
      ...doc,
      verified: true,
      uploadedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      studentDocuments: [entry, ...prev.studentDocuments],
    }));
  };

  const deleteStudentDocument = (id: string) => {
    const target = state.studentDocuments.find((document) => document.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      studentDocuments: prev.studentDocuments.filter(
        (document) => document.id !== id,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Student Document",
          "institution",
          target.title,
          `Removed ${target.fileName} for student ${target.studentId}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addCourse = (input: CreateCourseInput): Course => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createCourseRecord(input, state.courses, state.departments);
    setState((prev) => ({
      ...prev,
      courses: [created, ...prev.courses],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Course",
          "institution",
          `${created.courseCode} — ${created.title}`,
          `${created.creditHours} Cr.Hrs (${created.theoryCredits} Theory + ${created.labCredits} Lab).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateCourse = (
    id: string,
    input: CreateCourseInput,
  ): Course => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateCourseRecord(
      id,
      input,
      state.courses,
      state.departments,
    );
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Course",
          "institution",
          `${updated.courseCode} — ${updated.title}`,
          `${updated.creditHours} Cr.Hrs (${updated.theoryCredits} Theory + ${updated.labCredits} Lab).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const addStudySchemeEntry = (
    input: CreateStudySchemeInput,
  ): StudySchemeEntry => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createStudySchemeEntryRecord(
      input,
      state.studySchemes,
      state.programs,
      state.academicSessions,
      state.courses,
    );
    setState((prev) => ({
      ...prev,
      studySchemes: [created, ...prev.studySchemes],
    }));
    return created;
  };

  const updateStudySchemeEntry = (
    id: string,
    input: CreateStudySchemeInput,
  ): StudySchemeEntry => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateStudySchemeEntryRecord(
      id,
      input,
      state.studySchemes,
      state.programs,
      state.academicSessions,
      state.courses,
    );
    setState((prev) => ({
      ...prev,
      studySchemes: prev.studySchemes.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Study Scheme Entry",
          "institution",
          updated.courseId,
          `Updated program ${updated.programId}, session ${updated.academicSessionId}, semester ${updated.semesterNumber}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const addCourseOffering = (
    input: CreateCourseOfferingInput,
  ): CourseOffering => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createCourseOfferingRecord(
      input,
      state.courseOfferings,
      state.courses,
      state.semesters,
    );
    setState((prev) => ({
      ...prev,
      courseOfferings: [created, ...prev.courseOfferings],
    }));
    return created;
  };

  const updateCourseOffering = (
    id: string,
    input: CreateCourseOfferingInput,
  ): CourseOffering => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateCourseOfferingRecord(
      id,
      input,
      state.courseOfferings,
      state.courses,
      state.semesters,
      state.sections,
    );
    setState((prev) => ({
      ...prev,
      courseOfferings: prev.courseOfferings.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Course Offering",
          "institution",
          id,
          `Updated offering for course ${updated.courseId} and semester ${updated.semesterId}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const allocateTeacherToOffering = (
    input: CreateAllocationInput,
  ): CourseAllocation => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const created = createAllocationRecord(
      input,
      state.courseAllocations,
      state.courseOfferings,
      state.managedUsers,
      state.employees,
    );
    const assignedTeacher = input.teacherUserId
      ? state.managedUsers.find((item) => item.id === input.teacherUserId)
          ?.fullName
      : state.employees.find((item) => item.id === input.teacherEmployeeId)
          ?.fullName;
    setState((prev) => ({
      ...prev,
      courseAllocations: [created, ...prev.courseAllocations],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Allocated Teacher to Course",
          "institution",
          created.courseOfferingId,
          `Assigned teacher ${assignedTeacher ?? "faculty employee"}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateTeacherAllocation = (
    id: string,
    input: CreateAllocationInput,
  ): CourseAllocation => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateAllocationRecord(
      id,
      input,
      state.courseAllocations,
      state.courseOfferings,
      state.managedUsers,
      state.employees,
    );
    const assignedTeacher = input.teacherUserId
      ? state.managedUsers.find((item) => item.id === input.teacherUserId)
          ?.fullName
      : state.employees.find((item) => item.id === input.teacherEmployeeId)
          ?.fullName;
    setState((prev) => ({
      ...prev,
      courseAllocations: prev.courseAllocations.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Course Teacher Allocation",
          "institution",
          updated.courseOfferingId,
          `Assigned teacher ${assignedTeacher ?? "faculty employee"}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const deleteTeacherAllocation = (id: string) => {
    const target = state.courseAllocations.find((allocation) => allocation.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      courseAllocations: prev.courseAllocations.filter(
        (allocation) => allocation.id !== id,
      ),
    }));
  };

  const transitionCourseOfferingStatus = (
    id: string,
    nextStatus: CourseOffering["status"],
  ) => {
    const target = state.courseOfferings.find((o) => o.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    const updated = transitionCourseOfferingStatusRecord(target, nextStatus);
    setState((prev) => ({
      ...prev,
      courseOfferings: prev.courseOfferings.map((o) =>
        o.id === id ? updated : o,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Course Offering Status",
          "institution",
          target.id,
          `Offering transitioned from ${target.status} to ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addTimetableSlot = (
    input: CreateTimetableSlotInput,
  ): TimetableSlot => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createTimetableSlotRecord(
      input,
      state.timetableSlots,
      state.courseOfferings,
      state.courseAllocations,
    );
    setState((prev) => ({
      ...prev,
      timetableSlots: [created, ...prev.timetableSlots],
    }));
    return created;
  };

  const updateTimetableSlot = (
    id: string,
    input: CreateTimetableSlotInput,
  ): TimetableSlot => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateTimetableSlotRecord(
      id,
      input,
      state.timetableSlots,
      state.courseOfferings,
      state.courseAllocations,
    );
    setState((prev) => ({
      ...prev,
      timetableSlots: prev.timetableSlots.map((item) =>
        item.id === id ? updated : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Timetable Slot",
          "institution",
          id,
          `${updated.startTime} to ${updated.endTime} in ${updated.roomLabel}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const updateGradingPolicy = (input: UpdateGradingPolicyInput) => {
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    setState((prev) => {
      const nextPolicies = prev.gradingPolicies.map((p) =>
        p.id === input.policyId ? updateGradingPolicyRecord(p, input) : p,
      );
      const nextResults = recalculateAllStudentGpaCgpa(
        prev.results,
        nextPolicies,
        prev.transferCredits,
      );
      return {
        ...prev,
        gradingPolicies: nextPolicies,
        results: nextResults,
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Updated Grading Policy",
            "settings",
            input.name,
            `Repeat rule: ${input.repeatCourseRule}, Transfer in CGPA: ${input.includeTransferInCgpa ? "Yes" : "No"}.`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const addExamination = (input: CreateExaminationInput): Examination => {
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createExaminationRecord(
      input,
      state.semesters,
      state.gradingPolicies,
      state.user.fullName,
    );
    setState((prev) => ({
      ...prev,
      examinations: [created, ...prev.examinations],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Scheduled Examination",
          "institution",
          created.title,
          `${created.examType} (${created.startDate} to ${created.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateExamination = (
    input: UpdateExaminationInput,
  ): Examination => {
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateExaminationRecord(
      input,
      state.examinations,
      state.semesters,
      state.gradingPolicies,
      state.assessments,
      state.results,
    );
    setState((prev) => ({
      ...prev,
      examinations: prev.examinations.map((exam) =>
        exam.id === updated.id ? updated : exam,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Examination",
          "institution",
          updated.title,
          `${updated.examType} (${updated.startDate} to ${updated.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const deleteExamination = (id: string) => {
    const target = state.examinations.find((exam) => exam.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });

    const assessmentIds = new Set(
      state.assessments
        .filter((assessment) => assessment.examinationId === id)
        .map((assessment) => assessment.id),
    );
    const markIds = new Set(
      state.marks
        .filter((mark) => assessmentIds.has(mark.assessmentId))
        .map((mark) => mark.id),
    );
    const resultIds = new Set(
      state.results
        .filter((result) => result.examinationId === id)
        .map((result) => result.id),
    );
    const hasCorrection = state.resultCorrections.some(
      (correction) =>
        (correction.markId !== null && markIds.has(correction.markId)) ||
        (correction.resultId !== null && resultIds.has(correction.resultId)),
    );

    if (
      ["verified", "published", "locked"].includes(target.status) ||
      state.marks.some(
        (mark) =>
          assessmentIds.has(mark.assessmentId) &&
          ["verified", "locked"].includes(mark.verificationStatus),
      ) ||
      state.results.some(
        (result) =>
          result.examinationId === id && result.status !== "compiled",
      ) ||
      hasCorrection
    ) {
      throw new Error(
        "Verified, published, locked, or corrected examination records cannot be deleted.",
      );
    }

    setState((prev) => ({
      ...prev,
      examinations: prev.examinations.filter((exam) => exam.id !== id),
      assessments: prev.assessments.filter(
        (assessment) => assessment.examinationId !== id,
      ),
      marks: prev.marks.filter((mark) => !assessmentIds.has(mark.assessmentId)),
      results: prev.results.filter((result) => result.examinationId !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Examination",
          "institution",
          target.title,
          "Removed the examination and its draft marks and compiled results.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const transitionExaminationStatus = (id: string, nextStatus: ExamStatus) => {
    const target = state.examinations.find((e) => e.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "approve",
      targetInstitutionId: target.institutionId,
    });
    const updated = transitionExaminationStatusRecord(
      target,
      nextStatus,
      state.user.fullName,
    );
    setState((prev) => ({
      ...prev,
      examinations: prev.examinations.map((e) => (e.id === id ? updated : e)),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Changed Examination Status",
          "institution",
          target.title,
          `Transitioned exam from ${target.status} to ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addAssessment = (input: CreateAssessmentInput): Assessment => {
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createAssessmentRecord(
      input,
      state.assessments,
      state.examinations,
      state.courseOfferings,
    );
    setState((prev) => ({
      ...prev,
      assessments: [created, ...prev.assessments],
    }));
    return created;
  };

  const addAssessments = (
    inputs: CreateAssessmentInput[],
  ): Assessment[] => {
    const institutionId = inputs[0]?.institutionId;
    if (!institutionId || inputs.some((item) => item.institutionId !== institutionId)) {
      throw new Error("Assessment components must belong to one selected college.");
    }
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "create",
      targetInstitutionId: institutionId,
    });
    const created = createAssessmentRecords(
      inputs,
      state.assessments,
      state.examinations,
      state.courseOfferings,
    );
    setState((prev) => ({
      ...prev,
      assessments: [...created, ...prev.assessments],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Added Assessment Template",
          "institution",
          created[0]?.title ?? "Assessment Template",
          `Added ${created.length} assessment components from the course distribution.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateAssessment = (
    input: UpdateAssessmentInput,
  ): Assessment => {
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateAssessmentRecord(
      input,
      state.assessments,
      state.examinations,
      state.courseOfferings,
      state.marks,
      state.results,
    );
    setState((prev) => ({
      ...prev,
      assessments: prev.assessments.map((assessment) =>
        assessment.id === updated.id ? updated : assessment,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Assessment Component",
          "institution",
          updated.title,
          `Updated ${updated.componentType}: ${updated.weightagePct}% weightage, ${updated.maxMarks} max marks.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const deleteAssessment = (id: string) => {
    const target = state.assessments.find((assessment) => assessment.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });

    const exam = state.examinations.find(
      (item) => item.id === target.examinationId,
    );
    const markIds = new Set(
      state.marks
        .filter((mark) => mark.assessmentId === id)
        .map((mark) => mark.id),
    );
    const resultIds = new Set(
      state.results
        .filter((result) => result.examinationId === target.examinationId)
        .map((result) => result.id),
    );
    const hasCorrection = state.resultCorrections.some(
      (correction) =>
        (correction.markId !== null && markIds.has(correction.markId)) ||
        (correction.resultId !== null && resultIds.has(correction.resultId)),
    );

    if (
      (exam && ["verified", "published", "locked"].includes(exam.status)) ||
      state.marks.some(
        (mark) =>
          mark.assessmentId === id &&
          ["verified", "locked"].includes(mark.verificationStatus),
      ) ||
      state.results.some(
        (result) =>
          result.examinationId === target.examinationId &&
          result.status !== "compiled",
      ) ||
      hasCorrection
    ) {
      throw new Error(
        "Assessment components linked to verified, published, locked, or corrected records cannot be deleted.",
      );
    }

    setState((prev) => ({
      ...prev,
      assessments: prev.assessments.filter(
        (assessment) => assessment.id !== id,
      ),
      marks: prev.marks.filter((mark) => mark.assessmentId !== id),
      results: prev.results.filter(
        (result) => result.examinationId !== target.examinationId,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Assessment Component",
          "institution",
          target.title,
          "Removed the assessment, its draft marks, and compiled results for re-compilation.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const saveMarkEntry = (input: UpsertMarkEntryInput): MarkEntry => {
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const entry = upsertMarkEntryRecord(
      input,
      state.marks,
      state.assessments,
      state.students,
      state.user.fullName,
    );
    setState((prev) => {
      const exists = prev.marks.some((m) => m.id === entry.id);
      return {
        ...prev,
        marks: exists
          ? prev.marks.map((m) => (m.id === entry.id ? entry : m))
          : [entry, ...prev.marks],
      };
    });
    return entry;
  };

  const deleteMarkEntry = (id: string) => {
    const target = state.marks.find((mark) => mark.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    if (
      target.verificationStatus === "verified" ||
      target.verificationStatus === "locked" ||
      state.resultCorrections.some(
        (correction) => correction.markId === target.id,
      )
    ) {
      throw new Error(
        "Verified, locked, or corrected marks cannot be deleted. Use the Result Correction workflow.",
      );
    }

    const assessment = state.assessments.find(
      (item) => item.id === target.assessmentId,
    );
    const examination = state.examinations.find(
      (item) => item.id === assessment?.examinationId,
    );
    const examinationId = assessment?.examinationId;
    const compiledResults = examinationId
      ? state.results.filter(
          (result) => result.examinationId === examinationId,
        )
      : [];
    if (
      (examination &&
        ["verified", "published", "locked"].includes(examination.status)) ||
      compiledResults.some((result) => result.status !== "compiled") ||
      state.resultCorrections.some(
        (correction) =>
          correction.resultId !== null &&
          compiledResults.some((result) => result.id === correction.resultId),
      )
    ) {
      throw new Error(
        "Marks linked to verified, published, locked, or corrected results cannot be deleted.",
      );
    }

    setState((prev) => ({
      ...prev,
      marks: prev.marks.filter((mark) => mark.id !== id),
      results: examinationId
        ? prev.results.filter(
            (result) => result.examinationId !== examinationId,
          )
        : prev.results,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Draft Marks",
          "institution",
          target.id,
          "Removed the mark entry and invalidated compiled results for re-compilation.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const transitionMarkVerification = (
    markId: string,
    nextStatus: MarksVerificationStatus,
  ) => {
    const target = state.marks.find((m) => m.id === markId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "examinations",
      action: nextStatus === "submitted" ? "update" : "approve",
      targetInstitutionId: target.institutionId,
    });
    const updated = transitionMarkVerificationRecord(
      target,
      nextStatus,
      state.user.fullName,
    );
    setState((prev) => ({
      ...prev,
      marks: prev.marks.map((m) => (m.id === markId ? updated : m)),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          `Marks ${nextStatus}`,
          "institution",
          target.id,
          `Mark entry transitioned from ${target.verificationStatus} to ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const compileResultsForExam = (examinationId: string): CompiledResult[] => {
    const exam = state.examinations.find((e) => e.id === examinationId);
    if (!exam) {
      throw new Error("Examination not found.");
    }
    assertTenantPermission({
      actor: state.user,
      module: "results_transcripts",
      action: "create",
      targetInstitutionId: exam.institutionId,
    });
    const policy =
      state.gradingPolicies.find((p) => p.id === exam.gradingPolicyId) ??
      state.gradingPolicies.find(
        (p) => p.institutionId === exam.institutionId && p.isActive,
      );
    if (!policy) {
      throw new Error("No grading policy configured for this college.");
    }

    const updatedResults = compileExaminationResults({
      examination: exam,
      policy,
      assessments: state.assessments,
      marks: state.marks,
      offerings: state.courseOfferings,
      courses: state.courses,
      students: state.students,
      existingResults: state.results,
      transferCredits: state.transferCredits,
      policies: state.gradingPolicies,
    });

    setState((prev) => ({
      ...prev,
      results: updatedResults,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Compiled Semester Results",
          "institution",
          exam.title,
          `Compiled GPA & CGPA using policy "${policy.name}".`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updatedResults;
  };

  const transitionExamResultsStatus = (
    examinationId: string,
    nextStatus: ResultStatus,
  ) => {
    const exam = state.examinations.find((e) => e.id === examinationId);
    if (!exam) return;
    assertTenantPermission({
      actor: state.user,
      module: "results_transcripts",
      action: "approve",
      targetInstitutionId: exam.institutionId,
    });
    const nextResults = transitionResultStatusForExam(
      state.results,
      examinationId,
      nextStatus,
      state.user.fullName,
    );
    const nextExamStatus: ExamStatus =
      nextStatus === "published"
        ? "published"
        : nextStatus === "locked"
          ? "locked"
          : "verified";
    setState((prev) => ({
      ...prev,
      results: nextResults,
      examinations: prev.examinations.map((e) =>
        e.id === examinationId
          ? transitionExaminationStatusRecord(e, nextExamStatus, prev.user.fullName)
          : e,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          `Results ${nextStatus}`,
          "institution",
          exam.title,
          `All compiled results for "${exam.title}" marked as ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteCompiledResult = (id: string) => {
    const target = state.results.find((result) => result.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "results_transcripts",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    if (
      target.status !== "compiled" ||
      state.resultCorrections.some(
        (correction) => correction.resultId === target.id,
      )
    ) {
      throw new Error(
        "Only unverified compiled results without corrections can be deleted.",
      );
    }

    setState((prev) => ({
      ...prev,
      results: prev.results.filter((result) => result.id !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Compiled Result",
          "institution",
          target.id,
          "Removed an unverified compiled result; it can be regenerated from marks.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const applyResultCorrection = (
    input: ResultCorrectionInput,
  ): ResultCorrectionEntry => {
    assertTenantPermission({
      actor: state.user,
      module: "results_transcripts",
      action: "approve",
      targetInstitutionId: input.institutionId,
    });
    const outcome = applyResultCorrectionRecord({
      input,
      marks: state.marks,
      assessments: state.assessments,
      offerings: state.courseOfferings,
      courses: state.courses,
      examinations: state.examinations,
      policies: state.gradingPolicies,
      students: state.students,
      results: state.results,
      transferCredits: state.transferCredits,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      marks: outcome.updatedMarks,
      results: outcome.updatedResults,
      resultCorrections: [outcome.correctionEntry, ...prev.resultCorrections],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Approved Result Correction",
          "institution",
          `${outcome.correctionEntry.courseCode} (${outcome.correctionEntry.assessmentTitle})`,
          `Marks ${outcome.correctionEntry.oldMarks} -> ${outcome.correctionEntry.newMarks}. Reason: ${outcome.correctionEntry.reason}`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return outcome.correctionEntry;
  };

  const addFeeStructure = (input: CreateFeeStructureInput): FeeStructure => {
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createFeeStructureRecord(input, state.feeStructures);
    setState((prev) => ({
      ...prev,
      feeStructures: [created, ...prev.feeStructures],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Added Fee Structure",
          "institution",
          created.title,
          `${created.feeHead.toUpperCase()} — PKR ${created.amountPkr.toLocaleString()}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const toggleFeeStructureActive = (id: string) => {
    const target = state.feeStructures.find((fs) => fs.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      feeStructures: prev.feeStructures.map((fs) =>
        fs.id === id ? { ...fs, isActive: !fs.isActive } : fs,
      ),
    }));
  };

  const addFeeConcession = (input: CreateFeeConcessionInput): FeeConcession => {
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "approve",
      targetInstitutionId: input.institutionId,
    });
    const created = createFeeConcessionRecord(
      input,
      state.students,
      state.user.fullName,
    );
    setState((prev) => ({
      ...prev,
      feeConcessions: [created, ...prev.feeConcessions],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Approved Fee Concession",
          "institution",
          created.title,
          `${created.discountType === "percentage" ? `${created.discountValue}%` : `PKR ${created.discountValue.toLocaleString()}`} concession assigned.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const toggleFeeConcessionActive = (id: string) => {
    const target = state.feeConcessions.find((fc) => fc.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "approve",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      feeConcessions: prev.feeConcessions.map((fc) =>
        fc.id === id ? { ...fc, isActive: !fc.isActive } : fc,
      ),
    }));
  };

  const generateFeeVoucher = (input: GenerateFeeVoucherInput): FeeVoucher => {
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const institution = state.institutions.find(
      (i) => i.id === input.institutionId,
    );
    if (!institution) {
      throw new Error("Institution not found.");
    }
    const created = generateFeeVoucherRecord({
      input,
      institution,
      students: state.students,
      semesters: state.semesters,
      feeStructures: state.feeStructures,
      concessions: state.feeConcessions,
      existingVouchers: state.feeVouchers,
      actorName: state.user.fullName,
      actorRole: state.user.role,
    });
    setState((prev) => ({
      ...prev,
      feeVouchers: [created, ...prev.feeVouchers],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Generated Fee Challan",
          "institution",
          created.voucherNo,
          `Net PKR ${created.netAmountPkr.toLocaleString()} (Concession PKR ${created.concessionAmountPkr.toLocaleString()}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const bulkGenerateSemesterVouchers = (params: {
    institutionId: string;
    programId: string;
    semesterId: string;
    issueDate: string;
    dueDate: string;
  }): FeeVoucher[] => {
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "create",
      targetInstitutionId: params.institutionId,
    });
    const institution = state.institutions.find(
      (i) => i.id === params.institutionId,
    );
    if (!institution) {
      throw new Error("Institution not found.");
    }
    const eligibleStudents = state.students.filter(
      (s) =>
        s.institutionId === params.institutionId &&
        s.programId === params.programId &&
        s.status === "active" &&
        !state.feeVouchers.some(
          (v) =>
            v.institutionId === params.institutionId &&
            v.studentId === s.id &&
            v.semesterId === params.semesterId &&
            v.status !== "cancelled",
        ),
    );
    if (eligibleStudents.length === 0) {
      throw new Error(
        "All active students in this program already have active challans for the selected semester.",
      );
    }

    const generated: FeeVoucher[] = [];
    let runningVouchers = [...state.feeVouchers];

    for (const student of eligibleStudents) {
      const voucher = generateFeeVoucherRecord({
        input: {
          institutionId: params.institutionId,
          studentId: student.id,
          semesterId: params.semesterId,
          issueDate: params.issueDate,
          dueDate: params.dueDate,
          lateFeePkr: 0,
        },
        institution,
        students: state.students,
        semesters: state.semesters,
        feeStructures: state.feeStructures,
        concessions: state.feeConcessions,
        existingVouchers: runningVouchers,
        actorName: state.user.fullName,
        actorRole: state.user.role,
      });
      generated.push(voucher);
      runningVouchers = [voucher, ...runningVouchers];
    }

    setState((prev) => ({
      ...prev,
      feeVouchers: [...generated, ...prev.feeVouchers],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Bulk Generated Semester Challans",
          "institution",
          institution.code,
          `Generated ${generated.length} challan(s) for program students.`,
        ),
        ...prev.auditEvents,
      ],
    }));

    return generated;
  };

  const applyVoucherLateFee = (voucherId: string, lateFeePkr: number) => {
    const target = state.feeVouchers.find((v) => v.id === voucherId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    const updated = applyLateFeeToVoucherRecord(target, lateFeePkr);
    setState((prev) => ({
      ...prev,
      feeVouchers: prev.feeVouchers.map((v) =>
        v.id === voucherId ? updated : v,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Voucher Late Fee",
          "institution",
          target.voucherNo,
          `Applied late fee PKR ${lateFeePkr.toLocaleString()} (Net PKR ${updated.netAmountPkr.toLocaleString()}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const cancelFeeVoucher = (voucherId: string) => {
    const target = state.feeVouchers.find((v) => v.id === voucherId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    const updated = cancelFeeVoucherRecord(target);
    setState((prev) => ({
      ...prev,
      feeVouchers: prev.feeVouchers.map((v) =>
        v.id === voucherId ? updated : v,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Cancelled Fee Challan",
          "institution",
          target.voucherNo,
          `Cancelled unpaid fee voucher ${target.voucherNo}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const approveFeeVoucher = (
    voucherId: string,
    decision: "approved" | "rejected",
  ) => {
    const target = state.feeVouchers.find((v) => v.id === voucherId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "approve",
      targetInstitutionId: target.institutionId,
    });
    const updated = approveFeeVoucherRecord(target, state.user.fullName, decision);
    setState((prev) => ({
      ...prev,
      feeVouchers: prev.feeVouchers.map((v) =>
        v.id === voucherId ? updated : v,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          decision === "approved" ? "Approved Fee Challan" : "Rejected Fee Challan",
          "institution",
          target.voucherNo,
          `${decision === "approved" ? "Approved" : "Rejected"} fee challan PKR ${target.netAmountPkr.toLocaleString()} for student collection.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const recordFeePayment = (input: RecordFeePaymentInput): FeePayment => {
    assertTenantPermission({
      actor: state.user,
      module: "finance",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const institution = state.institutions.find(
      (i) => i.id === input.institutionId,
    );
    if (!institution) {
      throw new Error("Institution not found.");
    }
    const { updatedVoucher, payment } = recordFeePaymentRecord({
      input,
      institution,
      vouchers: state.feeVouchers,
      existingPayments: state.feePayments,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      feeVouchers: prev.feeVouchers.map((v) =>
        v.id === updatedVoucher.id ? updatedVoucher : v,
      ),
      feePayments: [payment, ...prev.feePayments],
      institutions: prev.institutions.map((inst) =>
        inst.id === institution.id
          ? {
              ...inst,
              monthlyFeeCollectedPkr:
                inst.monthlyFeeCollectedPkr + payment.amountPkr,
            }
          : inst,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Collected Fee Payment",
          "institution",
          payment.receiptNo,
          `Received PKR ${payment.amountPkr.toLocaleString()} (${payment.paymentMethod}) against ${updatedVoucher.voucherNo}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return payment;
  };

  const markStudentAttendance = (
    input: MarkStudentAttendanceInput,
  ): AttendanceRecord[] => {
    const hasExistingEntries = input.entries.some((entry) =>
      state.attendanceRecords.some(
        (record) =>
          record.institutionId === input.institutionId &&
          record.subjectType === "student" &&
          record.attendanceDate === input.attendanceDate &&
          record.studentId === entry.studentId &&
          record.courseOfferingId === input.courseOfferingId,
      ),
    );
    const hasNewEntries = input.entries.some(
      (entry) =>
        !state.attendanceRecords.some(
          (record) =>
            record.institutionId === input.institutionId &&
            record.subjectType === "student" &&
            record.attendanceDate === input.attendanceDate &&
            record.studentId === entry.studentId &&
            record.courseOfferingId === input.courseOfferingId,
        ),
    );
    if (hasNewEntries) {
      assertTenantPermission({
        actor: state.user,
        module: "attendance",
        action: "create",
        targetInstitutionId: input.institutionId,
      });
    }
    if (hasExistingEntries) {
      assertTenantPermission({
        actor: state.user,
        module: "attendance",
        action: "update",
        targetInstitutionId: input.institutionId,
      });
    }
    const nextRecords = markStudentAttendanceBatch({
      input,
      existingRecords: state.attendanceRecords,
      offerings: state.courseOfferings,
      students: state.students,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      attendanceRecords: nextRecords,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          hasExistingEntries ? "Updated Student Attendance" : "Marked Student Attendance",
          "institution",
          input.courseOfferingId,
          `Recorded ${input.entries.length} student attendance entries for ${input.attendanceDate}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return nextRecords;
  };

  const setAttendanceSessionLock = (params: {
    institutionId: string;
    attendanceDate: string;
    courseOfferingId: string;
    locked: boolean;
  }) => {
    assertTenantPermission({
      actor: state.user,
      module: "attendance",
      action: "update",
      targetInstitutionId: params.institutionId,
    });
    setState((prev) => ({
      ...prev,
      attendanceRecords: toggleAttendanceSessionLock({
        ...params,
        records: prev.attendanceRecords,
      }),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          params.locked ? "Locked Student Attendance" : "Unlocked Student Attendance",
          "institution",
          params.courseOfferingId,
          `${params.locked ? "Locked" : "Unlocked"} attendance for ${params.attendanceDate}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteAttendanceRecord = (recordId: string) => {
    const target = state.attendanceRecords.find(
      (record) => record.id === recordId,
    );
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "attendance",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    const nextRecords = removeAttendanceRecord(
      recordId,
      state.attendanceRecords,
    );
    setState((prev) => ({
      ...prev,
      attendanceRecords: nextRecords,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Attendance Record",
          "institution",
          recordId,
          `Removed ${target.subjectType} attendance for ${target.attendanceDate}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const markEmployeeAttendance = (
    input: MarkEmployeeAttendanceInput,
  ): AttendanceRecord[] => {
    const existing = state.attendanceRecords.find(
      (record) =>
        record.institutionId === input.institutionId &&
        record.subjectType === "employee" &&
        record.attendanceDate === input.attendanceDate &&
        record.employeeId === input.employeeId,
    );
    assertTenantPermission({
      actor: state.user,
      module: "attendance",
      action: existing ? "update" : "create",
      targetInstitutionId: input.institutionId,
    });
    const nextRecords = markEmployeeAttendanceRecord({
      input,
      existingRecords: state.attendanceRecords,
      employees: state.employees,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      attendanceRecords: nextRecords,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          existing ? "Updated Staff Attendance" : "Marked Staff Attendance",
          "institution",
          input.employeeId,
          `${existing ? "Updated" : "Marked"} staff attendance as ${input.status} for ${input.attendanceDate}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return nextRecords;
  };

  const addEmployee = (input: CreateEmployeeInput): EmployeeRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const { employee, historyEntry } = createEmployeeRecord({
      input,
      existingEmployees: state.employees,
      departments: state.departments,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      employees: [employee, ...prev.employees],
      employeeServiceHistory: [historyEntry, ...prev.employeeServiceHistory],
      institutions: prev.institutions.map((inst) =>
        inst.id === employee.institutionId &&
        employee.employeeType === "faculty"
          ? { ...inst, facultyCount: inst.facultyCount + 1 }
          : inst,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Registered Employee",
          "institution",
          `${employee.employeeCode} — ${employee.fullName}`,
          `${employee.designation} (${employee.employeeType}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return employee;
  };

  const updateEmployee = (
    employeeId: string,
    input: CreateEmployeeInput,
  ) => {
    const target = state.employees.find((employee) => employee.id === employeeId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    if (
      input.employeeType !== "faculty" &&
      state.courseAllocations.some(
        (allocation) => allocation.teacherEmployeeId === employeeId,
      )
    ) {
      throw new Error(
        "Remove this employee's course allocations before changing them from faculty to staff.",
      );
    }
    const updatedEmployee = updateEmployeeRecord({
      employee: target,
      input,
      existingEmployees: state.employees,
      departments: state.departments,
    });
    const facultyCountDelta =
      Number(updatedEmployee.employeeType === "faculty") -
      Number(target.employeeType === "faculty");
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((employee) =>
        employee.id === employeeId ? updatedEmployee : employee,
      ),
      institutions: prev.institutions.map((institution) =>
        institution.id === target.institutionId && facultyCountDelta !== 0
          ? {
              ...institution,
              facultyCount: Math.max(
                0,
                institution.facultyCount + facultyCountDelta,
              ),
            }
          : institution,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Employee Record",
          "institution",
          `${updatedEmployee.employeeCode} — ${updatedEmployee.fullName}`,
          "Updated faculty/staff profile details.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteEmployee = (employeeId: string) => {
    const target = state.employees.find((employee) => employee.id === employeeId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    if (
      state.courseAllocations.some(
        (allocation) => allocation.teacherEmployeeId === employeeId,
      )
    ) {
      throw new Error(
        "Remove this employee's course allocations before deleting their profile.",
      );
    }
    const nextEmployees = removeEmployeeRecord({
      employeeId,
      employees: state.employees,
      attendanceRecords: state.attendanceRecords,
      leaveRequests: state.leaveRequests,
      salaryRecords: state.salaryRecords,
    });
    setState((prev) => ({
      ...prev,
      employees: nextEmployees,
      institutions: prev.institutions.map((institution) =>
        institution.id === target.institutionId &&
        target.employeeType === "faculty"
          ? {
              ...institution,
              facultyCount: Math.max(0, institution.facultyCount - 1),
            }
          : institution,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Employee Record",
          "institution",
          `${target.employeeCode} — ${target.fullName}`,
          "Deleted faculty/staff profile. Service history remains archived.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const changeEmployeeStatus = (
    employeeId: string,
    nextStatus: EmployeeStatus,
    note: string,
  ) => {
    const target = state.employees.find((e) => e.id === employeeId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    if (
      ["resigned", "terminated", "retired", "transferred"].includes(nextStatus)
    ) {
      assertLibraryClearance({
        borrowerType: "employee",
        borrowerId: target.id,
        issues: state.bookIssues,
        asOfDate: new Date().toISOString().slice(0, 10),
        action: "recording this employee's departure",
      });
    }
    const { updatedEmployee, historyEntry } = transitionEmployeeStatusRecord({
      employee: target,
      nextStatus,
      note,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId ? updatedEmployee : e,
      ),
      employeeServiceHistory: [historyEntry, ...prev.employeeServiceHistory],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Employee Service Status",
          "institution",
          target.employeeCode,
          `${target.fullName}: ${target.status} -> ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const generateRelievingCertificate = (employeeId: string): string => {
    const target = state.employees.find((employee) => employee.id === employeeId);
    if (!target) {
      throw new Error("Employee record not found.");
    }
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    if (
      !["resigned", "terminated", "retired", "transferred"].includes(
        target.status,
      )
    ) {
      throw new Error(
        "A relieving certificate is available only after recording the employee's departure.",
      );
    }
    assertLibraryClearance({
      borrowerType: "employee",
      borrowerId: target.id,
      issues: state.bookIssues,
      asOfDate: new Date().toISOString().slice(0, 10),
      action: "issuing the relieving certificate",
    });
    const institution = state.institutions.find(
      (item) => item.id === target.institutionId,
    );
    const year = new Date().getFullYear();
    const sequence =
      state.auditEvents.filter(
        (event) =>
          event.action === "Generated Relieving Certificate" &&
          event.targetName.startsWith(`${target.employeeCode}-REL-${year}-`),
      ).length + 1;
    const certificateNo = `${target.employeeCode}-REL-${year}-${String(sequence).padStart(3, "0")}`;
    setState((prev) => ({
      ...prev,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Generated Relieving Certificate",
          "institution",
          certificateNo,
          `${target.fullName} (${institution?.name ?? "College"}); library clearance verified.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return certificateNo;
  };

  const submitLeaveRequest = (input: SubmitLeaveRequestInput): LeaveRequest => {
    const canSubmit =
      hasModulePermission(state.user, "hr_payroll", "create") ||
      hasModulePermission(state.user, "hr_payroll", "read");
    if (!canSubmit) {
      throw new AuthorizationError(
        "Your role cannot submit HR leave requests.",
        403,
      );
    }
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: hasModulePermission(state.user, "hr_payroll", "create")
        ? "create"
        : "read",
      targetInstitutionId: input.institutionId,
    });
    const created = submitLeaveRequestRecord(input, state.employees);
    setState((prev) => ({
      ...prev,
      leaveRequests: [created, ...prev.leaveRequests],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Submitted Leave Request",
          "institution",
          created.leaveType,
          `${created.daysCount} day(s) (${created.startDate} to ${created.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const reviewLeaveRequest = (
    leaveId: string,
    decision: "approved" | "rejected",
  ) => {
    const target = state.leaveRequests.find((l) => l.id === leaveId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "approve",
      targetInstitutionId: target.institutionId,
    });
    const updated = reviewLeaveRequestRecord({
      leave: target,
      decision,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === leaveId ? updated : l,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          `Leave ${decision}`,
          "institution",
          target.id,
          `Leave request ${decision} by ${prev.user.fullName}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addSalaryRecord = (input: CreateSalaryRecordInput): SalaryRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createSalaryRecord({
      input,
      existingSalaries: state.salaryRecords,
      employees: state.employees,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      salaryRecords: [created, ...prev.salaryRecords],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Generated Salary Record",
          "institution",
          created.salaryMonth.slice(0, 7),
          `Net PKR ${created.netSalaryPkr.toLocaleString()} prepared.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const transitionSalaryStatus = (
    salaryId: string,
    nextStatus: SalaryStatus,
  ) => {
    const target = state.salaryRecords.find((s) => s.id === salaryId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "hr_payroll",
      action: "approve",
      targetInstitutionId: target.institutionId,
    });
    const updated = transitionSalaryStatusRecord(
      target,
      nextStatus,
      state.user.fullName,
    );
    setState((prev) => ({
      ...prev,
      salaryRecords: prev.salaryRecords.map((s) =>
        s.id === salaryId ? updated : s,
      ),
    }));
  };

  const addLibraryBook = (input: CreateLibraryBookInput): LibraryBook => {
    assertTenantPermission({
      actor: state.user,
      module: "library",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createLibraryBookRecord(input, state.libraryBooks);
    setState((prev) => ({
      ...prev,
      libraryBooks: [created, ...prev.libraryBooks],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Cataloged Library Book",
          "institution",
          created.accessionNo,
          `${created.title} (${created.totalCopies} copies) added.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const updateLibraryBook = (
    bookId: string,
    input: CreateLibraryBookInput,
  ): LibraryBook => {
    assertTenantPermission({
      actor: state.user,
      module: "library",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const updated = updateLibraryBookRecord({
      bookId,
      input,
      books: state.libraryBooks,
    });
    setState((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((book) =>
        book.id === bookId ? updated : book,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Library Book",
          "institution",
          updated.accessionNo,
          `${updated.title} catalog record updated.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return updated;
  };

  const issueLibraryBook = (input: IssueLibraryBookInput): BookIssueRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "library",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const { issue, updatedBook } = issueLibraryBookRecord({
      input,
      books: state.libraryBooks,
      students: state.students,
      employees: state.employees,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((b) =>
        b.id === updatedBook.id ? updatedBook : b,
      ),
      bookIssues: [issue, ...prev.bookIssues],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Issued Library Book",
          "institution",
          updatedBook.accessionNo,
          `${updatedBook.title} issued until ${issue.dueAt}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return issue;
  };

  const returnLibraryBook = (params: {
    issueId: string;
    returnedAt: string;
    fineWaived?: boolean;
  }) => {
    const targetIssue = state.bookIssues.find((i) => i.id === params.issueId);
    if (!targetIssue) {
      throw new Error("Library issue record not found.");
    }
    assertTenantPermission({
      actor: state.user,
      module: "library",
      action: "update",
      targetInstitutionId: targetIssue.institutionId,
    });
    const targetBook = state.libraryBooks.find(
      (b) => b.id === targetIssue.bookId,
    );
    if (!targetBook) {
      throw new Error("The book for this issue record was not found.");
    }
    const { updatedIssue, updatedBook } = returnLibraryBookRecord({
      issue: targetIssue,
      book: targetBook,
      returnedAt: params.returnedAt,
      fineWaived: params.fineWaived,
    });
    setState((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((b) =>
        b.id === updatedBook.id ? updatedBook : b,
      ),
      bookIssues: prev.bookIssues.map((i) =>
        i.id === updatedIssue.id ? updatedIssue : i,
      ),
      notifications:
        updatedIssue.fineAmountPkr > 0
          ? [
              {
                id: `notif-lib-${Date.now()}`,
                institutionId: updatedIssue.institutionId,
                title: "Overdue Library Fine Recorded",
                message: `${updatedBook.accessionNo} (${updatedBook.title}) returned with PKR ${updatedIssue.fineAmountPkr} overdue fine.`,
                category: "library",
                read: false,
                createdAt: new Date().toISOString(),
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Returned Library Book",
          "institution",
          updatedBook.accessionNo,
          `${updatedBook.title} returned on ${updatedIssue.returnedAt}; ${
            updatedIssue.fineAmountPkr > 0
              ? `PKR ${updatedIssue.fineAmountPkr} fine recorded.`
              : "no fine due."
          }`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const markLibraryFinePaid = (issueId: string) => {
    const targetIssue = state.bookIssues.find((i) => i.id === issueId);
    if (!targetIssue) {
      throw new Error("Library issue record not found.");
    }
    assertTenantPermission({
      actor: state.user,
      module: "library",
      action: "update",
      targetInstitutionId: targetIssue.institutionId,
    });
    const updated = markLibraryFinePaidRecord(targetIssue);
    setState((prev) => ({
      ...prev,
      bookIssues: prev.bookIssues.map((i) => (i.id === issueId ? updated : i)),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Settled Library Fine",
          "institution",
          issueId,
          `PKR ${updated.fineAmountPkr} fine marked paid.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const resetDemoState = () => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const clearAllDemoData = () => {
    assertTenantPermission({
      actor: state.user,
      module: "platform_colleges",
      action: "delete",
    });
    setState((prev) => ({
      isAuthenticated: prev.isAuthenticated,
      user: prev.user,
      platformSettings: prev.platformSettings,
      institutions: [],
      managedUsers: prev.managedUsers.filter((u) => u.id === prev.user.id),
      loginHistory: [],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Cleared All Demo Data",
          "settings",
          "Platform Workspace",
          "Removed all sample colleges, students, academics, finance, HR, and library records to start fresh.",
        ),
      ],
      notifications: [],
      departments: [],
      programs: [],
      academicSessions: [],
      semesters: [],
      sections: [],
      admissionApplications: [],
      students: [],
      studentStatusHistory: [],
      previousAcademicRecords: [],
      transferCredits: [],
      studentDocuments: [],
      courses: [],
      studySchemes: [],
      courseOfferings: [],
      courseAllocations: [],
      timetableSlots: [],
      gradingPolicies: [],
      examinations: [],
      assessments: [],
      marks: [],
      results: [],
      resultCorrections: [],
      feeStructures: [],
      feeConcessions: [],
      feeVouchers: [],
      feePayments: [],
      employees: [],
      employeeServiceHistory: [],
      attendanceRecords: [],
      leaveRequests: [],
      salaryRecords: [],
      libraryBooks: [],
      bookIssues: [],
    }));
  };

  const deleteInstitution = (id: string) => {
    const target = state.institutions.find((i) => i.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "platform_colleges",
      action: "delete",
      targetInstitutionId: id,
    });
    setState((prev) => ({
      ...prev,
      institutions: prev.institutions.filter((i) => i.id !== id),
      managedUsers: prev.managedUsers.filter((u) => u.institutionId !== id),
      departments: prev.departments.filter((d) => d.institutionId !== id),
      programs: prev.programs.filter((p) => p.institutionId !== id),
      academicSessions: prev.academicSessions.filter((s) => s.institutionId !== id),
      semesters: prev.semesters.filter((s) => s.institutionId !== id),
      sections: prev.sections.filter((s) => s.institutionId !== id),
      admissionApplications: prev.admissionApplications.filter(
        (a) => a.institutionId !== id,
      ),
      students: prev.students.filter((s) => s.institutionId !== id),
      studentStatusHistory: prev.studentStatusHistory.filter(
        (h) => h.institutionId !== id,
      ),
      previousAcademicRecords: prev.previousAcademicRecords.filter(
        (r) => r.institutionId !== id,
      ),
      transferCredits: prev.transferCredits.filter((c) => c.institutionId !== id),
      studentDocuments: prev.studentDocuments.filter((d) => d.institutionId !== id),
      courses: prev.courses.filter((c) => c.institutionId !== id),
      studySchemes: prev.studySchemes.filter((s) => s.institutionId !== id),
      courseOfferings: prev.courseOfferings.filter((o) => o.institutionId !== id),
      courseAllocations: prev.courseAllocations.filter((a) => a.institutionId !== id),
      timetableSlots: prev.timetableSlots.filter((t) => t.institutionId !== id),
      gradingPolicies: prev.gradingPolicies.filter((g) => g.institutionId !== id),
      examinations: prev.examinations.filter((e) => e.institutionId !== id),
      assessments: prev.assessments.filter((a) => a.institutionId !== id),
      marks: prev.marks.filter((m) => m.institutionId !== id),
      results: prev.results.filter((r) => r.institutionId !== id),
      resultCorrections: prev.resultCorrections.filter((c) => c.institutionId !== id),
      feeStructures: prev.feeStructures.filter((f) => f.institutionId !== id),
      feeConcessions: prev.feeConcessions.filter((f) => f.institutionId !== id),
      feeVouchers: prev.feeVouchers.filter((v) => v.institutionId !== id),
      feePayments: prev.feePayments.filter((p) => p.institutionId !== id),
      employees: prev.employees.filter((e) => e.institutionId !== id),
      employeeServiceHistory: prev.employeeServiceHistory.filter(
        (h) => h.institutionId !== id,
      ),
      attendanceRecords: prev.attendanceRecords.filter((a) => a.institutionId !== id),
      leaveRequests: prev.leaveRequests.filter((l) => l.institutionId !== id),
      salaryRecords: prev.salaryRecords.filter((s) => s.institutionId !== id),
      libraryBooks: prev.libraryBooks.filter((b) => b.institutionId !== id),
      bookIssues: prev.bookIssues.filter((i) => i.institutionId !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted College",
          "institution",
          target.name,
          `Removed college ${target.code} and all associated tenant records.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteDepartment = (id: string) => {
    const target = state.departments.find((d) => d.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      departments: prev.departments.filter((d) => d.id !== id),
      institutions: prev.institutions.map((item) =>
        item.id === target.institutionId
          ? {
              ...item,
              departmentsCount: Math.max(0, item.departmentsCount - 1),
            }
          : item,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Department",
          "institution",
          target.name,
          `Removed department ${target.code}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteProgram = (id: string) => {
    const target = state.programs.find((p) => p.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      programs: prev.programs.filter((p) => p.id !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Degree Program",
          "institution",
          target.name,
          `Removed program ${target.code}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteAcademicSession = (id: string) => {
    const target = state.academicSessions.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      academicSessions: prev.academicSessions.filter((s) => s.id !== id),
    }));
  };

  const deleteSemester = (id: string) => {
    const target = state.semesters.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.filter((s) => s.id !== id),
    }));
  };

  const deleteSection = (id: string) => {
    const target = state.sections.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "college_structure",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
  };

  const deleteStudent = (id: string) => {
    const target = state.students.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
      institutions: prev.institutions.map((institution) =>
        institution.id === target.institutionId
          ? {
              ...institution,
              studentsCount: Math.max(0, institution.studentsCount - 1),
            }
          : institution,
      ),
      studentStatusHistory: prev.studentStatusHistory.filter(
        (h) => h.studentId !== id,
      ),
      previousAcademicRecords: prev.previousAcademicRecords.filter(
        (r) => r.studentId !== id,
      ),
      transferCredits: prev.transferCredits.filter((c) => c.studentId !== id),
      studentDocuments: prev.studentDocuments.filter((d) => d.studentId !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Student Record",
          "institution",
          target.registrationNumber,
          `Removed student ${target.fullName}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteAdmissionApplication = (id: string) => {
    const target = state.admissionApplications.find((a) => a.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      admissionApplications: prev.admissionApplications.filter((a) => a.id !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted Admission Application",
          "institution",
          target.applicationNo,
          `Removed application for ${target.fullName}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const deleteCourse = (id: string) => {
    const target = state.courses.find((c) => c.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== id),
    }));
  };

  const deleteStudySchemeEntry = (id: string) => {
    const target = state.studySchemes.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      studySchemes: prev.studySchemes.filter((s) => s.id !== id),
    }));
  };

  const deleteCourseOffering = (id: string) => {
    const target = state.courseOfferings.find((o) => o.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      courseOfferings: prev.courseOfferings.filter((o) => o.id !== id),
      courseAllocations: prev.courseAllocations.filter(
        (a) => a.courseOfferingId !== id,
      ),
      timetableSlots: prev.timetableSlots.filter((t) => t.courseOfferingId !== id),
    }));
  };

  const deleteTimetableSlot = (id: string) => {
    const target = state.timetableSlots.find((t) => t.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      timetableSlots: prev.timetableSlots.filter((t) => t.id !== id),
    }));
  };

  const deleteManagedUser = (id: string) => {
    if (id === state.user.id) return;
    const target = state.managedUsers.find((u) => u.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "delete",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.filter((u) => u.id !== id),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Deleted User Account",
          "auth",
          target.email,
          `Removed user ${target.fullName}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  return (
    <ErpContext.Provider
      value={{
        ...state,
        hydrated,
        login,
        switchDemoUser,
        logout,
        updateProfile,
        registerInstitution,
        changeInstitutionStatus,
        saveInstitutionSettings,
        updateInstitutionLogo,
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
        submitAdmissionApplication,
        reviewAdmissionApplication,
        registerStudent,
        changeStudentStatus,
        addPreviousAcademicRecord,
        deletePreviousAcademicRecord,
        addTransferCredit,
        deleteTransferCredit,
        addStudentDocument,
        deleteStudentDocument,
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
        updateGradingPolicy,
        addExamination,
        updateExamination,
        deleteExamination,
        transitionExaminationStatus,
        addAssessment,
        addAssessments,
        updateAssessment,
        deleteAssessment,
        saveMarkEntry,
        deleteMarkEntry,
        transitionMarkVerification,
        compileResultsForExam,
        transitionExamResultsStatus,
        deleteCompiledResult,
        applyResultCorrection,
        addFeeStructure,
        toggleFeeStructureActive,
        addFeeConcession,
        toggleFeeConcessionActive,
        generateFeeVoucher,
        bulkGenerateSemesterVouchers,
        applyVoucherLateFee,
        cancelFeeVoucher,
        approveFeeVoucher,
        recordFeePayment,
        markStudentAttendance,
        setAttendanceSessionLock,
        deleteAttendanceRecord,
        markEmployeeAttendance,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        changeEmployeeStatus,
        generateRelievingCertificate,
        submitLeaveRequest,
        reviewLeaveRequest,
        addSalaryRecord,
        transitionSalaryStatus,
        addLibraryBook,
        updateLibraryBook,
        issueLibraryBook,
        returnLibraryBook,
        markLibraryFinePaid,
        publishNotification,
        registerUser,
        toggleUserActive,
        updateUserRoles,
        recordAccessDenied,
        savePlatformSettings,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoState,
        clearAllDemoData,
        deleteInstitution,
        deleteDepartment,
        deleteProgram,
        deleteAcademicSession,
        deleteSemester,
        deleteSection,
        deleteStudent,
        deleteAdmissionApplication,
        deleteCourse,
        deleteStudySchemeEntry,
        deleteCourseOffering,
        deleteTeacherAllocation,
        deleteTimetableSlot,
        deleteManagedUser,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) {
    throw new Error("useErp must be used inside <ErpProvider>");
  }
  return ctx;
}
