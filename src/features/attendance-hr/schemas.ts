import { z } from "zod";
import { isValidPakistaniIdentityNumber } from "@/lib/pakistan-identity";

export const markStudentAttendanceSchema = z.object({
  institutionId: z.string().min(1, "Select a college."),
  attendanceDate: z.string().min(1, "Attendance date is required."),
  courseOfferingId: z.string().min(1, "Select a course offering."),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(["present", "absent", "late", "leave"]),
        remarks: z.string().nullable().optional(),
      }),
    )
    .min(1, "Provide at least one student attendance entry."),
});

export type MarkStudentAttendanceInput = z.infer<
  typeof markStudentAttendanceSchema
>;

export const markEmployeeAttendanceSchema = z.object({
  institutionId: z.string().min(1, "Select a college."),
  attendanceDate: z.string().min(1, "Attendance date is required."),
  employeeId: z.string().min(1, "Select an employee."),
  status: z.enum(["present", "absent", "late", "leave"]),
  remarks: z.string().nullable().optional(),
});

export type MarkEmployeeAttendanceInput = z.infer<
  typeof markEmployeeAttendanceSchema
>;

export const createEmployeeSchema = z.object({
  institutionId: z.string().min(1, "Select a college."),
  departmentId: z.string().nullable().optional(),
  employeeCode: z.string().trim().min(3, "Employee code is required."),
  fullName: z.string().trim().min(3, "Full name is required."),
  identityCountry: z.enum(["PK", "OTHER"]).default("PK"),
  cnic: z.string().trim().min(1, "Enter an identity number."),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().min(7, "Phone number is required."),
  designation: z.string().trim().min(2, "Designation is required."),
  employeeType: z.enum(["faculty", "staff", "administration"]),
  qualification: z.string().trim().min(2, "Qualification is required."),
  specialization: z.string().trim().nullable().optional(),
  isVisiting: z.boolean().default(false),
  experienceYears: z.number().min(0).max(60),
  joiningDate: z.string().min(1, "Joining date is required."),
  baseSalaryPkr: z.number().min(0, "Base salary cannot be negative."),
}).superRefine((data, ctx) => {
  if (
    data.identityCountry === "PK" &&
    !isValidPakistaniIdentityNumber(data.cnic)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["cnic"],
      message: "Enter all 13 CNIC digits (e.g. 54400-1234567-1).",
    });
  }
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const submitLeaveRequestSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college."),
    employeeId: z.string().min(1, "Select an employee."),
    leaveType: z.enum(["casual", "medical", "earned", "academic", "unpaid"]),
    startDate: z.string().min(1, "Start date is required."),
    endDate: z.string().min(1, "End date is required."),
    reason: z.string().trim().min(5, "Provide a brief leave reason."),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  });

export type SubmitLeaveRequestInput = z.infer<typeof submitLeaveRequestSchema>;

export const createSalaryRecordSchema = z.object({
  institutionId: z.string().min(1, "Select a college."),
  employeeId: z.string().min(1, "Select an employee."),
  salaryMonth: z.string().regex(/^\d{4}-\d{2}-01$/, "Use YYYY-MM-01 month format."),
  grossSalaryPkr: z.number().min(0),
  allowancesPkr: z.number().min(0).default(0),
  deductionsPkr: z.number().min(0).default(0),
});

export type CreateSalaryRecordInput = z.infer<typeof createSalaryRecordSchema>;
