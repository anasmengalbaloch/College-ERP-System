import type {
  Course,
  CourseAllocation,
  CourseOffering,
  TimetableSlot,
} from "@/features/academics/types";
import { buildStudentAttendanceSummaries } from "@/features/attendance-hr/service";
import type {
  AttendanceRecord,
  EmployeeRecord,
  LeaveRequest,
  SalaryRecord,
  StudentAttendanceSummary,
} from "@/features/attendance-hr/types";
import type { DegreeProgram, Department, Semester } from "@/features/college-structure/types";
import type {
  CompiledResult,
  Examination,
  MarkEntry,
  ResultCorrectionEntry,
} from "@/features/exams/types";
import { buildOutstandingDuesReport } from "@/features/finance/service";
import type { FeePayment, FeeVoucher } from "@/features/finance/types";
import type {
  AdmissionApplication,
  StudentRecord,
} from "@/features/students/types";
import { getEffectiveRoles } from "@/lib/permissions/rbac";
import type { Institution, SessionUser, UserRole } from "@/types/erp";

export interface PortalQuickLink {
  label: string;
  href: string;
  description: string;
}

export interface RolePortalMeta {
  role: UserRole;
  title: string;
  subtitle: string;
  links: PortalQuickLink[];
}

export const ROLE_PORTAL_META: Record<UserRole, RolePortalMeta> = {
  platform_super_admin: {
    role: "platform_super_admin",
    title: "Super Admin Portal",
    subtitle: "Central multi-college governance, onboarding approvals, and platform audit logs",
    links: [
      { label: "Colleges Management", href: "/colleges", description: "Register & approve colleges" },
      { label: "Users & Roles", href: "/users", description: "Manage cross-college RBAC" },
      { label: "Database & RLS", href: "/database", description: "Inspect 48-table isolation" },
      { label: "System Settings", href: "/settings", description: "Configure platform defaults" },
    ],
  },
  college_admin: {
    role: "college_admin",
    title: "College Admin Portal",
    subtitle: "Campus administration, departments, programs, users, and HR operations",
    links: [
      { label: "College Setup", href: "/college-setup", description: "Departments, programs & sessions" },
      { label: "Users & Roles", href: "/users", description: "Assign staff & faculty accounts" },
      { label: "HR & Payroll", href: "/hr", description: "Staff directory & payroll" },
      { label: "Academics", href: "/academics", description: "Study schemes & timetables" },
    ],
  },
  principal: {
    role: "principal",
    title: "Principal Executive Portal",
    subtitle: "Institutional oversight across admissions, academic quality, finance, and leave approvals",
    links: [
      { label: "Exams & Results", href: "/exams", description: "Review & approve results" },
      { label: "Finance & Fees", href: "/finance", description: "Collection & concession oversight" },
      { label: "HR & Leaves", href: "/hr", description: "Approve staff leave requests" },
      { label: "Attendance", href: "/attendance", description: "Monitor shortage alerts" },
    ],
  },
  admission_officer: {
    role: "admission_officer",
    title: "Admission Branch Portal",
    subtitle: "Online/manual intake screening, Registration & Roll Number assignment, and transfers",
    links: [
      { label: "Admissions Queue", href: "/students", description: "Approve or reject applicants" },
      { label: "College Setup", href: "/college-setup", description: "Verify sessions & programs" },
      { label: "Fee Challans", href: "/finance", description: "Check admission challan status" },
    ],
  },
  exam_controller: {
    role: "exam_controller",
    title: "Examination Branch Portal",
    subtitle: "Exam scheduling, marks verification, GPA/CGPA compilation, Gazette, DMC & Transcripts",
    links: [
      { label: "Exams & Results", href: "/exams", description: "Compile & publish results" },
      { label: "Attendance Eligibility", href: "/attendance", description: "Verify 75% exam eligibility" },
      { label: "Academics", href: "/academics", description: "Inspect active course offerings" },
    ],
  },
  accountant: {
    role: "accountant",
    title: "Accountant Finance Portal",
    subtitle: "Fee structures, A4 bank challans, daily cash collection, defaulters, and payroll",
    links: [
      { label: "Vouchers & Collection", href: "/finance", description: "Generate challans & receipts" },
      { label: "HR & Payroll", href: "/hr", description: "Monthly salary processing" },
      { label: "Students Directory", href: "/students", description: "Lookup student roll numbers" },
    ],
  },
  hod: {
    role: "hod",
    title: "HOD Department Portal",
    subtitle: "Department curriculum, teacher allocations, mark verification, and faculty leave review",
    links: [
      { label: "Academics & Timetable", href: "/academics", description: "Manage offerings & teachers" },
      { label: "Verify Marks", href: "/exams", description: "Verify submitted course marks" },
      { label: "Attendance Alerts", href: "/attendance", description: "Review shortage students" },
      { label: "Leave Approvals", href: "/hr", description: "Approve department leaves" },
    ],
  },
  teacher: {
    role: "teacher",
    title: "Teacher Faculty Portal",
    subtitle: "Allocated courses, weekly class timetable, daily attendance register, and marks entry",
    links: [
      { label: "Mark Attendance", href: "/attendance", description: "Submit lecture attendance" },
      { label: "Enter Marks", href: "/exams", description: "Upload midterm & final scores" },
      { label: "My Timetable", href: "/academics", description: "View weekly class slots" },
      { label: "My Leave & Pay", href: "/hr", description: "Submit leave & check slips" },
    ],
  },
  student: {
    role: "student",
    title: "Student Self-Service Portal",
    subtitle: "Personal attendance eligibility, published GPA/CGPA results, fee challans, and timetable",
    links: [
      { label: "My Results & DMC", href: "/exams", description: "View published grades & CGPA" },
      { label: "My Fee Challans", href: "/finance", description: "Print challans & ledger" },
      { label: "My Attendance", href: "/attendance", description: "Check course percentages" },
      { label: "Class Timetable", href: "/academics", description: "Weekly lecture schedule" },
    ],
  },
  librarian: {
    role: "librarian",
    title: "Librarian Portal",
    subtitle: "Book catalog, circulation, overdue fine tracking, and student library clearance",
    links: [
      { label: "Library Catalog & Issue", href: "/library", description: "Manage books, issues & returns" },
      { label: "Library Reports", href: "/reports", description: "Print overdue & inventory reports" },
      { label: "Students Directory", href: "/students", description: "Verify active student borrowers" },
      { label: "My HR & Leave", href: "/hr", description: "View leave & salary slips" },
    ],
  },
};

