import { z } from "zod";

export const degreeLevelSchema = z.enum([
  "BS",
  "ADP",
  "MS",
  "OTHER",
  "INTERMEDIATE",
]);
export const institutionStatusSchema = z.enum(["active", "pending", "suspended", "inactive"]);
export const subscriptionTierSchema = z.enum(["starter", "standard", "enterprise", "trial"]);

export const createInstitutionSchema = z.object({
  name: z.string().trim().min(4, "College name must be at least 4 characters"),
  code: z
    .string()
    .trim()
    .min(2, "Short code must be at least 2 characters")
    .max(12, "Short code cannot exceed 12 characters")
    .regex(/^[A-Za-z0-9-]+$/, "Short code can only contain letters, numbers, and hyphens")
    .transform((v) => v.toUpperCase()),
  city: z.string().trim().min(2, "City is required"),
  province: z.string().trim().min(2, "Province / State is required"),
  affiliation: z.string().trim().min(3, "Affiliating university or board is required"),
  establishedYear: z.coerce
    .number()
    .int()
    .min(1850, "Enter a valid establishment year")
    .max(2030, "Establishment year cannot be in the far future"),
  principalName: z.string().trim().min(3, "Principal name is required"),
  contactEmail: z.string().trim().email("Enter a valid official email address"),
  contactPhone: z.string().trim().min(7, "Enter a valid contact phone number"),
  subscriptionTier: subscriptionTierSchema,
  supportedPrograms: z
    .array(degreeLevelSchema)
    .min(1, "Select at least one supported degree program"),
  initialStatus: z.enum(["active", "pending"]),
  challanPrefix: z
    .string()
    .trim()
    .min(2, "Challan prefix must be 2–6 characters")
    .max(6, "Challan prefix must be 2–6 characters")
    .transform((v) => v.toUpperCase()),
});

export type CreateInstitutionInput = z.infer<typeof createInstitutionSchema>;

export const updateInstitutionSettingsSchema = z.object({
  principalName: z.string().trim().min(3, "Principal name is required"),
  contactEmail: z.string().trim().email("Enter a valid email address"),
  contactPhone: z.string().trim().min(7, "Enter a valid phone number"),
  activeSession: z.string().trim().min(4, "Active academic session is required"),
  challanPrefix: z
    .string()
    .trim()
    .min(2, "Challan prefix must be 2–6 characters")
    .max(6, "Challan prefix must be 2–6 characters")
    .transform((v) => v.toUpperCase()),
  scaleName: z.string().trim().min(3, "Grading scale name is required"),
  passingPercentage: z.coerce
    .number()
    .min(30, "Passing percentage must be at least 30%")
    .max(80, "Passing percentage cannot exceed 80%"),
  minAttendancePercentage: z.coerce
    .number()
    .min(50, "Minimum attendance must be at least 50%")
    .max(95, "Minimum attendance cannot exceed 95%"),
  includeTransferCreditsInCgpa: z.boolean(),
});

export type UpdateInstitutionSettingsInput = z.infer<typeof updateInstitutionSettingsSchema>;
