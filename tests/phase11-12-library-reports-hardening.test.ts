import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MOCK_COURSE_ALLOCATIONS,
  MOCK_COURSE_OFFERINGS,
  MOCK_COURSES,
  MOCK_TIMETABLE_SLOTS,
} from "@/features/academics/mock-data";
import { MOCK_EMPLOYEES } from "@/features/attendance-hr/mock-data";
import {
  MOCK_DEPARTMENTS,
  MOCK_PROGRAMS,
} from "@/features/college-structure/mock-data";
import { MOCK_COMPILED_RESULTS } from "@/features/exams/mock-data";
import { MOCK_FEE_PAYMENTS, MOCK_FEE_VOUCHERS } from "@/features/finance/mock-data";
import {
  MOCK_BOOK_ISSUES,
  MOCK_LIBRARY_BOOKS,
} from "@/features/library/mock-data";
import {
  assertLibraryClearance,
  buildLibrarySummary,
  computeOverdueFinePkr,
  createLibraryBookRecord,
  getLibraryClearance,
  issueLibraryBookRecord,
  markLibraryFinePaidRecord,
  returnLibraryBookRecord,
  updateLibraryBookRecord,
} from "@/features/library/service";
import {
  buildAcademicPassSummary,
  buildAdmissionsStrengthReport,
  buildFinanceCollectionSummary,
  buildTeacherWorkloadReport,
} from "@/features/reports/service";
import {
  MOCK_ADMISSION_APPLICATIONS,
  MOCK_STUDENTS,
} from "@/features/students/mock-data";
import { MOCK_MANAGED_USERS } from "@/features/users/mock-data";
import {
  ROUTE_REQUIRED_PERMISSIONS,
  canAccessRoute,
} from "@/lib/permissions/rbac";

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase 11 — Library, Printable Reports & Notifications", () => {
  it("catalogs books, prevents duplicate accession numbers, and guards cross-tenant borrowing", () => {
    assert.throws(() =>
      createLibraryBookRecord(
        {
          institutionId: "inst-qgc-01",
          accessionNo: "QGC-LIB-001",
          title: "Duplicate Book",
          author: "Unknown",
          category: "CS",
          totalCopies: 2,
        },
        MOCK_LIBRARY_BOOKS,
      ),
    );

    const added = createLibraryBookRecord(
      {
        institutionId: "inst-qgc-01",
        accessionNo: "QGC-LIB-099",
        title: "Database Internals",
        author: "Alex Petrov",
        category: "Computer Science",
        totalCopies: 3,
        shelfLocation: "Rack CS-C1",
      },
      MOCK_LIBRARY_BOOKS,
    );
    assert.equal(added.availableCopies, 3);
    const updated = updateLibraryBookRecord({
      bookId: added.id,
      input: {
        institutionId: "inst-qgc-01",
        accessionNo: "QGC-LIB-099",
        title: "Database Internals, Revised",
        author: "Alex Petrov",
        category: "Computer Science",
        totalCopies: 4,
        shelfLocation: "Rack CS-C1",
      },
      books: [added, ...MOCK_LIBRARY_BOOKS],
    });
    assert.equal(updated.title, "Database Internals, Revised");
    assert.equal(updated.availableCopies, 4);
    assert.throws(() =>
      updateLibraryBookRecord({
        bookId: MOCK_LIBRARY_BOOKS[0].id,
        input: {
          institutionId: "inst-qgc-01",
          accessionNo: "QGC-LIB-001",
          title: "Algorithms",
          author: "Cormen",
          category: "CS",
          totalCopies: 0,
        },
        books: MOCK_LIBRARY_BOOKS,
      }),
    );

    // Cross-tenant student cannot borrow a QGC book
    assert.throws(() =>
      issueLibraryBookRecord({
        input: {
          institutionId: "inst-qgc-01",
          bookId: added.id,
          borrowerType: "student",
          studentId: "std-imc-01",
          issuedAt: "2026-12-12",
          dueAt: "2026-12-26",
        },
        books: [added, ...MOCK_LIBRARY_BOOKS],
        students: MOCK_STUDENTS,
        employees: MOCK_EMPLOYEES,
        actorName: "Sadia Batool",
      }),
    );

    const { issue, updatedBook } = issueLibraryBookRecord({
      input: {
        institutionId: "inst-qgc-01",
        bookId: added.id,
        borrowerType: "student",
        studentId: "std-qgc-01",
        issuedAt: "2026-12-01",
        dueAt: "2026-12-10",
      },
      books: [added, ...MOCK_LIBRARY_BOOKS],
      students: MOCK_STUDENTS,
      employees: MOCK_EMPLOYEES,
      actorName: "Sadia Batool",
    });
    assert.equal(updatedBook.availableCopies, 2);

    // Return 2 days late => 2 * 20 = 40 PKR fine
    assert.equal(computeOverdueFinePkr("2026-12-10", "2026-12-12"), 40);
    const returned = returnLibraryBookRecord({
      issue,
      book: updatedBook,
      returnedAt: "2026-12-12",
    });
    assert.equal(returned.updatedIssue.fineAmountPkr, 40);
    assert.equal(returned.updatedIssue.finePaid, false);
    assert.equal(returned.updatedBook.availableCopies, 3);

    const settled = markLibraryFinePaidRecord(returned.updatedIssue);
    assert.equal(settled.finePaid, true);

    const studentClearance = getLibraryClearance({
      borrowerType: "student",
      borrowerId: "std-qgc-01",
      issues: MOCK_BOOK_ISSUES,
      asOfDate: "2026-12-12",
    });
    assert.deepEqual(studentClearance, {
      isCleared: false,
      activeIssueCount: 1,
      unpaidFinePkr: 160,
    });
    assert.throws(
      () =>
        assertLibraryClearance({
          borrowerType: "student",
          borrowerId: "std-qgc-01",
          issues: MOCK_BOOK_ISSUES,
          asOfDate: "2026-12-12",
          action: "releasing the student's DMC",
        }),
      /return 1 outstanding book/,
    );
    assert.throws(
      () =>
        assertLibraryClearance({
          borrowerType: "employee",
          borrowerId: "emp-qgc-01",
          issues: MOCK_BOOK_ISSUES,
          asOfDate: "2026-12-12",
          action: "issuing a relieving certificate",
        }),
      /return 1 outstanding book/,
    );
    const returnedWithUnpaidFine = {
      ...MOCK_BOOK_ISSUES[0],
      returnedAt: "2026-12-12",
      fineAmountPkr: 40,
      finePaid: false,
    };
    assert.deepEqual(
      getLibraryClearance({
        borrowerType: "student",
        borrowerId: "std-qgc-01",
        issues: [returnedWithUnpaidFine],
        asOfDate: "2026-12-12",
      }),
      { isCleared: false, activeIssueCount: 0, unpaidFinePkr: 40 },
    );
    assert.equal(
      assertLibraryClearance({
        borrowerType: "student",
        borrowerId: "std-qgc-02",
        issues: MOCK_BOOK_ISSUES,
        asOfDate: "2026-12-12",
        action: "releasing the student's transcript",
      }).isCleared,
      true,
    );
  });

  it("computes accurate tenant-scoped library, admissions strength, workload, academic & finance reports", () => {
    const lib = buildLibrarySummary({
      institutionId: "inst-qgc-01",
      books: MOCK_LIBRARY_BOOKS,
      issues: MOCK_BOOK_ISSUES,
      asOfDate: "2026-12-12",
    });
    assert.equal(lib.totalTitles, 3);
    assert.equal(lib.activeIssuesCount, 2);
    assert.equal(lib.overdueIssuesCount, 1);
    assert.ok(lib.unpaidFinesPkr >= 160);

    const strength = buildAdmissionsStrengthReport({
      institutionId: "inst-qgc-01",
      applications: MOCK_ADMISSION_APPLICATIONS,
      students: MOCK_STUDENTS,
      programs: MOCK_PROGRAMS,
      departments: MOCK_DEPARTMENTS,
    });
    assert.equal(strength.totalStudents, 2);
    assert.equal(strength.transferStudents, 1);
    assert.ok(strength.byProgram.length >= 2);

    const workload = buildTeacherWorkloadReport({
      institutionId: "inst-qgc-01",
      allocations: MOCK_COURSE_ALLOCATIONS,
      offerings: MOCK_COURSE_OFFERINGS,
      courses: MOCK_COURSES,
      timetableSlots: MOCK_TIMETABLE_SLOTS,
      users: MOCK_MANAGED_USERS,
      employees: MOCK_EMPLOYEES,
    });
    assert.ok(workload.length >= 1);
    assert.ok(workload[0].totalCreditHours > 0);

    const finance = buildFinanceCollectionSummary({
      institutionId: "inst-qgc-01",
      vouchers: MOCK_FEE_VOUCHERS,
      payments: MOCK_FEE_PAYMENTS,
    });
    assert.equal(finance.totalCollectedPkr, 52875);

    const academic = buildAcademicPassSummary({
      institutionId: "inst-qgc-01",
      results: MOCK_COMPILED_RESULTS,
    });
    assert.ok(academic.totalCompiled >= 1);
  });

  it("enforces /library and /reports RBAC permissions across roles", () => {
    assert.equal(
      canAccessRoute({ role: "librarian", roles: ["librarian"] }, "/library").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "student", roles: ["student"] }, "/library").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "accountant", roles: ["accountant"] }, "/library").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "principal", roles: ["principal"] }, "/reports").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "student", roles: ["student"] }, "/reports").allowed,
      false,
    );
  });
});

