import type { Course, CourseOffering } from "@/features/academics/types";
import type { DegreeProgram, Department } from "@/features/college-structure/types";
import type { StudentRecord } from "@/features/students/types";
import type { Institution } from "@/types/erp";
import { assertValidIdentityNumber } from "@/lib/pakistan-identity";
import type {
  CreateEmployeeInput,
  CreateSalaryRecordInput,
  MarkEmployeeAttendanceInput,
  MarkStudentAttendanceInput,
  SubmitLeaveRequestInput,
} from "./schemas";
import type {
  AttendanceRecord,
  EmployeeRecord,
  EmployeeServiceHistoryEntry,
  EmployeeStatus,
  LeaveRequest,
  SalaryRecord,
  SalaryStatus,
  StudentAttendanceSummary,
} from "./types";

export function markStudentAttendanceBatch(params: {
  input: MarkStudentAttendanceInput;
  existingRecords: AttendanceRecord[];
  offerings: CourseOffering[];
  students: StudentRecord[];
  actorName: string;
}): AttendanceRecord[] {
  const { input, existingRecords, offerings, students, actorName } = params;

  const offering = offerings.find((o) => o.id === input.courseOfferingId);
  if (!offering || offering.institutionId !== input.institutionId) {
    throw new Error("Course offering does not belong to this college.");
  }

  let nextRecords = [...existingRecords];
  const now = new Date().toISOString();

  for (const entry of input.entries) {
    const student = students.find((s) => s.id === entry.studentId);
    if (!student || student.institutionId !== input.institutionId) {
      throw new Error("Student does not belong to this college.");
    }

    const existing = nextRecords.find(
      (r) =>
        r.institutionId === input.institutionId &&
        r.subjectType === "student" &&
        r.attendanceDate === input.attendanceDate &&
        r.studentId === entry.studentId &&
        r.courseOfferingId === input.courseOfferingId,
    );

    if (existing?.isLocked) {
      throw new Error(
        `Attendance on ${input.attendanceDate} for ${student.rollNumber} is locked and cannot be edited.`,
      );
    }

    const updated: AttendanceRecord = existing
      ? {
          ...existing,
          status: entry.status,
          remarks: entry.remarks ?? null,
          markedByName: actorName,
          updatedAt: now,
        }
      : {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          institutionId: input.institutionId,
          attendanceDate: input.attendanceDate,
          subjectType: "student",
          studentId: entry.studentId,
          employeeId: null,
          courseOfferingId: input.courseOfferingId,
          status: entry.status,
          isLocked: false,
          markedByName: actorName,
          remarks: entry.remarks ?? null,
          updatedAt: now,
        };

    nextRecords = existing
      ? nextRecords.map((r) => (r.id === existing.id ? updated : r))
      : [updated, ...nextRecords];
  }

  return nextRecords;
}

export function toggleAttendanceSessionLock(params: {
  institutionId: string;
  attendanceDate: string;
  courseOfferingId: string;
  locked: boolean;
  records: AttendanceRecord[];
}): AttendanceRecord[] {
  const { institutionId, attendanceDate, courseOfferingId, locked, records } = params;
  return records.map((r) =>
    r.institutionId === institutionId &&
    r.subjectType === "student" &&
    r.attendanceDate === attendanceDate &&
    r.courseOfferingId === courseOfferingId
      ? { ...r, isLocked: locked, updatedAt: new Date().toISOString() }
      : r,
  );
}

export function deleteAttendanceRecord(
  recordId: string,
  records: AttendanceRecord[],
): AttendanceRecord[] {
  const record = records.find((item) => item.id === recordId);
  if (!record) return records;
  if (record.isLocked) {
    throw new Error("Locked attendance cannot be deleted. Unlock it first.");
  }
  return records.filter((item) => item.id !== recordId);
}

