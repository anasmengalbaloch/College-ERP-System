import { z } from "zod";
import { isValidPakistaniIdentityNumber } from "@/lib/pakistan-identity";

const identityDetails = {
  identityCountry: z.enum(["PK", "OTHER"]).default("PK"),
  cnicOrBForm: z.string().trim().min(1, "Enter a CNIC / B-Form number."),
};

function validateIdentityNumber(
  data: { identityCountry: "PK" | "OTHER"; cnicOrBForm: string },
  ctx: z.RefinementCtx,
) {
  if (
    data.identityCountry === "PK" &&
    !isValidPakistaniIdentityNumber(data.cnicOrBForm)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["cnicOrBForm"],
      message: "Enter all 13 CNIC / B-Form digits (e.g. 54400-1234567-1).",
    });
  }
}

function validatePreviousEducation(
  data: {
    previousInstitution?: string;
    previousQualificationTitle?: string;
    previousBoardOrUniversity?: string;
    previousPassingYear?: number;
    previousRollNumber?: string;
    previousMarksObtained?: number;
    previousMarksTotal?: number;
    previousGradeOrDivision?: string;
    isTransferApplicant?: boolean;
    isTransferStudent?: boolean;
  },
  ctx: z.RefinementCtx,
) {
  const isTransfer = data.isTransferApplicant || data.isTransferStudent;
  if (!isTransfer) return;

  const requiredFields = [
    ["previousInstitution", data.previousInstitution],
    ["previousQualificationTitle", data.previousQualificationTitle],
    ["previousBoardOrUniversity", data.previousBoardOrUniversity],
    ["previousPassingYear", data.previousPassingYear],
    ["previousRollNumber", data.previousRollNumber],
    ["previousMarksObtained", data.previousMarksObtained],
    ["previousMarksTotal", data.previousMarksTotal],
    ["previousGradeOrDivision", data.previousGradeOrDivision],
  ] as const;

  for (const [field, value] of requiredFields) {
    if (value === undefined || value === null || value === "") {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: "Required for transfer / migration records.",
      });
    }
  }

  if (
    data.previousMarksObtained !== undefined &&
    data.previousMarksTotal !== undefined &&
    data.previousMarksObtained > data.previousMarksTotal
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["previousMarksObtained"],
      message: "Obtained marks cannot exceed total marks.",
    });
  }
}

export const admissionApplicationSchema = z.object({
  institutionId: z.string().min(1, "Select a college"),
  fullName: z.string().trim().min(3, "Applicant full name is required"),
  fatherName: z.string().trim().min(3, "Father/Guardian name is required"),
  ...identityDetails,
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().min(7, "Enter a valid phone number"),
  gender: z.enum(["male", "female", "other"]),
  domicileDistrict: z.string().trim().min(2, "Domicile district is required"),
  address: z.string().trim().min(5, "Residential address is required"),
  programId: z.string().min(1, "Select a degree program"),
  academicSessionId: z.string().min(1, "Select an academic session"),
  source: z.enum(["online", "manual"]),
  isTransferApplicant: z.boolean().default(false),
  previousInstitution: z.string().trim().optional(),
  previousQualificationTitle: z.string().trim().optional(),
  previousBoardOrUniversity: z.string().trim().optional(),
  previousPassingYear: z.coerce.number().int().min(1980).max(2035).optional(),
  previousRollNumber: z.string().trim().optional(),
  previousMarksObtained: z.coerce.number().min(0).optional(),
  previousMarksTotal: z.coerce.number().min(1).optional(),
  previousGradeOrDivision: z.string().trim().optional(),
}).superRefine((data, ctx) => {
  validateIdentityNumber(data, ctx);
  validatePreviousEducation(data, ctx);
});

export type AdmissionApplicationInput = z.infer<
  typeof admissionApplicationSchema
>;

export const registerStudentSchema = z.object({
  institutionId: z.string().min(1, "Select a college"),
  fullName: z.string().trim().min(3, "Student full name is required"),
  fatherName: z.string().trim().min(3, "Father/Guardian name is required"),
  ...identityDetails,
  dateOfBirth: z.string().min(4, "Date of birth is required"),
  gender: z.enum(["male", "female", "other"]),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().min(7, "Student phone is required"),
  guardianPhone: z.string().trim().min(7, "Guardian phone is required"),
  domicileDistrict: z.string().trim().min(2, "Domicile district is required"),
  address: z.string().trim().min(5, "Residential address is required"),
  departmentId: z.string().min(1, "Select a department"),
  programId: z.string().min(1, "Select a degree program"),
  academicSessionId: z.string().min(1, "Select an academic session"),
  currentSemesterNumber: z.coerce.number().int().min(1).max(16),
  sectionId: z.string().nullable(),
  isTransferStudent: z.boolean().default(false),
  previousInstitution: z.string().trim().optional(),
  previousQualificationTitle: z.string().trim().optional(),
  previousBoardOrUniversity: z.string().trim().optional(),
  previousPassingYear: z.coerce.number().int().min(1980).max(2035).optional(),
  previousRollNumber: z.string().trim().optional(),
  previousMarksObtained: z.coerce.number().min(0).optional(),
  previousMarksTotal: z.coerce.number().min(1).optional(),
  previousGradeOrDivision: z.string().trim().optional(),
}).superRefine((data, ctx) => {
  validateIdentityNumber(data, ctx);
  validatePreviousEducation(data, ctx);
});

export type RegisterStudentInput = z.infer<typeof registerStudentSchema>;

export const previousAcademicSchema = z.object({
  institutionId: z.string().min(1),
  studentId: z.string().min(1),
  qualificationTitle: z.string().trim().min(2, "Qualification title required"),
  boardOrUniversity: z.string().trim().min(2, "Board/University required"),
  passingYear: z.coerce.number().int().min(1980).max(2035),
  rollNumber: z.string().trim().min(1, "Board roll number required"),
  obtainedMarks: z.coerce.number().min(0),
  totalMarks: z.coerce.number().min(1),
  gradeOrDivision: z.string().trim().min(1, "Grade or division required"),
});

export type PreviousAcademicInput = z.infer<typeof previousAcademicSchema>;

export const transferCreditSchema = z.object({
  institutionId: z.string().min(1),
  studentId: z.string().min(1),
  sourceInstitution: z.string().trim().min(2, "Previous university/college required"),
  courseCode: z.string().trim().min(2, "Course code required"),
  courseTitle: z.string().trim().min(2, "Course title required"),
  creditHours: z.coerce.number().min(0.5).max(10),
  gradeEarned: z.string().trim().min(1, "Grade required"),
  gradePoints: z.coerce.number().min(0).max(4),
  includedInCgpa: z.boolean().default(false),
});

export type TransferCreditInput = z.infer<typeof transferCreditSchema>;