export function resolveAuthorizedPortalRoles(user: SessionUser): UserRole[] {
  return getEffectiveRoles(user);
}

export interface CollegePortalData {
  institution: Institution | null;
  scopedDepartments: Department[];
  scopedPrograms: DegreeProgram[];
  scopedSemesters: Semester[];
  scopedStudents: StudentRecord[];
  pendingApplications: AdmissionApplication[];
  assignedOfferings: Array<{
    offering: CourseOffering;
    course: Course | undefined;
    slots: TimetableSlot[];
  }>;
  scopedExams: Examination[];
  submittedMarksCount: number;
  correctionsCount: number;
  outstandingDuesCount: number;
  outstandingTotalPkr: number;
  collectedTotalPkr: number;
  shortageRows: StudentAttendanceSummary[];
  pendingLeaves: LeaveRequest[];
  pendingPayrollCount: number;
  ownStudent: StudentRecord | null;
  ownStudentAttendance: StudentAttendanceSummary[];
  ownStudentResults: CompiledResult[];
  ownStudentVouchers: FeeVoucher[];
  ownStudentPayments: FeePayment[];
  scopedEmployees: EmployeeRecord[];
}

export function buildCollegePortalData(params: {
  user: SessionUser;
  institutions: Institution[];
  departments: Department[];
  programs: DegreeProgram[];
  semesters: Semester[];
  students: StudentRecord[];
  admissionApplications: AdmissionApplication[];
  courses: Course[];
  courseOfferings: CourseOffering[];
  courseAllocations: CourseAllocation[];
  timetableSlots: TimetableSlot[];
  examinations: Examination[];
  marks: MarkEntry[];
  results: CompiledResult[];
  resultCorrections: ResultCorrectionEntry[];
  feeVouchers: FeeVoucher[];
  feePayments: FeePayment[];
  employees: EmployeeRecord[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  salaryRecords: SalaryRecord[];
}): CollegePortalData {
  const {
    user,
    institutions,
    departments,
    programs,
    semesters,
    students,
    admissionApplications,
    courses,
    courseOfferings,
    courseAllocations,
    timetableSlots,
    examinations,
    marks,
    results,
    resultCorrections,
    feeVouchers,
    feePayments,
    employees,
    attendanceRecords,
    leaveRequests,
    salaryRecords,
  } = params;

  const instId = user.institutionId ?? institutions[0]?.id ?? "";
  const institution = institutions.find((i) => i.id === instId) ?? null;

  const scopedDepartments = departments.filter((d) => d.institutionId === instId);
  const scopedPrograms = programs.filter((p) => p.institutionId === instId);
  const scopedSemesters = semesters.filter((s) => s.institutionId === instId);
  const scopedStudents = students.filter((s) => s.institutionId === instId);
  const pendingApplications = admissionApplications.filter(
    (a) =>
      a.institutionId === instId &&
      (a.status === "submitted" || a.status === "under_review"),
  );

  const teacherAllocations = courseAllocations.filter(
    (a) => a.institutionId === instId && a.teacherUserId === user.id,
  );
  const offeringPool =
    teacherAllocations.length > 0
      ? courseOfferings.filter((o) =>
          teacherAllocations.some((a) => a.courseOfferingId === o.id),
        )
      : courseOfferings.filter((o) => o.institutionId === instId);

  const assignedOfferings = offeringPool.map((offering) => ({
    offering,
    course: courses.find((c) => c.id === offering.courseId),
    slots: timetableSlots.filter((t) => t.courseOfferingId === offering.id),
  }));

  const scopedExams = examinations.filter((e) => e.institutionId === instId);
  const submittedMarksCount = marks.filter(
    (m) => m.institutionId === instId && m.verificationStatus === "submitted",
  ).length;
  const correctionsCount = resultCorrections.filter(
    (c) => c.institutionId === instId,
  ).length;

  const outstandingRows = buildOutstandingDuesReport({
    institutionId: instId,
    vouchers: feeVouchers,
    students,
    programs,
    asOfDate: "2026-12-12",
  });
  const outstandingTotalPkr = outstandingRows.reduce(
    (sum, r) => sum + r.balanceDuePkr,
    0,
  );
  const collectedTotalPkr = feeVouchers
    .filter((v) => v.institutionId === instId && v.status !== "cancelled")
    .reduce((sum, v) => sum + v.paidAmountPkr, 0);

  const allAttendanceSummaries = institution
    ? buildStudentAttendanceSummaries({
        institution,
        records: attendanceRecords,
        students,
        programs,
        offerings: courseOfferings,
        courses,
      })
    : [];
  const shortageRows = allAttendanceSummaries.filter((s) => s.isShortage);

  const pendingLeaves = leaveRequests.filter(
    (l) => l.institutionId === instId && l.status === "pending",
  );
  const pendingPayrollCount = salaryRecords.filter(
    (s) => s.institutionId === instId && s.status !== "paid",
  ).length;

  const ownStudent =
    scopedStudents.find(
      (s) => s.email.toLowerCase() === user.email.toLowerCase(),
    ) ??
    scopedStudents[0] ??
    null;

  const ownStudentAttendance = ownStudent
    ? allAttendanceSummaries.filter((s) => s.studentId === ownStudent.id)
    : [];
  const ownStudentResults = ownStudent
    ? results.filter(
        (r) =>
          r.institutionId === instId &&
          r.studentId === ownStudent.id &&
          (r.status === "published" || r.status === "locked"),
      )
    : [];
  const ownStudentVouchers = ownStudent
    ? feeVouchers.filter(
        (v) =>
          v.institutionId === instId &&
          v.studentId === ownStudent.id &&
          v.status !== "cancelled",
      )
    : [];
  const ownStudentPayments = ownStudent
    ? feePayments.filter(
        (p) => p.institutionId === instId && p.studentId === ownStudent.id,
      )
    : [];

  return {
    institution,
    scopedDepartments,
    scopedPrograms,
    scopedSemesters,
    scopedStudents,
    pendingApplications,
    assignedOfferings,
    scopedExams,
    submittedMarksCount,
    correctionsCount,
    outstandingDuesCount: outstandingRows.length,
    outstandingTotalPkr,
    collectedTotalPkr,
    shortageRows,
    pendingLeaves,
    pendingPayrollCount,
    ownStudent,
    ownStudentAttendance,
    ownStudentResults,
    ownStudentVouchers,
    ownStudentPayments,
    scopedEmployees: employees.filter((e) => e.institutionId === instId),
  };
}
