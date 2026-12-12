import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MOCK_COURSES, MOCK_COURSE_OFFERINGS } from "@/features/academics/mock-data";
import { MOCK_SEMESTERS } from "@/features/college-structure/mock-data";
import {
  DEFAULT_4_0_SCALE_RULES,
  MOCK_ASSESSMENTS,
  MOCK_COMPILED_RESULTS,
  MOCK_EXAMINATIONS,
  MOCK_GRADING_POLICIES,
  MOCK_MARKS,
} from "@/features/exams/mock-data";
import {
  applyResultCorrectionRecord,
  buildSemesterGazette,
  buildStudentTranscript,
  compileExaminationResults,
  createAssessmentRecord,
  recalculateAllStudentGpaCgpa,
  resolveGradeFromPolicy,
  upsertMarkEntryRecord,
} from "@/features/exams/service";
import type { CompiledResult, GradingPolicy } from "@/features/exams/types";
import { MOCK_STUDENTS, MOCK_TRANSFER_CREDITS } from "@/features/students/mock-data";
import { canAccessRoute } from "@/lib/permissions/rbac";

describe("Phase 7 — Examinations, Marks Verification, GPA/CGPA, Gazette & Transcripts", () => {
  it("resolves grades dynamically from configurable grading scale rules", () => {
    const policy = MOCK_GRADING_POLICIES[0];
    assert.equal(resolveGradeFromPolicy(87, policy).letterGrade, "A");
    assert.equal(resolveGradeFromPolicy(87, policy).gradePoint, 4.0);
    assert.equal(resolveGradeFromPolicy(72, policy).letterGrade, "B");
    assert.equal(resolveGradeFromPolicy(45, policy).isPassing, false);
    assert.equal(resolveGradeFromPolicy(45, policy).letterGrade, "F");
  });

  it("prevents total assessment weightage from exceeding 100% per offering", () => {
    // off-qgc-cs101-a already has 25% + 25% + 50% = 100%
    assert.throws(() =>
      createAssessmentRecord(
        {
          institutionId: "inst-qgc-01",
          examinationId: "exam-qgc-f26-cs",
          courseOfferingId: "off-qgc-cs101-a",
          componentType: "quiz",
          title: "Extra Quiz",
          maxMarks: 10,
          weightagePct: 10,
          passingMarks: 5,
          examDate: "2026-12-20",
        },
        MOCK_ASSESSMENTS,
        MOCK_EXAMINATIONS,
        MOCK_COURSE_OFFERINGS,
      ),
    );
  });

  it("blocks direct edits to verified/locked marks and records immutable corrections", () => {
    // mrk-1 is verified; direct upsert must throw
    assert.throws(() =>
      upsertMarkEntryRecord(
        {
          institutionId: "inst-qgc-01",
          assessmentId: "asm-qgc-cs101-mid",
          courseOfferingId: "off-qgc-cs101-a",
          studentId: "std-qgc-01",
          obtainedMarks: 24,
          isAbsent: false,
          isExempted: false,
        },
        MOCK_MARKS,
        MOCK_ASSESSMENTS,
        MOCK_STUDENTS,
        "Dr. Sanaullah Kakar",
      ),
    );

    const corrected = applyResultCorrectionRecord({
      input: {
        institutionId: "inst-qgc-01",
        markId: "mrk-5",
        newMarks: 63,
        reason: "Controller approved re-checking adding 7 marks.",
      },
      marks: MOCK_MARKS,
      assessments: MOCK_ASSESSMENTS,
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
      examinations: MOCK_EXAMINATIONS,
      policies: MOCK_GRADING_POLICIES,
      students: MOCK_STUDENTS,
      results: MOCK_COMPILED_RESULTS,
      transferCredits: MOCK_TRANSFER_CREDITS,
      actorName: "Prof. Zubair Baloch",
    });

    assert.equal(corrected.correctionEntry.oldMarks, 56);
    assert.equal(corrected.correctionEntry.newMarks, 63);
    assert.equal(corrected.correctionEntry.newGrade, "A");
  });

  it("compiles weighted results and respects repeatCourseRule & includeTransferInCgpa", () => {
    const compiled = compileExaminationResults({
      examination: MOCK_EXAMINATIONS[0],
      policy: MOCK_GRADING_POLICIES[0],
      assessments: MOCK_ASSESSMENTS,
      marks: MOCK_MARKS,
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
      students: MOCK_STUDENTS,
      existingResults: MOCK_COMPILED_RESULTS,
      transferCredits: MOCK_TRANSFER_CREDITS,
      policies: MOCK_GRADING_POLICIES,
    });

    const zainab = compiled.find((r) => r.studentId === "std-qgc-01");
    assert.ok(zainab);
    assert.equal(zainab.percentage, 88);
    assert.equal(zainab.semesterGpa, 4.0);

    // Repeat rule comparison: latest_attempt vs highest_grade
    const repeatResults: CompiledResult[] = [
      {
        id: "r1",
        institutionId: "inst-qgc-01",
        examinationId: "e1",
        semesterId: "sem-qgc-1",
        courseOfferingId: "off-1",
        courseId: "crs-qgc-cs101",
        studentId: "std-qgc-01",
        totalMaxMarks: 100,
        totalObtainedMarks: 85,
        percentage: 85,
        letterGrade: "A",
        gradePoint: 4.0,
        creditHours: 4,
        qualityPoints: 16.0,
        semesterGpa: 0,
        cumulativeCgpa: 0,
        isRepeat: false,
        isPass: true,
        status: "published",
        publishedAt: null,
        approvedByName: null,
        updatedAt: "2026-09-01T00:00:00Z",
      },
      {
        id: "r2",
        institutionId: "inst-qgc-01",
        examinationId: "e2",
        semesterId: "sem-qgc-3",
        courseOfferingId: "off-2",
        courseId: "crs-qgc-cs101",
        studentId: "std-qgc-01",
        totalMaxMarks: 100,
        totalObtainedMarks: 70,
        percentage: 70,
        letterGrade: "B",
        gradePoint: 3.0,
        creditHours: 4,
        qualityPoints: 12.0,
        semesterGpa: 0,
        cumulativeCgpa: 0,
        isRepeat: true,
        isPass: true,
        status: "published",
        publishedAt: null,
        approvedByName: null,
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ];

    const latestPolicy: GradingPolicy = {
      ...MOCK_GRADING_POLICIES[0],
      repeatCourseRule: "latest_attempt",
      scaleRules: DEFAULT_4_0_SCALE_RULES,
    };
    const highestPolicy: GradingPolicy = {
      ...latestPolicy,
      repeatCourseRule: "highest_grade",
    };

    const withLatest = recalculateAllStudentGpaCgpa(
      repeatResults,
      [latestPolicy],
      [],
    );
    assert.equal(withLatest[0].cumulativeCgpa, 3.0);

    const withHighest = recalculateAllStudentGpaCgpa(
      repeatResults,
      [highestPolicy],
      [],
    );
    assert.equal(withHighest[0].cumulativeCgpa, 4.0);

    // Transfer credits inclusion toggle for std-qgc-02 (URDU-201: 3cr * 3.7 = 11.1 + transfers: 3*3.7 + 3*3.3 = 21.0 => 32.1 / 9 = 3.57)
    const transferIncludedPolicy: GradingPolicy = {
      ...MOCK_GRADING_POLICIES[0],
      includeTransferInCgpa: true,
    };
    const bilalWithTransfers = recalculateAllStudentGpaCgpa(
      MOCK_COMPILED_RESULTS,
      [transferIncludedPolicy],
      MOCK_TRANSFER_CREDITS,
    ).find((r) => r.studentId === "std-qgc-02");
    assert.equal(bilalWithTransfers?.cumulativeCgpa, 3.57);
  });

  it("builds semester Gazette and Official Transcript with transfer credit totals", () => {
    const gazette = buildSemesterGazette({
      institutionId: "inst-qgc-01",
      semesterId: "sem-qgc-3",
      results: MOCK_COMPILED_RESULTS,
      students: MOCK_STUDENTS,
      courses: MOCK_COURSES,
    });
    assert.equal(gazette.length, 1);
    assert.equal(gazette[0].standing, "Pass");

    const bilal = MOCK_STUDENTS.find((s) => s.id === "std-qgc-02")!;
    const transcript = buildStudentTranscript({
      student: bilal,
      results: MOCK_COMPILED_RESULTS,
      semesters: MOCK_SEMESTERS,
      courses: MOCK_COURSES,
      transferCredits: MOCK_TRANSFER_CREDITS,
      policy: MOCK_GRADING_POLICIES[0],
    });
    assert.equal(transcript.earnedInstitutionalCredits, 3);
    assert.equal(transcript.transferredCredits, 6);
    assert.equal(transcript.totalCompletedCredits, 9);
  });

  it("enforces /exams RBAC route access", () => {
    assert.equal(
      canAccessRoute({ role: "exam_controller" }, "/exams").allowed,
      true,
    );
    assert.equal(canAccessRoute({ role: "teacher" }, "/exams").allowed, true);
    assert.equal(canAccessRoute({ role: "student" }, "/exams").allowed, true);
    assert.equal(
      canAccessRoute({ role: "accountant" }, "/exams").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "librarian" }, "/exams").allowed,
      false,
    );
  });
});