export function markEmployeeAttendanceRecord(params: {
  input: MarkEmployeeAttendanceInput;
  existingRecords: AttendanceRecord[];
  employees: EmployeeRecord[];
  actorName: string;
}): AttendanceRecord[] {
  const { input, existingRecords, employees, actorName } = params;

  const employee = employees.find((e) => e.id === input.employeeId);
  if (!employee || employee.institutionId !== input.institutionId) {
    throw new Error("Employee does not belong to this college.");
  }

  const existing = existingRecords.find(
    (r) =>
      r.institutionId === input.institutionId &&
      r.subjectType === "employee" &&
      r.attendanceDate === input.attendanceDate &&
      r.employeeId === input.employeeId,
  );

  if (existing?.isLocked) {
    throw new Error("Employee attendance for this date is locked.");
  }

  const now = new Date().toISOString();
  const record: AttendanceRecord = existing
    ? {
        ...existing,
        status: input.status,
        remarks: input.remarks ?? null,
        markedByName: actorName,
        updatedAt: now,
      }
    : {
        id: `att-emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        institutionId: input.institutionId,
        attendanceDate: input.attendanceDate,
        subjectType: "employee",
        studentId: null,
        employeeId: input.employeeId,
        courseOfferingId: null,
        status: input.status,
        isLocked: false,
        markedByName: actorName,
        remarks: input.remarks ?? null,
        updatedAt: now,
      };

  return existing
    ? existingRecords.map((r) => (r.id === existing.id ? record : r))
    : [record, ...existingRecords];
}

export function buildStudentAttendanceSummaries(params: {
  institution: Institution;
  records: AttendanceRecord[];
  students: StudentRecord[];
  programs: DegreeProgram[];
  offerings: CourseOffering[];
  courses: Course[];
  courseOfferingIdFilter?: string;
}): StudentAttendanceSummary[] {
  const {
    institution,
    records,
    students,
    programs,
    offerings,
    courses,
    courseOfferingIdFilter,
  } = params;

  const threshold = institution.gradingPolicy.minAttendancePercentage;
  const studentRecords = records.filter(
    (r) =>
      r.institutionId === institution.id &&
      r.subjectType === "student" &&
      r.studentId &&
      (!courseOfferingIdFilter || r.courseOfferingId === courseOfferingIdFilter),
  );

  // Group by (studentId, courseOfferingId)
  const grouped = new Map<string, AttendanceRecord[]>();
  for (const r of studentRecords) {
    const key = `${r.studentId}::${r.courseOfferingId ?? "general"}`;
    const list = grouped.get(key) ?? [];
    list.push(r);
    grouped.set(key, list);
  }

  const summaries: StudentAttendanceSummary[] = [];

  for (const [key, list] of grouped.entries()) {
    const [studentId, offeringKey] = key.split("::");
    const student = students.find((s) => s.id === studentId);
    if (!student) continue;

    const program = programs.find((p) => p.id === student.programId);
    const offering =
      offeringKey !== "general"
        ? offerings.find((o) => o.id === offeringKey)
        : undefined;
    const course = offering
      ? courses.find((c) => c.id === offering.courseId)
      : undefined;

    const totalClasses = list.length;
    const presentCount = list.filter((r) => r.status === "present").length;
    const lateCount = list.filter((r) => r.status === "late").length;
    const leaveCount = list.filter((r) => r.status === "leave").length;
    const absentCount = list.filter((r) => r.status === "absent").length;
    const attended = presentCount + lateCount;
    const attendancePercentage =
      totalClasses > 0
        ? Math.round(((attended / totalClasses) * 100 + Number.EPSILON) * 10) / 10
        : 100;

    summaries.push({
      studentId: student.id,
      rollNumber: student.rollNumber,
      fullName: student.fullName,
      programCode: program?.code ?? "—",
      courseOfferingId: offering?.id ?? null,
      courseLabel: course ? `${course.courseCode} — ${course.title}` : "General Attendance",
      totalClasses,
      presentCount,
      lateCount,
      leaveCount,
      absentCount,
      attendancePercentage,
      thresholdPercentage: threshold,
      isShortage: attendancePercentage < threshold,
    });
  }

  return summaries.sort((a, b) => a.attendancePercentage - b.attendancePercentage);
}

export function createEmployeeRecord(params: {
  input: CreateEmployeeInput;
  existingEmployees: EmployeeRecord[];
  departments: Department[];
  actorName: string;
}): { employee: EmployeeRecord; historyEntry: EmployeeServiceHistoryEntry } {
  const { input, existingEmployees, departments, actorName } = params;
  assertValidIdentityNumber(input.identityCountry, input.cnic);

  const duplicateCode = existingEmployees.some(
    (e) =>
      e.institutionId === input.institutionId &&
      e.employeeCode.toLowerCase() === input.employeeCode.trim().toLowerCase(),
  );
  if (duplicateCode) {
    throw new Error(`Employee code "${input.employeeCode}" already exists in this college.`);
  }

  if (input.departmentId) {
    const dept = departments.find((d) => d.id === input.departmentId);
    if (!dept || dept.institutionId !== input.institutionId) {
      throw new Error("Selected department does not belong to this college.");
    }
  }

  const now = new Date().toISOString();
  const employee: EmployeeRecord = {
    id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    userId: null,
    departmentId: input.departmentId || null,
    employeeCode: input.employeeCode.trim().toUpperCase(),
    fullName: input.fullName.trim(),
    cnic: input.cnic.trim(),
    identityCountry: input.identityCountry,
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    designation: input.designation.trim(),
    employeeType: input.employeeType,
    qualification: input.qualification.trim(),
    specialization: input.specialization?.trim() || null,
    isVisiting: input.isVisiting,
    experienceYears: input.experienceYears,
    joiningDate: input.joiningDate,
    baseSalaryPkr: input.baseSalaryPkr,
    status: "active",
    createdAt: now,
  };

  const historyEntry: EmployeeServiceHistoryEntry = {
    id: `esh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: employee.institutionId,
    employeeId: employee.id,
    previousStatus: null,
    newStatus: "active",
    designation: employee.designation,
    note: `Initial appointment as ${employee.designation} (${employee.employeeType}).`,
    changedByName: actorName,
    changedAt: now,
  };

  return { employee, historyEntry };
}

