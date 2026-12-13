import type { Course, CourseOffering } from "@/features/academics/types";
import type {
  DegreeProgram,
  Semester,
} from "@/features/college-structure/types";
import type { StudySchemeEntry } from "@/features/academics/types";
import type { StudentRecord, TransferCreditRecord } from "@/features/students/types";
import type {
  CreateAssessmentInput,
  CreateExaminationInput,
  ResultCorrectionInput,
  UpdateAssessmentInput,
  UpdateExaminationInput,
  UpdateGradingPolicyInput,
  UpsertMarkEntryInput,
} from "./schemas";
import type {
  Assessment,
  AssessmentComponentType,
  CompiledResult,
  ExamStatus,
  Examination,
  GazetteCourseCell,
  GazetteStudentRow,
  GradingPolicy,
  MarkEntry,
  MarksVerificationStatus,
  ResultCorrectionEntry,
  ResultStatus,
  TranscriptSemesterBlock,
} from "./types";

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundPercentage(value: number, policy: GradingPolicy): number {
  const boundedPercentage = round2(Math.max(0, Math.min(100, value)));
  return policy.percentageRounding === "nearest_integer"
    ? Math.floor(boundedPercentage + 0.5)
    : boundedPercentage;
}

export function resolveGradeFromPolicy(
  percentage: number,
  policy: GradingPolicy,
): { letterGrade: string; gradePoint: number; isPassing: boolean } {
  const pct = roundPercentage(percentage, policy);
  if (pct < policy.passingPercentage) {
    return { letterGrade: "F", gradePoint: 0, isPassing: false };
  }

  const sortedRules = [...policy.scaleRules].sort(
    (a, b) => b.minPercentage - a.minPercentage,
  );
  const matched =
    sortedRules.find(
      (rule) => pct >= rule.minPercentage && pct <= rule.maxPercentage,
    );

  if (!matched) {
    return { letterGrade: "F", gradePoint: 0, isPassing: false };
  }

  return {
    letterGrade: matched.letterGrade,
    gradePoint: round2(
      matched.gradePoint +
        (pct - matched.minPercentage) * (matched.gradePointIncrement ?? 0),
    ),
    isPassing: matched.isPassing,
  };
}

export function updateGradingPolicyRecord(
  policy: GradingPolicy,
  input: UpdateGradingPolicyInput,
): GradingPolicy {
  return {
    ...policy,
    name: input.name.trim(),
    passingPercentage: input.passingPercentage,
    repeatCourseRule: input.repeatCourseRule,
    includeTransferInCgpa: input.includeTransferInCgpa,
    requireSeparateMidFinalPass: input.requireSeparateMidFinalPass,
  };
}

export function createExaminationRecord(
  input: CreateExaminationInput,
  semesters: Semester[],
  policies: GradingPolicy[],
  actorName: string,
): Examination {
  const validSemester = semesters.some(
    (s) => s.id === input.semesterId && s.institutionId === input.institutionId,
  );
  const validPolicy = policies.some(
    (p) =>
      p.id === input.gradingPolicyId && p.institutionId === input.institutionId,
  );
  if (!validSemester || !validPolicy) {
    throw new Error(
      "Semester and grading policy must belong to the selected college.",
    );
  }

  return {
    id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    semesterId: input.semesterId,
    gradingPolicyId: input.gradingPolicyId,
    title: input.title.trim(),
    examType: input.examType,
    startDate: input.startDate,
    endDate: input.endDate,
    status: "scheduled",
    createdByName: actorName,
    approvedByName: null,
    createdAt: new Date().toISOString(),
  };
}

export function updateExaminationRecord(
  input: UpdateExaminationInput,
  examinations: Examination[],
  semesters: Semester[],
  policies: GradingPolicy[],
  assessments: Assessment[],
  results: CompiledResult[],
): Examination {
  const existing = examinations.find(
    (exam) =>
      exam.id === input.examinationId &&
      exam.institutionId === input.institutionId,
  );
  if (!existing) {
    throw new Error("Examination not found in this college.");
  }
  if (["verified", "published", "locked"].includes(existing.status)) {
    throw new Error("Verified, published, or locked examinations cannot be edited.");
  }
  const hasExamRecords =
    assessments.some((assessment) => assessment.examinationId === existing.id) ||
    results.some((result) => result.examinationId === existing.id);
  if (
    hasExamRecords &&
    (input.semesterId !== existing.semesterId ||
      input.gradingPolicyId !== existing.gradingPolicyId)
  ) {
    throw new Error(
      "Semester and grading policy cannot change after assessments are added.",
    );
  }

  const validSemester = semesters.some(
    (semester) =>
      semester.id === input.semesterId &&
      semester.institutionId === input.institutionId,
  );
  const validPolicy = policies.some(
    (policy) =>
      policy.id === input.gradingPolicyId &&
      policy.institutionId === input.institutionId,
  );
  if (!validSemester || !validPolicy) {
    throw new Error(
      "Semester and grading policy must belong to the selected college.",
    );
  }

  return {
    ...existing,
    semesterId: input.semesterId,
    gradingPolicyId: input.gradingPolicyId,
    title: input.title.trim(),
    examType: input.examType,
    startDate: input.startDate,
    endDate: input.endDate,
  };
}

