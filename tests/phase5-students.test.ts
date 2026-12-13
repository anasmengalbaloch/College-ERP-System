import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_ACADEMIC_SESSIONS,
  MOCK_PROGRAMS,
} from "@/features/college-structure/mock-data";
import { MOCK_INSTITUTIONS } from "@/features/institutions/mock-data";
import {
  MOCK_ADMISSION_APPLICATIONS,
  MOCK_STUDENTS,
} from "@/features/students/mock-data";
import {
  createAdmissionApplicationRecord,
  createStudentRecord,
  createTransferCreditRecord,
  filterStudents,
  generateRegistrationNumber,
  generateRollNumber,
  transitionStudentStatusRecord,
} from "@/features/students/service";
import { canAccessRoute } from "@/lib/permissions/rbac";

describe("Phase 5 — Student Management, Admissions, Roll Numbers & Transfers", () => {
  it("generates sequential Registration Numbers and Roll Numbers per college and program", () => {
    const regNo = generateRegistrationNumber(
      "QGC",
      2026,
      MOCK_STUDENTS,
      "inst-qgc-01",
    );
    assert.equal(regNo, "QGC-2026-0002");

    const rollNo = generateRollNumber(
      "BS-CS",
      "FALL-2026",
      MOCK_STUDENTS,
      "inst-qgc-01",
      "prog-qgc-bscs",
    );
    assert.equal(rollNo, "BSCS-F26-002");
  });

  it("creates admission applications and enrolls new students with duplicate CNIC guard", () => {
    const app = createAdmissionApplicationRecord(
      {
        institutionId: "inst-qgc-01",
        fullName: "Farhan Ali",
        fatherName: "Ali Muhammad",
        identityCountry: "PK",
        cnicOrBForm: "54400-9911223-1",
        email: "farhan@student.quettahorizon.edu.pk",
        phone: "+92 300 1234567",
        gender: "male",
        domicileDistrict: "Quetta",
        address: "Sariab Road, Quetta",
        programId: "prog-qgc-bscs",
        academicSessionId: "sess-qgc-f26",
        source: "online",
        isTransferApplicant: false,
        previousMarksObtained: 880,
        previousMarksTotal: 1100,
      },
      MOCK_ADMISSION_APPLICATIONS,
      MOCK_INSTITUTIONS,
    );
    assert.ok(app.applicationNo.startsWith("ADM-QGC-"));

    const enrolled = createStudentRecord({
      input: {
        institutionId: "inst-qgc-01",
        fullName: "Farhan Ali",
        fatherName: "Ali Muhammad",
        identityCountry: "PK",
        cnicOrBForm: "54400-9911223-1",
        dateOfBirth: "2006-03-10",
        gender: "male",
        email: "farhan@student.quettahorizon.edu.pk",
        phone: "+92 300 1234567",
        guardianPhone: "+92 300 1234000",
        domicileDistrict: "Quetta",
        address: "Sariab Road, Quetta",
        departmentId: "dept-qgc-cs",
        programId: "prog-qgc-bscs",
        academicSessionId: "sess-qgc-f26",
        currentSemesterNumber: 1,
        sectionId: "sec-qgc-cs-a",
        isTransferStudent: false,
      },
      existingStudents: MOCK_STUDENTS,
      institutions: MOCK_INSTITUTIONS,
      programs: MOCK_PROGRAMS,
      sessions: MOCK_ACADEMIC_SESSIONS,
    });
    assert.equal(enrolled.registrationNumber, "QGC-QTA-2026-0001");
    assert.equal(enrolled.rollNumber, "BSCS-F26-002");

    // Duplicate CNIC within same college must throw
    assert.throws(() =>
      createStudentRecord({
        input: {
          institutionId: "inst-qgc-01",
          fullName: "Duplicate",
          fatherName: "Test",
          identityCountry: "PK",
          cnicOrBForm: MOCK_STUDENTS[0].cnicOrBForm,
          dateOfBirth: "2006-03-10",
          gender: "female",
          email: "dup@student.quettahorizon.edu.pk",
          phone: "+92 300 1234567",
          guardianPhone: "+92 300 1234000",
          domicileDistrict: "Quetta",
          address: "Quetta",
          departmentId: "dept-qgc-cs",
          programId: "prog-qgc-bscs",
          academicSessionId: "sess-qgc-f26",
          currentSemesterNumber: 1,
          sectionId: null,
          isTransferStudent: false,
        },
        existingStudents: MOCK_STUDENTS,
        institutions: MOCK_INSTITUTIONS,
        programs: MOCK_PROGRAMS,
        sessions: MOCK_ACADEMIC_SESSIONS,
      }),
    );
  });

  it("transitions student status with immutable history and records transfer credits", () => {
    const target = MOCK_STUDENTS[1];
    const { updatedStudent, historyEntry } = transitionStudentStatusRecord({
      student: target,
      nextStatus: "graduated",
      reason: "Completed all 8 semesters",
      actorName: "Dr. Farooq Mengal",
    });
    assert.equal(updatedStudent.status, "graduated");
    assert.equal(historyEntry.previousStatus, "active");
    assert.equal(historyEntry.newStatus, "graduated");

    const credit = createTransferCreditRecord(
      {
        institutionId: "inst-qgc-01",
        studentId: target.id,
        sourceInstitution: "University of Balochistan",
        courseCode: "isl-101",
        courseTitle: "Islamic Studies",
        creditHours: 2,
        gradeEarned: "A",
        gradePoints: 4.0,
        includedInCgpa: false,
      },
      "Dr. Farooq Mengal",
    );
    assert.equal(credit.courseCode, "ISL-101");
    assert.equal(credit.includedInCgpa, false);
  });

  it("filters students accurately and enforces /students RBAC route access", () => {
    const results = filterStudents(MOCK_STUDENTS, { search: "Zainab" });
    assert.equal(results.length, 1);
    assert.equal(results[0].registrationNumber, "QGC-2026-0001");

    assert.equal(
      canAccessRoute({ role: "admission_officer" }, "/students").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "college_admin" }, "/students").allowed,
      true,
    );
  });
});