export function updateEmployeeRecord(params: {
  employee: EmployeeRecord;
  input: CreateEmployeeInput;
  existingEmployees: EmployeeRecord[];
  departments: Department[];
}): EmployeeRecord {
  const { employee, input, existingEmployees, departments } = params;
  assertValidIdentityNumber(input.identityCountry, input.cnic);
  if (input.institutionId !== employee.institutionId) {
    throw new Error("Employee cannot be moved to another college.");
  }

  const duplicateCode = existingEmployees.some(
    (existing) =>
      existing.id !== employee.id &&
      existing.institutionId === input.institutionId &&
      existing.employeeCode.toLowerCase() ===
        input.employeeCode.trim().toLowerCase(),
  );
  if (duplicateCode) {
    throw new Error(
      `Employee code "${input.employeeCode}" already exists in this college.`,
    );
  }

  if (input.departmentId) {
    const department = departments.find((item) => item.id === input.departmentId);
    if (!department || department.institutionId !== input.institutionId) {
      throw new Error("Selected department does not belong to this college.");
    }
  }

  return {
    ...employee,
    departmentId: input.departmentId || null,
    employeeCode: input.employeeCode.trim().toUpperCase(),
    fullName: input.fullName.trim(),
    cnic: input.cnic.trim(),
    identityCountry: input.identityCountry,
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    designation: input.designation.trim(),
    employeeType: input.employeeType,
    qualification: input.qualification.trim(),
    specialization: input.specialization?.trim() || null,
    isVisiting: input.isVisiting,
    experienceYears: input.experienceYears,
    joiningDate: input.joiningDate,
    baseSalaryPkr: input.baseSalaryPkr,
  };
}

