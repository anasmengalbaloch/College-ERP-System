import { z } from "zod";

export const createLibraryBookSchema = z.object({
  institutionId: z.string().min(1, "College is required."),
  accessionNo: z.string().trim().min(2, "Accession number is required."),
  isbn: z.string().trim().optional(),
  title: z.string().trim().min(2, "Book title is required."),
  author: z.string().trim().min(2, "Author name is required."),
  publisher: z.string().trim().optional(),
  edition: z.string().trim().optional(),
  category: z.string().trim().min(2, "Category is required."),
  totalCopies: z.coerce
    .number()
    .int()
    .min(1, "At least 1 copy is required.")
    .max(500, "Copies must be 500 or less."),
  shelfLocation: z.string().trim().optional(),
});

export type CreateLibraryBookInput = z.infer<typeof createLibraryBookSchema>;

export const issueLibraryBookSchema = z
  .object({
    institutionId: z.string().min(1, "College is required."),
    bookId: z.string().min(1, "Select a book to issue."),
    borrowerType: z.enum(["student", "employee"]),
    studentId: z.string().optional(),
    employeeId: z.string().optional(),
    issuedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid issue date required."),
    dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid due date required."),
  })
  .refine(
    (data) =>
      (data.borrowerType === "student" && Boolean(data.studentId)) ||
      (data.borrowerType === "employee" && Boolean(data.employeeId)),
    {
      message: "Select a valid student or employee borrower.",
      path: ["studentId"],
    },
  )
  .refine((data) => data.dueAt >= data.issuedAt, {
    message: "Due date cannot be earlier than issue date.",
    path: ["dueAt"],
  });

export type IssueLibraryBookInput = z.infer<typeof issueLibraryBookSchema>;
