import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_COURSE_ALLOCATIONS,
  MOCK_COURSE_OFFERINGS,
  MOCK_COURSES,
  MOCK_TIMETABLE_SLOTS,
} from "@/features/academics/mock-data";
import {
  MOCK_ATTENDANCE_RECORDS,
  MOCK_EMPLOYEES,
  MOCK_LEAVE_REQUESTS,
  MOCK_SALARY_RECORDS,
} from "@/features/attendance-hr/mock-data";
import {
  buildStudentAttendanceSummaries,
  computeInclusiveDays,
  createEmployeeRecord,
  createSalaryRecord,
  deleteAttendanceRecord,
  deleteEmployeeRecord,
  markStudentAttendanceBatch,
  reviewLeaveRequestRecord,
  submitLeaveRequestRecord,
  toggleAttendanceSessionLock,
  updateEmployeeRecord,
  transitionEmployeeStatusRecord,
  transitionSalaryStatusRecord,
} from "@/features/attendance-hr/service";
import {
  MOCK_DEPARTMENTS,
  MOCK_PROGRAMS,
  MOCK_SEMESTERS,
} from "@/features/college-structure/mock-data";
import {
  MOCK_COMPILED_RESULTS,
  MOCK_EXAMINATIONS,
  MOCK_MARKS,
  MOCK_RESULT_CORRECTIONS,
} from "@/features/exams/mock-data";
import { MOCK_FEE_PAYMENTS, MOCK_FEE_VOUCHERS } from "@/features/finance/mock-data";
import { MOCK_INSTITUTIONS } from "@/features/institutions/mock-data";
import {
  ROLE_PORTAL_META,
  buildCollegePortalData,
  resolveAuthorizedPortalRoles,
} from "@/features/portals/service";
import {
  MOCK_ADMISSION_APPLICATIONS,
  MOCK_STUDENTS,
} from "@/features/students/mock-data";
import {
  canAccessRoute,
  hasModulePermission,
} from "@/lib/permissions/rbac";
import type { SessionUser, UserRole } from "@/types/erp";