export function deleteEmployeeRecord(params: {
  employeeId: string;
  employees: EmployeeRecord[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  salaryRecords: SalaryRecord[];
}): EmployeeRecord[] {
  const { employeeId, employees, attendanceRecords, leaveRequests, salaryRecords } =
    params;
  const employee = employees.find((item) => item.id === employeeId);
  if (!employee) return employees;

  const hasAttendance = attendanceRecords.some(
    (record) => record.employeeId === employeeId,
  );
  const hasLeaveRequests = leaveRequests.some(
    (request) => request.employeeId === employeeId,
  );
  const hasPayroll = salaryRecords.some(
    (record) => record.employeeId === employeeId,
  );
  if (hasAttendance || hasLeaveRequests || hasPayroll) {
    throw new Error(
      "Cannot delete an employee with attendance, leave, or payroll records. Update their employment status instead.",
    );
  }

  return employees.filter((item) => item.id !== employeeId);
}

export function transitionEmployeeStatusRecord(params: {
  employee: EmployeeRecord;
  nextStatus: EmployeeStatus;
  note: string;
  actorName: string;
}): { updatedEmployee: EmployeeRecord; historyEntry: EmployeeServiceHistoryEntry } {
  const { employee, nextStatus, note, actorName } = params;
  const now = new Date().toISOString();
  const updatedEmployee: EmployeeRecord = {
    ...employee,
    status: nextStatus,
  };
  const historyEntry: EmployeeServiceHistoryEntry = {
    id: `esh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: employee.institutionId,
    employeeId: employee.id,
    previousStatus: employee.status,
    newStatus: nextStatus,
    designation: employee.designation,
    note: note.trim() || `Status updated to ${nextStatus}`,
    changedByName: actorName,
    changedAt: now,
  };
  return { updatedEmployee, historyEntry };
}

export function computeInclusiveDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
}

export function submitLeaveRequestRecord(
  input: SubmitLeaveRequestInput,
  employees: EmployeeRecord[],
): LeaveRequest {
  const emp = employees.find((e) => e.id === input.employeeId);
  if (!emp || emp.institutionId !== input.institutionId) {
    throw new Error("Selected employee does not belong to this college.");
  }

  return {
    id: `lv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    employeeId: input.employeeId,
    leaveType: input.leaveType,
    startDate: input.startDate,
    endDate: input.endDate,
    daysCount: computeInclusiveDays(input.startDate, input.endDate),
    reason: input.reason.trim(),
    status: "pending",
    approvedByName: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
  };
}

export function reviewLeaveRequestRecord(params: {
  leave: LeaveRequest;
  decision: "approved" | "rejected";
  actorName: string;
}): LeaveRequest {
  const { leave, decision, actorName } = params;
  if (leave.status !== "pending") {
    throw new Error(`Leave request is already ${leave.status}.`);
  }
  return {
    ...leave,
    status: decision,
    approvedByName: actorName,
    reviewedAt: new Date().toISOString(),
  };
}

export function createSalaryRecord(params: {
  input: CreateSalaryRecordInput;
  existingSalaries: SalaryRecord[];
  employees: EmployeeRecord[];
  actorName: string;
}): SalaryRecord {
  const { input, existingSalaries, employees, actorName } = params;
  const emp = employees.find((e) => e.id === input.employeeId);
  if (!emp || emp.institutionId !== input.institutionId) {
    throw new Error("Employee does not belong to this college.");
  }

  const duplicate = existingSalaries.some(
    (s) =>
      s.institutionId === input.institutionId &&
      s.employeeId === input.employeeId &&
      s.salaryMonth === input.salaryMonth,
  );
  if (duplicate) {
    throw new Error(
      `Salary record for ${emp.fullName} in ${input.salaryMonth.slice(0, 7)} already exists.`,
    );
  }

  const netSalaryPkr = Math.max(
    input.grossSalaryPkr + input.allowancesPkr - input.deductionsPkr,
    0,
  );

  return {
    id: `sal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    employeeId: input.employeeId,
    salaryMonth: input.salaryMonth,
    grossSalaryPkr: input.grossSalaryPkr,
    allowancesPkr: input.allowancesPkr,
    deductionsPkr: input.deductionsPkr,
    netSalaryPkr,
    status: "draft",
    paidAt: null,
    processedByName: actorName,
    createdAt: new Date().toISOString(),
  };
}

export function transitionSalaryStatusRecord(
  salary: SalaryRecord,
  nextStatus: SalaryStatus,
  actorName: string,
): SalaryRecord {
  if (salary.status === "paid" && nextStatus !== "paid") {
    throw new Error("Paid salary records are final and cannot be reverted.");
  }
  if (salary.status === "draft" && nextStatus === "paid") {
    throw new Error("Approve draft salary before marking it paid.");
  }
  return {
    ...salary,
    status: nextStatus,
    paidAt: nextStatus === "paid" ? new Date().toISOString() : salary.paidAt,
    processedByName: actorName,
  };
}
