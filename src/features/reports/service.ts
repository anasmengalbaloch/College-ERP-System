import type {
  Course,
  CourseAllocation,
  CourseOffering,
  TimetableSlot,
} from "@/features/academics/types";
import type { EmployeeRecord } from "@/features/attendance-hr/types";
import type { DegreeProgram, Department } from "@/features/college-structure/types";
import type { CompiledResult } from "@/features/exams/types";
import type { FeePayment, FeeVoucher } from "@/features/finance/types";
import type {
  AdmissionApplication,
  StudentRecord,
} from "@/features/students/types";
import type { ManagedUser } from "@/features/users/types";

export interface ProgramStrengthRow {
  programId: string;
  programCode: string;
  programTitle: string;
  degreeLevel: string;
  departmentName: string;
  activeCount: number;
  transferCount: number;
  otherStatusCount: number;
  totalStudents: number;
}

export interface AdmissionsStrengthReport {
  totalApplications: number;
  pendingApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  totalStudents: number;
  activeStudents: number;
  transferStudents: number;
  maleCount: number;
  femaleCount: number;
  byProgram: ProgramStrengthRow[];
}

export function buildAdmissionsStrengthReport(params: {
  institutionId: string;
  applications: AdmissionApplication[];
  students: StudentRecord[];
  programs: DegreeProgram[];
  departments: Department[];
}): AdmissionsStrengthReport {
  const { institutionId, applications, students, programs, departments } = params;

  const scopedApps = applications.filter((a) => a.institutionId === institutionId);
  const scopedStudents = students.filter((s) => s.institutionId === institutionId);
  const scopedPrograms = programs.filter((p) => p.institutionId === institutionId);

  const byProgram: ProgramStrengthRow[] = scopedPrograms.map((prog) => {
    const dept = departments.find((d) => d.id === prog.departmentId);
    const progStudents = scopedStudents.filter((s) => s.programId === prog.id);
    return {
      programId: prog.id,
      programCode: prog.code,
      programTitle: prog.name,
      degreeLevel: prog.degreeLevel,
      departmentName: dept?.name ?? "General",
      activeCount: progStudents.filter((s) => s.status === "active").length,
      transferCount: progStudents.filter((s) => s.isTransferStudent).length,
      otherStatusCount: progStudents.filter((s) => s.status !== "active").length,
      totalStudents: progStudents.length,
    };
  });

  return {
    totalApplications: scopedApps.length,
    pendingApplications: scopedApps.filter(
      (a) => a.status === "submitted" || a.status === "under_review",
    ).length,
    approvedApplications: scopedApps.filter((a) => a.status === "approved").length,
    rejectedApplications: scopedApps.filter((a) => a.status === "rejected").length,
    totalStudents: scopedStudents.length,
    activeStudents: scopedStudents.filter((s) => s.status === "active").length,
    transferStudents: scopedStudents.filter((s) => s.isTransferStudent).length,
    maleCount: scopedStudents.filter((s) => s.gender === "male").length,
    femaleCount: scopedStudents.filter((s) => s.gender === "female").length,
    byProgram,
  };
}

export interface TeacherWorkloadRow {
  teacherUserId: string;
  teacherName: string;
  designation: string;
  coursesCount: number;
  totalCreditHours: number;
  weeklySlotsCount: number;
  courseLabels: string[];
}

