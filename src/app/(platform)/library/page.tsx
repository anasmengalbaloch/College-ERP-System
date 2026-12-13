"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  LibraryBig,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import { useErp } from "@/features/platform/erp-context";
import { createLibraryBookSchema, issueLibraryBookSchema } from "@/features/library/schemas";
import {
  buildLibrarySummary,
  computeOverdueFinePkr,
  getLibraryClearance,
} from "@/features/library/service";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import { cn, formatCurrencyPkr, formatNumber } from "@/lib/utils/cn";

type LibraryTab = "catalog" | "circulation" | "clearance";

export default function LibraryPage() {
  const {
    user,
    institutions,
    students,
    employees,
    libraryBooks,
    bookIssues,
    addLibraryBook,
    updateLibraryBook,
    issueLibraryBook,
    returnLibraryBook,
    markLibraryFinePaid,
  } = useErp();

  const activeRoles = getEffectiveRoles(user);
  const isSuperAdmin = activeRoles.includes("platform_super_admin");
  const isStudentOnly =
    activeRoles.includes("student") && !activeRoles.includes("librarian");
  const canManageLibrary = hasModulePermission(user, "library", "create");

  const activeInstitutions = institutions.filter((i) => i.status === "active");
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? activeInstitutions[0]?.id ?? "",
  );
  const effectiveInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? activeInstitutions[0]?.id ?? "");
  const institution =
    institutions.find((i) => i.id === effectiveInstitutionId) ?? null;

  const [tab, setTab] = useState<LibraryTab>("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null,
  );

  // Add Book Form
  const [showAddBook, setShowAddBook] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [accessionNo, setAccessionNo] = useState("");
  const [isbn, setIsbn] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [publisher, setPublisher] = useState("");
  const [edition, setEdition] = useState("");
  const [category, setCategory] = useState("Computer Science");
  const [totalCopies, setTotalCopies] = useState("5");
  const [shelfLocation, setShelfLocation] = useState("");

  // Issue Book Form
  const [issueBookId, setIssueBookId] = useState("");
  const [borrowerType, setBorrowerType] = useState<"student" | "employee">("student");
  const [issueStudentId, setIssueStudentId] = useState("");
  const [issueEmployeeId, setIssueEmployeeId] = useState("");
  const [issuedAt, setIssuedAt] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [dueAt, setDueAt] = useState(() => {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);
    return dueDate.toISOString().slice(0, 10);
  });

  const todayIso = new Date().toISOString().slice(0, 10);

  const scopedBooks = libraryBooks
    .filter((b) => b.institutionId === effectiveInstitutionId)
    .filter((b) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.accessionNo.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });

  const scopedStudents = students.filter(
    (s) => s.institutionId === effectiveInstitutionId,
  );
  const scopedEmployees = employees.filter(
    (e) => e.institutionId === effectiveInstitutionId,
  );

  const ownStudent = isStudentOnly
    ? (scopedStudents.find(
        (s) => s.email.toLowerCase() === user.email.toLowerCase(),
      ) ??
      scopedStudents[0] ??
      null)
    : null;

  const allScopedIssues = bookIssues.filter(
    (i) => i.institutionId === effectiveInstitutionId,
  );
  const scopedIssues =
    isStudentOnly && ownStudent
      ? allScopedIssues.filter((i) => i.studentId === ownStudent.id)
      : allScopedIssues;

  const summary = buildLibrarySummary({
    institutionId: effectiveInstitutionId,
    books: libraryBooks,
    issues: isStudentOnly ? scopedIssues : bookIssues,
    asOfDate: todayIso,
  });
  const clearanceBorrowers = isStudentOnly
    ? ownStudent
      ? [
          {
            id: ownStudent.id,
            name: ownStudent.fullName,
            code: ownStudent.rollNumber,
            type: "Student",
            clearance: getLibraryClearance({
              borrowerType: "student",
              borrowerId: ownStudent.id,
              issues: allScopedIssues,
              asOfDate: todayIso,
            }),
          },
        ]
      : []
    : [
        ...scopedStudents.map((student) => ({
          id: student.id,
          name: student.fullName,
          code: student.rollNumber,
          type: "Student",
          clearance: getLibraryClearance({
            borrowerType: "student" as const,
            borrowerId: student.id,
            issues: allScopedIssues,
            asOfDate: todayIso,
          }),
        })),
        ...scopedEmployees.map((employee) => ({
          id: employee.id,
          name: employee.fullName,
          code: employee.employeeCode,
          type: "Faculty / Staff",
          clearance: getLibraryClearance({
            borrowerType: "employee" as const,
            borrowerId: employee.id,
            issues: allScopedIssues,
            asOfDate: todayIso,
          }),
        })),
      ];
  const pendingClearanceCount = clearanceBorrowers.filter(
    (borrower) => !borrower.clearance.isCleared,
  ).length;

  const resetBookForm = () => {
    setEditingBookId(null);
    setAccessionNo("");
    setIsbn("");
    setTitle("");
    setAuthor("");
    setPublisher("");
    setEdition("");
    setCategory("Computer Science");
    setTotalCopies("5");
    setShelfLocation("");
  };

  const handleEditBook = (book: (typeof scopedBooks)[number]) => {
    setEditingBookId(book.id);
    setAccessionNo(book.accessionNo);
    setIsbn(book.isbn ?? "");
    setTitle(book.title);
    setAuthor(book.author);
    setPublisher(book.publisher ?? "");
    setEdition(book.edition ?? "");
    setCategory(book.category);
    setTotalCopies(String(book.totalCopies));
    setShelfLocation(book.shelfLocation ?? "");
    setShowAddBook(true);
    setTab("catalog");
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = createLibraryBookSchema.safeParse({
      institutionId: effectiveInstitutionId,
      accessionNo,
      isbn,
      title,
      author,
      publisher,
      edition,
      category,
      totalCopies,
      shelfLocation,
    });
    if (!parsed.success) {
      setFeedback({
        type: "err",
        msg: parsed.error.issues[0]?.message ?? "Check book details.",
      });
      return;
    }
    try {
      const saved = editingBookId
        ? updateLibraryBook(editingBookId, parsed.data)
        : addLibraryBook(parsed.data);
      setFeedback({
        type: "ok",
        msg: editingBookId
          ? `Updated "${saved.title}" (${saved.accessionNo}).`
          : `Cataloged "${saved.title}" (${saved.accessionNo}).`,
      });
      setEditingBookId(null);
      setAccessionNo("");
      setIsbn("");
      setTitle("");
      setAuthor("");
      setPublisher("");
      setEdition("");
      setShelfLocation("");
      setShowAddBook(false);
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Could not catalog book.",
      });
    }
  };

  const handleIssueBook = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = issueLibraryBookSchema.safeParse({
      institutionId: effectiveInstitutionId,
      bookId: issueBookId || scopedBooks.find((b) => b.availableCopies > 0)?.id || "",
      borrowerType,
      studentId:
        borrowerType === "student"
          ? issueStudentId || scopedStudents[0]?.id || ""
          : undefined,
      employeeId:
        borrowerType === "employee"
          ? issueEmployeeId || scopedEmployees[0]?.id || ""
          : undefined,
      issuedAt,
      dueAt,
    });
    if (!parsed.success) {
      setFeedback({
        type: "err",
        msg: parsed.error.issues[0]?.message ?? "Check circulation details.",
      });
      return;
    }
    try {
      issueLibraryBook(parsed.data);
      setFeedback({ type: "ok", msg: "Book issued and stock updated." });
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Could not issue book.",
      });
    }
  };

  const handleReturnBook = (issueId: string) => {
    setFeedback(null);
    try {
      returnLibraryBook({ issueId, returnedAt: todayIso });
      setFeedback({ type: "ok", msg: "Book returned to shelf inventory." });
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Could not return book.",
      });
    }
  };

  const handleCollectFine = (issueId: string) => {
    setFeedback(null);
    try {
      markLibraryFinePaid(issueId);
      setFeedback({ type: "ok", msg: "Library overdue fine marked paid." });
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Could not collect fine.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            {isStudentOnly ? "Campus Library & My Borrowings" : "Library Management"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {institution?.name ?? user.organization} · Catalog, Circulation,
            Returns, Borrower Clearance & Fines
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select
              aria-label="Select college for library"
              value={effectiveInstitutionId}
              onChange={(e) => setSelectedInstitutionId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              {activeInstitutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void openPrintablePdf("Library Register")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Preview / Save PDF
          </button>
          {canManageLibrary && (
            <button
              type="button"
              onClick={() => {
                setTab("catalog");
                resetBookForm();
                setShowAddBook((p) => !p);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Book
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <section className="no-print grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Catalog Titles"
          value={formatNumber(summary.totalTitles)}
          hint={`${formatNumber(summary.totalCopies)} total copies`}
          icon={<LibraryBig className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Available On Shelf"
          value={formatNumber(summary.availableCopies)}
          hint="Ready for checkout"
          icon={<BookOpen className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label={isStudentOnly ? "My Active Loans" : "Active Book Issues"}
          value={formatNumber(summary.activeIssuesCount)}
          hint={`${summary.overdueIssuesCount} overdue as of ${todayIso}`}
          icon={<RotateCcw className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Unpaid Overdue Fines"
          value={formatCurrencyPkr(summary.unpaidFinesPkr)}
          hint="PKR 20/day after due date"
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="amber"
        />
      </section>

      {feedback && (
        <div
          className={cn(
            "no-print rounded-xl border px-4 py-3 text-xs font-medium",
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800",
          )}
        >
          {feedback.msg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab("catalog")}
          className={cn(
            "rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "catalog"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          Books Catalog
        </button>
        <button
          type="button"
          onClick={() => setTab("circulation")}
          className={cn(
            "rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "circulation"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          {isStudentOnly ? "My Borrowed Books & Fines" : "Circulation, Returns & Fines"}
        </button>
        <button
          type="button"
          onClick={() => setTab("clearance")}
          className={cn(
            "rounded-lg px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "clearance"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          Clearance ({pendingClearanceCount} pending)
        </button>
      </div>

      {/* Add Book Panel */}
      {showAddBook && canManageLibrary && tab === "catalog" && (
        <form
          onSubmit={handleAddBook}
          className="no-print rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            {editingBookId ? "Edit Book Record" : "Catalog New Book"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Accession No *
              </label>
              <input
                value={accessionNo}
                onChange={(e) => setAccessionNo(e.target.value)}
                placeholder="QGC-LIB-004"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-600">
                Book Title *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Operating System Concepts"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Author *
              </label>
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Silberschatz et al."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Category *
              </label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                ISBN
              </label>
              <input
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                placeholder="978-1119800361"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Total Copies *
              </label>
              <input
                type="number"
                min={1}
                value={totalCopies}
                onChange={(e) => setTotalCopies(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Shelf Location
              </label>
              <input
                value={shelfLocation}
                onChange={(e) => setShelfLocation(e.target.value)}
                placeholder="Rack CS-B3"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddBook(false);
                resetBookForm();
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {editingBookId ? "Save Book Changes" : "Save to Catalog"}
            </button>
          </div>
        </form>
      )}

      {/* Catalog Table */}
      {tab === "catalog" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Library Catalog ({scopedBooks.length} Titles)
              </h2>
              <p className="text-xs text-slate-500">
                Tenant-isolated book inventory for {institution?.name ?? "College"}
              </p>
            </div>
            <div className="no-print relative w-full sm:w-72">
              <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, author, accession..."
                className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Accession</th>
                  <th className="py-2.5 pr-4 font-semibold">Title & Author</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Shelf</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Available / Total</th>
                  <th className="py-2.5 font-semibold">Availability</th>
                  {canManageLibrary && (
                    <th className="py-2.5 text-right font-semibold">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedBooks.length === 0 ? (
                  <tr>
                    <td colSpan={canManageLibrary ? 7 : 6} className="py-8 text-center text-slate-500">
                      No books matched in this college library.
                    </td>
                  </tr>
                ) : (
                  scopedBooks.map((book) => (
                    <tr key={book.id}>
                      <td className="py-3 pr-4 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {book.accessionNo}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{book.title}</p>
                        <p className="text-slate-500">
                          {book.author}
                          {book.isbn ? ` · ISBN ${book.isbn}` : ""}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{book.category}</td>
                      <td className="py-3 pr-4 font-mono text-slate-600">
                        {book.shelfLocation ?? "—"}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums">
                        {book.availableCopies} / {book.totalCopies}
                      </td>
                      <td className="py-3">
                        <span
                          className={cn(
                            "font-semibold",
                            book.availableCopies > 0
                              ? "text-emerald-700"
                              : "text-rose-700",
                          )}
                        >
                          {book.availableCopies > 0 ? "Available" : "All Issued"}
                        </span>
                      </td>
                      {canManageLibrary && (
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleEditBook(book)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Circulation Tab */}
      {tab === "circulation" && (
        <div className="space-y-6">
          {canManageLibrary && (
            <FormDisclosure
              title="Issue Book to Student or Faculty / Staff"
              className="no-print"
            >
            <form
              onSubmit={handleIssueBook}
              className="no-print rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <h2 className="text-base font-bold text-slate-900">
                Issue Book to Student or Faculty/Staff
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Book *
                  </label>
                  <select
                    value={issueBookId || scopedBooks.find((b) => b.availableCopies > 0)?.id || ""}
                    onChange={(e) => setIssueBookId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    {scopedBooks.map((b) => (
                      <option
                        key={b.id}
                        value={b.id}
                        disabled={b.availableCopies <= 0}
                      >
                        {b.accessionNo} — {b.title} ({b.availableCopies} avail)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Borrower Type *
                  </label>
                  <select
                    value={borrowerType}
                    onChange={(e) =>
                      setBorrowerType(e.target.value as "student" | "employee")
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <option value="student">Student</option>
                    <option value="employee">Faculty / Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    {borrowerType === "student" ? "Student *" : "Employee *"}
                  </label>
                  {borrowerType === "student" ? (
                    <select
                      value={issueStudentId || scopedStudents[0]?.id || ""}
                      onChange={(e) => setIssueStudentId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      {scopedStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.rollNumber} — {s.fullName}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={issueEmployeeId || scopedEmployees[0]?.id || ""}
                      onChange={(e) => setIssueEmployeeId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      {scopedEmployees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.employeeCode} — {emp.fullName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Issue date:{" "}
                  <input
                    type="date"
                    value={issuedAt}
                    onChange={(e) => setIssuedAt(e.target.value)}
                    className="ml-1 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs"
                  />
                </span>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Issue Book
                </button>
              </div>
            </form>
            </FormDisclosure>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">
              Circulation & Fine Register ({scopedIssues.length})
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Book</th>
                    <th className="py-2.5 pr-4 font-semibold">Borrower</th>
                    <th className="py-2.5 pr-4 font-semibold">Issued / Due</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Fine (PKR)</th>
                    {canManageLibrary && (
                      <th className="no-print py-2.5 text-right font-semibold">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedIssues.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canManageLibrary ? 6 : 5}
                        className="py-8 text-center text-slate-500"
                      >
                        No circulation records found.
                      </td>
                    </tr>
                  ) : (
                    scopedIssues.map((issue) => {
                      const book = libraryBooks.find((b) => b.id === issue.bookId);
                      const student = issue.studentId
                        ? students.find((s) => s.id === issue.studentId)
                        : null;
                      const emp = issue.employeeId
                        ? employees.find((e) => e.id === issue.employeeId)
                        : null;
                      const isOverdue = !issue.returnedAt && issue.dueAt < todayIso;
                      const effectiveFine = issue.returnedAt
                        ? issue.fineAmountPkr
                        : Math.max(
                            issue.fineAmountPkr,
                            computeOverdueFinePkr(issue.dueAt, todayIso),
                          );

                      return (
                        <tr key={issue.id}>
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-900">
                              {book?.title ?? issue.bookId}
                            </p>
                            <p className="font-mono text-slate-500">
                              {book?.accessionNo ?? "—"}
                            </p>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-slate-800">
                              {student?.fullName ?? emp?.fullName ?? "Borrower"}
                            </p>
                            <p className="text-slate-500">
                              {student
                                ? `Student · ${student.rollNumber}`
                                : `Staff · ${emp?.employeeCode ?? ""}`}
                            </p>
                          </td>
                          <td className="py-3 pr-4 font-mono tabular-nums text-slate-600">
                            {issue.issuedAt.slice(0, 10)} → {issue.dueAt.slice(0, 10)}
                            {issue.returnedAt && (
                              <span className="block text-[11px] text-emerald-700">
                                Returned: {issue.returnedAt.slice(0, 10)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {issue.returnedAt ? (
                              <span className="font-semibold text-emerald-700">
                                Returned
                              </span>
                            ) : isOverdue ? (
                              <span className="font-semibold text-rose-700">
                                Overdue
                              </span>
                            ) : (
                              <span className="font-semibold text-indigo-700">
                                Issued
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums">
                            <span
                              className={cn(
                                "font-semibold",
                                effectiveFine > 0 && !issue.finePaid
                                  ? "text-rose-700"
                                  : "text-slate-700",
                              )}
                            >
                              {formatCurrencyPkr(effectiveFine)}
                            </span>
                            {effectiveFine > 0 && (
                              <span className="block text-[11px] text-slate-500">
                                {issue.finePaid ? "Paid" : "Unpaid"}
                              </span>
                            )}
                          </td>
                          {canManageLibrary && (
                            <td className="no-print py-3 text-right">
                              <div className="flex justify-end gap-2">
                                {!issue.returnedAt && (
                                  <button
                                    type="button"
                                    onClick={() => handleReturnBook(issue.id)}
                                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                  >
                                    Return Book
                                  </button>
                                )}
                                {effectiveFine > 0 &&
                                  !issue.finePaid &&
                                  Boolean(issue.returnedAt) && (
                                    <button
                                      type="button"
                                      onClick={() => handleCollectFine(issue.id)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      Mark Fine Paid
                                    </button>
                                  )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "clearance" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900">
              Library Clearance Register
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Outstanding books or unpaid fines block student graduation,
              official DMC / transcript release, and employee relieving
              certificates. Use Circulation to record returns and settle fines.
            </p>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Borrower</th>
                  <th className="py-2.5 pr-4 font-semibold">Type</th>
                  <th className="py-2.5 pr-4 font-semibold">Outstanding Books</th>
                  <th className="py-2.5 pr-4 font-semibold">Unpaid Fines</th>
                  <th className="py-2.5 font-semibold">Clearance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clearanceBorrowers.map((borrower) => (
                  <tr key={`${borrower.type}-${borrower.id}`}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">
                        {borrower.name}
                      </p>
                      <p className="font-mono text-slate-500">{borrower.code}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{borrower.type}</td>
                    <td className="py-3 pr-4 font-mono">
                      {borrower.clearance.activeIssueCount}
                    </td>
                    <td className="py-3 pr-4 font-mono">
                      {formatCurrencyPkr(borrower.clearance.unpaidFinePkr)}
                    </td>
                    <td className="py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                          borrower.clearance.isCleared
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800",
                        )}
                      >
                        {borrower.clearance.isCleared ? "Cleared" : "Pending"}
                      </span>
                    </td>
                  </tr>
                ))}
                {clearanceBorrowers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No borrower records found for this college.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
