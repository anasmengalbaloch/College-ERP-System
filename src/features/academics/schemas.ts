import { z } from "zod";

export const createCourseSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college"),
    departmentId: z.string().min(1, "Select a department"),
    courseCode: z
      .string()
      .trim()
      .min(3, "Course code is required (e.g. CS-101)")
      .max(16)
      .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers, or hyphens only"),
    title: z.string().trim().min(3, "Course title is required"),
    theoryCredits: z.coerce.number().min(0).max(8),
    labCredits: z.coerce.number().min(0).max(4),
    prerequisiteCourseId: z.string().nullable().default(null),
  })
  .refine((d) => d.theoryCredits + d.labCredits > 0, {
    message: "Total credit hours (theory + lab) must be greater than 0",
    path: ["theoryCredits"],
  });

export type CreateCourseInput = z.infer<typeof createCourseSchema>;

export const createStudySchemeSchema = z.object({
  institutionId: z.string().min(1),
  programId: z.string().min(1, "Select a program"),
  academicSessionId: z.string().min(1, "Select an academic session"),
  semesterNumber: z.coerce.number().int().min(1).max(16),
  courseId: z.string().min(1, "Select a course"),
  isElective: z.boolean().default(false),
});

export type CreateStudySchemeInput = z.infer<typeof createStudySchemeSchema>;

export const createCourseOfferingSchema = z.object({
  institutionId: z.string().min(1),
  courseId: z.string().min(1, "Select a course"),
  semesterId: z.string().min(1, "Select a semester"),
  sectionId: z.string().nullable().default(null),
  maxMarks: z.coerce.number().min(10).max(500).default(100),
});

export type CreateCourseOfferingInput = z.infer<
  typeof createCourseOfferingSchema
>;

export const createAllocationSchema = z
  .object({
    institutionId: z.string().min(1),
    courseOfferingId: z.string().min(1, "Select a course offering"),
    teacherUserId: z.string().min(1).optional(),
    teacherEmployeeId: z.string().min(1).optional(),
    isPrimary: z.boolean().default(true),
  })
  .refine(
    (input) => Boolean(input.teacherUserId) !== Boolean(input.teacherEmployeeId),
    {
      message: "Select one active teacher account or faculty employee.",
      path: ["teacherUserId"],
    },
  );

export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;

export const createTimetableSlotSchema = z
  .object({
    institutionId: z.string().min(1),
    courseOfferingId: z.string().min(1, "Select a course offering"),
    dayOfWeek: z.coerce.number().int().min(1).max(6),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
    roomLabel: z.string().trim().min(2, "Room label is required (e.g. Lab 1)"),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "End time must be after start time",
    path: ["endTime"],
  });

export type CreateTimetableSlotInput = z.infer<
  typeof createTimetableSlotSchema
>;