export function buildTeacherWorkloadReport(params: {
  institutionId: string;
  allocations: CourseAllocation[];
  offerings: CourseOffering[];
  courses: Course[];
  timetableSlots: TimetableSlot[];
  users: ManagedUser[];
  employees: EmployeeRecord[];
}): TeacherWorkloadRow[] {
  const {
    institutionId,
    allocations,
    offerings,
    courses,
    timetableSlots,
    users,
    employees,
  } = params;

  const scopedAllocations = allocations.filter(
    (a) => a.institutionId === institutionId,
  );
  const grouped = new Map<string, CourseAllocation[]>();
  for (const alloc of scopedAllocations) {
    const teacherKey = alloc.teacherUserId
      ? alloc.teacherUserId
      : alloc.teacherEmployeeId
        ? `employee:${alloc.teacherEmployeeId}`
        : null;
    if (!teacherKey) continue;
    const list = grouped.get(teacherKey) ?? [];
    list.push(alloc);
    grouped.set(teacherKey, list);
  }

  const rows: TeacherWorkloadRow[] = [];

  for (const [teacherKey, allocs] of grouped.entries()) {
    const teacherUserId = teacherKey;
    const employeeId = teacherKey.startsWith("employee:")
      ? teacherKey.slice("employee:".length)
      : null;
    const linkedUserId = employeeId
      ? null
      : teacherKey;
    const user = users.find((u) => u.id === teacherUserId);
    const emp = employees.find(
      (e) => e.id === employeeId || (linkedUserId !== null && e.userId === linkedUserId),
    );
    const uniqueOfferingIds = Array.from(new Set(allocs.map((a) => a.courseOfferingId)));

    let totalCreditHours = 0;
    let weeklySlotsCount = 0;
    const courseLabels: string[] = [];

    for (const offeringId of uniqueOfferingIds) {
      const offering = offerings.find((o) => o.id === offeringId);
      if (!offering) continue;
      const course = courses.find((c) => c.id === offering.courseId);
      if (course) {
        totalCreditHours += course.creditHours;
        courseLabels.push(`${course.courseCode} (${course.creditHours} CH)`);
      }
      weeklySlotsCount += timetableSlots.filter(
        (t) => t.courseOfferingId === offeringId,
      ).length;
    }

    rows.push({
      teacherUserId,
      teacherName: emp?.fullName ?? user?.fullName ?? "Faculty Member",
      designation: emp?.designation ?? user?.designation ?? "Lecturer",
      coursesCount: uniqueOfferingIds.length,
      totalCreditHours,
      weeklySlotsCount,
      courseLabels,
    });
  }

  return rows.sort((a, b) => b.totalCreditHours - a.totalCreditHours);
}

export interface FinanceCollectionSummary {
  totalBilledPkr: number;
  totalConcessionsPkr: number;
  totalCollectedPkr: number;
  totalPendingPkr: number;
  voucherCount: number;
  paymentCount: number;
  byMethod: Record<FeePayment["paymentMethod"], number>;
}

export function buildFinanceCollectionSummary(params: {
  institutionId: string;
  vouchers: FeeVoucher[];
  payments: FeePayment[];
}): FinanceCollectionSummary {
  const { institutionId, vouchers, payments } = params;
  const activeVouchers = vouchers.filter(
    (v) => v.institutionId === institutionId && v.status !== "cancelled",
  );
  const scopedPayments = payments.filter((p) => p.institutionId === institutionId);

  const byMethod: Record<FeePayment["paymentMethod"], number> = {
    cash: 0,
    bank_challan: 0,
    bank_transfer: 0,
    online: 0,
  };
  for (const p of scopedPayments) {
    byMethod[p.paymentMethod] += p.amountPkr;
  }

  const totalBilledPkr = activeVouchers.reduce((s, v) => s + v.netAmountPkr, 0);
  const totalCollectedPkr = activeVouchers.reduce((s, v) => s + v.paidAmountPkr, 0);

  return {
    totalBilledPkr,
    totalConcessionsPkr: activeVouchers.reduce(
      (s, v) => s + v.concessionAmountPkr,
      0,
    ),
    totalCollectedPkr,
    totalPendingPkr: Math.max(totalBilledPkr - totalCollectedPkr, 0),
    voucherCount: activeVouchers.length,
    paymentCount: scopedPayments.length,
    byMethod,
  };
}

export interface AcademicPassSummary {
  totalCompiled: number;
  publishedOrLocked: number;
  passCount: number;
  failCount: number;
  averagePercentage: number;
  passRatePercentage: number;
}

export function buildAcademicPassSummary(params: {
  institutionId: string;
  results: CompiledResult[];
}): AcademicPassSummary {
  const scoped = params.results.filter(
    (r) => r.institutionId === params.institutionId,
  );
  const totalCompiled = scoped.length;
  const publishedOrLocked = scoped.filter(
    (r) => r.status === "published" || r.status === "locked",
  ).length;
  const passCount = scoped.filter((r) => r.isPass).length;
  const failCount = totalCompiled - passCount;
  const averagePercentage =
    totalCompiled > 0
      ? Math.round(
          (scoped.reduce((s, r) => s + r.percentage, 0) / totalCompiled) * 10,
        ) / 10
      : 0;
  const passRatePercentage =
    totalCompiled > 0
      ? Math.round((passCount / totalCompiled) * 1000) / 10
      : 0;

  return {
    totalCompiled,
    publishedOrLocked,
    passCount,
    failCount,
    averagePercentage,
    passRatePercentage,
  };
}
