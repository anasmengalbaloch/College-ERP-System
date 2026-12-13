"use client";

import { useState } from "react";
import {
  Award,
  BookCheck,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  History,
  Lock,
  Pencil,
  Plus,
  Printer,
  Scale,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import {
  createAssessmentSchema,
  createExaminationSchema,
  resultCorrectionSchema,
  updateAssessmentSchema,
  updateExaminationSchema,
  updateGradingPolicySchema,
  upsertMarkEntrySchema,
} from "@/features/exams/schemas";
import {
  buildSemesterGazette,
  buildStudentTranscript,
  getAssessmentPresets,
} from "@/features/exams/service";
import type {
  AssessmentComponentType,
  ExamStatus,
  ExamType,
  MarkEntry,
  RepeatCourseRule,
} from "@/features/exams/types";
import { useErp } from "@/features/platform/erp-context";
import { getLibraryClearance } from "@/features/library/service";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import { cn, formatCurrencyPkr, formatShortDate } from "@/lib/utils/cn";

type ExamPageTab = "exams" | "marks" | "results" | "policies";
type OutputDocView = "gazette" | "dmc" | "transcript" | "corrections";

export default function ExamsPage() {
  const {
    user,
    institutions,
    semesters,
    programs,
    courses,
    courseOfferings,
    students,
    transferCredits,
    bookIssues,
    gradingPolicies,
    examinations,
    assessments,
    marks,
    results,
    resultCorrections,
    addExamination,
    updateExamination,
    deleteExamination,
    transitionExaminationStatus,
    addAssessment,
    addAssessments,
    updateAssessment,
    deleteAssessment,
    saveMarkEntry,
    deleteMarkEntry,
    transitionMarkVerification,
    compileResultsForExam,
    transitionExamResultsStatus,
    deleteCompiledResult,
    applyResultCorrection,
    updateGradingPolicy,
  } = useErp();

  const roles = getEffectiveRoles(user);
  const isSuperAdmin = roles.includes("platform_super_admin");
  const isStudentOnly =
    roles.includes("student") &&
    !roles.some((r) =>
      [
        "platform_super_admin",
        "college_admin",
        "principal",
        "exam_controller",
        "hod",
        "teacher",
      ].includes(r),
    );

  const canCreateExam = hasModulePermission(user, "examinations", "create");
  const canDeleteExam = hasModulePermission(user, "examinations", "delete");
  const canEditMarks = hasModulePermission(user, "examinations", "update");
  const canApproveExam = hasModulePermission(user, "examinations", "approve");
  const canCompileResults = hasModulePermission(
    user,
    "results_transcripts",
    "create",
  );
  const canApproveResults = hasModulePermission(
    user,
    "results_transcripts",
    "approve",
  );
  const canDeleteResults = hasModulePermission(
    user,
    "results_transcripts",
    "delete",
  );
  const canManageExamRecords = canDeleteExam || canEditMarks;

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "",
  );
  const activeInstitutionId = isSuperAdmin
    ? institutions.some((institution) => institution.id === selectedInstitutionId)
      ? selectedInstitutionId
      : (institutions[0]?.id ?? "")
    : (user.institutionId ?? selectedInstitutionId);

  const activeInstitution = institutions.find(
    (i) => i.id === activeInstitutionId,
  );

  const [tab, setTab] = useState<ExamPageTab>(
    isStudentOnly ? "results" : "exams",
  );
  const [docView, setDocView] = useState<OutputDocView>("gazette");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Scoped records
  const scopedSemesters = semesters.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedPrograms = programs.filter(
    (p) => p.institutionId === activeInstitutionId,
  );
  const scopedCourses = courses.filter(
    (c) => c.institutionId === activeInstitutionId,
  );
  const scopedOfferings = courseOfferings.filter(
    (o) => o.institutionId === activeInstitutionId,
  );
  const institutionStudents = students.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const matchingStudent = institutionStudents.find(
    (student) => student.email.toLowerCase() === user.email.toLowerCase(),
  );
  const scopedStudents = isStudentOnly
    ? [matchingStudent ?? institutionStudents[0]].filter(
        (student): student is NonNullable<typeof student> => Boolean(student),
      )
    : institutionStudents;
  const studentLibraryClearance = isStudentOnly && scopedStudents[0]
    ? getLibraryClearance({
        borrowerType: "student",
        borrowerId: scopedStudents[0].id,
        issues: bookIssues,
        asOfDate: new Date().toISOString().slice(0, 10),
      })
    : null;
  const scopedPolicies = gradingPolicies.filter(
    (p) => p.institutionId === activeInstitutionId,
  );
  const scopedExams = examinations.filter(
    (e) => e.institutionId === activeInstitutionId,
  );
  const scopedAssessments = assessments.filter(
    (a) => a.institutionId === activeInstitutionId,
  );
  const scopedMarks = marks.filter(
    (m) => m.institutionId === activeInstitutionId,
  );
  const scopedResults = results.filter(
    (r) =>
      r.institutionId === activeInstitutionId &&
      (!isStudentOnly ||
        ((r.status === "published" || r.status === "locked") &&
          Boolean(studentLibraryClearance?.isCleared) &&
          scopedStudents.some((student) => student.id === r.studentId))),
  );
  const scopedCorrections = resultCorrections.filter(
    (c) => c.institutionId === activeInstitutionId,
  );

  // Exam & Assessment form states
  const [exSemesterId, setExSemesterId] = useState("");
  const [exPolicyId, setExPolicyId] = useState("");
  const [exTitle, setExTitle] = useState("");
  const [exType, setExType] = useState<ExamType>("consolidated");
  const [exStart, setExStart] = useState("2026-12-20");
  const [exEnd, setExEnd] = useState("2027-01-15");
  const [editingExaminationId, setEditingExaminationId] = useState<string | null>(
    null,
  );

  const [asmExamId, setAsmExamId] = useState("");
  const [asmOfferingId, setAsmOfferingId] = useState("");
  const [asmType, setAsmType] = useState<AssessmentComponentType>("midterm");
  const [asmTitle, setAsmTitle] = useState("");
  const [asmMaxMarks, setAsmMaxMarks] = useState("");
  const [asmWeightage, setAsmWeightage] = useState("");
  const [asmPassing, setAsmPassing] = useState("");
  const [asmDate, setAsmDate] = useState("2026-12-22");
  const [editingAssessmentId, setEditingAssessmentId] = useState<string | null>(
    null,
  );

  // Marks entry filters & draft input map
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftAbsents, setDraftAbsents] = useState<Record<string, boolean>>({});

  // Results & Print selectors
  const [resultExamId, setResultExamId] = useState("");
  const [dmcStudentId, setDmcStudentId] = useState("");
  const [dmcSemesterId, setDmcSemesterId] = useState("");
  const [transcriptStudentId, setTranscriptStudentId] = useState("");

  // Correction modal state
  const [correctingMark, setCorrectingMark] = useState<MarkEntry | null>(null);
  const [correctionMarks, setCorrectionMarks] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");

  // Policy edit state
  const activePolicy = scopedPolicies[0];
  const reportMarksOnTranscript =
    activePolicy?.reportMarksOnTranscript !== false;
  const [polName, setPolName] = useState(activePolicy?.name ?? "");
  const [polPassing, setPolPassing] = useState(
    String(activePolicy?.passingPercentage ?? 50),
  );
  const [polRepeatRule, setPolRepeatRule] = useState<RepeatCourseRule>(
    activePolicy?.repeatCourseRule ?? "latest_attempt",
  );
  const [polIncludeTransfer, setPolIncludeTransfer] = useState(
    activePolicy?.includeTransferInCgpa ?? false,
  );
  const [polSepPass, setPolSepPass] = useState(
    activePolicy?.requireSeparateMidFinalPass ?? false,
  );

  const selectedAssessmentExamId = scopedExams.some(
    (exam) => exam.id === asmExamId,
  )
    ? asmExamId
    : (scopedExams[0]?.id ?? "");
  const selectedAssessmentExam = scopedExams.find(
    (exam) => exam.id === selectedAssessmentExamId,
  );
  const assessmentOfferings = scopedOfferings.filter(
    (offering) =>
      offering.semesterId === selectedAssessmentExam?.semesterId,
  );
  const selectedAssessmentOfferingId = assessmentOfferings.some(
    (offering) => offering.id === asmOfferingId,
  )
    ? asmOfferingId
    : (assessmentOfferings[0]?.id ?? "");
  const selectedAssessmentOffering = assessmentOfferings.find(
    (offering) => offering.id === selectedAssessmentOfferingId,
  );
  const selectedAssessmentCourse = scopedCourses.find(
    (course) => course.id === selectedAssessmentOffering?.courseId,
  );
  const assessmentPresets = selectedAssessmentCourse
    ? getAssessmentPresets(selectedAssessmentCourse)
    : [];
  const selectedAssessmentPreset = assessmentPresets.find(
    (preset) => preset.componentType === asmType,
  );
  const availableAssessmentPresets = assessmentPresets.filter(
    (preset) =>
      !scopedAssessments.some(
        (assessment) =>
          assessment.courseOfferingId === selectedAssessmentOfferingId &&
          assessment.componentType === preset.componentType,
      ),
  );
  const missingExamPrerequisites: string[] = [];
  if (!activeInstitution) missingExamPrerequisites.push("college");
  if (scopedSemesters.length === 0) missingExamPrerequisites.push("semester");
  if (scopedPolicies.length === 0) missingExamPrerequisites.push("grading policy");
  if (scopedOfferings.length === 0) missingExamPrerequisites.push("course offering");

  const effectiveExamId = selectedExamId || scopedExams[0]?.id || "";
  const examAssessments = scopedAssessments.filter(
    (a) => a.examinationId === effectiveExamId,
  );
  const effectiveAssessmentId =
    examAssessments.some((a) => a.id === selectedAssessmentId)
      ? selectedAssessmentId
      : (examAssessments[0]?.id ?? "");
  const currentAssessment = scopedAssessments.find(
    (a) => a.id === effectiveAssessmentId,
  );

  const effectiveResultExamId = resultExamId || scopedExams[0]?.id || "";
  const currentResultExam = scopedExams.find(
    (e) => e.id === effectiveResultExamId,
  );

  const effectiveDmcStudentId = dmcStudentId || scopedStudents[0]?.id || "";
  const effectiveDmcSemesterId =
    dmcSemesterId ||
    currentResultExam?.semesterId ||
    scopedSemesters[0]?.id ||
    "";
  const effectiveTranscriptStudentId =
    transcriptStudentId || scopedStudents[0]?.id || "";

  // Handlers
  const resetExaminationEditor = () => {
    setEditingExaminationId(null);
    setExSemesterId("");
    setExPolicyId("");
    setExTitle("");
    setExType("consolidated");
    setExStart("2026-12-20");
    setExEnd("2027-01-15");
  };

  const resetAssessmentEditor = () => {
    setEditingAssessmentId(null);
    setAsmTitle("");
    setAsmMaxMarks("");
    setAsmWeightage("");
    setAsmPassing("");
  };

  const applyAssessmentPreset = (
    examId: string,
    offeringId: string,
    componentType: AssessmentComponentType,
  ) => {
    const exam = scopedExams.find((item) => item.id === examId);
    const offering = scopedOfferings.find(
      (item) =>
        item.id === offeringId && item.semesterId === exam?.semesterId,
    );
    const course = scopedCourses.find((item) => item.id === offering?.courseId);
    const preset = course
      ? getAssessmentPresets(course).find(
          (item) => item.componentType === componentType,
        )
      : undefined;
    setAsmTitle(preset?.title ?? "");
    setAsmMaxMarks(preset ? String(preset.maxMarks) : "");
    setAsmWeightage(preset ? String(preset.weightagePct) : "");
    setAsmPassing(preset ? String(preset.passingMarks) : "");
  };

  const handleEditExamination = (exam: (typeof scopedExams)[number]) => {
    setEditingExaminationId(exam.id);
    setExSemesterId(exam.semesterId);
    setExPolicyId(exam.gradingPolicyId);
    setExTitle(exam.title);
    setExType(exam.examType);
    setExStart(exam.startDate);
    setExEnd(exam.endDate);
    setFeedback(null);
  };

  const handleEditAssessment = (
    assessment: (typeof scopedAssessments)[number],
  ) => {
    setEditingAssessmentId(assessment.id);
    setAsmExamId(assessment.examinationId);
    setAsmOfferingId(assessment.courseOfferingId);
    setAsmType(assessment.componentType);
    setAsmTitle(assessment.title);
    setAsmMaxMarks(String(assessment.maxMarks));
    setAsmWeightage(String(assessment.weightagePct));
    setAsmPassing(String(assessment.passingMarks));
    setAsmDate(assessment.examDate);
    setFeedback(null);
  };

  const handleCreateExamination = (e: React.FormEvent) => {
    e.preventDefault();
    const values = {
      institutionId: activeInstitutionId,
      semesterId: scopedSemesters.some((semester) => semester.id === exSemesterId)
        ? exSemesterId
        : (scopedSemesters[0]?.id ?? ""),
      gradingPolicyId: scopedPolicies.some((policy) => policy.id === exPolicyId)
        ? exPolicyId
        : (scopedPolicies[0]?.id ?? ""),
      title: exTitle,
      examType: exType,
      startDate: exStart,
      endDate: exEnd,
    };
    try {
      if (editingExaminationId) {
        const parsed = updateExaminationSchema.safeParse({
          ...values,
          examinationId: editingExaminationId,
        });
        if (!parsed.success) {
          setFeedback({
            type: "error",
            text: parsed.error.issues[0]?.message ?? "Check examination fields.",
          });
          return;
        }
        const updated = updateExamination(parsed.data);
        resetExaminationEditor();
        setFeedback({
          type: "success",
          text: `Examination "${updated.title}" updated.`,
        });
        return;
      }

      const parsed = createExaminationSchema.safeParse(values);
      if (!parsed.success) {
        setFeedback({
          type: "error",
          text: parsed.error.issues[0]?.message ?? "Check examination fields.",
        });
        return;
      }
      const created = addExamination(parsed.data);
      setExTitle("");
      setFeedback({
        type: "success",
        text: `Examination "${created.title}" scheduled.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to create examination.",
      });
    }
  };

  const handleAddAssessmentTemplate = () => {
    if (!selectedAssessmentExamId || !selectedAssessmentOfferingId) return;
    if (availableAssessmentPresets.length === 0) {
      setFeedback({
        type: "error",
        text: "All suggested components are already configured for this course.",
      });
      return;
    }
    try {
      const created = addAssessments(
        availableAssessmentPresets.map((preset) => ({
          institutionId: activeInstitutionId,
          examinationId: selectedAssessmentExamId,
          courseOfferingId: selectedAssessmentOfferingId,
          componentType: preset.componentType,
          title: preset.title,
          maxMarks: preset.maxMarks,
          weightagePct: preset.weightagePct,
          passingMarks: preset.passingMarks,
          examDate: asmDate,
        })),
      );
      setFeedback({
        type: "success",
        text: `Added ${created.length} recommended components for ${selectedAssessmentCourse?.courseCode}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to add the recommended assessment components.",
      });
    }
  };

  const handleCreateAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    const values = {
      institutionId: activeInstitutionId,
      examinationId: selectedAssessmentExamId,
      courseOfferingId: selectedAssessmentOfferingId,
      componentType: asmType,
      title: asmTitle || selectedAssessmentPreset?.title || "",
      maxMarks: asmMaxMarks || String(selectedAssessmentPreset?.maxMarks ?? ""),
      weightagePct:
        asmWeightage || String(selectedAssessmentPreset?.weightagePct ?? ""),
      passingMarks:
        asmPassing || String(selectedAssessmentPreset?.passingMarks ?? ""),
      examDate: asmDate,
    };
    try {
      if (editingAssessmentId) {
        const parsed = updateAssessmentSchema.safeParse({
          ...values,
          assessmentId: editingAssessmentId,
        });
        if (!parsed.success) {
          setFeedback({
            type: "error",
            text: parsed.error.issues[0]?.message ?? "Check assessment fields.",
          });
          return;
        }
        const updated = updateAssessment(parsed.data);
        resetAssessmentEditor();
        setFeedback({
          type: "success",
          text: `Assessment "${updated.title}" updated.`,
        });
        return;
      }

      const parsed = createAssessmentSchema.safeParse(values);
      if (!parsed.success) {
        setFeedback({
          type: "error",
          text: parsed.error.issues[0]?.message ?? "Check assessment fields.",
        });
        return;
      }
      const created = addAssessment(parsed.data);
      resetAssessmentEditor();
      setFeedback({
        type: "success",
        text: `Assessment "${created.title}" (${created.weightagePct}% weightage) added.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to add assessment.",
      });
    }
  };

  const handleDeleteExamination = (id: string, title: string) => {
    if (
      !window.confirm(
        `Delete "${title}" and its draft marks and compiled results?`,
      )
    ) {
      return;
    }
    try {
      deleteExamination(id);
      if (editingExaminationId === id) resetExaminationEditor();
      setFeedback({ type: "success", text: `Examination "${title}" deleted.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to delete examination.",
      });
    }
  };

  const handleDeleteAssessment = (id: string, title: string) => {
    if (
      !window.confirm(
        `Delete assessment "${title}"? Draft marks and compiled results for its examination will also be removed.`,
      )
    ) {
      return;
    }
    try {
      deleteAssessment(id);
      if (editingAssessmentId === id) resetAssessmentEditor();
      setFeedback({ type: "success", text: `Assessment "${title}" deleted.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to delete assessment.",
      });
    }
  };

  const handleDeleteMark = (id: string) => {
    if (!window.confirm("Delete this draft marks entry?")) return;
    try {
      deleteMarkEntry(id);
      setFeedback({
        type: "success",
        text: "Draft marks deleted. Recompile results to refresh the gazette.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to delete marks.",
      });
    }
  };

  const handleDeleteCompiledResult = (id: string) => {
    if (!window.confirm("Delete this compiled result? It can be regenerated from marks.")) {
      return;
    }
    try {
      deleteCompiledResult(id);
      setFeedback({
        type: "success",
        text: "Compiled result deleted. Recompile results to regenerate it.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to delete result.",
      });
    }
  };

  const handleSaveMark = (studentId: string) => {
    if (!currentAssessment) return;
    const existingMark = scopedMarks.find(
      (m) =>
        m.assessmentId === currentAssessment.id && m.studentId === studentId,
    );
    const rawScore =
      draftScores[studentId] ?? String(existingMark?.obtainedMarks ?? 0);
    const isAbsent =
      draftAbsents[studentId] ?? existingMark?.isAbsent ?? false;

    const parsed = upsertMarkEntrySchema.safeParse({
      institutionId: activeInstitutionId,
      assessmentId: currentAssessment.id,
      courseOfferingId: currentAssessment.courseOfferingId,
      studentId,
      obtainedMarks: rawScore,
      isAbsent,
      isExempted: false,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid marks value.",
      });
      return;
    }
    try {
      saveMarkEntry(parsed.data);
      setFeedback({
        type: "success",
        text: `Marks saved for ${currentAssessment.title}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save marks.",
      });
    }
  };

  const handleCompileResults = () => {
    if (!effectiveResultExamId) return;
    try {
      compileResultsForExam(effectiveResultExamId);
      setFeedback({
        type: "success",
        text: "Results, Semester GPA, and Cumulative CGPA compiled using institutional grading policy.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Compilation failed.",
      });
    }
  };

  const handleApplyCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingMark) return;
    const parsed = resultCorrectionSchema.safeParse({
      institutionId: activeInstitutionId,
      markId: correctingMark.id,
      newMarks: correctionMarks,
      reason: correctionReason,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check correction inputs.",
      });
      return;
    }
    try {
      const entry = applyResultCorrection(parsed.data);
      setCorrectingMark(null);
      setCorrectionMarks("");
      setCorrectionReason("");
      setFeedback({
        type: "success",
        text: `Result correction logged (${entry.oldMarks} → ${entry.newMarks}) and GPA/CGPA recomputed.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Correction failed.",
      });
    }
  };

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePolicy) return;
    const parsed = updateGradingPolicySchema.safeParse({
      policyId: activePolicy.id,
      institutionId: activeInstitutionId,
      name: polName || activePolicy.name,
      passingPercentage: polPassing,
      repeatCourseRule: polRepeatRule,
      includeTransferInCgpa: polIncludeTransfer,
      requireSeparateMidFinalPass: polSepPass,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid grading policy.",
      });
      return;
    }
    try {
      updateGradingPolicy(parsed.data);
      setFeedback({
        type: "success",
        text: "Grading policy saved and all student GPA/CGPA metrics recalculated.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Policy update failed.",
      });
    }
  };

  // Derived Gazette / DMC / Transcript payloads
  const gazetteRows = buildSemesterGazette({
    institutionId: activeInstitutionId,
    semesterId: effectiveDmcSemesterId,
    results: scopedResults,
    students: scopedStudents,
    courses: scopedCourses,
  });

  const dmcStudent = scopedStudents.find((s) => s.id === effectiveDmcStudentId);
  const dmcSemester = scopedSemesters.find(
    (s) => s.id === effectiveDmcSemesterId,
  );
  const showCgpaInGazette = (dmcSemester?.semesterNumber ?? 1) > 1;
  const dmcResults = scopedResults.filter(
    (r) =>
      r.studentId === effectiveDmcStudentId &&
      r.semesterId === effectiveDmcSemesterId,
  );
  const dmcProgram = scopedPrograms.find((p) => p.id === dmcStudent?.programId);
  const dmcLibraryClearance = dmcStudent
    ? getLibraryClearance({
        borrowerType: "student",
        borrowerId: dmcStudent.id,
        issues: bookIssues,
        asOfDate: new Date().toISOString().slice(0, 10),
      })
    : null;

  const transcriptStudent = scopedStudents.find(
    (s) => s.id === effectiveTranscriptStudentId,
  );
  const transcriptProgram = scopedPrograms.find(
    (p) => p.id === transcriptStudent?.programId,
  );
  const transcriptLibraryClearance = transcriptStudent
    ? getLibraryClearance({
        borrowerType: "student",
        borrowerId: transcriptStudent.id,
        issues: bookIssues,
        asOfDate: new Date().toISOString().slice(0, 10),
      })
    : null;
  const transcriptData = transcriptStudent
    ? buildStudentTranscript({
        student: transcriptStudent,
        results: scopedResults,
        semesters: scopedSemesters,
        courses: scopedCourses,
        transferCredits,
        policy: activePolicy,
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Examinations, Marks & Results Engine
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Phase 7 — Configurable grading policies, marks verification,
            GPA/CGPA compilation, Gazette, DMC, Official Transcripts &
            correction audit trail.
          </p>
        </div>

        {isSuperAdmin && (
          <select
            value={activeInstitutionId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedInstitutionId(nextId);
              setSelectedExamId("");
              setResultExamId("");
              setDmcStudentId("");
              setDmcSemesterId("");
              setTranscriptStudentId("");
              resetExaminationEditor();
              resetAssessmentEditor();
              const nextPol = gradingPolicies.find(
                (p) => p.institutionId === nextId,
              );
              if (nextPol) {
                setPolName(nextPol.name);
                setPolPassing(String(nextPol.passingPercentage));
                setPolRepeatRule(nextPol.repeatCourseRule);
                setPolIncludeTransfer(nextPol.includeTransferInCgpa);
                setPolSepPass(nextPol.requireSeparateMidFinalPass);
              }
              setFeedback(null);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
          >
            {!institutions.length && (
              <option value="" disabled>
                No colleges available
              </option>
            )}
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.code} — {inst.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {feedback && (
        <div
          className={cn(
            "no-print rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700",
          )}
        >
          {feedback.text}
        </div>
      )}

      {tab === "exams" && missingExamPrerequisites.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          Exam forms need an active college, semester, grading policy, and
          course offerings. Missing for this college:{" "}
          <strong>{missingExamPrerequisites.join(", ")}</strong>. Configure the
          college in Colleges, semester in College Setup, grading policy in
          Grading Policies, and courses/offerings in Academics. The forms will
          list available records here once those prerequisites exist.
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            ...(!isStudentOnly
              ? [
                  {
                    key: "exams" as const,
                    label: `Exams & Assessments (${scopedExams.length})`,
                    icon: ClipboardCheck,
                  },
                  {
                    key: "marks" as const,
                    label: `Marks Entry & Verify (${scopedMarks.length})`,
                    icon: BookCheck,
                  },
                ]
              : []),
            {
              key: "results" as const,
              label: `Results, Gazette & Transcripts (${scopedResults.length})`,
              icon: Award,
            },
            {
              key: "policies" as const,
              label: "Grading Policies",
              icon: Scale,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setFeedback(null);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
                tab === item.key
                  ? "bg-teal-600 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: EXAMS & ASSESSMENTS */}
      {tab === "exams" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            {canCreateExam && (
              <FormDisclosure
                title="Examination Setup"
                defaultOpen={editingExaminationId !== null}
              >
              <form
                onSubmit={handleCreateExamination}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  {editingExaminationId
                    ? "Edit Examination"
                    : "Schedule Examination"}
                </h2>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Semester
                  <select
                  required
                  value={
                    scopedSemesters.some(
                      (semester) => semester.id === exSemesterId,
                    )
                      ? exSemesterId
                      : (scopedSemesters[0]?.id ?? "")
                  }
                  onChange={(e) => setExSemesterId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedSemesters.length === 0 && (
                    <option value="" disabled>
                      No semesters configured
                    </option>
                  )}
                  {scopedSemesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Grading Policy
                  <select
                  required
                  value={
                    scopedPolicies.some((policy) => policy.id === exPolicyId)
                      ? exPolicyId
                      : (scopedPolicies[0]?.id ?? "")
                  }
                  onChange={(e) => setExPolicyId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {scopedPolicies.length === 0 && (
                    <option value="" disabled>
                      No grading policies configured
                    </option>
                  )}
                  {scopedPolicies.map((p) => (
                    <option key={p.id} value={p.id}>
                      Policy: {p.name}
                    </option>
                  ))}
                  </select>
                </label>
                <input
                  type="text"
                  required
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  placeholder="Title (e.g. Spring 2027 Final Exam)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <label className="block text-[11px] font-semibold text-slate-600">
                  Examination Type
                  <select
                    value={exType}
                    onChange={(e) => setExType(e.target.value as ExamType)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="consolidated">Consolidated (Mid + Final)</option>
                    <option value="midterm">Midterm</option>
                    <option value="final">Final</option>
                    <option value="practical">Practical</option>
                    <option value="supplementary">Supplementary</option>
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] font-semibold text-slate-600">
                    Start Date
                    <input
                      type="date"
                      value={exStart}
                      onChange={(e) => setExStart(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                    />
                  </label>
                  <label className="block text-[10px] font-semibold text-slate-600">
                    End Date
                    <input
                      type="date"
                      value={exEnd}
                      onChange={(e) => setExEnd(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={
                    !activeInstitution ||
                    scopedSemesters.length === 0 ||
                    scopedPolicies.length === 0
                  }
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {editingExaminationId ? (
                    <Pencil className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editingExaminationId ? "Save Examination" : "Create Examination"}
                </button>
                {editingExaminationId && (
                  <button
                    type="button"
                    onClick={resetExaminationEditor}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel Edit
                  </button>
                )}
              </form>
              </FormDisclosure>
            )}

            {canCreateExam && (
              <FormDisclosure
                title="Assessment Component Setup"
                defaultOpen={editingAssessmentId !== null}
              >
              <form
                onSubmit={handleCreateAssessment}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  {editingAssessmentId
                    ? "Edit Assessment Component"
                    : "Add Assessment Component"}
                </h2>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Examination
                  <select
                    required
                    value={selectedAssessmentExamId}
                    onChange={(e) => {
                      const examId = e.target.value;
                      const exam = scopedExams.find((item) => item.id === examId);
                      const offering = scopedOfferings.find(
                        (item) => item.semesterId === exam?.semesterId,
                      );
                      setAsmExamId(examId);
                      setAsmOfferingId(offering?.id ?? "");
                      applyAssessmentPreset(
                        examId,
                        offering?.id ?? "",
                        asmType,
                      );
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {scopedExams.length === 0 && (
                      <option value="" disabled>
                        No examinations scheduled
                      </option>
                    )}
                    {scopedExams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Course Offering
                  <select
                    required
                    value={selectedAssessmentOfferingId}
                    onChange={(e) => {
                      setAsmOfferingId(e.target.value);
                      applyAssessmentPreset(
                        selectedAssessmentExamId,
                        e.target.value,
                        asmType,
                      );
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {assessmentOfferings.length === 0 && (
                      <option value="" disabled>
                        No course offerings in this exam semester
                      </option>
                    )}
                    {assessmentOfferings.map((o) => {
                      const c = scopedCourses.find((cr) => cr.id === o.courseId);
                      return (
                        <option key={o.id} value={o.id}>
                          {c?.courseCode} — {c?.title} (
                          {c && c.labCredits > 0 ? "with lab" : "no lab"})
                        </option>
                      );
                    })}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] font-semibold text-slate-600">
                    Component Type
                    <select
                      value={asmType}
                      onChange={(e) => {
                        const componentType = e.target.value as AssessmentComponentType;
                        setAsmType(componentType);
                        applyAssessmentPreset(
                          selectedAssessmentExamId,
                          selectedAssessmentOfferingId,
                          componentType,
                        );
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="midterm">Midterm</option>
                      <option value="final">Final</option>
                      <option value="practical">Practical</option>
                      <option value="sessional">Sessional</option>
                      <option value="quiz">Quiz</option>
                      <option value="assignment">Assignment</option>
                      <option value="viva">Viva</option>
                    </select>
                  </label>
                  <label className="block text-[10px] font-semibold text-slate-600">
                    Assessment Date
                    <input
                      type="date"
                      value={asmDate}
                      onChange={(e) => setAsmDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  required
                  value={asmTitle || selectedAssessmentPreset?.title || ""}
                  onChange={(e) => setAsmTitle(e.target.value)}
                  placeholder="Assessment Title (e.g. Midterm Paper)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500">
                      Max Marks
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={
                        asmMaxMarks ||
                        String(selectedAssessmentPreset?.maxMarks ?? "")
                      }
                      onChange={(e) => setAsmMaxMarks(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500">
                      Weight %
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={
                        asmWeightage ||
                        String(selectedAssessmentPreset?.weightagePct ?? "")
                      }
                      onChange={(e) => setAsmWeightage(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500">
                      Pass Marks
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={
                        asmPassing ||
                        String(selectedAssessmentPreset?.passingMarks ?? "")
                      }
                      onChange={(e) => setAsmPassing(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>
                {selectedAssessmentCourse && (
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-[11px] text-indigo-900">
                    <p className="font-semibold">
                      Suggested distribution for{" "}
                      {selectedAssessmentCourse.labCredits > 0
                        ? "lab"
                        : "non-lab"}{" "}
                      course
                    </p>
                    <p className="mt-1">
                      {assessmentPresets
                        .map(
                          (preset) =>
                            `${preset.title} ${preset.weightagePct}`,
                        )
                        .join(" • ")}{" "}
                      = 100
                    </p>
                    <p className="mt-1">
                      Suggested component pass marks start at 50% and can be
                      edited.
                    </p>
                  </div>
                )}
                {!editingAssessmentId && selectedAssessmentCourse && (
                  <button
                    type="button"
                    onClick={handleAddAssessmentTemplate}
                    disabled={
                      !activeInstitution ||
                      !selectedAssessmentExam ||
                      !selectedAssessmentOffering ||
                      availableAssessmentPresets.length === 0
                    }
                    className="w-full rounded-xl border border-indigo-300 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add all missing recommended components
                  </button>
                )}
                <button
                  type="submit"
                  disabled={
                    !activeInstitution ||
                    !selectedAssessmentExam ||
                    !selectedAssessmentOffering
                  }
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {editingAssessmentId
                    ? "Save Assessment Changes"
                    : "Add Assessment Component"}
                </button>
                {editingAssessmentId && (
                  <button
                    type="button"
                    onClick={resetAssessmentEditor}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel Edit
                  </button>
                )}
              </form>
              </FormDisclosure>
            )}
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
                <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                  Scheduled Examinations
                </h2>
              </div>
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Examination</th>
                    <th className="px-5 py-3">Window</th>
                    <th className="px-5 py-3">Assessments</th>
                    <th className="px-5 py-3">Workflow Status</th>
                    {canManageExamRecords && (
                      <th className="px-5 py-3 text-right">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedExams.map((ex) => {
                    const sem = scopedSemesters.find(
                      (s) => s.id === ex.semesterId,
                    );
                    const count = scopedAssessments.filter(
                      (a) => a.examinationId === ex.id,
                    ).length;
                    return (
                      <tr key={ex.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">
                            {ex.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {sem?.title ?? "Semester"} • {ex.examType}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {ex.startDate} → {ex.endDate}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-teal-700">
                          {count} component(s)
                        </td>
                        <td className="px-5 py-3.5">
                          {canApproveExam ? (
                            <select
                              value={ex.status}
                              disabled={ex.status === "locked"}
                              onChange={(e) => {
                                try {
                                  transitionExaminationStatus(
                                    ex.id,
                                    e.target.value as ExamStatus,
                                  );
                                  setFeedback({
                                    type: "success",
                                    text: `Exam status changed to ${e.target.value}.`,
                                  });
                                } catch (err) {
                                  setFeedback({
                                    type: "error",
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : "Update failed.",
                                  });
                                }
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold capitalize text-slate-700 disabled:bg-slate-100"
                            >
                              <option value="draft">Draft</option>
                              <option value="scheduled">Scheduled</option>
                              <option value="marks_open">Marks Open</option>
                              <option value="verified">Verified</option>
                              <option value="published">Published</option>
                              <option value="locked">Locked</option>
                            </select>
                          ) : (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold capitalize text-slate-700">
                              {ex.status.replace("_", " ")}
                            </span>
                          )}
                        </td>
                        {canManageExamRecords && (
                          <td className="space-x-1 whitespace-nowrap px-5 py-3.5 text-right">
                            {canEditMarks && (
                              <button
                                type="button"
                                onClick={() => handleEditExamination(ex)}
                                disabled={["verified", "published", "locked"].includes(ex.status)}
                                className="rounded-lg bg-indigo-50 p-1.5 text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
                                title="Edit examination"
                                aria-label={`Edit examination ${ex.title}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDeleteExam && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteExamination(ex.id, ex.title)
                                }
                                disabled={["verified", "published", "locked"].includes(ex.status)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                                title="Delete examination and its draft records"
                                aria-label={`Delete examination ${ex.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {scopedExams.length === 0 && (
                    <tr>
                      <td
                        colSpan={canManageExamRecords ? 5 : 4}
                        className="px-5 py-6 text-center text-slate-500"
                      >
                        No examinations scheduled for this college yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
                <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                  Configured Assessment Components
                </h2>
              </div>
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Course</th>
                    <th className="px-5 py-3">Component</th>
                    <th className="px-5 py-3">Max / Pass</th>
                    <th className="px-5 py-3">Weightage</th>
                    {canManageExamRecords && (
                      <th className="px-5 py-3 text-right">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedAssessments.map((asm) => {
                    const off = scopedOfferings.find(
                      (o) => o.id === asm.courseOfferingId,
                    );
                    const crs = scopedCourses.find(
                      (c) => c.id === off?.courseId,
                    );
                    const exam = scopedExams.find(
                      (item) => item.id === asm.examinationId,
                    );
                    const hasLockedMarks = scopedMarks.some(
                      (mark) =>
                        mark.assessmentId === asm.id &&
                        ["verified", "locked"].includes(
                          mark.verificationStatus,
                        ),
                    );
                    const hasPublishedResults = scopedResults.some(
                      (result) =>
                        result.examinationId === asm.examinationId &&
                        result.status !== "compiled",
                    );
                    const cannotEditAssessment =
                      Boolean(
                        scopedMarks.some((mark) => mark.assessmentId === asm.id),
                      ) ||
                      scopedResults.some(
                        (result) =>
                          result.examinationId === asm.examinationId,
                      ) ||
                      Boolean(
                        exam &&
                          ["verified", "published", "locked"].includes(
                            exam.status,
                          ),
                      );
                    return (
                      <tr key={asm.id}>
                        <td className="px-5 py-3 font-mono font-bold text-teal-700">
                          {crs?.courseCode ?? asm.courseOfferingId}
                        </td>
                        <td className="px-5 py-3">
                          <span className="font-semibold text-slate-900">
                            {asm.title}
                          </span>{" "}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                            {asm.componentType}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {asm.maxMarks} (Pass: {asm.passingMarks})
                        </td>
                        <td className="px-5 py-3 font-semibold text-indigo-700">
                          {asm.weightagePct}%
                        </td>
                        {canManageExamRecords && (
                          <td className="space-x-1 whitespace-nowrap px-5 py-3 text-right">
                            {canEditMarks && (
                              <button
                                type="button"
                                onClick={() => handleEditAssessment(asm)}
                                disabled={cannotEditAssessment}
                                className="rounded-lg bg-indigo-50 p-1.5 text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
                                title={
                                  cannotEditAssessment
                                    ? "Cannot edit after marks or results are recorded"
                                    : "Edit assessment component"
                                }
                                aria-label={`Edit assessment ${asm.title}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDeleteExam && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteAssessment(asm.id, asm.title)
                                }
                                disabled={
                                  ["verified", "published", "locked"].includes(
                                    exam?.status ?? "",
                                  ) || hasLockedMarks || hasPublishedResults
                                }
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                                title="Delete assessment component"
                                aria-label={`Delete assessment ${asm.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {scopedAssessments.length === 0 && (
                    <tr>
                      <td
                        colSpan={canManageExamRecords ? 5 : 4}
                        className="px-5 py-6 text-center text-slate-500"
                      >
                        No assessment components configured yet. Choose a
                        course offering above to see its recommended marks
                        distribution.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MARKS ENTRY & VERIFICATION */}
      {tab === "marks" && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 uppercase">
                Examination
              </label>
              <select
                value={effectiveExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setSelectedAssessmentId("");
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {scopedExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 uppercase">
                Assessment Component
              </label>
              <select
                value={effectiveAssessmentId}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {examAssessments.map((asm) => {
                  const off = scopedOfferings.find(
                    (o) => o.id === asm.courseOfferingId,
                  );
                  const crs = scopedCourses.find((c) => c.id === off?.courseId);
                  return (
                    <option key={asm.id} value={asm.id}>
                      {crs?.courseCode} — {asm.title} ({asm.maxMarks} marks)
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="flex items-end">
              <div className="w-full rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Max:{" "}
                <strong className="text-slate-900">
                  {currentAssessment?.maxMarks ?? 0}
                </strong>{" "}
                • Weightage:{" "}
                <strong className="text-teal-700">
                  {currentAssessment?.weightagePct ?? 0}%
                </strong>{" "}
                • Pass:{" "}
                <strong className="text-slate-900">
                  {currentAssessment?.passingMarks ?? 0}
                </strong>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Roll & Reg #</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Obtained Marks</th>
                  <th className="px-5 py-3">Absent</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Actions & Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedStudents.map((std) => {
                  const existingMark = currentAssessment
                    ? scopedMarks.find(
                        (m) =>
                          m.assessmentId === currentAssessment.id &&
                          m.studentId === std.id,
                      )
                    : undefined;
                  const isLockedOrVerified =
                    existingMark?.verificationStatus === "verified" ||
                    existingMark?.verificationStatus === "locked";
                  const scoreVal =
                    draftScores[std.id] ??
                    (existingMark ? String(existingMark.obtainedMarks) : "");
                  const absentVal =
                    draftAbsents[std.id] ?? existingMark?.isAbsent ?? false;

                  return (
                    <tr key={std.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-mono font-bold text-teal-700">
                          {std.rollNumber}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {std.registrationNumber}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {std.fullName}
                      </td>
                      <td className="px-5 py-3.5">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={currentAssessment?.maxMarks ?? 100}
                          disabled={
                            !canEditMarks || isLockedOrVerified || absentVal
                          }
                          value={absentVal ? "0" : scoreVal}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [std.id]: e.target.value,
                            }))
                          }
                          placeholder={`0–${currentAssessment?.maxMarks ?? 100}`}
                          className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <input
                          type="checkbox"
                          disabled={!canEditMarks || isLockedOrVerified}
                          checked={absentVal}
                          onChange={(e) =>
                            setDraftAbsents((prev) => ({
                              ...prev,
                              [std.id]: e.target.checked,
                            }))
                          }
                          className="accent-rose-600"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        {existingMark ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                              existingMark.verificationStatus === "locked"
                                ? "bg-slate-900 text-white"
                                : existingMark.verificationStatus === "verified"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : existingMark.verificationStatus ===
                                      "submitted"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-slate-100 text-slate-700",
                            )}
                          >
                            {existingMark.verificationStatus === "locked" && (
                              <Lock className="h-3 w-3" />
                            )}
                            {existingMark.verificationStatus}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not Entered</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEditMarks && !isLockedOrVerified && (
                            <button
                              type="button"
                              onClick={() => handleSaveMark(std.id)}
                              className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                            >
                              Save
                            </button>
                          )}
                          {canEditMarks &&
                            existingMark?.verificationStatus === "draft" && (
                              <button
                                type="button"
                                onClick={() =>
                                  transitionMarkVerification(
                                    existingMark.id,
                                    "submitted",
                                  )
                                }
                                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                Submit
                              </button>
                            )}
                          {canApproveExam &&
                            existingMark?.verificationStatus ===
                              "submitted" && (
                              <button
                                type="button"
                                onClick={() =>
                                  transitionMarkVerification(
                                    existingMark.id,
                                    "verified",
                                  )
                                }
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                Verify
                              </button>
                            )}
                          {canApproveResults &&
                            existingMark?.verificationStatus === "verified" && (
                              <button
                                type="button"
                                onClick={() =>
                                  transitionMarkVerification(
                                    existingMark.id,
                                    "locked",
                                  )
                                }
                                className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-900"
                              >
                                Lock
                              </button>
                            )}
                          {canApproveResults &&
                            existingMark &&
                            isLockedOrVerified && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCorrectingMark(existingMark);
                                  setCorrectionMarks(
                                    String(existingMark.obtainedMarks),
                                  );
                                  setCorrectionReason("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <ShieldAlert className="h-3 w-3" />
                                Correct Marks
                              </button>
                            )}
                          {canDeleteExam &&
                            existingMark &&
                            !isLockedOrVerified && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMark(existingMark.id)}
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete draft marks"
                                aria-label={`Delete marks for ${std.fullName}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RESULTS, GAZETTE, DMC, TRANSCRIPTS & CORRECTIONS */}
      {tab === "results" && (
        <div className="space-y-4">
          {isStudentOnly && studentLibraryClearance && !studentLibraryClearance.isCleared && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <p className="font-semibold">Official results are on hold for library clearance.</p>
              <p className="mt-1">
                Return {studentLibraryClearance.activeIssueCount} outstanding
                book(s) and settle{" "}
                {formatCurrencyPkr(studentLibraryClearance.unpaidFinePkr)} in
                unpaid fines. Contact the college librarian to clear your
                account.
              </p>
            </div>
          )}
          {/* Action Toolbar */}
          <div className="no-print flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    key: "gazette",
                    label: "Result Gazette",
                    icon: FileSpreadsheet,
                  },
                  { key: "dmc", label: "DMC (Mark Sheet)", icon: FileText },
                  {
                    key: "transcript",
                    label: "Official Transcript",
                    icon: Award,
                  },
                  ...(!isStudentOnly
                    ? [
                        {
                          key: "corrections" as const,
                          label: `Correction History (${scopedCorrections.length})`,
                          icon: History,
                        },
                      ]
                    : []),
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setDocView(item.key)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition",
                      docView === item.key
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isStudentOnly && canCompileResults && (
                <>
                  <select
                    value={effectiveResultExamId}
                    onChange={(e) => setResultExamId(e.target.value)}
                    aria-label="Examination to compile"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {scopedExams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCompileResults}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Compile GPA / CGPA
                  </button>
                </>
              )}
              {!isStudentOnly && canApproveResults && effectiveResultExamId && (
                <button
                  type="button"
                  onClick={() => {
                    transitionExamResultsStatus(
                      effectiveResultExamId,
                      "published",
                    );
                    setFeedback({
                      type: "success",
                      text: "Exam results published to student portals & official documents.",
                    });
                  }}
                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Publish Results
                </button>
              )}
              <button
                type="button"
                onClick={() => void openPrintablePdf("Examination Results A4")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Preview / Save PDF
              </button>
            </div>
          </div>

          {/* VIEW A: RESULT GAZETTE */}
          {docView === "gazette" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="no-print mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Select Semester for Gazette:
                </span>
                <select
                  value={effectiveDmcSemesterId}
                  onChange={(e) => setDmcSemesterId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  {scopedSemesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-b border-slate-200 pb-4 text-center">
                <p className="text-xs font-bold tracking-widest text-teal-700 uppercase">
                  {activeInstitution?.name ?? "College"}
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  OFFICIAL SEMESTER RESULT GAZETTE
                </h2>
                <p className="text-xs text-slate-500">
                  Affiliated with {activeInstitution?.affiliation} •{" "}
                  {dmcSemester?.title ?? "Semester"} • Policy:{" "}
                  {activePolicy?.name}
                </p>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Roll / Reg #</th>
                      <th className="px-4 py-2.5">Student Name</th>
                      <th className="px-4 py-2.5">Course Breakdown</th>
                      <th className="px-4 py-2.5">Cr.Hrs</th>
                      <th className="px-4 py-2.5">SGPA</th>
                      {showCgpaInGazette && (
                        <th className="px-4 py-2.5">CGPA</th>
                      )}
                      <th className="px-4 py-2.5">Standing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gazetteRows.map((row) => (
                      <tr key={row.studentId}>
                        <td className="px-4 py-3">
                          <p className="font-mono font-bold text-slate-900">
                            {row.rollNumber}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {row.registrationNumber}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {row.fullName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            S/D of {row.fatherName}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {row.courses.map((c) => (
                              <span
                                key={c.courseCode}
                                className={cn(
                                  "rounded border px-2 py-0.5 font-mono text-[11px]",
                                  c.isPass
                                    ? "border-slate-200 bg-slate-50 text-slate-800"
                                    : "border-rose-200 bg-rose-50 text-rose-700",
                                )}
                              >
                                {c.courseCode}: {c.obtainedMarks}/{c.maxMarks} (
                                <strong>{c.letterGrade}</strong>)
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {row.totalCredits}
                        </td>
                        <td className="px-4 py-3 font-bold text-teal-700">
                          {row.semesterGpa.toFixed(2)}
                        </td>
                        {showCgpaInGazette && (
                          <td className="px-4 py-3 font-bold text-indigo-700">
                            {row.cumulativeCgpa.toFixed(2)}
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                              row.standing === "Pass"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700",
                            )}
                          >
                            {row.standing}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {gazetteRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={showCgpaInGazette ? 7 : 6}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          No compiled results found for this semester yet. Click{" "}
                          <strong>Compile GPA / CGPA</strong> above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW B: DMC (DETAILED MARKS CERTIFICATE) */}
          {docView === "dmc" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
              <div className="no-print mb-5 flex flex-wrap gap-3 border-b border-slate-100 pb-4">
                <label className="text-[10px] font-semibold text-slate-600">
                  Student
                  <select
                    value={effectiveDmcStudentId}
                    onChange={(e) => setDmcStudentId(e.target.value)}
                    className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    {scopedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.rollNumber} — {s.fullName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[10px] font-semibold text-slate-600">
                  Semester
                  <select
                    value={effectiveDmcSemesterId}
                    onChange={(e) => setDmcSemesterId(e.target.value)}
                    className="mt-1 block rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    {scopedSemesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {!dmcLibraryClearance?.isCleared && (
                <div
                  role="status"
                  className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
                >
                  <p className="font-semibold">
                    DMC cannot be released until library clearance is complete.
                  </p>
                  <p className="mt-1">
                    Return {dmcLibraryClearance?.activeIssueCount ?? 0} book(s)
                    and settle{" "}
                    {formatCurrencyPkr(dmcLibraryClearance?.unpaidFinePkr ?? 0)}{" "}
                    in unpaid fines.
                  </p>
                </div>
              )}
              <div className={dmcLibraryClearance?.isCleared ? "" : "hidden"}>
              <div className="border-b-2 border-slate-900 pb-4 text-center">
                <p className="text-sm font-bold tracking-wider text-teal-700 uppercase">
                  {activeInstitution?.name}
                </p>
                <p className="text-xs text-slate-500">
                  Affiliated with {activeInstitution?.affiliation} •{" "}
                  {activeInstitution?.city}
                </p>
                <h2 className="mt-2 text-lg font-bold tracking-tight text-slate-900">
                  DETAILED MARKS CERTIFICATE (DMC)
                </h2>
              </div>

              {dmcStudent && (
                <dl className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-slate-500">Student Name</dt>
                    <dd className="font-bold text-slate-900">
                      {dmcStudent.fullName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Father Name</dt>
                    <dd className="font-semibold text-slate-800">
                      {dmcStudent.fatherName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Registration No.</dt>
                    <dd className="font-mono font-bold text-teal-700">
                      {dmcStudent.registrationNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Roll Number</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {dmcStudent.rollNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Program</dt>
                    <dd className="font-semibold text-slate-800">
                      {dmcProgram?.name ?? "Degree Program"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Semester</dt>
                    <dd className="font-semibold text-slate-800">
                      {dmcSemester?.title ?? "Semester"}
                    </dd>
                  </div>
                </dl>
              )}

              <table className="mt-5 min-w-full divide-y divide-slate-300 border border-slate-300 text-left text-xs">
                <thead className="bg-slate-100 font-bold text-slate-700 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Course Title</th>
                    <th className="px-4 py-2.5">Cr.Hrs</th>
                    {reportMarksOnTranscript && (
                      <>
                        <th className="px-4 py-2.5">Max</th>
                        <th className="px-4 py-2.5">Obtained</th>
                      </>
                    )}
                    <th className="px-4 py-2.5">Grade</th>
                    <th className="px-4 py-2.5">GP</th>
                    <th className="px-4 py-2.5">QP</th>
                    {canDeleteResults && (
                      <th className="px-4 py-2.5 text-right">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {dmcResults.map((res) => {
                    const crs = scopedCourses.find(
                      (c) => c.id === res.courseId,
                    );
                    return (
                      <tr key={res.id}>
                        <td className="px-4 py-2.5 font-mono font-bold">
                          {crs?.courseCode}
                        </td>
                        <td className="px-4 py-2.5 font-medium">
                          {crs?.title}
                        </td>
                        <td className="px-4 py-2.5">{res.creditHours}</td>
                        {reportMarksOnTranscript && (
                          <>
                            <td className="px-4 py-2.5">
                              {res.totalMaxMarks}
                            </td>
                            <td className="px-4 py-2.5 font-semibold">
                              {res.totalObtainedMarks} ({res.percentage}%)
                            </td>
                          </>
                        )}
                        <td className="px-4 py-2.5 font-bold">
                          {res.letterGrade}
                        </td>
                        <td className="px-4 py-2.5">
                          {res.gradePoint.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold">
                          {res.qualityPoints.toFixed(2)}
                        </td>
                        {canDeleteResults && (
                          <td className="px-4 py-2.5 text-right">
                            {res.status === "compiled" && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteCompiledResult(res.id)
                                }
                                className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                title="Delete unverified compiled result"
                                aria-label={`Delete compiled result for ${crs?.courseCode ?? res.courseId}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {dmcResults.length === 0 && (
                    <tr>
                      <td
                        colSpan={
                          canDeleteResults
                            ? reportMarksOnTranscript
                              ? 9
                              : 7
                            : reportMarksOnTranscript
                              ? 8
                              : 6
                        }
                        className="px-4 py-6 text-center text-slate-500"
                      >
                        No compiled course results available for this student in
                        the selected semester.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 text-xs">
                <div>
                  <span className="text-slate-500">Semester GPA (SGPA): </span>
                  <strong className="text-base text-teal-700">
                    {(dmcResults[0]?.semesterGpa ?? 0).toFixed(2)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Cumulative CGPA: </span>
                  <strong className="text-base text-indigo-700">
                    {(dmcResults[0]?.cumulativeCgpa ?? 0).toFixed(2)}
                  </strong>{" "}
                  <span className="text-slate-400">
                    / {activePolicy?.cgpaScale.toFixed(2) ?? "4.00"}
                  </span>
                </div>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 pt-6 text-center text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-2">
                  Prepared By (Exam Branch)
                </div>
                <div className="border-t border-slate-400 pt-2">
                  Controller of Examinations
                </div>
                <div className="border-t border-slate-400 pt-2">
                  Principal ({activeInstitution?.code})
                </div>
              </div>
              </div>
            </div>
          )}

          {/* VIEW C: OFFICIAL ACADEMIC TRANSCRIPT */}
          {docView === "transcript" && transcriptStudent && transcriptData && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
              <div className="no-print mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                <span className="text-xs font-semibold text-slate-600">
                  Select Student for Official Transcript:
                </span>
                <select
                  value={effectiveTranscriptStudentId}
                  onChange={(e) => setTranscriptStudentId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  {scopedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.rollNumber} — {s.fullName}
                    </option>
                  ))}
                </select>
              </div>

              {!transcriptLibraryClearance?.isCleared && (
                <div
                  role="status"
                  className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
                >
                  <p className="font-semibold">
                    Transcript cannot be released until library clearance is
                    complete.
                  </p>
                  <p className="mt-1">
                    Return {transcriptLibraryClearance?.activeIssueCount ?? 0}{" "}
                    book(s) and settle{" "}
                    {formatCurrencyPkr(
                      transcriptLibraryClearance?.unpaidFinePkr ?? 0,
                    )}{" "}
                    in unpaid fines.
                  </p>
                </div>
              )}
              <div
                className={transcriptLibraryClearance?.isCleared ? "" : "hidden"}
              >
              <div className="border-b-2 border-slate-900 pb-4 text-center">
                <p className="text-sm font-bold tracking-wider text-teal-700 uppercase">
                  {activeInstitution?.name}
                </p>
                <p className="text-xs text-slate-500">
                  Affiliated with {activeInstitution?.affiliation}
                </p>
                <h2 className="mt-2 text-lg font-bold text-slate-900">
                  OFFICIAL ACADEMIC TRANSCRIPT
                </h2>
              </div>

              <dl className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-slate-500">Student Name</dt>
                  <dd className="font-bold text-slate-900">
                    {transcriptStudent.fullName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Registration #</dt>
                  <dd className="font-mono font-bold text-teal-700">
                    {transcriptStudent.registrationNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Roll #</dt>
                  <dd className="font-mono font-bold">
                    {transcriptStudent.rollNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Program</dt>
                  <dd className="font-semibold">
                    {transcriptProgram?.name ?? "Degree Program"}
                  </dd>
                </div>
              </dl>

              {transcriptData.transferCredits.length > 0 && (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <h3 className="text-xs font-bold text-amber-900 uppercase">
                    Transferred Course Credits (
                    {activePolicy?.includeTransferInCgpa
                      ? "Included in CGPA per Policy"
                      : "Counted Toward Earned Credits Only — Excluded from CGPA"}
                    )
                  </h3>
                  <table className="mt-2 min-w-full divide-y divide-amber-200 text-left text-xs">
                    <thead>
                      <tr className="text-[11px] font-semibold text-amber-900">
                        <th className="py-1.5">Code</th>
                        <th className="py-1.5">Course Title</th>
                        <th className="py-1.5">Source Institution</th>
                        <th className="py-1.5">Cr.Hrs</th>
                        <th className="py-1.5">Grade (GP)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100">
                      {transcriptData.transferCredits.map((tc) => (
                        <tr key={tc.id}>
                          <td className="py-1.5 font-mono font-bold">
                            {tc.courseCode}
                          </td>
                          <td className="py-1.5">{tc.courseTitle}</td>
                          <td className="py-1.5 text-slate-600">
                            {tc.sourceInstitution}
                          </td>
                          <td className="py-1.5">{tc.creditHours}</td>
                          <td className="py-1.5 font-semibold">
                            {tc.gradeEarned} ({tc.gradePoints.toFixed(2)})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-5 space-y-4">
                {transcriptData.semesterBlocks.map((block) => (
                  <div
                    key={block.semesterId}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <div className="flex items-center justify-between bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800">
                      <span>{block.semesterTitle}</span>
                      <span>
                        Cr.Hrs: {block.semesterCredits} • SGPA:{" "}
                        {block.semesterGpa.toFixed(2)}
                      </span>
                    </div>
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-2">Code</th>
                          <th className="px-4 py-2">Course Title</th>
                          <th className="px-4 py-2">Cr.Hrs</th>
                          {reportMarksOnTranscript && (
                            <th className="px-4 py-2">Marks</th>
                          )}
                          <th className="px-4 py-2">Grade</th>
                          <th className="px-4 py-2">GP</th>
                          <th className="px-4 py-2">QP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {block.courses.map((c) => (
                          <tr key={`${block.semesterId}-${c.courseCode}`}>
                            <td className="px-4 py-2 font-mono font-bold">
                              {c.courseCode}
                            </td>
                            <td className="px-4 py-2">
                              {c.courseTitle}{" "}
                              {c.isRepeat && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Repeated
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2">{c.creditHours}</td>
                            {reportMarksOnTranscript && (
                              <td className="px-4 py-2">
                                {c.totalObtainedMarks}/{c.totalMaxMarks}
                              </td>
                            )}
                            <td className="px-4 py-2 font-bold">
                              {c.letterGrade}
                            </td>
                            <td className="px-4 py-2">
                              {c.gradePoint.toFixed(2)}
                            </td>
                            <td className="px-4 py-2 font-semibold">
                              {c.qualityPoints.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-slate-900 p-5 text-xs text-white sm:grid-cols-4">
                <div>
                  <p className="text-slate-400">Institutional Credits</p>
                  <p className="mt-1 text-base font-bold">
                    {transcriptData.earnedInstitutionalCredits}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Transferred Credits</p>
                  <p className="mt-1 text-base font-bold">
                    {transcriptData.transferredCredits}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Total Completed Credits</p>
                  <p className="mt-1 text-base font-bold">
                    {transcriptData.totalCompletedCredits}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Cumulative CGPA</p>
                  <p className="mt-1 text-base font-bold text-teal-400">
                    {transcriptData.cumulativeCgpa.toFixed(2)} /{" "}
                    {activePolicy?.cgpaScale.toFixed(2) ?? "4.00"}
                  </p>
                </div>
              </div>
              </div>
            </div>
          )}

          {/* VIEW D: RESULT CORRECTION HISTORY */}
          {docView === "corrections" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
                <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                  Immutable Result Correction Audit Log
                </h2>
              </div>
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Course / Assessment</th>
                    <th className="px-5 py-3">Marks Change</th>
                    <th className="px-5 py-3">Grade Change</th>
                    <th className="px-5 py-3">Justification & Approver</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedCorrections.map((c) => {
                    const std = scopedStudents.find((s) => s.id === c.studentId);
                    return (
                      <tr key={c.id}>
                        <td className="px-5 py-3.5 text-slate-500">
                          {formatShortDate(c.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {std?.fullName ?? c.studentId}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-mono font-bold text-teal-700">
                            {c.courseCode}
                          </span>{" "}
                          — {c.assessmentTitle}
                        </td>
                        <td className="px-5 py-3.5 font-mono">
                          <span className="text-rose-600">{c.oldMarks}</span> →{" "}
                          <span className="font-bold text-emerald-700">
                            {c.newMarks}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono font-bold">
                          {c.oldGrade} → {c.newGrade}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-slate-800">{c.reason}</p>
                          <p className="text-[11px] text-slate-500">
                            Approved by {c.approvedByName}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CONFIGURABLE GRADING POLICIES */}
      {tab === "policies" && activePolicy && (
        <div className="grid gap-6 lg:grid-cols-12">
          <FormDisclosure
            title="Grading & CGPA Policy"
            className="lg:col-span-5"
          >
          <form
            onSubmit={handleSavePolicy}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Institutional Grading & CGPA Policy
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Policy Name
              </label>
              <input
                type="text"
                disabled={!canEditMarks}
                value={polName || activePolicy.name}
                onChange={(e) => setPolName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Passing Percentage (%)
                </label>
                <input
                  type="number"
                  disabled={!canEditMarks}
                  value={polPassing}
                  onChange={(e) => setPolPassing(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Repeat Course Rule
                </label>
                <select
                  disabled={!canEditMarks}
                  value={polRepeatRule}
                  onChange={(e) =>
                    setPolRepeatRule(e.target.value as RepeatCourseRule)
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="latest_attempt">Latest Attempt Replaces</option>
                  <option value="highest_grade">Highest Grade Kept</option>
                  <option value="average_attempts">Average All Attempts</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                disabled={!canEditMarks}
                checked={polIncludeTransfer}
                onChange={(e) => setPolIncludeTransfer(e.target.checked)}
                className="accent-teal-600"
              />
              Include Transferred Course Grades in Cumulative CGPA
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                disabled={!canEditMarks}
                checked={polSepPass}
                onChange={(e) => setPolSepPass(e.target.checked)}
                className="accent-teal-600"
              />
              Require Passing Midterm & Final Separately
            </label>
            <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-900">
              <p>
                Course percentages are rounded to{" "}
                {activePolicy.percentageRounding === "nearest_integer"
                  ? "the nearest whole number"
                  : "two decimal places"}{" "}
                before grade assignment.
              </p>
              {!reportMarksOnTranscript && (
                <p>
                  Marks and percentages are omitted from DMCs and official
                  transcripts; letter grades and grade points remain visible.
                </p>
              )}
              {activePolicy.promotionCgpaBySemester &&
                activePolicy.promotionCgpaBySemester.length > 0 && (
                  <div>
                    <p className="font-semibold">
                      ADP (2-year) minimum CGPA for promotion
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {activePolicy.promotionCgpaBySemester.map(
                        (minimumCgpa, index) => (
                          <span key={index}>
                            Semester {index + 1}: {minimumCgpa.toFixed(2)}
                          </span>
                        ),
                      )}
                    </div>
                    <p className="mt-1">
                      The supplied policy gives promotion thresholds for the
                      2-year program only.
                    </p>
                  </div>
                )}
            </div>
            {canEditMarks && (
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Save Policy & Recalculate CGPA
              </button>
            )}
          </form>
          </FormDisclosure>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                Configured Letter Grade & GPA Scale ({activePolicy.cgpaScale.toFixed(2)} Scale)
              </h2>
            </div>
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Percentage Range</th>
                  <th className="px-5 py-3">Letter Grade</th>
                  <th className="px-5 py-3">Grade Point</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activePolicy.scaleRules.map((rule) => {
                  const highestGradePoint =
                    rule.gradePoint +
                    (rule.maxPercentage - rule.minPercentage) *
                      (rule.gradePointIncrement ?? 0);
                  return (
                    <tr key={rule.id}>
                      <td className="px-5 py-2.5 font-mono">
                        {rule.minPercentage}% – {rule.maxPercentage}%
                      </td>
                      <td className="px-5 py-2.5 font-bold text-slate-900">
                        {rule.letterGrade}
                      </td>
                      <td className="px-5 py-2.5 font-semibold text-teal-700">
                        {rule.gradePoint.toFixed(2)}
                        {highestGradePoint !== rule.gradePoint &&
                          ` – ${highestGradePoint.toFixed(2)}`}
                      </td>
                      <td className="px-5 py-2.5">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            rule.isPassing
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700",
                          )}
                        >
                          {rule.remarks ?? (rule.isPassing ? "Pass" : "Fail")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {activePolicy.percentageRounding === "nearest_integer" && (
                  <>
                    <tr>
                      <td className="px-5 py-2.5">Incomplete</td>
                      <td className="px-5 py-2.5 font-bold text-slate-900">
                        I
                      </td>
                      <td className="px-5 py-2.5">—</td>
                      <td className="px-5 py-2.5">Incomplete</td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5">Withdrawal</td>
                      <td className="px-5 py-2.5 font-bold text-slate-900">
                        W
                      </td>
                      <td className="px-5 py-2.5">—</td>
                      <td className="px-5 py-2.5">Withdrawn</td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {tab === "policies" && !activePolicy && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-xs text-amber-900"
        >
          No grading policy is configured for this college, so examinations
          cannot be scheduled until its policy is added.
        </div>
      )}

      {/* RESULT CORRECTION MODAL */}
      <Modal
        open={Boolean(correctingMark)}
        onClose={() => setCorrectingMark(null)}
        title="Controlled Result / Marks Correction"
        subtitle="Verified or locked marks require an audited justification and automatically recompute GPA/CGPA."
      >
        {correctingMark && (
          <form onSubmit={handleApplyCorrection} className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Previous Marks: <strong>{correctingMark.obtainedMarks}</strong>{" "}
              (Status: {correctingMark.verificationStatus})
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Corrected Marks
              </label>
              <input
                type="number"
                step="0.5"
                min={0}
                value={correctionMarks}
                onChange={(e) => setCorrectionMarks(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mandatory Audit Reason
              </label>
              <textarea
                rows={3}
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="e.g. Rechecking approved by Controller — Question 3 marks missed during totaling."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectingMark(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Approve & Log Correction
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
