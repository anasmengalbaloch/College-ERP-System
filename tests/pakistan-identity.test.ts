import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEmployeeSchema } from "@/features/attendance-hr/schemas";
import { createEmployeeRecord } from "@/features/attendance-hr/service";
import { registerStudentSchema } from "@/features/students/schemas";
import {
  formatPakistaniIdentityNumber,
  isValidPakistaniIdentityNumber,
} from "@/lib/pakistan-identity";

describe("Pakistani identity number formatting and validation", () => {
  it("formats digits progressively and caps the value at 13 digits", () => {
    assert.equal(formatPakistaniIdentityNumber("5410278555319"), "54102-7855531-9");
    assert.equal(formatPakistaniIdentityNumber("5410"), "5410");
    assert.equal(
      formatPakistaniIdentityNumber("54102-7855531-900"),
      "54102-7855531-9",
    );
    assert.equal(
      isValidPakistaniIdentityNumber("54102-7855531-9"),
      true,
    );
    assert.equal(isValidPakistaniIdentityNumber("54102-7855531"), false);
  });

  it("rejects incomplete Pakistani student and employee identity numbers", () => {
    const student = registerStudentSchema.safeParse({
      institutionId: "inst-1",
      fullName: "Test Student",
      fatherName: "Test Guardian",
      identityCountry: "PK",
      cnicOrBForm: "54102-7855",
      dateOfBirth: "2006-01-01",
      gender: "male",
      email: "student@example.test",
      phone: "03001234567",
      guardianPhone: "03001234567",
      domicileDistrict: "Quetta",
      address: "Test address",
      departmentId: "dept-1",
      programId: "program-1",
      academicSessionId: "session-1",
      currentSemesterNumber: 1,
      sectionId: null,
      isTransferStudent: false,
    });
    assert.equal(student.success, false);

    const employee = createEmployeeSchema.safeParse({
      institutionId: "inst-1",
      employeeCode: "EMP-001",
      fullName: "Test Employee",
      identityCountry: "PK",
      cnic: "54102-7855",
      email: "employee@example.test",
      phone: "03001234567",
      designation: "Lecturer",
      employeeType: "faculty",
      qualification: "MS",
      isVisiting: false,
      experienceYears: 2,
      joiningDate: "2026-01-01",
      baseSalaryPkr: 95000,
    });
    assert.equal(employee.success, false);

    assert.throws(
      () =>
        createEmployeeRecord({
          input: {
            institutionId: "inst-1",
            employeeCode: "EMP-001",
            fullName: "Test Employee",
            identityCountry: "PK",
            cnic: "54102-7855",
            email: "employee@example.test",
            phone: "03001234567",
            designation: "Lecturer",
            employeeType: "faculty",
            qualification: "MS",
            isVisiting: false,
            experienceYears: 2,
            joiningDate: "2026-01-01",
            baseSalaryPkr: 95000,
          },
          existingEmployees: [],
          departments: [],
          actorName: "Test",
        }),
      /all 13 CNIC/,
    );
  });

  it("does not apply the Pakistani format to a different identity country", () => {
    const result = registerStudentSchema.safeParse({
      institutionId: "inst-1",
      fullName: "Test Student",
      fatherName: "Test Guardian",
      identityCountry: "OTHER",
      cnicOrBForm: "AB-123456",
      dateOfBirth: "2006-01-01",
      gender: "male",
      email: "student@example.test",
      phone: "03001234567",
      guardianPhone: "03001234567",
      domicileDistrict: "Quetta",
      address: "Test address",
      departmentId: "dept-1",
      programId: "program-1",
      academicSessionId: "session-1",
      currentSemesterNumber: 1,
      sectionId: null,
      isTransferStudent: false,
    });

    assert.equal(result.success, true);
  });
});