export function transitionExaminationStatusRecord(
  exam: Examination,
  nextStatus: ExamStatus,
  actorName: string,
): Examination {
  if (exam.status === "locked" && nextStatus !== "locked") {
    throw new Error("Locked examinations cannot be unlocked.");
  }
  return {
    ...exam,
    status: nextStatus,
    approvedByName:
      nextStatus === "verified" ||
      nextStatus === "published" ||
      nextStatus === "locked"
        ? actorName
        : exam.approvedByName,
  };
}

export function createAssessmentRecord(
  input: CreateAssessmentInput,
  existing: Assessment[],
  examinations: Examination[],
  offerings: CourseOffering[],
): Assessment {
  const exam = examinations.find(
    (e) => e.id === input.examinationId && e.institutionId === input.institutionId,
  );
  const offering = offerings.find(
    (o) =>
      o.id === input.courseOfferingId &&
      o.institutionId === input.institutionId,
  );
  if (!exam || !offering) {
    throw new Error(
      "Examination and course offering must belong to the same college.",
    );
  }
  if (exam.semesterId !== offering.semesterId) {
    throw new Error("The course offering must belong to the examination semester.");
  }
  if (["verified", "published", "locked"].includes(exam.status)) {
    throw new Error(
      "Cannot add assessments to a verified, published, or locked examination.",
    );
  }

  const currentWeightage = existing
    .filter(
      (a) =>
        a.examinationId === input.examinationId &&
        a.courseOfferingId === input.courseOfferingId,
    )
    .reduce((sum, a) => sum + a.weightagePct, 0);

  if (currentWeightage + input.weightagePct > 100) {
    throw new Error(
      `Total weightage cannot exceed 100% (currently ${currentWeightage}% allocated).`,
    );
  }

  return {
    id: `asm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    examinationId: input.examinationId,
    courseOfferingId: input.courseOfferingId,
    componentType: input.componentType,
    title: input.title.trim(),
    maxMarks: input.maxMarks,
    weightagePct: input.weightagePct,
    passingMarks: input.passingMarks,
    examDate: input.examDate,
  };
}

export function createAssessmentRecords(
  inputs: CreateAssessmentInput[],
  existing: Assessment[],
  examinations: Examination[],
  offerings: CourseOffering[],
): Assessment[] {
  if (inputs.length === 0) {
    throw new Error("No assessment components were selected.");
  }
  const created: Assessment[] = [];
  for (const input of inputs) {
    created.push(
      createAssessmentRecord(
        input,
        [...existing, ...created],
        examinations,
        offerings,
      ),
    );
  }
  return created;
}

export function updateAssessmentRecord(
  input: UpdateAssessmentInput,
  existing: Assessment[],
  examinations: Examination[],
  offerings: CourseOffering[],
  marks: MarkEntry[],
  results: CompiledResult[],
): Assessment {
  const current = existing.find(
    (assessment) =>
      assessment.id === input.assessmentId &&
      assessment.institutionId === input.institutionId,
  );
  if (!current) {
    throw new Error("Assessment not found in this college.");
  }
  if (marks.some((mark) => mark.assessmentId === current.id)) {
    throw new Error("Assessments with entered marks cannot be edited.");
  }
  if (
    results.some((result) => result.examinationId === current.examinationId)
  ) {
    throw new Error("Assessments linked to compiled results cannot be edited.");
  }

  const updated = createAssessmentRecord(
    input,
    existing.filter((assessment) => assessment.id !== current.id),
    examinations,
    offerings,
  );
  return { ...updated, id: current.id };
}

export function getAssessmentPresets(
  course: Pick<Course, "labCredits">,
): Array<{
  componentType: AssessmentComponentType;
  title: string;
  maxMarks: number;
  weightagePct: number;
  passingMarks: number;
}> {
  const distribution: Array<{
    componentType: AssessmentComponentType;
    title: string;
    marks: number;
  }> =
    course.labCredits > 0
      ? [
          { componentType: "midterm", title: "Midterm", marks: 20 },
          { componentType: "final", title: "Final", marks: 40 },
          { componentType: "practical", title: "Lab Practical", marks: 25 },
          { componentType: "quiz", title: "Quizzes", marks: 5 },
          { componentType: "assignment", title: "Assignments", marks: 10 },
        ]
      : [
          { componentType: "midterm", title: "Midterm", marks: 30 },
          { componentType: "final", title: "Final", marks: 40 },
          { componentType: "quiz", title: "Quizzes", marks: 15 },
          { componentType: "assignment", title: "Assignments", marks: 15 },
        ];

  return distribution.map(({ componentType, title, marks }) => ({
    componentType,
    title,
    maxMarks: marks,
    weightagePct: marks,
    passingMarks: Math.ceil(marks / 2),
  }));
}

export function upsertMarkEntryRecord(
  input: UpsertMarkEntryInput,
  existing: MarkEntry[],
  assessments: Assessment[],
  students: StudentRecord[],
  actorName: string,
): MarkEntry {
  const assessment = assessments.find(
    (a) => a.id === input.assessmentId && a.institutionId === input.institutionId,
  );
  const student = students.find(
    (s) => s.id === input.studentId && s.institutionId === input.institutionId,
  );
  if (!assessment || !student) {
    throw new Error("Assessment and student must belong to the same college.");
  }

  const normalizedMarks = input.isAbsent ? 0 : input.obtainedMarks;
  if (normalizedMarks > assessment.maxMarks) {
    throw new Error(
      `Obtained marks (${normalizedMarks}) cannot exceed max marks (${assessment.maxMarks}).`,
    );
  }

  const match = existing.find(
    (m) =>
      m.institutionId === input.institutionId &&
      m.assessmentId === input.assessmentId &&
      m.studentId === input.studentId,
  );

  if (
    match &&
    (match.verificationStatus === "verified" ||
      match.verificationStatus === "locked")
  ) {
    throw new Error(
      `Marks are ${match.verificationStatus}. Use the Result Correction workflow with reason & approval.`,
    );
  }

  const now = new Date().toISOString();
  if (match) {
    return {
      ...match,
      obtainedMarks: normalizedMarks,
      isAbsent: input.isAbsent,
      isExempted: input.isExempted,
      enteredByName: actorName,
      updatedAt: now,
    };
  }

  return {
    id: `mrk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    assessmentId: input.assessmentId,
    courseOfferingId: input.courseOfferingId,
    studentId: input.studentId,
    obtainedMarks: normalizedMarks,
    isAbsent: input.isAbsent,
    isExempted: input.isExempted,
    verificationStatus: "draft",
    enteredByName: actorName,
    verifiedByName: null,
    verifiedAt: null,
    updatedAt: now,
  };
}

