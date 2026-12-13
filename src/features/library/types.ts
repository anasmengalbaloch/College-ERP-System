export type BookBorrowerType = "student" | "employee";

export interface LibraryBook {
  id: string;
  institutionId: string;
  accessionNo: string;
  isbn: string | null;
  title: string;
  author: string;
  publisher: string | null;
  edition: string | null;
  category: string;
  totalCopies: number;
  availableCopies: number;
  shelfLocation: string | null;
  createdAt: string;
}

export interface BookIssueRecord {
  id: string;
  institutionId: string;
  bookId: string;
  borrowerType: BookBorrowerType;
  studentId: string | null;
  employeeId: string | null;
  issuedAt: string; // YYYY-MM-DD
  dueAt: string; // YYYY-MM-DD
  returnedAt: string | null;
  fineAmountPkr: number;
  finePaid: boolean;
  issuedByName: string;
  createdAt: string;
}

export interface LibrarySummary {
  totalTitles: number;
  totalCopies: number;
  availableCopies: number;
  activeIssuesCount: number;
  overdueIssuesCount: number;
  unpaidFinesPkr: number;
}

export interface LibraryClearance {
  isCleared: boolean;
  activeIssueCount: number;
  unpaidFinePkr: number;
}
