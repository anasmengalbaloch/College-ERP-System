import type { IdentityCountry } from "@/lib/pakistan-identity";

export type AttendanceStatus = "present" | "absent" | "late" | "leave";
export type AttendanceSubjectType = "student" | "employee";

export interface AttendanceRecord {
  id: string;
  institutionId: string;
  attendanceDate: string; // YYYY-MM-DD
  subjectType: AttendanceSubjectType;
  studentId: string | null;
  employeeId: string | null;
  courseOfferingId: string | null;
  status: AttendanceStatus;
  isLocked: boolean;
  markedByName: string;
  remarks: string | null;
  updatedAt: string;
}

export interface StudentAttendanceSummary {
  studentId: string;
  rollNumber: string;
  fullName: string;
  programCode: string;
  courseOfferingId: string | null;
  courseLabel: string;
  totalClasses: number;
  presentCount: number;
  lateCount: number;
  leaveCount: number;
  absentCount: number;
  attendancePercentage: number;
  thresholdPercentage: number;
  isShortage: boolean;
}

export type EmployeeType = "faculty" | "staff" | "administration";
export type EmployeeStatus =
  | "active"
  | "on_leave"
  | "resigned"
  | "terminated"
  | "retired"
  | "transferred";

export interface EmployeeRecord {
  id: string;
  institutionId: string;
  userId: string | null;
  departmentId: string | null;
  employeeCode: string;
  fullName: string;
  cnic: string;
  identityCountry?: IdentityCountry;
  email: string;
  phone: string;
  designation: string;
  employeeType: EmployeeType;
  qualification: string;
  specialization: string | null;
  isVisiting: boolean;
  experienceYears: number;
  joiningDate: string;
  baseSalaryPkr: number;
  status: EmployeeStatus;
  createdAt: string;
}

export type LeaveType =
  | "casual"
  | "medical"
  | "earned"
  | "academic"
  | "unpaid";

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface LeaveRequest {
  id: string;
  institutionId: string;
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: LeaveStatus;
  approvedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export type SalaryStatus = "draft" | "approved" | "paid";

export interface SalaryRecord {
  id: string;
  institutionId: string;
  employeeId: string;
  salaryMonth: string; // YYYY-MM-01
  grossSalaryPkr: number;
  allowancesPkr: number;
  deductionsPkr: number;
  netSalaryPkr: number;
  status: SalaryStatus;
  paidAt: string | null;
  processedByName: string;
  createdAt: string;
}

export interface EmployeeServiceHistoryEntry {
  id: string;
  institutionId: string;
  employeeId: string;
  previousStatus: EmployeeStatus | null;
  newStatus: EmployeeStatus;
  designation: string;
  note: string;
  changedByName: string;
  changedAt: string;
}