export function transitionMarkVerificationRecord(
  mark: MarkEntry,
  nextStatus: MarksVerificationStatus,
  actorName: string,
): MarkEntry {
  if (mark.verificationStatus === "locked" && nextStatus !== "locked") {
    throw new Error("Locked marks cannot be reverted without correction approval.");
  }
  const now = new Date().toISOString();
  return {
    ...mark,
    verificationStatus: nextStatus,
    verifiedByName:
      nextStatus === "verified" || nextStatus === "locked"
        ? actorName
        : mark.verifiedByName,
    verifiedAt:
      nextStatus === "verified" || nextStatus === "locked"
        ? now
        : mark.verifiedAt,
    updatedAt: now,
  };
}

export function recalculateAllStudentGpaCgpa(
  results: CompiledResult[],
  policies: GradingPolicy[],
  transferCredits: TransferCreditRecord[],
): CompiledResult[] {
  const resultsByStudent = new Map<string, CompiledResult[]>();
  for (const res of results) {
    const list = resultsByStudent.get(res.studentId) ?? [];
    list.push(res);
    resultsByStudent.set(res.studentId, list);
  }

  const sgpaLookup = new Map<string, number>();
  const cgpaLookup = new Map<string, number>();

  for (const [studentId, studentResults] of resultsByStudent.entries()) {
    const instId = studentResults[0]?.institutionId;
    const policy =
      policies.find((p) => p.institutionId === instId && p.isActive) ??
      policies[0];

    // 1. Semester GPA per semesterId
    const bySemester = new Map<string, CompiledResult[]>();
    for (const r of studentResults) {
      const semList = bySemester.get(r.semesterId) ?? [];
      semList.push(r);
      bySemester.set(r.semesterId, semList);
    }
    for (const [semesterId, semResults] of bySemester.entries()) {
      const totalCr = semResults.reduce((s, r) => s + r.creditHours, 0);
      const totalQp = semResults.reduce((s, r) => s + r.qualityPoints, 0);
      sgpaLookup.set(
        `${studentId}:${semesterId}`,
        totalCr > 0 ? round2(totalQp / totalCr) : 0,
      );
    }

    // 2. Cumulative CGPA honoring repeatCourseRule and includeTransferInCgpa
    const byCourse = new Map<string, CompiledResult[]>();
    for (const r of studentResults) {
      const arr = byCourse.get(r.courseId) ?? [];
      arr.push(r);
      byCourse.set(r.courseId, arr);
    }

    let cgpaQualityPoints = 0;
    let cgpaCredits = 0;
    const repeatRule = policy?.repeatCourseRule ?? "latest_attempt";

    for (const attempts of byCourse.values()) {
      const sorted = [...attempts].sort((a, b) =>
        a.updatedAt.localeCompare(b.updatedAt),
      );

      if (repeatRule === "latest_attempt") {
        const latest = sorted[sorted.length - 1];
        cgpaQualityPoints += latest.qualityPoints;
        cgpaCredits += latest.creditHours;
      } else if (repeatRule === "highest_grade") {
        const best = sorted.reduce((top, cur) =>
          cur.gradePoint > top.gradePoint ? cur : top,
        );
        cgpaQualityPoints += best.qualityPoints;
        cgpaCredits += best.creditHours;
      } else {
        // average_attempts
        for (const attempt of sorted) {
          cgpaQualityPoints += attempt.qualityPoints;
          cgpaCredits += attempt.creditHours;
        }
      }
    }

    if (policy?.includeTransferInCgpa) {
      const studentTransfers = transferCredits.filter(
        (tc) => tc.studentId === studentId && tc.institutionId === instId,
      );
      for (const tc of studentTransfers) {
        cgpaQualityPoints += tc.creditHours * tc.gradePoints;
        cgpaCredits += tc.creditHours;
      }
    }

    cgpaLookup.set(
      studentId,
      cgpaCredits > 0 ? round2(cgpaQualityPoints / cgpaCredits) : 0,
    );
  }

  return results.map((r) => ({
    ...r,
    semesterGpa: sgpaLookup.get(`${r.studentId}:${r.semesterId}`) ?? r.semesterGpa,
    cumulativeCgpa: cgpaLookup.get(r.studentId) ?? r.cumulativeCgpa,
  }));
}

