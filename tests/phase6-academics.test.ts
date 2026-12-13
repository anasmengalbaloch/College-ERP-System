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
  MOCK_COURSE_ALLOCATIONS,
  MOCK_COURSE_OFFERINGS,
  MOCK_COURSES,
  MOCK_STUDY_SCHEMES,
  MOCK_TIMETABLE_SLOTS,
} from "@/features/academics/mock-data";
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
import { MOCK_MANAGED_USERS } from "@/features/users/mock-data";
import { MOCK_EMPLOYEES } from "@/features/attendance-hr/mock-data";
import { createAllocationSchema } from "@/features/academics/schemas";
import { buildTeacherWorkloadReport } from "@/features/reports/service";
import { canAccessRoute } from "@/lib/permissions/rbac";

describe("Phase 6 — Academic Management, Study Schemes, Allocations & Timetable", () => {
  it("creates courses with theory + lab credit hours and rejects duplicate course codes", () => {
    const crs = createCourseRecord(
      {
        institutionId: "inst-qgc-01",
        departmentId: "dept-qgc-cs",
        courseCode: "cs-201",
        title: "Data Structures & Algorithms",
        theoryCredits: 3,
        labCredits: 1,
        prerequisiteCourseId: "crs-qgc-cs102",
      },
      MOCK_COURSES,
      MOCK_DEPARTMENTS,
    );
    assert.equal(crs.courseCode, "CS-201");
    assert.equal(crs.creditHours, 4);

    assert.throws(() =>
      createCourseRecord(
        {
          institutionId: "inst-qgc-01",
          departmentId: "dept-qgc-cs",
          courseCode: "CS-101",
          title: "Duplicate",
          theoryCredits: 3,
          labCredits: 0,
          prerequisiteCourseId: null,
        },
        MOCK_COURSES,
        MOCK_DEPARTMENTS,
      ),
    );
  });

  it("maps courses to study schemes and opens course offerings", () => {
    const scheme = createStudySchemeEntryRecord(
      {
        institutionId: "inst-qgc-01",
        programId: "prog-qgc-adpcs",
        academicSessionId: "sess-qgc-f26",
        semesterNumber: 1,
        courseId: "crs-qgc-cs101",
        isElective: false,
      },
      MOCK_STUDY_SCHEMES,
      MOCK_PROGRAMS,
      MOCK_ACADEMIC_SESSIONS,
      MOCK_COURSES,
    );
    assert.equal(scheme.semesterNumber, 1);

    const offering = createCourseOfferingRecord(
      {
        institutionId: "inst-qgc-01",
        courseId: "crs-qgc-cs102",
        semesterId: "sem-qgc-1",
        sectionId: "sec-qgc-cs-a",
        maxMarks: 100,
      },
      MOCK_COURSE_OFFERINGS,
      MOCK_COURSES,
      MOCK_SEMESTERS,
    );
    assert.equal(offering.status, "open");
  });

  it("allocates teachers within the same college and detects timetable room clashes", () => {
    const alloc = createAllocationRecord(
      {
        institutionId: "inst-qgc-01",
        courseOfferingId: "off-qgc-urdu201",
        teacherUserId: "usr-qgc-hod-teacher",
        isPrimary: true,
      },
      MOCK_COURSE_ALLOCATIONS,
      MOCK_COURSE_OFFERINGS,
      MOCK_MANAGED_USERS,
    );
    assert.equal(alloc.teacherUserId, "usr-qgc-hod-teacher");

    // Overlapping Monday 09:30-11:00 in CS Lab 1 clashes with tt-1 (09:00-10:30)
    assert.throws(() =>
      createTimetableSlotRecord(
        {
          institutionId: "inst-qgc-01",
          courseOfferingId: "off-qgc-urdu201",
          dayOfWeek: 1,
          startTime: "09:30",
          endTime: "11:00",
          roomLabel: "CS Lab 1",
        },
        MOCK_TIMETABLE_SLOTS,
        MOCK_COURSE_OFFERINGS,
      ),
    );

    // Non-overlapping slot succeeds
    const slot = createTimetableSlotRecord(
      {
        institutionId: "inst-qgc-01",
        courseOfferingId: "off-qgc-urdu201",
        dayOfWeek: 1,
        startTime: "11:00",
        endTime: "12:30",
        roomLabel: "CS Lab 1",
      },
      MOCK_TIMETABLE_SLOTS,
      MOCK_COURSE_OFFERINGS,
    );
    assert.equal(slot.roomLabel, "CS Lab 1");
  });

  it("allocates active HR faculty without a separate user account", () => {
    const seededFaculty = MOCK_EMPLOYEES.find(
      (employee) => employee.id === "emp-qgc-03",
    );
    assert.ok(seededFaculty);
    const faculty = {
      ...seededFaculty,
      id: "emp-qgc-unlinked-faculty",
      userId: null,
    };
    const parsed = createAllocationSchema.safeParse({
      institutionId: "inst-qgc-01",
      courseOfferingId: "off-qgc-urdu201",
      teacherEmployeeId: faculty.id,
      isPrimary: true,
    });
    assert.equal(parsed.success, true);
    if (!parsed.success) return;

    const allocation = createAllocationRecord(
      parsed.data,
      MOCK_COURSE_ALLOCATIONS,
      MOCK_COURSE_OFFERINGS,
      MOCK_MANAGED_USERS,
      [faculty],
    );
    assert.equal(allocation.teacherUserId, null);
    assert.equal(allocation.teacherEmployeeId, faculty.id);

    const workload = buildTeacherWorkloadReport({
      institutionId: "inst-qgc-01",
      allocations: [allocation],
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
      timetableSlots: [],
      users: MOCK_MANAGED_USERS,
      employees: [faculty],
    });
    assert.equal(workload[0]?.teacherName, faculty.fullName);

    const employeeAllocations = [
      {
        ...MOCK_COURSE_ALLOCATIONS[0],
        teacherUserId: null,
        teacherEmployeeId: faculty.id,
      },
      {
        ...allocation,
        courseOfferingId: "off-qgc-urdu201",
      },
    ];
    assert.throws(() =>
      createTimetableSlotRecord(
        {
          institutionId: "inst-qgc-01",
          courseOfferingId: "off-qgc-urdu201",
          dayOfWeek: 1,
          startTime: "09:30",
          endTime: "10:00",
          roomLabel: "Room 199",
        },
        MOCK_TIMETABLE_SLOTS,
        MOCK_COURSE_OFFERINGS,
        employeeAllocations,
      ),
    );

    assert.throws(() =>
      createAllocationRecord(
        {
          ...parsed.data,
          institutionId: "inst-imc-02",
          courseOfferingId: "off-imc-bio101",
        },
        [],
        MOCK_COURSE_OFFERINGS,
        MOCK_MANAGED_USERS,
        [faculty],
      ),
    );
    assert.throws(() =>
      createAllocationRecord(
        parsed.data,
        [],
        MOCK_COURSE_OFFERINGS,
        MOCK_MANAGED_USERS,
        [{ ...faculty, employeeType: "staff" }],
      ),
    );
    assert.throws(() =>
      createAllocationRecord(
        parsed.data,
        [],
        MOCK_COURSE_OFFERINGS,
        MOCK_MANAGED_USERS,
        [{ ...faculty, status: "resigned" }],
      ),
    );
    assert.equal(
      createAllocationSchema.safeParse({
        ...parsed.data,
        teacherUserId: "usr-qgc-hod-teacher",
      }).success,
      false,
    );
  });

  it("detects teacher schedule clashes across different rooms and locks completed offerings", () => {
    const extraOffering = {
      id: "off-qgc-cs102-test",
      institutionId: "inst-qgc-01",
      courseId: "crs-qgc-cs102",
      semesterId: "sem-qgc-1",
      sectionId: "sec-qgc-cs-a",
      maxMarks: 100,
      status: "open" as const,
    };
    const allocationsWithSameTeacher = [
      ...MOCK_COURSE_ALLOCATIONS,
      {
        id: "alloc-test-teacher",
        institutionId: "inst-qgc-01",
        courseOfferingId: extraOffering.id,
        teacherUserId: "usr-qgc-hod-teacher",
        isPrimary: true,
      },
    ];

    // Monday 09:00-10:30 in a DIFFERENT room still clashes because usr-qgc-hod-teacher teaches off-qgc-cs101-a at that time
    assert.throws(() =>
      createTimetableSlotRecord(
        {
          institutionId: "inst-qgc-01",
          courseOfferingId: extraOffering.id,
          dayOfWeek: 1,
          startTime: "09:30",
          endTime: "10:30",
          roomLabel: "Room 305",
        },
        MOCK_TIMETABLE_SLOTS,
        [...MOCK_COURSE_OFFERINGS, extraOffering],
        allocationsWithSameTeacher,
      ),
    );

    const locked = transitionCourseOfferingStatusRecord(extraOffering, "locked");
    assert.equal(locked.status, "locked");
    assert.throws(() =>
      transitionCourseOfferingStatusRecord(locked, "open"),
    );
  });

  it("updates academic records while preserving IDs and validating against other records", () => {
    const updatedCourse = updateCourseRecord(
      "crs-qgc-cs101",
      {
        institutionId: "inst-qgc-01",
        departmentId: "dept-qgc-cs",
        courseCode: "CS-110",
        title: "Updated Programming Fundamentals",
        theoryCredits: 3,
        labCredits: 0,
        prerequisiteCourseId: null,
      },
      MOCK_COURSES,
      MOCK_DEPARTMENTS,
    );
    assert.equal(updatedCourse.id, "crs-qgc-cs101");
    assert.equal(updatedCourse.courseCode, "CS-110");

    const updatedScheme = updateStudySchemeEntryRecord(
      "ss-1",
      {
        institutionId: "inst-qgc-01",
        programId: "prog-qgc-bscs",
        academicSessionId: "sess-qgc-f26",
        semesterNumber: 3,
        courseId: "crs-qgc-cs101",
        isElective: true,
      },
      MOCK_STUDY_SCHEMES,
      MOCK_PROGRAMS,
      MOCK_ACADEMIC_SESSIONS,
      MOCK_COURSES,
    );
    assert.equal(updatedScheme.id, "ss-1");
    assert.equal(updatedScheme.isElective, true);

    const updatedOffering = updateCourseOfferingRecord(
      "off-qgc-cs101-a",
      {
        institutionId: "inst-qgc-01",
        courseId: "crs-qgc-cs102",
        semesterId: "sem-qgc-1",
        sectionId: "sec-qgc-cs-a",
        maxMarks: 80,
      },
      MOCK_COURSE_OFFERINGS,
      MOCK_COURSES,
      MOCK_SEMESTERS,
      MOCK_SECTIONS,
    );
    assert.equal(updatedOffering.id, "off-qgc-cs101-a");
    assert.equal(updatedOffering.maxMarks, 80);
    assert.equal(updatedOffering.status, "in_progress");

    const updatedAllocation = updateAllocationRecord(
      "alloc-1",
      {
        institutionId: "inst-qgc-01",
        courseOfferingId: "off-qgc-urdu201",
        teacherUserId: "usr-qgc-hod-teacher",
        isPrimary: false,
      },
      MOCK_COURSE_ALLOCATIONS,
      MOCK_COURSE_OFFERINGS,
      MOCK_MANAGED_USERS,
    );
    assert.equal(updatedAllocation.id, "alloc-1");
    assert.equal(updatedAllocation.isPrimary, false);

    const updatedSlot = updateTimetableSlotRecord(
      "tt-1",
      {
        institutionId: "inst-qgc-01",
        courseOfferingId: "off-qgc-urdu201",
        dayOfWeek: 1,
        startTime: "12:00",
        endTime: "13:00",
        roomLabel: "CS Lab 1",
      },
      MOCK_TIMETABLE_SLOTS,
      MOCK_COURSE_OFFERINGS,
      MOCK_COURSE_ALLOCATIONS,
    );
    assert.equal(updatedSlot.id, "tt-1");
    assert.equal(updatedSlot.startTime, "12:00");

    assert.throws(() =>
      updateCourseRecord(
        "crs-qgc-cs101",
        {
          institutionId: "inst-imc-02",
          departmentId: "dept-imc-bio",
          courseCode: "BIO-110",
          title: "Cross-college update",
          theoryCredits: 3,
          labCredits: 0,
          prerequisiteCourseId: null,
        },
        MOCK_COURSES,
        MOCK_DEPARTMENTS,
      ),
    );
  });

  it("enforces /academics RBAC route access", () => {
    assert.equal(canAccessRoute({ role: "hod" }, "/academics").allowed, true);
    assert.equal(
      canAccessRoute({ role: "librarian" }, "/academics").allowed,
      false,
    );
  });
});
