import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_ACADEMIC_SESSIONS,
  MOCK_DEPARTMENTS,
  MOCK_PROGRAMS,
  MOCK_SECTIONS,
  MOCK_SEMESTERS,
} from "@/features/college-structure/mock-data";
import {
  createAcademicSessionSchema,
  createDepartmentSchema,
  createProgramSchema,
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
import { canAccessRoute } from "@/lib/permissions/rbac";

describe("Phase 4 — College Structure, Programs, Sessions & Tenant Isolation", () => {
  it("creates departments and prevents duplicate codes only within the same college", () => {
    const parsed = createDepartmentSchema.safeParse({
      institutionId: "inst-qgc-01",
      code: "ENG",
      name: "English Literature",
      facultyGroup: "Faculty of Arts & Humanities",
    });
    assert.equal(parsed.success, true);
    if (!parsed.success) return;

    const created = createDepartmentRecord(parsed.data, MOCK_DEPARTMENTS);
    assert.equal(created.code, "ENG");

    // Duplicate CS in inst-qgc-01 must fail
    assert.throws(() =>
      createDepartmentRecord(
        {
          institutionId: "inst-qgc-01",
          code: "CS",
          name: "Duplicate CS",
          facultyGroup: "Computing",
        },
        MOCK_DEPARTMENTS,
      ),
    );

    // Same CS code in a different college (inst-imc-02) is allowed
    const otherCollegeCs = createDepartmentRecord(
      {
        institutionId: "inst-imc-02",
        code: "CS",
        name: "Computer Science",
        facultyGroup: "Computing",
      },
      MOCK_DEPARTMENTS,
    );
    assert.equal(otherCollegeCs.institutionId, "inst-imc-02");
  });

  it("blocks cross-college department references when creating a degree program", () => {
    const valid = createProgramSchema.safeParse({
      institutionId: "inst-qgc-01",
      departmentId: "dept-qgc-cs",
      code: "MS-CS",
      name: "MS Computer Science",
      degreeLevel: "MS",
      totalSemesters: 4,
      durationYears: 2,
      minCreditHours: 30,
    });
    assert.equal(valid.success, true);
    if (!valid.success) return;

    const prog = createProgramRecord(
      valid.data,
      MOCK_PROGRAMS,
      MOCK_DEPARTMENTS,
    );
    assert.equal(prog.code, "MS-CS");

    // Cross-tenant: inst-imc-02 trying to attach dept-qgc-cs must fail
    assert.throws(() =>
      createProgramRecord(
        {
          ...valid.data,
          institutionId: "inst-imc-02",
        },
        MOCK_PROGRAMS,
        MOCK_DEPARTMENTS,
      ),
    );
  });

  it("accepts Intermediate programs as two annual parts without credit hours", () => {
    const intermediate = createProgramSchema.safeParse({
      institutionId: "inst-qgc-01",
      departmentId: "dept-qgc-cs",
      code: "HSSC-PREMED",
      name: "Intermediate Pre-Medical",
      degreeLevel: "INTERMEDIATE",
      totalSemesters: 2,
      durationYears: 2,
      minCreditHours: 0,
    });

    assert.equal(intermediate.success, true);
    assert.equal(
      createProgramSchema.safeParse({
        institutionId: "inst-qgc-01",
        departmentId: "dept-qgc-cs",
        code: "HSSC-INVALID",
        name: "Intermediate",
        degreeLevel: "INTERMEDIATE",
        totalSemesters: 4,
        durationYears: 2,
        minCreditHours: 0,
      }).success,
      false,
    );
  });

  it("creates academic sessions, semesters, sections, and transitions semester status", () => {
    const sessionParsed = createAcademicSessionSchema.safeParse({
      institutionId: "inst-qgc-01",
      code: "SPRING-2027",
      title: "Spring 2027",
      startDate: "2027-02-01",
      endDate: "2027-06-30",
      isCurrent: false,
    });
    assert.equal(sessionParsed.success, true);
    if (!sessionParsed.success) return;

    const session = createAcademicSessionRecord(
      sessionParsed.data,
      MOCK_ACADEMIC_SESSIONS,
    );
    assert.equal(session.code, "SPRING-2027");

    const semester = createSemesterRecord(
      {
        institutionId: "inst-qgc-01",
        academicSessionId: session.id,
        programId: "prog-qgc-bscs",
        semesterNumber: 2,
        title: "Semester 2 (Spring 2027)",
        startDate: "2027-02-01",
        endDate: "2027-06-30",
      },
      [session, ...MOCK_ACADEMIC_SESSIONS],
    );
    assert.equal(semester.status, "upcoming");

    const activeSemester = transitionSemesterStatusRecord(semester, "active");
    assert.equal(activeSemester.status, "active");

    const section = createSectionRecord(
      {
        institutionId: "inst-qgc-01",
        programId: "prog-qgc-bscs",
        academicSessionId: "sess-qgc-f26",
        name: "Section C",
        shift: "weekend",
        capacity: 40,
      },
      MOCK_SECTIONS,
      MOCK_PROGRAMS,
      MOCK_ACADEMIC_SESSIONS,
    );
    assert.equal(section.shift, "weekend");
  });

  it("updates every college setup record while preserving identity and validating duplicates", () => {
    const department = updateDepartmentRecord(
      "dept-qgc-cs",
      {
        institutionId: "inst-qgc-01",
        code: "CS",
        name: "Computing and IT",
        facultyGroup: "Faculty of Computing",
      },
      MOCK_DEPARTMENTS,
    );
    assert.equal(department.id, "dept-qgc-cs");
    assert.equal(department.name, "Computing and IT");
    assert.throws(() =>
      updateDepartmentRecord(
        "dept-qgc-cs",
        {
          institutionId: "inst-qgc-01",
          code: "URDU",
          name: "Computing and IT",
          facultyGroup: "Faculty of Computing",
        },
        MOCK_DEPARTMENTS,
      ),
    );

    const program = updateProgramRecord(
      "prog-qgc-bscs",
      {
        institutionId: "inst-qgc-01",
        departmentId: "dept-qgc-ur",
        code: "BS-CS",
        name: "BS Computing",
        degreeLevel: "BS",
        totalSemesters: 8,
        durationYears: 4,
        minCreditHours: 132,
      },
      MOCK_PROGRAMS,
      MOCK_DEPARTMENTS,
    );
    assert.equal(program.departmentId, "dept-qgc-ur");
    assert.equal(program.name, "BS Computing");

    const session = updateAcademicSessionRecord(
      "sess-qgc-f26",
      {
        institutionId: "inst-qgc-01",
        code: "FALL-2026",
        title: "Fall 2026 Updated",
        startDate: "2026-09-01",
        endDate: "2027-01-31",
        isCurrent: true,
      },
      MOCK_ACADEMIC_SESSIONS,
    );
    assert.equal(session.title, "Fall 2026 Updated");

    const semester = updateSemesterRecord(
      "sem-qgc-1",
      {
        institutionId: "inst-qgc-01",
        academicSessionId: "sess-qgc-s26",
        programId: "prog-qgc-bscs",
        semesterNumber: 2,
        title: "Semester 2",
        startDate: "2026-02-01",
        endDate: "2026-06-30",
      },
      MOCK_SEMESTERS,
      MOCK_ACADEMIC_SESSIONS,
      MOCK_PROGRAMS,
    );
    assert.equal(semester.title, "Semester 2");
    assert.equal(semester.status, "active");

    const section = updateSectionRecord(
      "sec-qgc-cs-a",
      {
        institutionId: "inst-qgc-01",
        programId: "prog-qgc-bscs",
        academicSessionId: "sess-qgc-f26",
        name: "Section A Updated",
        shift: "evening",
        capacity: 55,
      },
      MOCK_SECTIONS,
      MOCK_PROGRAMS,
      MOCK_ACADEMIC_SESSIONS,
    );
    assert.equal(section.name, "Section A Updated");
    assert.equal(section.capacity, 55);
  });

  it("enforces /college-setup route access via RBAC", () => {
    assert.equal(
      canAccessRoute({ role: "college_admin" }, "/college-setup").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "librarian" }, "/college-setup").allowed,
      false,
    );
  });
});
