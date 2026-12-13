import { z } from "zod";

export const createExaminationSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college"),
    semesterId: z.string().min(1, "Select a semester"),
    gradingPolicyId: z.string().min(1, "Select a grading policy"),
    title: z.string().trim().min(4, "Examination title is required"),
    examType: z.enum([
      "midterm",
      "final",
      "practical",
      "supplementary",
      "consolidated",
    ]),
    startDate: z.string().min(4, "Start date is required"),
    endDate: z.string().min(4, "End date is required"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type CreateExaminationInput = z.infer<typeof createExaminationSchema>;

export const updateExaminationSchema = createExaminationSchema.extend({
  examinationId: z.string().min(1),
});

export type UpdateExaminationInput = z.infer<typeof updateExaminationSchema>;

export const createAssessmentSchema = z
  .object({
    institutionId: z.string().min(1),
    examinationId: z.string().min(1, "Select an examination"),
    courseOfferingId: z.string().min(1, "Select a course offering"),
    componentType: z.enum([
      "midterm",
      "final",
      "practical",
      "sessional",
      "quiz",
      "assignment",
      "viva",
    ]),
    title: z.string().trim().min(3, "Assessment title is required"),
    maxMarks: z.coerce.number().min(1).max(500),
    weightagePct: z.coerce.number().min(1).max(100),
    passingMarks: z.coerce.number().min(0).max(500),
    examDate: z.string().min(4, "Exam date is required"),
  })
  .refine((d) => d.passingMarks <= d.maxMarks, {
    message: "Passing marks cannot exceed maximum marks",
    path: ["passingMarks"],
  });

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;

export const updateAssessmentSchema = createAssessmentSchema.extend({
  assessmentId: z.string().min(1),
});

export type UpdateAssessmentInput = z.infer<typeof updateAssessmentSchema>;

export const upsertMarkEntrySchema = z.object({
  institutionId: z.string().min(1),
  assessmentId: z.string().min(1),
  courseOfferingId: z.string().min(1),
  studentId: z.string().min(1),
  obtainedMarks: z.coerce.number().min(0).max(500),
  isAbsent: z.boolean().default(false),
  isExempted: z.boolean().default(false),
});

export type UpsertMarkEntryInput = z.infer<typeof upsertMarkEntrySchema>;

export const resultCorrectionSchema = z.object({
  institutionId: z.string().min(1),
  markId: z.string().min(1, "Select a mark record to correct"),
  newMarks: z.coerce.number().min(0).max(500),
  reason: z
    .string()
    .trim()
    .min(8, "Provide a clear justification (at least 8 characters)"),
});

export type ResultCorrectionInput = z.infer<typeof resultCorrectionSchema>;

export const updateGradingPolicySchema = z.object({
  policyId: z.string().min(1),
  institutionId: z.string().min(1),
  name: z.string().trim().min(3, "Policy name is required"),
  passingPercentage: z.coerce.number().min(1).max(95),
  repeatCourseRule: z.enum([
    "latest_attempt",
    "highest_grade",
    "average_attempts",
  ]),
  includeTransferInCgpa: z.boolean(),
  requireSeparateMidFinalPass: z.boolean(),
});

export type UpdateGradingPolicyInput = z.infer<
  typeof updateGradingPolicySchema
>;