describe("Phase 12 — Security Hardening, Routing Coverage & Deployment Config", () => {
  it("never imports or references Supabase service_role secrets inside client components", () => {
    const srcDir = path.resolve(process.cwd(), "src");
    const files = walkFiles(srcDir);
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      if (content.startsWith('"use client"') || content.startsWith("'use client'")) {
        assert.equal(
          /SUPABASE_SERVICE_ROLE_KEY|service_role/i.test(content),
          false,
          `Client component must never reference service_role key: ${file}`,
        );
      }
    }
  });

  it("protects every platform module route in ROUTE_REQUIRED_PERMISSIONS", () => {
    const expectedProtectedPrefixes = [
      "/colleges",
      "/college-setup",
      "/academics",
      "/exams",
      "/finance",
      "/attendance",
      "/hr",
      "/library",
      "/reports",
      "/students",
      "/database",
      "/users",
      "/settings",
    ];
    const configuredPrefixes = new Set(
      ROUTE_REQUIRED_PERMISSIONS.map((r) => r.prefix),
    );
    for (const prefix of expectedProtectedPrefixes) {
      assert.ok(
        configuredPrefixes.has(prefix),
        `Missing RBAC guard rule for route ${prefix}`,
      );
    }
  });

  it("configures allowedDevOrigins and security headers in next.config.ts and keeps .env.example secret-free", () => {
    const nextConfig = fs.readFileSync(
      path.resolve(process.cwd(), "next.config.ts"),
      "utf8",
    );
    assert.match(nextConfig, /allowedDevOrigins/);
    assert.match(nextConfig, /X-Content-Type-Options/);
    assert.match(nextConfig, /Referrer-Policy/);

    const envExample = fs.readFileSync(
      path.resolve(process.cwd(), ".env.example"),
      "utf8",
    );
    assert.match(envExample, /NEXT_PUBLIC_SUPABASE_URL/);
    assert.match(envExample, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
    assert.equal(/eyJ[a-zA-Z0-9_-]{20,}/.test(envExample), false);
  });
});
