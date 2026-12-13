import { z } from "zod";

export const createFeeStructureSchema = z.object({
  institutionId: z.string().min(1, "Select a college."),
  programId: z.string().nullable().optional(),
  academicSessionId: z.string().nullable().optional(),
  semesterNumber: z.number().int().min(1).max(12).nullable().optional(),
  level: z.enum(["intermediate", "bs"]).nullable().optional(),
  category: z.enum(["science", "arts"]).nullable().optional(),
  feeHead: z.enum([
    "admission",
    "tuition",
    "semester",
    "examination",
    "registration",
    "library",
    "other",
  ]),
  title: z.string().trim().min(3, "Fee item title must be at least 3 characters."),
  amountPkr: z.number().min(0, "Amount cannot be negative."),
  isRecurring: z.boolean(),
});

export type CreateFeeStructureInput = z.infer<typeof createFeeStructureSchema>;

export const createFeeConcessionSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college."),
    studentId: z.string().min(1, "Select a student."),
    title: z.string().trim().min(3, "Enter scholarship/concession title."),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: z.number().positive("Discount value must be greater than 0."),
    validFrom: z.string().min(1, "Valid-from date is required."),
    validUntil: z.string().nullable().optional(),
  })
  .refine(
    (data) => data.discountType !== "percentage" || data.discountValue <= 100,
    {
      message: "Percentage concession cannot exceed 100%.",
      path: ["discountValue"],
    },
  )
  .refine(
    (data) => !data.validUntil || data.validUntil >= data.validFrom,
    {
      message: "Valid-until date must be on or after valid-from date.",
      path: ["validUntil"],
    },
  );

export type CreateFeeConcessionInput = z.infer<typeof createFeeConcessionSchema>;

export const voucherLineItemSchema = z.object({
  feeStructureId: z.string().nullable().optional(),
  feeHead: z.enum([
    "admission",
    "tuition",
    "semester",
    "examination",
    "registration",
    "library",
    "other",
  ]),
  title: z.string().trim().min(2),
  amountPkr: z.number().positive("Line item amount must be greater than 0."),
});

export const generateFeeVoucherSchema = z
  .object({
    institutionId: z.string().min(1, "Select a college."),
    studentId: z.string().min(1, "Select a student."),
    semesterId: z.string().nullable().optional(),
    issueDate: z.string().min(1, "Issue date is required."),
    dueDate: z.string().min(1, "Due date is required."),
    lateFeePkr: z.number().min(0).default(0),
    level: z.enum(["intermediate", "bs"]).nullable().optional(),
    category: z.enum(["science", "arts"]).nullable().optional(),
    lineItems: z.array(voucherLineItemSchema).optional(),
  })
  .refine((data) => data.dueDate >= data.issueDate, {
    message: "Due date must be on or after issue date.",
    path: ["dueDate"],
  });

export type GenerateFeeVoucherInput = z.infer<typeof generateFeeVoucherSchema>;

export const recordFeePaymentSchema = z.object({
  institutionId: z.string().min(1, "Select a college."),
  voucherId: z.string().min(1, "Select a fee voucher."),
  amountPkr: z.number().positive("Payment amount must be greater than 0."),
  paymentMethod: z.enum(["cash", "bank_challan", "bank_transfer", "online"]),
  bankReference: z.string().trim().nullable().optional(),
  paidAt: z.string().min(1, "Payment date is required."),
  notes: z.string().trim().nullable().optional(),
});

export type RecordFeePaymentInput = z.infer<typeof recordFeePaymentSchema>;
