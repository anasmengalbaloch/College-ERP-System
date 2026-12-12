import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_ACADEMIC_SESSIONS,
  MOCK_DEPARTMENTS,
  MOCK_PROGRAMS,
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
} from "@/features/academics/service";
import { MOCK_MANAGED_USERS } from "@/features/users/mock-data";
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

  it("enforces /academics RBAC route access", () => {
    assert.equal(canAccessRoute({ role: "hod" }, "/academics").allowed, true);
    assert.equal(
      canAccessRoute({ role: "librarian" }, "/academics").allowed,
      false,
    );
  });
});
