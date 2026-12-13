import type { EmployeeRecord } from "@/features/attendance-hr/types";
import type { StudentRecord } from "@/features/students/types";
import type { CreateLibraryBookInput, IssueLibraryBookInput } from "./schemas";
import type {
  BookBorrowerType,
  BookIssueRecord,
  LibraryBook,
  LibraryClearance,
  LibrarySummary,
} from "./types";

export const DEFAULT_LIBRARY_FINE_PER_DAY_PKR = 20;

export function createLibraryBookRecord(
  input: CreateLibraryBookInput,
  existingBooks: LibraryBook[],
): LibraryBook {
  const normalizedAcc = input.accessionNo.trim().toUpperCase();
  const duplicate = existingBooks.some(
    (b) =>
      b.institutionId === input.institutionId &&
      b.accessionNo.toLowerCase() === normalizedAcc.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(
      `Accession number "${normalizedAcc}" already exists in this college library.`,
    );
  }

  return {
    id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    accessionNo: normalizedAcc,
    isbn: input.isbn?.trim() || null,
    title: input.title.trim(),
    author: input.author.trim(),
    publisher: input.publisher?.trim() || null,
    edition: input.edition?.trim() || null,
    category: input.category.trim(),
    totalCopies: input.totalCopies,
    availableCopies: input.totalCopies,
    shelfLocation: input.shelfLocation?.trim() || null,
    createdAt: new Date().toISOString(),
  };
}

export function updateLibraryBookRecord(params: {
  bookId: string;
  input: CreateLibraryBookInput;
  books: LibraryBook[];
}): LibraryBook {
  const { bookId, input, books } = params;
  const existing = books.find((book) => book.id === bookId);
  if (!existing) {
    throw new Error("Library book record not found.");
  }
  if (existing.institutionId !== input.institutionId) {
    throw new Error("Library book belongs to a different college.");
  }
  const issuedCopies = existing.totalCopies - existing.availableCopies;
  if (input.totalCopies < issuedCopies) {
    throw new Error(
      `Total copies cannot be reduced below ${issuedCopies} copies currently issued.`,
    );
  }
  const normalizedAccessionNo = input.accessionNo.trim().toUpperCase();
  const duplicateAccession = books.some(
    (book) =>
      book.id !== bookId &&
      book.institutionId === input.institutionId &&
      book.accessionNo.toUpperCase() === normalizedAccessionNo,
  );
  if (duplicateAccession) {
    throw new Error(
      `Accession number "${normalizedAccessionNo}" already exists in this college library.`,
    );
  }

  return {
    ...existing,
    accessionNo: normalizedAccessionNo,
    isbn: input.isbn?.trim() || null,
    title: input.title.trim(),
    author: input.author.trim(),
    publisher: input.publisher?.trim() || null,
    edition: input.edition?.trim() || null,
    category: input.category.trim(),
    totalCopies: input.totalCopies,
    availableCopies: input.totalCopies - issuedCopies,
    shelfLocation: input.shelfLocation?.trim() || null,
  };
}

