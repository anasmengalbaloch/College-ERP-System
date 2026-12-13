import { z } from "zod";

export const createDepartmentSchema = z.object({
  institutionId: z.string().min(1, "Select a college"),
  code: z
    .string()
    .trim()
    .min(2, "Department code must be 2–12 characters")
    .max(12, "Department code must be 2–12 characters")
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers, or hyphens only"),
  name: z.string().trim().min(3, "Department name is required"),
  facultyGroup: z.string().trim().min(2, "Faculty group is required"),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;

export const createProgramSchema = z.object({
  institutionId: z.string().min(1, "Select a college"),
  departmentId: z.string().min(1, "Select a department"),
  code: z
    .string()
    .trim()
    .min(2, "Program code is required")
    .max(16, "Program code max 16 characters")
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers, or hyphens only"),
  name: z.string().trim().min(3, "Program title is required"),
  degreeLevel: z.enum(["BS", "ADP", "MS", "OTHER", "INTERMEDIATE"]),
  totalSemesters: z.coerce.number().int().min(1).max(16),
  durationYears: z.coerce.number().min(0.5).max(8),
  minCreditHours: z.coerce.number().int().min(0).max(240),
}).superRefine((program, context) => {
  if (program.degreeLevel === "INTERMEDIATE") {
    if (program.totalSemesters !== 2) {
      context.addIssue({
        code: "custom",
        message: "Intermediate programs must have Part I and Part II.",
        path: ["totalSemesters"],
      });
    }
    if (program.durationYears !== 2) {
      context.addIssue({
        code: "custom",
        message: "Intermediate programs must have a two-year duration.",
        path: ["durationYears"],
      });
    }
    if (program.minCreditHours !== 0) {
      context.addIssue({
        code: "custom",
        message: "Intermediate programs do not use credit hours.",
        path: ["minCreditHours"],
      });
    }
  } else if (program.minCreditHours < 12) {
    context.addIssue({
      code: "custom",
      message: "Degree programs must require at least 12 credit hours.",
      path: ["minCreditHours"],
    });
  }
});

export type CreateProgramInput = z.infer<typeof createProgramSchema>;

export const createAcademicSessionSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college"),
    code: z.string().trim().min(3, "Session code is required (e.g. FALL-2026)"),
    title: z.string().trim().min(3, "Session title is required (e.g. Fall 2026)"),
    startDate: z.string().min(4, "Start date is required"),
    endDate: z.string().min(4, "End date is required"),
    isCurrent: z.boolean().default(false),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type CreateAcademicSessionInput = z.infer<
  typeof createAcademicSessionSchema
>;

export const createSemesterSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college"),
    academicSessionId: z.string().min(1, "Select an academic session"),
    programId: z.string().nullable(),
    semesterNumber: z.coerce.number().int().min(1).max(16),
    title: z.string().trim().min(2, "Semester title is required"),
    startDate: z.string().min(4, "Start date is required"),
    endDate: z.string().min(4, "End date is required"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export type CreateSemesterInput = z.infer<typeof createSemesterSchema>;

export const createSectionSchema = z.object({
  institutionId: z.string().min(1, "Select a college"),
  programId: z.string().min(1, "Select a program"),
  academicSessionId: z.string().min(1, "Select an academic session"),
  name: z.string().trim().min(1, "Section name is required (e.g. Section A)"),
  shift: z.enum(["morning", "evening", "weekend"]),
  capacity: z.coerce.number().int().min(5).max(300),
});

export type CreateSectionInput = z.infer<typeof createSectionSchema>;