describe("Phase 9 — Attendance & HR Management", () => {
  const qgc = MOCK_INSTITUTIONS[0];

  it("marks student subject attendance in batch and enforces attendance lock protection", () => {
    const updated = markStudentAttendanceBatch({
      input: {
        institutionId: "inst-qgc-01",
        attendanceDate: "2026-12-12",
        courseOfferingId: "off-qgc-cs101-a",
        entries: [
          {
            studentId: "std-qgc-01",
            status: "present",
            remarks: "On time",
          },
        ],
      },
      existingRecords: MOCK_ATTENDANCE_RECORDS,
      offerings: MOCK_COURSE_OFFERINGS,
      students: MOCK_STUDENTS,
      actorName: "Dr. Sanaullah Kakar",
    });

    const added = updated.find(
      (r) =>
        r.attendanceDate === "2026-12-12" &&
        r.studentId === "std-qgc-01" &&
        r.courseOfferingId === "off-qgc-cs101-a",
    );
    assert.ok(added);
    assert.equal(added.status, "present");

    const locked = toggleAttendanceSessionLock({
      institutionId: "inst-qgc-01",
      attendanceDate: "2026-12-12",
      courseOfferingId: "off-qgc-cs101-a",
      locked: true,
      records: updated,
    });

    // Editing a locked session throws
    assert.throws(() =>
      markStudentAttendanceBatch({
        input: {
          institutionId: "inst-qgc-01",
          attendanceDate: "2026-12-12",
          courseOfferingId: "off-qgc-cs101-a",
          entries: [{ studentId: "std-qgc-01", status: "absent" }],
        },
        existingRecords: locked,
        offerings: MOCK_COURSE_OFFERINGS,
        students: MOCK_STUDENTS,
        actorName: "Dr. Sanaullah Kakar",
      }),
    );

    // Cross-tenant student attendance marking fails
    assert.throws(() =>
      markStudentAttendanceBatch({
        input: {
          institutionId: "inst-qgc-01",
          attendanceDate: "2026-12-12",
          courseOfferingId: "off-qgc-cs101-a",
          entries: [{ studentId: "std-imc-01", status: "present" }],
        },
        existingRecords: MOCK_ATTENDANCE_RECORDS,
        offerings: MOCK_COURSE_OFFERINGS,
        students: MOCK_STUDENTS,
        actorName: "Dr. Sanaullah Kakar",
      }),
    );
  });

  it("deletes unlocked attendance records while preserving locked and source records", () => {
    const updated = deleteAttendanceRecord("att-3", MOCK_ATTENDANCE_RECORDS);

    assert.equal(updated.some((record) => record.id === "att-3"), false);
    assert.equal(
      MOCK_ATTENDANCE_RECORDS.some((record) => record.id === "att-3"),
      true,
    );
    assert.throws(
      () => deleteAttendanceRecord("att-1", MOCK_ATTENDANCE_RECORDS),
      /Locked attendance cannot be deleted/,
    );
    assert.equal(
      deleteAttendanceRecord("missing", MOCK_ATTENDANCE_RECORDS),
      MOCK_ATTENDANCE_RECORDS,
    );
  });

  it("computes student attendance percentages and shortage alerts against configurable threshold", () => {
    const defaultSummaries = buildStudentAttendanceSummaries({
      institution: qgc,
      records: MOCK_ATTENDANCE_RECORDS,
      students: MOCK_STUDENTS,
      programs: MOCK_PROGRAMS,
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
    });

    const zainab = defaultSummaries.find((s) => s.studentId === "std-qgc-01");
    const bilal = defaultSummaries.find((s) => s.studentId === "std-qgc-02");
    assert.equal(zainab?.attendancePercentage, 100);
    assert.equal(zainab?.isShortage, false);
    assert.equal(bilal?.attendancePercentage, 50);
    assert.equal(bilal?.isShortage, true);
    assert.equal(bilal?.thresholdPercentage, 75);

    // Custom institutional policy threshold (e.g., 45% clears 50%)
    const relaxedInstitution = {
      ...qgc,
      gradingPolicy: { ...qgc.gradingPolicy, minAttendancePercentage: 45 },
    };
    const relaxedSummaries = buildStudentAttendanceSummaries({
      institution: relaxedInstitution,
      records: MOCK_ATTENDANCE_RECORDS,
      students: MOCK_STUDENTS,
      programs: MOCK_PROGRAMS,
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
    });
    const bilalRelaxed = relaxedSummaries.find((s) => s.studentId === "std-qgc-02");
    assert.equal(bilalRelaxed?.isShortage, false);
  });

  it("enforces duplicate employee code checks, creates service history, and manages leave + payroll workflows", () => {
    // Duplicate employee code rejected
    assert.throws(() =>
      createEmployeeRecord({
        input: {
          institutionId: "inst-qgc-01",
          departmentId: "dept-qgc-cs",
          employeeCode: "QGC-FAC-001",
          fullName: "Duplicate Faculty",
          identityCountry: "PK",
          cnic: "54400-1111111-1",
          email: "dup@quettahorizon.edu.pk",
          phone: "+92 300 1112233",
          designation: "Lecturer",
          employeeType: "faculty",
          qualification: "MS CS",
          specialization: "Databases",
          isVisiting: false,
          experienceYears: 3,
          joiningDate: "2026-12-01",
          baseSalaryPkr: 95000,
        },
        existingEmployees: MOCK_EMPLOYEES,
        departments: MOCK_DEPARTMENTS,
        actorName: "Tariq Mahmood",
      }),
    );

    const created = createEmployeeRecord({
      input: {
        institutionId: "inst-qgc-01",
        departmentId: "dept-qgc-cs",
        employeeCode: "QGC-FAC-099",
        fullName: "Nadia Tareen",
        identityCountry: "PK",
        cnic: "54400-9911223-4",
        email: "nadia.tareen@quettahorizon.edu.pk",
        phone: "+92 333 9988112",
        designation: "Lecturer in Software Engineering",
        employeeType: "faculty",
        qualification: "MS Software Engineering",
        specialization: "Distributed Systems",
        isVisiting: false,
        experienceYears: 4,
        joiningDate: "2026-12-01",
        baseSalaryPkr: 110000,
      },
      existingEmployees: MOCK_EMPLOYEES,
      departments: MOCK_DEPARTMENTS,
      actorName: "Tariq Mahmood",
    });

    assert.equal(created.employee.status, "active");
    assert.equal(created.historyEntry.newStatus, "active");

    const updatedEmployee = updateEmployeeRecord({
      employee: created.employee,
      input: {
        ...created.employee,
        identityCountry: created.employee.identityCountry ?? "PK",
        fullName: "Nadia Tareen Updated",
      },
      existingEmployees: [...MOCK_EMPLOYEES, created.employee],
      departments: MOCK_DEPARTMENTS,
    });
    assert.equal(updatedEmployee.fullName, "Nadia Tareen Updated");
    assert.equal(updatedEmployee.id, created.employee.id);

    const deletedEmployees = deleteEmployeeRecord({
      employeeId: created.employee.id,
      employees: [...MOCK_EMPLOYEES, created.employee],
      attendanceRecords: MOCK_ATTENDANCE_RECORDS,
      leaveRequests: MOCK_LEAVE_REQUESTS,
      salaryRecords: MOCK_SALARY_RECORDS,
    });
    assert.equal(
      deletedEmployees.some((employee) => employee.id === created.employee.id),
      false,
    );
    assert.throws(
      () =>
        deleteEmployeeRecord({
          employeeId: "emp-qgc-01",
          employees: MOCK_EMPLOYEES,
          attendanceRecords: MOCK_ATTENDANCE_RECORDS,
          leaveRequests: MOCK_LEAVE_REQUESTS,
          salaryRecords: MOCK_SALARY_RECORDS,
        }),
      /Cannot delete an employee with attendance, leave, or payroll records/,
    );

    const onLeave = transitionEmployeeStatusRecord({
      employee: created.employee,
      nextStatus: "on_leave",
      note: "Approved winter academic fellowship",
      actorName: "Prof. Tariq Mahmood",
    });
    assert.equal(onLeave.updatedEmployee.status, "on_leave");
    assert.equal(onLeave.historyEntry.previousStatus, "active");

    // Leave submission & approval guard
    assert.equal(computeInclusiveDays("2026-12-20", "2026-12-22"), 3);
    const submittedLeave = submitLeaveRequestRecord(
      {
        institutionId: "inst-qgc-01",
        employeeId: "emp-qgc-01",
        leaveType: "medical",
        startDate: "2026-12-20",
        endDate: "2026-12-22",
        reason: "Dental procedure & rest",
      },
      MOCK_EMPLOYEES,
    );
    assert.equal(submittedLeave.daysCount, 3);
    assert.equal(submittedLeave.status, "pending");

    const approvedLeave = reviewLeaveRequestRecord({
      leave: submittedLeave,
      decision: "approved",
      actorName: "Prof. Tariq Mahmood",
    });
    assert.equal(approvedLeave.status, "approved");

    // Cannot review already-reviewed leave
    assert.throws(() =>
      reviewLeaveRequestRecord({
        leave: approvedLeave,
        decision: "rejected",
        actorName: "Prof. Tariq Mahmood",
      }),
    );

    // Salary generation & draft -> approved -> paid guard
    const decSalary = createSalaryRecord({
      input: {
        institutionId: "inst-qgc-01",
        employeeId: "emp-qgc-01",
        salaryMonth: "2026-12-01",
        grossSalaryPkr: 145000,
        allowancesPkr: 15000,
        deductionsPkr: 5000,
      },
      existingSalaries: MOCK_SALARY_RECORDS,
      employees: MOCK_EMPLOYEES,
      actorName: "Faisal Rehman",
    });
    assert.equal(decSalary.netSalaryPkr, 155000);
    assert.equal(decSalary.status, "draft");

    // Cannot mark draft directly as paid
    assert.throws(() =>
      transitionSalaryStatusRecord(decSalary, "paid", "Faisal Rehman"),
    );

    const approvedSal = transitionSalaryStatusRecord(
      decSalary,
      "approved",
      "Prof. Tariq Mahmood",
    );
    const paidSal = transitionSalaryStatusRecord(
      approvedSal,
      "paid",
      "Faisal Rehman",
    );
    assert.equal(paidSal.status, "paid");
    assert.ok(paidSal.paidAt);

    // Paid salary cannot be reverted
    assert.throws(() =>
      transitionSalaryStatusRecord(paidSal, "approved", "Faisal Rehman"),
    );
  });

  it("enforces /attendance and /hr RBAC route permissions across roles", () => {
    for (const role of ["platform_super_admin", "college_admin"] as const) {
      for (const action of ["create", "read", "update", "delete"] as const) {
        assert.equal(hasModulePermission({ role }, "attendance", action), true);
        assert.equal(hasModulePermission({ role }, "hr_payroll", action), true);
      }
    }
    assert.equal(
      hasModulePermission({ role: "principal" }, "hr_payroll", "create"),
      false,
    );
    assert.equal(hasModulePermission({ role: "teacher" }, "attendance", "create"), true);
    assert.equal(hasModulePermission({ role: "teacher" }, "attendance", "update"), true);
    assert.equal(hasModulePermission({ role: "teacher" }, "attendance", "delete"), false);

    assert.equal(
      canAccessRoute({ role: "student", roles: ["student"] }, "/attendance").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "student", roles: ["student"] }, "/hr").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "teacher", roles: ["teacher"] }, "/attendance").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "teacher", roles: ["teacher"] }, "/hr").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "accountant", roles: ["accountant"] }, "/attendance").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "accountant", roles: ["accountant"] }, "/hr").allowed,
      true,
    );
  });
});