export function issueLibraryBookRecord(params: {
  input: IssueLibraryBookInput;
  books: LibraryBook[];
  students: StudentRecord[];
  employees: EmployeeRecord[];
  actorName: string;
}): { issue: BookIssueRecord; updatedBook: LibraryBook } {
  const { input, books, students, employees, actorName } = params;

  const book = books.find((b) => b.id === input.bookId);
  if (!book || book.institutionId !== input.institutionId) {
    throw new Error("Selected book does not belong to this college library.");
  }
  if (book.availableCopies <= 0) {
    throw new Error(`All copies of "${book.title}" are currently issued.`);
  }

  if (input.borrowerType === "student") {
    const student = students.find((s) => s.id === input.studentId);
    if (!student || student.institutionId !== input.institutionId) {
      throw new Error("Selected student does not belong to this college.");
    }
  } else {
    const employee = employees.find((e) => e.id === input.employeeId);
    if (!employee || employee.institutionId !== input.institutionId) {
      throw new Error("Selected employee does not belong to this college.");
    }
  }

  const issue: BookIssueRecord = {
    id: `iss-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    bookId: book.id,
    borrowerType: input.borrowerType,
    studentId: input.borrowerType === "student" ? (input.studentId ?? null) : null,
    employeeId: input.borrowerType === "employee" ? (input.employeeId ?? null) : null,
    issuedAt: input.issuedAt,
    dueAt: input.dueAt,
    returnedAt: null,
    fineAmountPkr: 0,
    finePaid: false,
    issuedByName: actorName,
    createdAt: new Date().toISOString(),
  };

  const updatedBook: LibraryBook = {
    ...book,
    availableCopies: book.availableCopies - 1,
  };

  return { issue, updatedBook };
}

export function computeOverdueFinePkr(
  dueAt: string,
  asOfDate: string,
  dailyRatePkr = DEFAULT_LIBRARY_FINE_PER_DAY_PKR,
): number {
  const dueMs = new Date(`${dueAt.slice(0, 10)}T00:00:00Z`).getTime();
  const returnMs = new Date(`${asOfDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(dueMs) || Number.isNaN(returnMs) || returnMs <= dueMs) {
    return 0;
  }
  const lateDays = Math.floor((returnMs - dueMs) / (1000 * 60 * 60 * 24));
  return lateDays * Math.max(dailyRatePkr, 0);
}

export function returnLibraryBookRecord(params: {
  issue: BookIssueRecord;
  book: LibraryBook;
  returnedAt: string;
  dailyRatePkr?: number;
  fineWaived?: boolean;
}): { updatedIssue: BookIssueRecord; updatedBook: LibraryBook } {
  const { issue, book, returnedAt, dailyRatePkr, fineWaived } = params;
  if (issue.returnedAt) {
    throw new Error("This book issue has already been returned.");
  }
  if (book.institutionId !== issue.institutionId) {
    throw new Error("Book and issue record belong to different colleges.");
  }

  const calculatedFine = fineWaived
    ? 0
    : computeOverdueFinePkr(issue.dueAt, returnedAt, dailyRatePkr);

  const updatedIssue: BookIssueRecord = {
    ...issue,
    returnedAt,
    fineAmountPkr: calculatedFine,
    finePaid: calculatedFine === 0,
  };

  const updatedBook: LibraryBook = {
    ...book,
    availableCopies: Math.min(book.availableCopies + 1, book.totalCopies),
  };

  return { updatedIssue, updatedBook };
}

export function markLibraryFinePaidRecord(issue: BookIssueRecord): BookIssueRecord {
  if (issue.fineAmountPkr <= 0) {
    throw new Error("No fine balance exists on this issue record.");
  }
  if (issue.finePaid) {
    throw new Error("Library fine is already paid.");
  }
  return {
    ...issue,
    finePaid: true,
  };
}

export function getLibraryClearance(params: {
  borrowerType: BookBorrowerType;
  borrowerId: string;
  issues: BookIssueRecord[];
  asOfDate: string;
}): LibraryClearance {
  const { borrowerType, borrowerId, issues, asOfDate } = params;
  const borrowerIssues = issues.filter((issue) =>
    borrowerType === "student"
      ? issue.borrowerType === "student" && issue.studentId === borrowerId
      : issue.borrowerType === "employee" && issue.employeeId === borrowerId,
  );
  const activeIssues = borrowerIssues.filter((issue) => !issue.returnedAt);
  const unpaidFinePkr = borrowerIssues.reduce((total, issue) => {
    if (issue.finePaid) return total;
    const outstandingFine = issue.returnedAt
      ? issue.fineAmountPkr
      : Math.max(
          issue.fineAmountPkr,
          computeOverdueFinePkr(issue.dueAt, asOfDate),
        );
    return total + outstandingFine;
  }, 0);

  return {
    isCleared: activeIssues.length === 0 && unpaidFinePkr === 0,
    activeIssueCount: activeIssues.length,
    unpaidFinePkr,
  };
}

export function assertLibraryClearance(params: {
  borrowerType: BookBorrowerType;
  borrowerId: string;
  issues: BookIssueRecord[];
  asOfDate: string;
  action: string;
}): LibraryClearance {
  const { action, ...clearanceParams } = params;
  const clearance = getLibraryClearance(clearanceParams);
  if (!clearance.isCleared) {
    throw new Error(
      `Library clearance is pending: return ${clearance.activeIssueCount} outstanding book(s) and pay PKR ${clearance.unpaidFinePkr} in unpaid fines before ${action}.`,
    );
  }
  return clearance;
}

export function buildLibrarySummary(params: {
  institutionId: string;
  books: LibraryBook[];
  issues: BookIssueRecord[];
  asOfDate: string;
}): LibrarySummary {
  const { institutionId, books, issues, asOfDate } = params;
  const scopedBooks = books.filter((b) => b.institutionId === institutionId);
  const scopedIssues = issues.filter((i) => i.institutionId === institutionId);

  const activeIssues = scopedIssues.filter((i) => !i.returnedAt);
  const overdueIssues = activeIssues.filter((i) => i.dueAt < asOfDate);

  const unpaidFinesPkr = scopedIssues.reduce((sum, issue) => {
    if (issue.finePaid) return sum;
    const fine = issue.returnedAt
      ? issue.fineAmountPkr
      : Math.max(issue.fineAmountPkr, computeOverdueFinePkr(issue.dueAt, asOfDate));
    return sum + fine;
  }, 0);

  return {
    totalTitles: scopedBooks.length,
    totalCopies: scopedBooks.reduce((s, b) => s + b.totalCopies, 0),
    availableCopies: scopedBooks.reduce((s, b) => s + b.availableCopies, 0),
    activeIssuesCount: activeIssues.length,
    overdueIssuesCount: overdueIssues.length,
    unpaidFinesPkr,
  };
}