export function compileExaminationResults(params: {
  examination: Examination;
  policy: GradingPolicy;
  assessments: Assessment[];
  marks: MarkEntry[];
  offerings: CourseOffering[];
  courses: Course[];
  students: StudentRecord[];
  existingResults: CompiledResult[];
  transferCredits: TransferCreditRecord[];
  policies: GradingPolicy[];
}): CompiledResult[] {
  const {
    examination,
    policy,
    assessments,
    marks,
    offerings,
    courses,
    students,
    existingResults,
    transferCredits,
    policies,
  } = params;

  const examAssessments = assessments.filter(
    (a) =>
      a.examinationId === examination.id &&
      a.institutionId === examination.institutionId,
  );
  if (examAssessments.length === 0) {
    throw new Error(
      "No assessments configured for this examination. Add at least one assessment first.",
    );
  }

  const offeringIds = Array.from(
    new Set(examAssessments.map((a) => a.courseOfferingId)),
  );
  const nextResults = [...existingResults];
  const now = new Date().toISOString();

  for (const offeringId of offeringIds) {
    const offering = offerings.find((o) => o.id === offeringId);
    const course = courses.find((c) => c.id === offering?.courseId);
    if (!offering || !course) continue;

    const offeringAssessments = examAssessments.filter(
      (a) => a.courseOfferingId === offeringId,
    );
    const offeringMarks = marks.filter(
      (m) =>
        m.institutionId === examination.institutionId &&
        m.courseOfferingId === offeringId &&
        offeringAssessments.some((a) => a.id === m.assessmentId),
    );

    const studentIds = Array.from(
      new Set(offeringMarks.map((m) => m.studentId)),
    );

    for (const studentId of studentIds) {
      const student = students.find((s) => s.id === studentId);
      if (!student || student.institutionId !== examination.institutionId) {
        continue;
      }

      let totalMax = 0;
      let totalObtained = 0;
      let totalWeightage = 0;
      let weightedContribution = 0;
      let failedMandatoryComponent = false;

      for (const asm of offeringAssessments) {
        const mark = offeringMarks.find(
          (m) => m.assessmentId === asm.id && m.studentId === studentId,
        );
        if (!mark || mark.isExempted) continue;

        const score = mark.isAbsent ? 0 : mark.obtainedMarks;
        totalMax += asm.maxMarks;
        totalObtained += score;
        totalWeightage += asm.weightagePct;
        weightedContribution += (score / asm.maxMarks) * asm.weightagePct;

        if (
          policy.requireSeparateMidFinalPass &&
          (asm.componentType === "midterm" || asm.componentType === "final") &&
          score < asm.passingMarks
        ) {
          failedMandatoryComponent = true;
        }
      }

      if (totalMax <= 0 || totalWeightage <= 0) continue;

      const percentage = roundPercentage(
        (weightedContribution / totalWeightage) * 100,
        policy,
      );
      const resolved = failedMandatoryComponent
        ? { letterGrade: "F", gradePoint: 0, isPassing: false }
        : resolveGradeFromPolicy(percentage, policy);

      const qualityPoints = round2(resolved.gradePoint * course.creditHours);
      const hasEarlierAttempt = existingResults.some(
        (r) =>
          r.studentId === studentId &&
          r.courseId === course.id &&
          r.examinationId !== examination.id,
      );

      const existingIdx = nextResults.findIndex(
        (r) =>
          r.institutionId === examination.institutionId &&
          r.examinationId === examination.id &&
          r.courseOfferingId === offeringId &&
          r.studentId === studentId,
      );

      const compiledEntry: CompiledResult = {
        id:
          existingIdx >= 0
            ? nextResults[existingIdx].id
            : `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        institutionId: examination.institutionId,
        examinationId: examination.id,
        semesterId: examination.semesterId,
        courseOfferingId: offeringId,
        courseId: course.id,
        studentId,
        totalMaxMarks: round2(totalMax),
        totalObtainedMarks: round2(totalObtained),
        percentage,
        letterGrade: resolved.letterGrade,
        gradePoint: resolved.gradePoint,
        creditHours: course.creditHours,
        qualityPoints,
        semesterGpa: 0,
        cumulativeCgpa: 0,
        isRepeat: hasEarlierAttempt,
        isPass: resolved.isPassing,
        status:
          existingIdx >= 0 && nextResults[existingIdx].status === "locked"
            ? "locked"
            : "compiled",
        publishedAt:
          existingIdx >= 0 ? nextResults[existingIdx].publishedAt : null,
        approvedByName:
          existingIdx >= 0 ? nextResults[existingIdx].approvedByName : null,
        updatedAt: now,
      };

      if (existingIdx >= 0) {
        nextResults[existingIdx] = compiledEntry;
      } else {
        nextResults.unshift(compiledEntry);
      }
    }
  }

  return recalculateAllStudentGpaCgpa(nextResults, policies, transferCredits);
}

export function transitionResultStatusForExam(
  results: CompiledResult[],
  examinationId: string,
  nextStatus: ResultStatus,
  actorName: string,
): CompiledResult[] {
  const now = new Date().toISOString();
  return results.map((r) => {
    if (r.examinationId !== examinationId) return r;
    if (r.status === "locked" && nextStatus !== "locked") {
      throw new Error("Locked results cannot be reverted.");
    }
    return {
      ...r,
      status: nextStatus,
      publishedAt: nextStatus === "published" ? now : r.publishedAt,
      approvedByName:
        nextStatus === "verified" ||
        nextStatus === "published" ||
        nextStatus === "locked"
          ? actorName
          : r.approvedByName,
      updatedAt: now,
    };
  });
}

export function applyResultCorrectionRecord(params: {
  input: ResultCorrectionInput;
  marks: MarkEntry[];
  assessments: Assessment[];
  offerings: CourseOffering[];
  courses: Course[];
  examinations: Examination[];
  policies: GradingPolicy[];
  students: StudentRecord[];
  results: CompiledResult[];
  transferCredits: TransferCreditRecord[];
  actorName: string;
}): {
  updatedMarks: MarkEntry[];
  updatedResults: CompiledResult[];
  correctionEntry: ResultCorrectionEntry;
} {
  const {
    input,
    marks,
    assessments,
    offerings,
    courses,
    examinations,
    policies,
    students,
    results,
    transferCredits,
    actorName,
  } = params;

  const mark = marks.find(
    (m) => m.id === input.markId && m.institutionId === input.institutionId,
  );
  if (!mark) {
    throw new Error("Mark record not found in this college.");
  }

  const assessment = assessments.find((a) => a.id === mark.assessmentId);
  if (!assessment) {
    throw new Error("Assessment metadata missing for this mark.");
  }
  if (input.newMarks > assessment.maxMarks) {
    throw new Error(
      `Corrected marks (${input.newMarks}) cannot exceed max marks (${assessment.maxMarks}).`,
    );
  }

  const offering = offerings.find((o) => o.id === mark.courseOfferingId);
  const course = courses.find((c) => c.id === offering?.courseId);
  const exam = examinations.find((e) => e.id === assessment.examinationId);
  const policy =
    policies.find((p) => p.id === exam?.gradingPolicyId) ??
    policies.find((p) => p.institutionId === input.institutionId);

  const prevResult = results.find(
    (r) =>
      r.examinationId === assessment.examinationId &&
      r.courseOfferingId === mark.courseOfferingId &&
      r.studentId === mark.studentId,
  );

  const now = new Date().toISOString();
  const updatedMarks = marks.map((m) =>
    m.id === mark.id
      ? {
          ...m,
          obtainedMarks: input.newMarks,
          isAbsent: false,
          verifiedByName: actorName,
          verifiedAt: now,
          updatedAt: now,
        }
      : m,
  );

  let updatedResults = results;
  let newGrade = prevResult?.letterGrade ?? "N/A";
  let affectedResultId = prevResult?.id ?? null;

  if (exam && policy) {
    updatedResults = compileExaminationResults({
      examination: exam,
      policy,
      assessments,
      marks: updatedMarks,
      offerings,
      courses,
      students,
      existingResults: results,
      transferCredits,
      policies,
    });
    const recomputed = updatedResults.find(
      (r) =>
        r.examinationId === exam.id &&
        r.courseOfferingId === mark.courseOfferingId &&
        r.studentId === mark.studentId,
    );
    if (recomputed) {
      newGrade = recomputed.letterGrade;
      affectedResultId = recomputed.id;
    }
  }

  const correctionEntry: ResultCorrectionEntry = {
    id: `rcorr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    institutionId: input.institutionId,
    markId: mark.id,
    resultId: affectedResultId,
    studentId: mark.studentId,
    courseCode: course?.courseCode ?? "COURSE",
    assessmentTitle: assessment.title,
    oldMarks: mark.obtainedMarks,
    newMarks: input.newMarks,
    oldGrade: prevResult?.letterGrade ?? "N/A",
    newGrade,
    reason: input.reason.trim(),
    requestedByName: mark.enteredByName,
    approvedByName: actorName,
    createdAt: now,
  };

  return {
    updatedMarks,
    updatedResults,
    correctionEntry,
  };
}

export function buildSemesterGazette(params: {
  institutionId: string;
  semesterId: string;
  results: CompiledResult[];
  students: StudentRecord[];
  courses: Course[];
}): GazetteStudentRow[] {
  const { institutionId, semesterId, results, students, courses } = params;
  const semResults = results.filter(
    (r) => r.institutionId === institutionId && r.semesterId === semesterId,
  );
  const studentIds = Array.from(new Set(semResults.map((r) => r.studentId)));

  const rows: GazetteStudentRow[] = [];
  for (const sid of studentIds) {
    const student = students.find((s) => s.id === sid);
    if (!student) continue;

    const studentSemResults = semResults.filter((r) => r.studentId === sid);
    const cells: GazetteCourseCell[] = studentSemResults.map((r) => {
      const course = courses.find((c) => c.id === r.courseId);
      return {
        courseCode: course?.courseCode ?? r.courseId,
        courseTitle: course?.title ?? "Course",
        creditHours: r.creditHours,
        obtainedMarks: r.totalObtainedMarks,
        maxMarks: r.totalMaxMarks,
        percentage: r.percentage,
        letterGrade: r.letterGrade,
        gradePoint: r.gradePoint,
        isPass: r.isPass,
      };
    });

    const totalCredits = studentSemResults.reduce(
      (sum, r) => sum + r.creditHours,
      0,
    );
    const failedCourses = studentSemResults.filter((r) => !r.isPass).length;
    const latest = studentSemResults[0];

    rows.push({
      studentId: sid,
      rollNumber: student.rollNumber,
      registrationNumber: student.registrationNumber,
      fullName: student.fullName,
      fatherName: student.fatherName,
      courses: cells,
      totalCredits,
      semesterGpa: latest?.semesterGpa ?? 0,
      cumulativeCgpa: latest?.cumulativeCgpa ?? 0,
      failedCourses,
      standing: failedCourses === 0 ? "Pass" : "Probation / Reappear",
    });
  }

  return rows.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export function buildStudentTranscript(params: {
  student: StudentRecord;
  results: CompiledResult[];
  semesters: Semester[];
  courses: Course[];
  transferCredits: TransferCreditRecord[];
  policy: GradingPolicy | undefined;
}): {
  semesterBlocks: TranscriptSemesterBlock[];
  transferCredits: TransferCreditRecord[];
  earnedInstitutionalCredits: number;
  transferredCredits: number;
  totalCompletedCredits: number;
  cumulativeCgpa: number;
} {
  const {
    student,
    results,
    semesters,
    courses,
    transferCredits,
    policy,
  } = params;

  const studentResults = results.filter(
    (r) =>
      r.institutionId === student.institutionId && r.studentId === student.id,
  );
  const studentTransfers = transferCredits.filter(
    (tc) =>
      tc.institutionId === student.institutionId && tc.studentId === student.id,
  );

  const semIds = Array.from(new Set(studentResults.map((r) => r.semesterId)));
  const semesterBlocks: TranscriptSemesterBlock[] = semIds
    .map((semId) => {
      const sem = semesters.find((s) => s.id === semId);
      const semRows = studentResults.filter((r) => r.semesterId === semId);
      const semCredits = semRows.reduce((s, r) => s + r.creditHours, 0);
      const semQp = semRows.reduce((s, r) => s + r.qualityPoints, 0);
      return {
        semesterId: semId,
        semesterTitle: sem?.title ?? "Semester",
        semesterNumber: sem?.semesterNumber ?? 1,
        courses: semRows.map((r) => {
          const crs = courses.find((c) => c.id === r.courseId);
          return {
            courseCode: crs?.courseCode ?? r.courseId,
            courseTitle: crs?.title ?? "Course",
            creditHours: r.creditHours,
            totalObtainedMarks: r.totalObtainedMarks,
            totalMaxMarks: r.totalMaxMarks,
            percentage: r.percentage,
            letterGrade: r.letterGrade,
            gradePoint: r.gradePoint,
            qualityPoints: r.qualityPoints,
            isRepeat: r.isRepeat,
            isPass: r.isPass,
          };
        }),
        semesterCredits: semCredits,
        semesterQualityPoints: round2(semQp),
        semesterGpa: semCredits > 0 ? round2(semQp / semCredits) : 0,
      };
    })
    .sort((a, b) => a.semesterNumber - b.semesterNumber);

  const earnedInstitutionalCredits = studentResults
    .filter((r) => r.isPass)
    .reduce((s, r) => s + r.creditHours, 0);

  const transferredCredits = studentTransfers.reduce(
    (s, tc) => s + tc.creditHours,
    0,
  );

  const latestResult = [...studentResults].sort((a, b) => {
    const semesterA = semesters.find((semester) => semester.id === a.semesterId);
    const semesterB = semesters.find((semester) => semester.id === b.semesterId);
    const dateOrder = (semesterA?.endDate ?? "").localeCompare(
      semesterB?.endDate ?? "",
    );
    return (
      dateOrder ||
      (semesterA?.semesterNumber ?? 0) -
        (semesterB?.semesterNumber ?? 0) ||
      a.updatedAt.localeCompare(b.updatedAt)
    );
  })[studentResults.length - 1];

  const fallbackCgpa = (() => {
    if (studentResults.length > 0) {
      return latestResult?.cumulativeCgpa ?? 0;
    }
    if (policy?.includeTransferInCgpa && transferredCredits > 0) {
      const qp = studentTransfers.reduce(
        (s, tc) => s + tc.creditHours * tc.gradePoints,
        0,
      );
      return round2(qp / transferredCredits);
    }
    return 0;
  })();

  return {
    semesterBlocks,
    transferCredits: studentTransfers,
    earnedInstitutionalCredits,
    transferredCredits,
    totalCompletedCredits: earnedInstitutionalCredits + transferredCredits,
    cumulativeCgpa: fallbackCgpa,
  };
}

export interface OfficialTranscriptCourseRow {
  id: string;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  totalMarks: number;
  obtainedMarks: number | null;
  letterGrade: string | null;
  gradePoint: number | null;
  isRepeat: boolean;
}

export interface OfficialTranscriptSemester {
  semesterNumber: number;
  gpa: number;
  courses: OfficialTranscriptCourseRow[];
}

export interface OfficialTranscriptView {
  semesters: OfficialTranscriptSemester[];
  totalMarks: number;
  obtainedMarks: number;
  percentage: number | null;
  overallGrade: string | null;
  cumulativeCgpa: number;
  failedCourses: string[];
  remarks: "PASS" | "FAIL" | "RESULT PENDING";
}

export function buildOfficialTranscriptView(params: {
  student: StudentRecord;
  program: DegreeProgram;
  results: CompiledResult[];
  semesters: Semester[];
  courses: Course[];
  courseOfferings: CourseOffering[];
  studySchemes: StudySchemeEntry[];
  policy: GradingPolicy | undefined;
  cumulativeCgpa: number;
}): OfficialTranscriptView {
  const {
    student,
    program,
    results,
    semesters,
    courses,
    courseOfferings,
    studySchemes,
    policy,
    cumulativeCgpa,
  } = params;
  const studentResults = results.filter(
    (result) =>
      result.institutionId === student.institutionId &&
      result.studentId === student.id,
  );
  const studentSemesters = semesters.filter(
    (semester) =>
      semester.institutionId === student.institutionId &&
      semester.academicSessionId === student.academicSessionId &&
      (semester.programId === program.id || semester.programId === null),
  );
  const studentSchemes = studySchemes.filter(
    (entry) =>
      entry.institutionId === student.institutionId &&
      entry.programId === program.id &&
      entry.academicSessionId === student.academicSessionId,
  );
  const semesterCount = Math.max(
    program.totalSemesters,
    ...studentSchemes.map((entry) => entry.semesterNumber),
    ...studentResults.map(
      (result) =>
        studentSemesters.find(
          (semester) => semester.id === result.semesterId,
        )?.semesterNumber ?? 0,
    ),
  );

  const transcriptSemesters = Array.from(
    { length: semesterCount },
    (_, index) => {
      const semesterNumber = index + 1;
      const semester = studentSemesters.find(
        (item) => item.semesterNumber === semesterNumber,
      );
      const semesterResults = studentResults.filter(
        (result) => result.semesterId === semester?.id,
      );
      const schemeCourses = studentSchemes
        .filter((entry) => entry.semesterNumber === semesterNumber)
        .map((entry) => courses.find((course) => course.id === entry.courseId))
        .filter((course): course is Course => Boolean(course));
      const matchedResultIds = new Set<string>();
      const courseRows: OfficialTranscriptCourseRow[] = schemeCourses.map(
        (course) => {
          const result = semesterResults.find(
            (item) => item.courseId === course.id,
          );
          if (result) matchedResultIds.add(result.id);
          const offering = semester
            ? courseOfferings.find(
                (item) =>
                  item.semesterId === semester.id &&
                  item.courseId === course.id,
              )
            : undefined;
          return {
            id: result?.id ?? `${semesterNumber}-${course.id}`,
            courseCode: course.courseCode,
            courseTitle: course.title,
            creditHours: course.creditHours,
            totalMarks: result?.totalMaxMarks ?? offering?.maxMarks ?? 100,
            obtainedMarks: result?.totalObtainedMarks ?? null,
            letterGrade: result?.letterGrade ?? null,
            gradePoint: result?.gradePoint ?? null,
            isRepeat: result?.isRepeat ?? false,
          };
        },
      );

      for (const result of semesterResults) {
        if (matchedResultIds.has(result.id)) continue;
        const course = courses.find((item) => item.id === result.courseId);
        courseRows.push({
          id: result.id,
          courseCode: course?.courseCode ?? result.courseId,
          courseTitle: course?.title ?? "Course",
          creditHours: result.creditHours,
          totalMarks: result.totalMaxMarks,
          obtainedMarks: result.totalObtainedMarks,
          letterGrade: result.letterGrade,
          gradePoint: result.gradePoint,
          isRepeat: result.isRepeat,
        });
      }

      const totalCredits = semesterResults.reduce(
        (sum, result) => sum + result.creditHours,
        0,
      );
      const totalQualityPoints = semesterResults.reduce(
        (sum, result) => sum + result.qualityPoints,
        0,
      );

      return {
        semesterNumber,
        gpa:
          semesterResults[0]?.semesterGpa ??
          (totalCredits > 0 ? round2(totalQualityPoints / totalCredits) : 0),
        courses: courseRows,
      };
    },
  );

  const totalMarks = studentResults.reduce(
    (sum, result) => sum + result.totalMaxMarks,
    0,
  );
  const obtainedMarks = studentResults.reduce(
    (sum, result) => sum + result.totalObtainedMarks,
    0,
  );
  const percentage =
    totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 100) : null;
  const overallGrade =
    percentage !== null && policy
      ? resolveGradeFromPolicy(percentage, policy).letterGrade
      : null;
  const failedCourses = Array.from(
    new Set(
      studentResults
        .filter((result) => !result.isPass)
        .map(
          (result) =>
            courses.find((course) => course.id === result.courseId)?.title ??
            result.courseId,
        ),
    ),
  );

  return {
    semesters: transcriptSemesters,
    totalMarks,
    obtainedMarks,
    percentage,
    overallGrade,
    cumulativeCgpa,
    failedCourses,
    remarks:
      studentResults.length === 0
        ? "RESULT PENDING"
        : failedCourses.length > 0
          ? "FAIL"
          : "PASS",
  };
}