describe("Phase 10 — Role-Based Portals & Strict Role Scoping", () => {
  it("provides dedicated portal metadata for all 10 ERP roles", () => {
    const allRoles: UserRole[] = [
      "platform_super_admin",
      "college_admin",
      "principal",
      "admission_officer",
      "exam_controller",
      "accountant",
      "hod",
      "teacher",
      "student",
      "librarian",
    ];

    for (const role of allRoles) {
      assert.ok(ROLE_PORTAL_META[role]);
      assert.ok(ROLE_PORTAL_META[role].title.length > 0);
      assert.ok(ROLE_PORTAL_META[role].links.length >= 2);
    }
  });

  it("resolves multi-role portal access and isolates tenant + student self-service data", () => {
    const hodTeacher: SessionUser = {
      id: "usr-qgc-hod-teacher",
      fullName: "Dr. Sanaullah Kakar",
      email: "sanaullah@quettahorizon.edu.pk",
      phone: "+92 333 7801122",
      designation: "HOD & Assistant Professor",
      role: "hod",
      roles: ["hod", "teacher"],
      institutionId: "inst-qgc-01",
      organization: "Quetta Horizon Degree College",
    };

    const authorized = resolveAuthorizedPortalRoles(hodTeacher);
    assert.deepEqual(authorized, ["hod", "teacher"]);

    const qgcPortal = buildCollegePortalData({
      user: hodTeacher,
      institutions: MOCK_INSTITUTIONS,
      departments: MOCK_DEPARTMENTS,
      programs: MOCK_PROGRAMS,
      semesters: MOCK_SEMESTERS,
      students: MOCK_STUDENTS,
      admissionApplications: MOCK_ADMISSION_APPLICATIONS,
      courses: MOCK_COURSES,
      courseOfferings: MOCK_COURSE_OFFERINGS,
      courseAllocations: MOCK_COURSE_ALLOCATIONS,
      timetableSlots: MOCK_TIMETABLE_SLOTS,
      examinations: MOCK_EXAMINATIONS,
      marks: MOCK_MARKS,
      results: MOCK_COMPILED_RESULTS,
      resultCorrections: MOCK_RESULT_CORRECTIONS,
      feeVouchers: MOCK_FEE_VOUCHERS,
      feePayments: MOCK_FEE_PAYMENTS,
      employees: MOCK_EMPLOYEES,
      attendanceRecords: MOCK_ATTENDANCE_RECORDS,
      leaveRequests: MOCK_LEAVE_REQUESTS,
      salaryRecords: MOCK_SALARY_RECORDS,
    });

    assert.equal(qgcPortal.institution?.id, "inst-qgc-01");
    assert.ok(qgcPortal.scopedStudents.every((s) => s.institutionId === "inst-qgc-01"));
    assert.ok(qgcPortal.scopedEmployees.every((e) => e.institutionId === "inst-qgc-01"));
    assert.ok(qgcPortal.assignedOfferings.length > 0);
    assert.ok(qgcPortal.shortageRows.some((r) => r.studentId === "std-qgc-02"));

    // Student from College B sees only College B student scope
    const imcStudent: SessionUser = {
      id: "usr-imc-student",
      fullName: "Sanaullah Jamali",
      email: "sanaullah@student.indusmed.edu.pk",
      phone: "+92 312 5544332",
      designation: "BS Biology Student",
      role: "student",
      roles: ["student"],
      institutionId: "inst-imc-02",
      organization: "Indus Valley College of Science & Commerce",
    };
    const imcPortal = buildCollegePortalData({
      user: imcStudent,
      institutions: MOCK_INSTITUTIONS,
      departments: MOCK_DEPARTMENTS,
      programs: MOCK_PROGRAMS,
      semesters: MOCK_SEMESTERS,
      students: MOCK_STUDENTS,
      admissionApplications: MOCK_ADMISSION_APPLICATIONS,
      courses: MOCK_COURSES,
      courseOfferings: MOCK_COURSE_OFFERINGS,
      courseAllocations: MOCK_COURSE_ALLOCATIONS,
      timetableSlots: MOCK_TIMETABLE_SLOTS,
      examinations: MOCK_EXAMINATIONS,
      marks: MOCK_MARKS,
      results: MOCK_COMPILED_RESULTS,
      resultCorrections: MOCK_RESULT_CORRECTIONS,
      feeVouchers: MOCK_FEE_VOUCHERS,
      feePayments: MOCK_FEE_PAYMENTS,
      employees: MOCK_EMPLOYEES,
      attendanceRecords: MOCK_ATTENDANCE_RECORDS,
      leaveRequests: MOCK_LEAVE_REQUESTS,
      salaryRecords: MOCK_SALARY_RECORDS,
    });

    assert.equal(imcPortal.institution?.id, "inst-imc-02");
    assert.equal(imcPortal.ownStudent?.id, "std-imc-01");
    assert.equal(imcPortal.ownStudentVouchers.length, 1);
    assert.equal(imcPortal.ownStudentVouchers[0].institutionId, "inst-imc-02");
    assert.equal(imcPortal.ownStudentVouchers[0].studentId, "std-imc-01");
    assert.equal(imcPortal.scopedStudents.some((s) => s.institutionId === "inst-qgc-01"), false);
  });
});
