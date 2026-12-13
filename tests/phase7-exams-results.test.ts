import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MOCK_COURSES, MOCK_COURSE_OFFERINGS } from "@/features/academics/mock-data";
import {
  MOCK_PROGRAMS,
  MOCK_SEMESTERS,
} from "@/features/college-structure/mock-data";
import { MOCK_STUDY_SCHEMES } from "@/features/academics/mock-data";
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
  buildOfficialTranscriptView,
  buildSemesterGazette,
  buildStudentTranscript,
  createAssessmentRecords,
  compileExaminationResults,
  createAssessmentRecord,
  getAssessmentPresets,
  recalculateAllStudentGpaCgpa,
  resolveGradeFromPolicy,
  updateAssessmentRecord,
  updateExaminationRecord,
  upsertMarkEntryRecord,
} from "@/features/exams/service";
import type { CompiledResult, GradingPolicy } from "@/features/exams/types";
import { MOCK_STUDENTS, MOCK_TRANSFER_CREDITS } from "@/features/students/mock-data";
import { canAccessRoute } from "@/lib/permissions/rbac";

describe("Phase 7 — Examinations, Marks Verification, GPA/CGPA, Gazette & Transcripts", () => {
  it("resolves grades dynamically from configurable grading scale rules", () => {
    const policy = MOCK_GRADING_POLICIES[0];
    assert.deepEqual(resolveGradeFromPolicy(79, policy), {
      letterGrade: "B+",
      gradePoint: 3.9,
      isPassing: true,
    });
    assert.deepEqual(resolveGradeFromPolicy(87, policy), {
      letterGrade: "A",
      gradePoint: 4,
      isPassing: true,
    });
    assert.deepEqual(resolveGradeFromPolicy(45, policy), {
      letterGrade: "F",
      gradePoint: 0,
      isPassing: false,
    });
  });

  it("applies the Balochistan percentage rounding and grade boundaries", () => {
    const policy = MOCK_GRADING_POLICIES[0];
    const gradeBoundaries: Array<[number, string, number]> = [
      [50, "D", 1],
      [59, "D", 1.9],
      [60, "C-", 2],
      [62, "C-", 2.2],
      [63, "C", 2.3],
      [65, "C", 2.5],
      [66, "C+", 2.6],
      [69, "C+", 2.9],
      [70, "B-", 3],
      [72, "B-", 3.2],
      [73, "B", 3.3],
      [74, "B", 3.4],
      [75, "B+", 3.5],
      [79, "B+", 3.9],
      [80, "A-", 4],
      [84, "A-", 4],
      [85, "A", 4],
      [89, "A", 4],
      [90, "A+", 4],
      [100, "A+", 4],
    ];
    for (const [percentage, letterGrade, gradePoint] of gradeBoundaries) {
      assert.deepEqual(resolveGradeFromPolicy(percentage, policy), {
        letterGrade,
        gradePoint,
        isPassing: true,
      });
    }
    assert.equal(resolveGradeFromPolicy(49.49, policy).letterGrade, "F");
    assert.equal(resolveGradeFromPolicy(49.5, policy).letterGrade, "D");
    assert.equal(resolveGradeFromPolicy(59.49, policy).gradePoint, 1.9);
    assert.equal(resolveGradeFromPolicy(59.5, policy).letterGrade, "C-");
    assert.equal(resolveGradeFromPolicy(60, policy).gradePoint, 2);
    assert.equal(resolveGradeFromPolicy(74, policy).gradePoint, 3.4);
    assert.equal(resolveGradeFromPolicy(80, policy).letterGrade, "A-");
    assert.equal(resolveGradeFromPolicy(90, policy).letterGrade, "A+");
  });

  it("stores the rounded policy percentage when compiling a result", () => {
    const marks = MOCK_MARKS.map((mark) => {
      if (mark.studentId !== "std-qgc-01") return mark;
      const obtainedMarks: Record<string, number> = {
        "asm-qgc-cs101-mid": 10,
        "asm-qgc-cs101-sess": 12.5,
        "asm-qgc-cs101-final": 24.01,
        "asm-qgc-cs101-quiz": 4,
        "asm-qgc-cs101-assignment": 9,
      };
      return { ...mark, obtainedMarks: obtainedMarks[mark.assessmentId] };
    });
    const compiled = compileExaminationResults({
      examination: MOCK_EXAMINATIONS[0],
      policy: MOCK_GRADING_POLICIES[0],
      assessments: MOCK_ASSESSMENTS,
      marks,
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
      students: MOCK_STUDENTS,
      existingResults: MOCK_COMPILED_RESULTS,
      transferCredits: MOCK_TRANSFER_CREDITS,
      policies: MOCK_GRADING_POLICIES,
    });
    const result = compiled.find((entry) => entry.studentId === "std-qgc-01");
    assert.ok(result);
    assert.equal(result.percentage, 60);
    assert.equal(result.letterGrade, "C-");
  });

  it("prevents total assessment weightage from exceeding 100% per offering", () => {
    // off-qgc-cs101-a already has 20% + 25% + 40% + 5% + 10% = 100%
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

  it("provides complete lab and non-lab assessment distributions", () => {
    const labCourse = MOCK_COURSES.find((course) => course.labCredits > 0)!;
    const nonLabCourse = MOCK_COURSES.find((course) => course.labCredits === 0)!;
    const labPresets = getAssessmentPresets(labCourse);
    const nonLabPresets = getAssessmentPresets(nonLabCourse);

    assert.deepEqual(
      labPresets.map(({ componentType, maxMarks, weightagePct }) => [
        componentType,
        maxMarks,
        weightagePct,
      ]),
      [
        ["midterm", 20, 20],
        ["final", 40, 40],
        ["practical", 25, 25],
        ["quiz", 5, 5],
        ["assignment", 10, 10],
      ],
    );
    assert.deepEqual(
      nonLabPresets.map(({ componentType, maxMarks, weightagePct }) => [
        componentType,
        maxMarks,
        weightagePct,
      ]),
      [
        ["midterm", 30, 30],
        ["final", 40, 40],
        ["quiz", 15, 15],
        ["assignment", 15, 15],
      ],
    );

    const bundled = createAssessmentRecords(
      labPresets.map((preset) => ({
        institutionId: "inst-qgc-01",
        examinationId: MOCK_EXAMINATIONS[0].id,
        courseOfferingId: "off-qgc-cs101-a",
        ...preset,
        examDate: "2026-12-20",
      })),
      [],
      MOCK_EXAMINATIONS,
      MOCK_COURSE_OFFERINGS,
    );
    assert.equal(bundled.length, 5);
    assert.equal(
      bundled.reduce((sum, assessment) => sum + assessment.weightagePct, 0),
      100,
    );

    const seedWeightage = new Map<string, number>();
    for (const assessment of MOCK_ASSESSMENTS) {
      const key = `${assessment.examinationId}:${assessment.courseOfferingId}`;
      seedWeightage.set(
        key,
        (seedWeightage.get(key) ?? 0) + assessment.weightagePct,
      );
    }
    assert.ok([...seedWeightage.values()].every((weightage) => weightage === 100));
    for (const mark of MOCK_MARKS) {
      const assessment = MOCK_ASSESSMENTS.find(
        (item) => item.id === mark.assessmentId,
      );
      assert.ok(assessment);
      assert.ok(mark.obtainedMarks <= assessment.maxMarks);
    }
  });

  it("supports editing unlocked examination and assessment setup only", () => {
    const updatedExam = updateExaminationRecord(
      {
        examinationId: MOCK_EXAMINATIONS[0].id,
        institutionId: "inst-qgc-01",
        semesterId: "sem-qgc-1",
        gradingPolicyId: "gp-qgc-uob",
        title: "Updated Semester Examination",
        examType: "consolidated",
        startDate: "2026-12-22",
        endDate: "2027-01-15",
      },
      MOCK_EXAMINATIONS,
      MOCK_SEMESTERS,
      MOCK_GRADING_POLICIES,
      MOCK_ASSESSMENTS,
      MOCK_COMPILED_RESULTS,
    );
    assert.equal(updatedExam.id, MOCK_EXAMINATIONS[0].id);
    assert.equal(updatedExam.title, "Updated Semester Examination");
    assert.throws(() =>
      updateExaminationRecord(
        {
          examinationId: MOCK_EXAMINATIONS[0].id,
          institutionId: "inst-qgc-01",
          semesterId: "sem-qgc-3",
          gradingPolicyId: "gp-qgc-uob",
          title: "Move Semester",
          examType: "consolidated",
          startDate: "2026-12-22",
          endDate: "2027-01-15",
        },
        MOCK_EXAMINATIONS,
        MOCK_SEMESTERS,
        MOCK_GRADING_POLICIES,
        MOCK_ASSESSMENTS,
        MOCK_COMPILED_RESULTS,
      ),
    );

    const editableAssessment = MOCK_ASSESSMENTS.find(
      (assessment) => assessment.id === "asm-qgc-cs101-quiz",
    )!;
    const updatedAssessment = updateAssessmentRecord(
      {
        assessmentId: editableAssessment.id,
        institutionId: editableAssessment.institutionId,
        examinationId: editableAssessment.examinationId,
        courseOfferingId: editableAssessment.courseOfferingId,
        componentType: editableAssessment.componentType,
        title: "Weekly Quizzes",
        maxMarks: editableAssessment.maxMarks,
        weightagePct: editableAssessment.weightagePct,
        passingMarks: editableAssessment.passingMarks,
        examDate: editableAssessment.examDate,
      },
      MOCK_ASSESSMENTS,
      MOCK_EXAMINATIONS,
      MOCK_COURSE_OFFERINGS,
      [],
      [],
    );
    assert.equal(updatedAssessment.id, editableAssessment.id);
    assert.equal(updatedAssessment.title, "Weekly Quizzes");
    assert.throws(() =>
      updateAssessmentRecord(
        {
          assessmentId: editableAssessment.id,
          institutionId: editableAssessment.institutionId,
          examinationId: editableAssessment.examinationId,
          courseOfferingId: editableAssessment.courseOfferingId,
          componentType: editableAssessment.componentType,
          title: "Changed after marking",
          maxMarks: editableAssessment.maxMarks,
          weightagePct: editableAssessment.weightagePct,
          passingMarks: editableAssessment.passingMarks,
          examDate: editableAssessment.examDate,
        },
        MOCK_ASSESSMENTS,
        MOCK_EXAMINATIONS,
        MOCK_COURSE_OFFERINGS,
        MOCK_MARKS,
        MOCK_COMPILED_RESULTS,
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
        newMarks: 38,
        reason: "Controller approved re-checking adding 6 marks.",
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

    assert.equal(corrected.correctionEntry.oldMarks, 32);
    assert.equal(corrected.correctionEntry.newMarks, 38);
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

    // Transfer credits inclusion toggle for std-qgc-02 (URDU-201: 3cr * 4.0 = 12 + transfers: 3*3.7 + 3*3.3 = 21 => 33 / 9 = 3.67)
    const transferIncludedPolicy: GradingPolicy = {
      ...MOCK_GRADING_POLICIES[0],
      includeTransferInCgpa: true,
    };
    const bilalWithTransfers = recalculateAllStudentGpaCgpa(
      MOCK_COMPILED_RESULTS,
      [transferIncludedPolicy],
      MOCK_TRANSFER_CREDITS,
    ).find((r) => r.studentId === "std-qgc-02");
    assert.equal(bilalWithTransfers?.cumulativeCgpa, 3.67);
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

  it("builds official transcript views for ADP, BS, and annual Intermediate", () => {
    const zainab = MOCK_STUDENTS.find((student) => student.id === "std-qgc-01")!;
    const program = MOCK_PROGRAMS.find(
      (item) => item.id === zainab.programId,
    )!;
    const transcript = buildStudentTranscript({
      student: zainab,
      results: MOCK_COMPILED_RESULTS,
      semesters: MOCK_SEMESTERS,
      courses: MOCK_COURSES,
      transferCredits: MOCK_TRANSFER_CREDITS,
      policy: MOCK_GRADING_POLICIES[0],
    });
    const fourYearView = buildOfficialTranscriptView({
      student: zainab,
      program,
      results: MOCK_COMPILED_RESULTS,
      semesters: MOCK_SEMESTERS,
      courses: MOCK_COURSES,
      courseOfferings: MOCK_COURSE_OFFERINGS,
      studySchemes: MOCK_STUDY_SCHEMES,
      policy: MOCK_GRADING_POLICIES[0],
      cumulativeCgpa: transcript.cumulativeCgpa,
    });

    assert.equal(fourYearView.semesters.length, 8);
    assert.equal(fourYearView.semesters[0].courses[0]?.courseCode, "CS-101");
    assert.equal(fourYearView.semesters[1].courses[0]?.obtainedMarks, null);
    assert.equal(fourYearView.semesters[1].courses[0]?.totalMarks, 100);
    assert.equal(fourYearView.semesters[4].courses.length, 0);
    assert.equal(fourYearView.totalMarks, 100);
    assert.equal(fourYearView.percentage, 88);
    assert.equal(fourYearView.overallGrade, "A");

    const adpProgram = MOCK_PROGRAMS.find(
      (item) => item.degreeLevel === "ADP",
    )!;
    const twoYearView = buildOfficialTranscriptView({
      student: { ...zainab, programId: adpProgram.id },
      program: adpProgram,
      results: [],
      semesters: MOCK_SEMESTERS,
      courses: MOCK_COURSES,
      courseOfferings: MOCK_COURSE_OFFERINGS,
      studySchemes: [],
      policy: MOCK_GRADING_POLICIES[0],
      cumulativeCgpa: 0,
    });

    assert.equal(twoYearView.semesters.length, 4);
    assert.equal(twoYearView.remarks, "RESULT PENDING");

    const intermediateProgram = {
      ...adpProgram,
      id: "prog-qgc-intermediate",
      degreeLevel: "INTERMEDIATE" as const,
      totalSemesters: 2,
      durationYears: 2,
      minCreditHours: 0,
    };
    const partOne = {
      ...MOCK_SEMESTERS[0],
      id: "sem-hssc-1",
      programId: intermediateProgram.id,
      semesterNumber: 1,
      title: "Part I",
    };
    const partTwo = {
      ...partOne,
      id: "sem-hssc-2",
      semesterNumber: 2,
      title: "Part II",
    };
    const intermediateResults = [
      {
        ...MOCK_COMPILED_RESULTS[0],
        id: "res-hssc-part-1",
        semesterId: partOne.id,
        studentId: zainab.id,
        totalMaxMarks: 550,
        totalObtainedMarks: 420,
        isPass: true,
      },
      {
        ...MOCK_COMPILED_RESULTS[0],
        id: "res-hssc-part-2",
        semesterId: partTwo.id,
        studentId: zainab.id,
        totalMaxMarks: 550,
        totalObtainedMarks: 430,
        isPass: true,
      },
    ];
    const intermediateView = buildOfficialTranscriptView({
      student: { ...zainab, programId: intermediateProgram.id },
      program: intermediateProgram,
      results: intermediateResults,
      semesters: [partOne, partTwo],
      courses: MOCK_COURSES,
      courseOfferings: MOCK_COURSE_OFFERINGS,
      studySchemes: [],
      policy: undefined,
      cumulativeCgpa: 0,
    });

    assert.deepEqual(
      intermediateView.semesters.map((term) => term.semesterNumber),
      [1, 2],
    );
    assert.equal(intermediateView.totalMarks, 1100);
    assert.equal(intermediateView.obtainedMarks, 850);
    assert.equal(intermediateView.percentage, 77);
    assert.equal(intermediateView.remarks, "PASS");

    const failingIntermediateView = buildOfficialTranscriptView({
      student: { ...zainab, programId: intermediateProgram.id },
      program: intermediateProgram,
      results: [
        intermediateResults[0],
        { ...intermediateResults[1], isPass: false },
      ],
      semesters: [partOne, partTwo],
      courses: MOCK_COURSES,
      courseOfferings: MOCK_COURSE_OFFERINGS,
      studySchemes: [],
      policy: undefined,
      cumulativeCgpa: 0,
    });
    assert.equal(failingIntermediateView.remarks, "FAIL");
  });

  it("uses the latest semester CGPA when building a transcript", () => {
    const bilal = MOCK_STUDENTS.find((student) => student.id === "std-qgc-02")!;
    const latestResult = MOCK_COMPILED_RESULTS.find(
      (result) => result.studentId === bilal.id,
    )!;
    const earlierResult = {
      ...latestResult,
      id: "res-earlier-semester",
      semesterId: "sem-qgc-1",
      cumulativeCgpa: 2.75,
      updatedAt: "2026-10-01T10:00:00Z",
    };
    const transcript = buildStudentTranscript({
      student: bilal,
      results: [earlierResult, latestResult],
      semesters: MOCK_SEMESTERS,
      courses: MOCK_COURSES,
      transferCredits: MOCK_TRANSFER_CREDITS,
      policy: MOCK_GRADING_POLICIES[0],
    });

    assert.equal(transcript.cumulativeCgpa, latestResult.cumulativeCgpa);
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
