import { z } from "zod";

export const userRoleSchema = z.enum([
  "platform_super_admin",
  "college_admin",
  "principal",
  "admission_officer",
  "exam_controller",
  "accountant",
  "hod",
  "teacher",
  "student",
  "librarian",
]);

export const createUserSchema = z
  .object({
    fullName: z.string().trim().min(3, "Full name must be at least 3 characters"),
    email: z.string().trim().email("Enter a valid official email address"),
    phone: z.string().trim().min(7, "Enter a valid contact phone number"),
    designation: z.string().trim().min(2, "Designation is required"),
    roles: z.array(userRoleSchema).min(1, "Assign at least one system role"),
    institutionId: z.string().nullable(),
    departmentScope: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      const isSuperAdmin = data.roles.includes("platform_super_admin");
      if (isSuperAdmin) return true;
      return Boolean(data.institutionId && data.institutionId.trim().length > 0);
    },
    {
      message: "Non-Super-Admin users must be assigned to a specific college.",
      path: ["institutionId"],
    },
  );

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email("Enter the email address registered with Quick Campus"),
});

export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestSchema>;
