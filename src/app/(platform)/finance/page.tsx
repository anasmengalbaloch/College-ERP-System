"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Banknote,
  BookOpenCheck,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Percent,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import {
  createFeeConcessionSchema,
  createFeeStructureSchema,
  generateFeeVoucherSchema,
  recordFeePaymentSchema,
} from "@/features/finance/schemas";
import {
  buildDailyCashReport,
  buildOutstandingDuesReport,
  buildStudentFinancialLedger,
} from "@/features/finance/service";
import type {
  ConcessionDiscountType,
  FeeCategory,
  FeeHead,
  FeeLevel,
  FeeVoucher,
  PaymentMethod,
  VoucherStatus,
} from "@/features/finance/types";
import { useErp } from "@/features/platform/erp-context";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import { cn, formatCurrencyPkr, formatShortDate } from "@/lib/utils/cn";

type FinanceTab = "vouchers" | "structures" | "ledger" | "reports";

const FEE_HEAD_LABELS: Record<FeeHead, string> = {
  admission: "Admission Fee",
  tuition: "Tuition Fee",
  semester: "Semester Fee",
  examination: "Examination Fee",
  registration: "Registration Fee",
  library: "Library & Lab Fee",
  other: "Other Charges",
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash Counter",
  bank_challan: "Bank Challan",
  bank_transfer: "Bank Transfer / IBFT",
  online: "Online Portal",
};

const VOUCHER_STATUS_STYLE: Record<VoucherStatus, string> = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  unpaid: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function FinancePage() {
  const {
    user,
    institutions,
    programs,
    academicSessions,
    semesters,
    students,
    feeStructures,
    feeConcessions,
    feeVouchers,
    feePayments,
    addFeeStructure,
    toggleFeeStructureActive,
    addFeeConcession,
    toggleFeeConcessionActive,
    generateFeeVoucher,
    bulkGenerateSemesterVouchers,
    applyVoucherLateFee,
    cancelFeeVoucher,
    approveFeeVoucher,
    recordFeePayment,
  } = useErp();

  const roles = getEffectiveRoles(user);
  const isSuperAdmin = roles.includes("platform_super_admin");
  const isStudentOnly =
    roles.includes("student") &&
    !roles.some((r) =>
      [
        "platform_super_admin",
        "college_admin",
        "principal",
        "accountant",
        "admission_officer",
      ].includes(r),
    );

  const canCreateFinance = hasModulePermission(user, "finance", "create");
  const canUpdateFinance = hasModulePermission(user, "finance", "update");
  const canDeleteFinance = hasModulePermission(user, "finance", "delete");
  const canApproveFinance = hasModulePermission(user, "finance", "approve");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "inst-qgc-01",
  );
  const activeInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? selectedInstitutionId);

  const activeInstitution = institutions.find(
    (i) => i.id === activeInstitutionId,
  );

  const [tab, setTab] = useState<FinanceTab>(
    isStudentOnly ? "ledger" : "vouchers",
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Scoped records
  const scopedPrograms = programs.filter(
    (p) => p.institutionId === activeInstitutionId,
  );
  const scopedSessions = academicSessions.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedSemesters = semesters.filter(
    (s) => s.institutionId === activeInstitutionId,
  );
  const scopedStudents = students.filter(
    (s) => s.institutionId === activeInstitutionId,
  );

  // If logged in as a Student, bind to matching email or first student in college
  const ownStudent = useMemo(() => {
    if (!isStudentOnly) return null;
    return (
      scopedStudents.find(
        (s) => s.email.toLowerCase() === user.email.toLowerCase(),
      ) ??
      scopedStudents[0] ??
      null
    );
  }, [isStudentOnly, scopedStudents, user.email]);

  const scopedStructures = feeStructures.filter(
    (fs) => fs.institutionId === activeInstitutionId,
  );
  const scopedConcessions = feeConcessions.filter(
    (fc) =>
      fc.institutionId === activeInstitutionId &&
      (!ownStudent || fc.studentId === ownStudent.id),
  );
  const scopedVouchers = feeVouchers.filter(
    (fv) =>
      fv.institutionId === activeInstitutionId &&
      (!ownStudent || fv.studentId === ownStudent.id),
  );
  const scopedPayments = feePayments.filter(
    (fp) =>
      fp.institutionId === activeInstitutionId &&
      (!ownStudent || fp.studentId === ownStudent.id),
  );

  // Filters & search
  const [voucherSearch, setVoucherSearch] = useState("");
  const [voucherStatusFilter, setVoucherStatusFilter] = useState<
    "all" | VoucherStatus
  >("all");

  // Single Voucher form
  const [vStudentId, setVStudentId] = useState("");
  const [vSemesterId, setVSemesterId] = useState("");
  const [vIssueDate, setVIssueDate] = useState("2026-12-12");
  const [vDueDate, setVDueDate] = useState("2026-12-28");
  const [vCustomTitle, setVCustomTitle] = useState("");
  const [vCustomHead, setVCustomHead] = useState<FeeHead>("tuition");
  const [vCustomAmount, setVCustomAmount] = useState("");
  const [vLevel, setVLevel] = useState<FeeLevel>("intermediate");
  const [vCategory, setVCategory] = useState<FeeCategory>("science");

  // Bulk Semester Challan form
  const [bulkProgramId, setBulkProgramId] = useState("");
  const [bulkSemesterId, setBulkSemesterId] = useState("");
  const [bulkIssueDate, setBulkIssueDate] = useState("2026-12-12");
  const [bulkDueDate, setBulkDueDate] = useState("2026-12-28");

  // Fee Structure form
  const [fsProgramId, setFsProgramId] = useState("");
  const [fsSessionId, setFsSessionId] = useState("");
  const [fsSemesterNum, setFsSemesterNum] = useState("");
  const [fsHead, setFsHead] = useState<FeeHead>("tuition");
  const [fsTitle, setFsTitle] = useState("");
  const [fsAmount, setFsAmount] = useState("");
  const [fsRecurring, setFsRecurring] = useState(true);
  const [fsLevel, setFsLevel] = useState<FeeLevel | "">("");
  const [fsCategory, setFsCategory] = useState<FeeCategory | "">("");

  // Concession form
  const [fcStudentId, setFcStudentId] = useState("");
  const [fcTitle, setFcTitle] = useState("");
  const [fcType, setFcType] = useState<ConcessionDiscountType>("percentage");
  const [fcValue, setFcValue] = useState("");
  const [fcValidFrom, setFcValidFrom] = useState("2026-09-01");
  const [fcValidUntil, setFcValidUntil] = useState("2027-06-30");

  // Payment modal state
  const [payingVoucher, setPayingVoucher] = useState<FeeVoucher | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("bank_challan");
  const [payBankRef, setPayBankRef] = useState("");
  const [payDate, setPayDate] = useState("2026-12-12");
  const [payNotes, setPayNotes] = useState("");

  // Late Fee modal state
  const [lateFeeVoucher, setLateFeeVoucher] = useState<FeeVoucher | null>(null);
  const [lateFeeInput, setLateFeeInput] = useState("500");

  // Printable Challan preview state
  const [printingVoucher, setPrintingVoucher] = useState<FeeVoucher | null>(null);

  // Ledger & Reports state
  const [ledgerStudentId, setLedgerStudentId] = useState("");
  const [dailyCashDate, setDailyCashDate] = useState("2026-12-12");
  const asOfDate = "2026-12-12";

  const effectiveVoucherStudentId =
    ownStudent?.id ||
    (scopedStudents.some((s) => s.id === vStudentId)
      ? vStudentId
      : (scopedStudents[0]?.id ?? ""));

  const effectiveLedgerStudentId =
    ownStudent?.id ||
    (scopedStudents.some((s) => s.id === ledgerStudentId)
      ? ledgerStudentId
      : (scopedStudents[0]?.id ?? ""));

  const effectiveBulkProgramId = scopedPrograms.some(
    (p) => p.id === bulkProgramId,
  )
    ? bulkProgramId
    : (scopedPrograms[0]?.id ?? "");

  const effectiveBulkSemesterId = scopedSemesters.some(
    (s) => s.id === bulkSemesterId,
  )
    ? bulkSemesterId
    : (scopedSemesters[0]?.id ?? "");

  // Computed KPIs
  const financeKpis = useMemo(() => {
    const activeVouchers = scopedVouchers.filter(
      (v) => v.status !== "cancelled",
    );
    const totalNetBilled = activeVouchers.reduce(
      (sum, v) => sum + v.netAmountPkr,
      0,
    );
    const totalCollected = activeVouchers.reduce(
      (sum, v) => sum + v.paidAmountPkr,
      0,
    );
    const totalOutstanding = activeVouchers.reduce(
      (sum, v) => sum + Math.max(v.netAmountPkr - v.paidAmountPkr, 0),
      0,
    );
    const totalConcessions = activeVouchers.reduce(
      (sum, v) => sum + v.concessionAmountPkr,
      0,
    );
    return {
      totalNetBilled,
      totalCollected,
      totalOutstanding,
      totalConcessions,
      voucherCount: activeVouchers.length,
    };
  }, [scopedVouchers]);

  const filteredVouchers = useMemo(() => {
    const query = voucherSearch.trim().toLowerCase();
    return scopedVouchers.filter((v) => {
      if (voucherStatusFilter !== "all" && v.status !== voucherStatusFilter) {
        return false;
      }
      if (!query) return true;
      const st = scopedStudents.find((s) => s.id === v.studentId);
      return (
        v.voucherNo.toLowerCase().includes(query) ||
        (st?.fullName.toLowerCase().includes(query) ?? false) ||
        (st?.rollNumber.toLowerCase().includes(query) ?? false)
      );
    });
  }, [scopedVouchers, voucherStatusFilter, voucherSearch, scopedStudents]);

  const studentLedger = useMemo(() => {
    if (!effectiveLedgerStudentId) return null;
    return buildStudentFinancialLedger({
      studentId: effectiveLedgerStudentId,
      institutionId: activeInstitutionId,
      vouchers: feeVouchers,
      payments: feePayments,
    });
  }, [effectiveLedgerStudentId, activeInstitutionId, feeVouchers, feePayments]);

  const dailyCashReport = useMemo(
    () =>
      buildDailyCashReport({
        institutionId: activeInstitutionId,
        date: dailyCashDate,
        payments: feePayments,
      }),
    [activeInstitutionId, dailyCashDate, feePayments],
  );

  const outstandingDues = useMemo(
    () =>
      buildOutstandingDuesReport({
        institutionId: activeInstitutionId,
        vouchers: feeVouchers,
        students,
        programs,
        asOfDate,
      }),
    [activeInstitutionId, feeVouchers, students, programs],
  );

  const handleGenerateVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const customAmt = vCustomAmount.trim() ? Number(vCustomAmount) : 0;
    const parsed = generateFeeVoucherSchema.safeParse({
      institutionId: activeInstitutionId,
      studentId: effectiveVoucherStudentId,
      semesterId: vSemesterId || null,
      issueDate: vIssueDate,
      dueDate: vDueDate,
      lateFeePkr: 0,
      level: vLevel,
      category: vCategory,
      lineItems:
        (vCustomTitle.trim() && customAmt > 0
          ? [
              {
                feeHead: vCustomHead,
                title: vCustomTitle.trim(),
                amountPkr: customAmt,
              },
            ]
          : undefined),
    });

    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid fee challan details.",
      });
      return;
    }

    try {
      const created = generateFeeVoucher(parsed.data);
      setVCustomTitle("");
      setVCustomAmount("");
      setPrintingVoucher(created);
      setFeedback({
        type: "success",
        text: `Generated challan ${created.voucherNo} (Net ${formatCurrencyPkr(created.netAmountPkr)}).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to generate challan.",
      });
    }
  };

  const handleBulkGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!effectiveBulkProgramId || !effectiveBulkSemesterId) {
      setFeedback({
        type: "error",
        text: "Select both a degree program and semester for bulk challan generation.",
      });
      return;
    }
    try {
      const createdList = bulkGenerateSemesterVouchers({
        institutionId: activeInstitutionId,
        programId: effectiveBulkProgramId,
        semesterId: effectiveBulkSemesterId,
        issueDate: bulkIssueDate,
        dueDate: bulkDueDate,
      });
      setFeedback({
        type: "success",
        text: `Bulk generated ${createdList.length} semester challan(s) cleanly.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not bulk generate semester challans.",
      });
    }
  };

  const handleAddFeeStructure = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = createFeeStructureSchema.safeParse({
      institutionId: activeInstitutionId,
      programId: fsProgramId || null,
      academicSessionId: fsSessionId || null,
      semesterNumber: fsSemesterNum ? Number(fsSemesterNum) : null,
      level: fsLevel || null,
      category: fsCategory || null,
      feeHead: fsHead,
      title: fsTitle,
      amountPkr: Number(fsAmount),
      isRecurring: fsRecurring,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid fee structure.",
      });
      return;
    }
    try {
      const created = addFeeStructure(parsed.data);
      setFsTitle("");
      setFsAmount("");
      setFeedback({
        type: "success",
        text: `Added "${created.title}" (${formatCurrencyPkr(created.amountPkr)}).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to add fee head.",
      });
    }
  };

  const handleAddConcession = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const targetStudentId =
      fcStudentId || scopedStudents[0]?.id || "";
    const parsed = createFeeConcessionSchema.safeParse({
      institutionId: activeInstitutionId,
      studentId: targetStudentId,
      title: fcTitle,
      discountType: fcType,
      discountValue: Number(fcValue),
      validFrom: fcValidFrom,
      validUntil: fcValidUntil || null,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid concession details.",
      });
      return;
    }
    try {
      const created = addFeeConcession(parsed.data);
      setFcTitle("");
      setFcValue("");
      setFeedback({
        type: "success",
        text: `Approved scholarship/concession "${created.title}".`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save concession.",
      });
    }
  };

  const openPaymentModal = (voucher: FeeVoucher) => {
    const remaining = Math.max(voucher.netAmountPkr - voucher.paidAmountPkr, 0);
    setPayingVoucher(voucher);
    setPayAmount(String(remaining));
    setPayMethod("bank_challan");
    setPayBankRef("");
    setPayDate("2026-12-12");
    setPayNotes("");
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingVoucher) return;
    setFeedback(null);

    const parsed = recordFeePaymentSchema.safeParse({
      institutionId: activeInstitutionId,
      voucherId: payingVoucher.id,
      amountPkr: Number(payAmount),
      paymentMethod: payMethod,
      bankReference: payBankRef || null,
      paidAt: payDate,
      notes: payNotes || null,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid payment entry.",
      });
      return;
    }
    try {
      const receipt = recordFeePayment(parsed.data);
      setPayingVoucher(null);
      setFeedback({
        type: "success",
        text: `Recorded receipt ${receipt.receiptNo} for ${formatCurrencyPkr(receipt.amountPkr)}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Payment failed.",
      });
    }
  };

  const handleSubmitLateFee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lateFeeVoucher) return;
    setFeedback(null);
    const parsedAmt = Number(lateFeeInput);
    if (Number.isNaN(parsedAmt) || parsedAmt < 0) {
      setFeedback({ type: "error", text: "Enter a valid non-negative late fee." });
      return;
    }
    try {
      applyVoucherLateFee(lateFeeVoucher.id, parsedAmt);
      setFeedback({
        type: "success",
        text: `Updated late fee on ${lateFeeVoucher.voucherNo} to ${formatCurrencyPkr(parsedAmt)}.`,
      });
      setLateFeeVoucher(null);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update late fee.",
      });
    }
  };

  const handleCancelVoucher = (voucher: FeeVoucher) => {
    setFeedback(null);
    try {
      cancelFeeVoucher(voucher.id);
      if (printingVoucher?.id === voucher.id) {
        setPrintingVoucher(null);
      }
      setFeedback({
        type: "success",
        text: `Cancelled fee challan ${voucher.voucherNo}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Cannot cancel voucher.",
      });
    }
  };

  const printingStudent = printingVoucher
    ? students.find((s) => s.id === printingVoucher.studentId)
    : null;
  const printingProgram = printingStudent
    ? programs.find((p) => p.id === printingStudent.programId)
    : null;
  const printingSemester = printingVoucher?.semesterId
    ? semesters.find((sem) => sem.id === printingVoucher.semesterId)
    : null;

  const ledgerStudent = scopedStudents.find(
    (s) => s.id === effectiveLedgerStudentId,
  );
  const ledgerProgram = ledgerStudent
    ? programs.find((p) => p.id === ledgerStudent.programId)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Finance & Fee Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeInstitution?.name ?? "Selected College"}
            {" · "}
            Challan Prefix:{" "}
            <span className="font-mono font-semibold text-slate-700">
              {activeInstitution?.challanPrefix ?? "—"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSuperAdmin && (
            <select
              aria-label="Select college for finance workspace"
              value={activeInstitutionId}
              onChange={(e) => {
                setSelectedInstitutionId(e.target.value);
                setPrintingVoucher(null);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.code} — {inst.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Net Fee Billed</span>
            <Receipt className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyPkr(financeKpis.totalNetBilled)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {financeKpis.voucherCount} active challan(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Fee Collected</span>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatCurrencyPkr(financeKpis.totalCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopedPayments.length} payment receipt(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Outstanding Dues</span>
            <AlertCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {formatCurrencyPkr(financeKpis.totalOutstanding)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {outstandingDues.filter((d) => d.isOverdue).length} overdue challan(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Scholarships & Concessions</span>
            <Percent className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyPkr(financeKpis.totalConcessions)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopedConcessions.filter((c) => c.isActive).length} active waiver(s)
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={cn(
            "no-print flex items-center gap-2 rounded-xl border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800",
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5">
        <button
          type="button"
          onClick={() => {
            setTab("vouchers");
            setPrintingVoucher(null);
          }}
          className={cn(
            "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "vouchers"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          <Wallet className="h-4 w-4" />
          Vouchers & Collection
        </button>

        {!isStudentOnly && (
          <button
            type="button"
            onClick={() => {
              setTab("structures");
              setPrintingVoucher(null);
            }}
            className={cn(
              "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
              tab === "structures"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            <Percent className="h-4 w-4" />
            Fee Structures & Concessions
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setTab("ledger");
            setPrintingVoucher(null);
          }}
          className={cn(
            "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "ledger"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          <BookOpenCheck className="h-4 w-4" />
          Student Ledger
        </button>

        {!isStudentOnly && (
          <button
            type="button"
            onClick={() => {
              setTab("reports");
              setPrintingVoucher(null);
            }}
            className={cn(
              "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
              tab === "reports"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Daily Cash & Defaulters
          </button>
        )}
      </div>

      {/* PRINTABLE 3-COPY A4 BANK CHALLAN PREVIEW */}
      {printingVoucher && printingStudent && (
        <section
          id="printable-fee-challan"
          data-print-content="true"
          className="rounded-2xl border border-slate-300 bg-white p-6"
        >
          <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                A4 Fee Challan Print Preview — {printingVoucher.voucherNo}
              </h2>
              <p className="text-xs text-slate-500">
                Three-copy bank challan formatted cleanly for A4 printing
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void openPrintablePdf(
                    `Fee Challan ${printingVoucher.voucherNo}`,
                    "printable-fee-challan",
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
              >
                <Printer className="h-4 w-4" />
                Preview / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setPrintingVoucher(null)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close Preview
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4 print:grid-cols-4">
            {(["Bank Copy", "Office Copy", "Coordinator’s Copy", "Student Copy"] as const).map(
              (copyLabel) => {
                const balance = Math.max(
                  printingVoucher.netAmountPkr - printingVoucher.paidAmountPkr,
                  0,
                );
                return (
                  <div
                    key={copyLabel}
                    className="flex flex-col justify-between rounded-xl border border-dashed border-slate-400 p-4 text-xs text-slate-900"
                  >
                    <div>
                      <div className="border-b border-slate-300 pb-2 text-center">
                        <p className="font-bold text-slate-900">
                          {activeInstitution?.name}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-700">
                          National Bank of Pakistan · Nushki Branch (0175)
                        </p>
                        <p className="text-[10px] text-slate-600">
                          Current Account: 3039341531
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {activeInstitution?.city}, {activeInstitution?.province}
                        </p>
                        <p className="mt-1 font-semibold text-teal-800">
                          Fee Deposit Challan · {copyLabel}
                        </p>
                      </div>

                      <div className="mt-3 space-y-1.5 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Challan No:</span>
                          <span className="font-mono font-bold tabular-nums">
                            {printingVoucher.voucherNo}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Issue / Due:</span>
                          <span className="font-mono tabular-nums">
                            {printingVoucher.issueDate} / {printingVoucher.dueDate}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Student:</span>
                          <span className="font-semibold">
                            {printingStudent.fullName}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Father Name:</span>
                          <span>{printingStudent.fatherName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Roll / Reg #:</span>
                          <span className="font-mono tabular-nums">
                            {printingStudent.rollNumber}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Program:</span>
                          <span>
                            {printingProgram?.code ?? "—"}
                            {printingSemester
                              ? ` · Sem ${printingSemester.semesterNumber}`
                              : ""}
                          </span>
                        </div>
                      </div>

                      <table className="mt-3 w-full border-t border-b border-slate-300 text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-slate-600">
                            <th className="py-1 font-semibold">Fee Head</th>
                            <th className="py-1 text-right font-semibold">PKR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {printingVoucher.lineItems.map((item, idx) => (
                            <tr key={`${item.title}-${idx}`}>
                              <td className="py-1 pr-2">{item.title}</td>
                              <td className="py-1 text-right font-mono tabular-nums">
                                {item.amountPkr.toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="mt-2 space-y-1 text-[11px]">
                        <div className="flex justify-between text-slate-600">
                          <span>Gross Total</span>
                          <span className="font-mono tabular-nums">
                            {formatCurrencyPkr(printingVoucher.grossAmountPkr)}
                          </span>
                        </div>
                        {printingVoucher.concessionAmountPkr > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Scholarship / Waiver</span>
                            <span className="font-mono tabular-nums">
                              -{formatCurrencyPkr(printingVoucher.concessionAmountPkr)}
                            </span>
                          </div>
                        )}
                        {printingVoucher.lateFeePkr > 0 && (
                          <div className="flex justify-between text-rose-700">
                            <span>Late Payment Fee</span>
                            <span className="font-mono tabular-nums">
                              +{formatCurrencyPkr(printingVoucher.lateFeePkr)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between border-t border-slate-300 pt-1 font-bold text-slate-900">
                          <span>Net Payable</span>
                          <span className="font-mono tabular-nums">
                            {formatCurrencyPkr(printingVoucher.netAmountPkr)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Paid / Balance</span>
                          <span className="font-mono tabular-nums">
                            {formatCurrencyPkr(printingVoucher.paidAmountPkr)} /{" "}
                            {formatCurrencyPkr(balance)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex items-end justify-between border-t border-slate-200 pt-4 text-[10px] text-slate-500">
                      <span>Accounts Officer</span>
                      <span>Depositor / Bank Stamp</span>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        </section>
      )}

      {/* TAB 1: VOUCHERS & COLLECTION */}
      {tab === "vouchers" && (
        <div
          className={cn(
            "space-y-6",
            printingVoucher ? "no-print" : "",
          )}
        >
          {canCreateFinance && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {/* Single Challan Form */}
              <FormDisclosure title="Generate Student Fee Challan">
              <form
                onSubmit={handleGenerateVoucher}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Generate Student Fee Challan
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Auto-loads active fee structures and student concessions
                    </p>
                  </div>
                  <Plus className="h-4 w-4 text-teal-600" />
                </div>

                <div className="mt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Education Level
                      </label>
                      <select
                        value={vLevel}
                        onChange={(e) => setVLevel(e.target.value as FeeLevel)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="intermediate">Inter / Intermediate</option>
                        <option value="bs">BS / University</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Faculty / Category
                      </label>
                      <select
                        value={vCategory}
                        onChange={(e) => setVCategory(e.target.value as FeeCategory)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="science">Science</option>
                        <option value="arts">Arts</option>
                      </select>
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Saved annual fee details are loaded automatically. Use the manual line only when entering a current-year fee directly.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Student
                    </label>
                    <select
                      value={effectiveVoucherStudentId}
                      onChange={(e) => setVStudentId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                    >
                      {scopedStudents.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.rollNumber} — {st.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Semester (Optional)
                    </label>
                    <select
                      value={vSemesterId}
                      onChange={(e) => setVSemesterId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="">Use Student Current Semester</option>
                      {scopedSemesters.map((sem) => (
                        <option key={sem.id} value={sem.id}>
                          {sem.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Issue Date
                    </label>
                    <input
                      type="date"
                      value={vIssueDate}
                      onChange={(e) => setVIssueDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={vDueDate}
                      onChange={(e) => setVDueDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Custom Fee Head (Optional)
                    </label>
                    <select
                      value={vCustomHead}
                      onChange={(e) => setVCustomHead(e.target.value as FeeHead)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                    >
                      {Object.entries(FEE_HEAD_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Custom Item Title
                    </label>
                    <input
                      type="text"
                      placeholder="Leave blank to auto-load"
                      value={vCustomTitle}
                      onChange={(e) => setVCustomTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Custom Amount (PKR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={vCustomAmount}
                      onChange={(e) => setVCustomAmount(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 tabular-nums"
                    />
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
                  >
                    <Receipt className="h-4 w-4" />
                    Generate & Preview Challan
                  </button>
                </div>
              </form>
              </FormDisclosure>

              {/* Bulk Semester Challan Generator */}
              <FormDisclosure title="Bulk Semester Challan Batch">
              <form
                onSubmit={handleBulkGenerate}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Bulk Semester Challan Batch
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Issue semester vouchers for all active students in a program without duplicates
                    </p>
                  </div>
                  <FileSpreadsheet className="h-4 w-4 text-slate-400" />
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Degree Program
                    </label>
                    <select
                      value={effectiveBulkProgramId}
                      onChange={(e) => setBulkProgramId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                    >
                      {scopedPrograms.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Target Semester
                    </label>
                    <select
                      value={effectiveBulkSemesterId}
                      onChange={(e) => setBulkSemesterId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                    >
                      {scopedSemesters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Batch Issue Date
                    </label>
                    <input
                      type="date"
                      value={bulkIssueDate}
                      onChange={(e) => setBulkIssueDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Batch Due Date
                    </label>
                    <input
                      type="date"
                      value={bulkDueDate}
                      onChange={(e) => setBulkDueDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    />
                  </div>
                </div>

                <div className="mt-8 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                    Generate Batch Challans
                  </button>
                </div>
              </form>
              </FormDisclosure>
            </div>
          )}

          {/* Vouchers Register */}
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Fee Vouchers (Challans) Register
                </h2>
                <p className="text-xs text-slate-500">
                  Track gross dues, scholarships, late fees, partial installments, and bank receipts
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={voucherSearch}
                    onChange={(e) => setVoucherSearch(e.target.value)}
                    placeholder="Search challan # or student..."
                    className="rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {(["all", "unpaid", "partial", "paid", "cancelled"] as const).map(
                    (statusOpt) => (
                      <button
                        key={statusOpt}
                        type="button"
                        onClick={() => setVoucherStatusFilter(statusOpt)}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap shrink-0 transition",
                          voucherStatusFilter === statusOpt
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900",
                        )}
                      >
                        {statusOpt}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>

            {filteredVouchers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No fee vouchers match the current filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-3 font-semibold">Challan #</th>
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold">Due Date</th>
                      <th className="px-4 py-3 text-right font-semibold">Gross</th>
                      <th className="px-4 py-3 text-right font-semibold">Concession</th>
                      <th className="px-4 py-3 text-right font-semibold">Net</th>
                      <th className="px-4 py-3 text-right font-semibold">Paid</th>
                      <th className="px-4 py-3 text-right font-semibold">Balance</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Approval</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredVouchers.map((v) => {
                      const st = students.find((s) => s.id === v.studentId);
                      const balance = Math.max(v.netAmountPkr - v.paidAmountPkr, 0);
                      return (
                        <tr key={v.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                            {v.voucherNo}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {st?.fullName ?? "—"}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {st?.rollNumber ?? "—"}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">
                            {formatShortDate(v.dueDate)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                            {formatCurrencyPkr(v.grossAmountPkr)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                            -{formatCurrencyPkr(v.concessionAmountPkr)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatCurrencyPkr(v.netAmountPkr)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                            {formatCurrencyPkr(v.paidAmountPkr)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-rose-700 tabular-nums">
                            {formatCurrencyPkr(v.status === "cancelled" ? 0 : balance)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                "inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize",
                                VOUCHER_STATUS_STYLE[v.status],
                              )}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {(() => {
                              const approvalStatus = v.approvalStatus ?? "approved";
                              return (
                                <span
                                  className={cn(
                                    "inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                                    approvalStatus === "approved"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : approvalStatus === "rejected"
                                        ? "border-rose-200 bg-rose-50 text-rose-700"
                                        : "border-amber-200 bg-amber-50 text-amber-700",
                                  )}
                                >
                                  {approvalStatus === "approved"
                                    ? "Approved"
                                    : approvalStatus === "rejected"
                                      ? "Rejected"
                                      : "Pending Approval"}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPrintingVoucher(v)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-100"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                Challan
                              </button>

                              {canCreateFinance &&
                                (v.approvalStatus ?? "approved") === "approved" &&
                                (v.status === "unpaid" || v.status === "partial") && (
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(v)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
                                  >
                                    <CreditCard className="h-3.5 w-3.5" />
                                    Collect
                                  </button>
                                )}

                              {canApproveFinance &&
                                (v.approvalStatus ?? "approved") === "pending" && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        approveFeeVoucher(v.id, "approved");
                                        setFeedback({
                                          type: "success",
                                          text: `Approved fee challan ${v.voucherNo}.`,
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 hover:bg-emerald-700"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        approveFeeVoucher(v.id, "rejected");
                                        setFeedback({
                                          type: "error",
                                          text: `Rejected fee challan ${v.voucherNo}.`,
                                        });
                                      }}
                                      className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 whitespace-nowrap shrink-0 hover:bg-rose-50"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}

                              {canUpdateFinance &&
                                (v.status === "unpaid" || v.status === "partial") && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLateFeeVoucher(v);
                                      setLateFeeInput(String(v.lateFeePkr));
                                    }}
                                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-100"
                                  >
                                    Late Fee
                                  </button>
                                )}

                              {canDeleteFinance &&
                                v.status === "unpaid" &&
                                v.paidAmountPkr === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelVoucher(v)}
                                    aria-label={`Cancel ${v.voucherNo}`}
                                    className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FEE STRUCTURES & CONCESSIONS */}
      {tab === "structures" && !isStudentOnly && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Fee Structures */}
          <div className="space-y-4">
            {canCreateFinance && (
              <FormDisclosure title="Configure Fee Structure Item">
              <form
                onSubmit={handleAddFeeStructure}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Configure Fee Structure Item
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Define tuition, admission, exam, or library heads per program & semester
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Fee Head
                    </label>
                    <select
                      value={fsHead}
                      onChange={(e) => setFsHead(e.target.value as FeeHead)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      {Object.entries(FEE_HEAD_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Degree Program (Optional)
                    </label>
                    <select
                      value={fsProgramId}
                      onChange={(e) => setFsProgramId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="">All College Programs</option>
                      {scopedPrograms.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Academic Session (Optional)
                    </label>
                    <select
                      value={fsSessionId}
                      onChange={(e) => setFsSessionId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="">All Sessions</option>
                      {scopedSessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Semester # (Optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      placeholder="All semesters"
                      value={fsSemesterNum}
                      onChange={(e) => setFsSemesterNum(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-800 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Education Level
                    </label>
                    <select
                      value={fsLevel}
                      onChange={(e) => setFsLevel(e.target.value as FeeLevel | "")}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="">All Levels</option>
                      <option value="intermediate">Inter / Intermediate</option>
                      <option value="bs">BS / University</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Faculty / Category
                    </label>
                    <select
                      value={fsCategory}
                      onChange={(e) => setFsCategory(e.target.value as FeeCategory | "")}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="">All Categories</option>
                      <option value="science">Science</option>
                      <option value="arts">Arts</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Fee Line Title
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., BS CS Semester 2 Tuition Fee"
                      value={fsTitle}
                      onChange={(e) => setFsTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Amount (PKR)
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={fsAmount}
                      onChange={(e) => setFsAmount(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-800 tabular-nums"
                    />
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={fsRecurring}
                        onChange={(e) => setFsRecurring(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600"
                      />
                      Recurring every semester
                    </label>
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
                  >
                    <Plus className="h-4 w-4" />
                    Add Fee Structure
                  </button>
                </div>
              </form>
              </FormDisclosure>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 p-5">
                <h3 className="text-sm font-bold text-slate-900">
                  Active Fee Templates ({scopedStructures.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-2.5 font-semibold">Title & Head</th>
                      <th className="px-4 py-2.5 font-semibold">Scope</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                      <th className="px-4 py-2.5 text-right font-semibold">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scopedStructures.map((fs) => {
                      const prog = programs.find((p) => p.id === fs.programId);
                      return (
                        <tr key={fs.id}>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-slate-900">{fs.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {FEE_HEAD_LABELS[fs.feeHead]} ·{" "}
                              {fs.isRecurring ? "Recurring" : "One-time"}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {prog?.code ?? "All Programs"}
                            {fs.semesterNumber ? ` · Sem ${fs.semesterNumber}` : ""}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatCurrencyPkr(fs.amountPkr)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={!canUpdateFinance}
                              onClick={() => toggleFeeStructureActive(fs.id)}
                              className={cn(
                                "rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                fs.isActive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-slate-100 text-slate-600",
                              )}
                            >
                              {fs.isActive ? "Active" : "Paused"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Scholarships & Concessions */}
          <div className="space-y-4">
            {canApproveFinance && (
              <FormDisclosure title="Assign Scholarship / Fee Concession">
              <form
                onSubmit={handleAddConcession}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Assign Scholarship / Fee Concession
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Percentage or fixed PKR waivers automatically deducted on newly generated challans
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Student
                    </label>
                    <select
                      value={fcStudentId || scopedStudents[0]?.id || ""}
                      onChange={(e) => setFcStudentId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      {scopedStudents.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.rollNumber} — {st.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Scholarship / Waiver Title
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Principal Merit Scholarship (50%)"
                      value={fcTitle}
                      onChange={(e) => setFcTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Discount Type
                    </label>
                    <select
                      value={fcType}
                      onChange={(e) =>
                        setFcType(e.target.value as ConcessionDiscountType)
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (PKR)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      {fcType === "percentage" ? "Percentage (1–100)" : "Amount (PKR)"}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={fcType === "percentage" ? 100 : undefined}
                      value={fcValue}
                      onChange={(e) => setFcValue(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-800 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Valid From
                    </label>
                    <input
                      type="date"
                      value={fcValidFrom}
                      onChange={(e) => setFcValidFrom(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Valid Until (Optional)
                    </label>
                    <input
                      type="date"
                      value={fcValidUntil}
                      onChange={(e) => setFcValidUntil(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                    />
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
                  >
                    <Percent className="h-4 w-4" />
                    Approve Concession
                  </button>
                </div>
              </form>
              </FormDisclosure>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 p-5">
                <h3 className="text-sm font-bold text-slate-900">
                  Student Scholarships & Waivers ({scopedConcessions.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-2.5 font-semibold">Student</th>
                      <th className="px-4 py-2.5 font-semibold">Waiver</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Value</th>
                      <th className="px-4 py-2.5 text-right font-semibold">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scopedConcessions.map((fc) => {
                      const st = students.find((s) => s.id === fc.studentId);
                      return (
                        <tr key={fc.id}>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-slate-900">
                              {st?.fullName ?? "—"}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {st?.rollNumber ?? "—"}
                            </p>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-slate-800">{fc.title}</p>
                            <p className="text-[11px] text-slate-500">
                              Approved by {fc.approvedByName}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold text-teal-700 tabular-nums">
                            {fc.discountType === "percentage"
                              ? `${fc.discountValue}%`
                              : formatCurrencyPkr(fc.discountValue)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={!canApproveFinance}
                              onClick={() => toggleFeeConcessionActive(fc.id)}
                              className={cn(
                                "rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                fc.isActive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-slate-100 text-slate-600",
                              )}
                            >
                              {fc.isActive ? "Active" : "Revoked"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT LEDGER */}
      {tab === "ledger" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="no-print flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Student Financial Ledger
                </h2>
                <p className="text-xs text-slate-500">
                  Chronological statement of fee charges, concessions, late fees, and payments
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isStudentOnly && (
                  <select
                    aria-label="Select student for ledger"
                    value={effectiveLedgerStudentId}
                    onChange={(e) => setLedgerStudentId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                  >
                    {scopedStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.rollNumber} — {st.fullName}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => void openPrintablePdf("Student Ledger")}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Preview / Save PDF
                </button>
              </div>
            </div>

            {ledgerStudent && studentLedger ? (
              <div className="mt-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 text-xs">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {ledgerStudent.fullName} ({ledgerStudent.rollNumber})
                    </p>
                    <p className="text-slate-500">
                      Reg #: {ledgerStudent.registrationNumber} ·{" "}
                      {ledgerProgram?.name ?? "—"} · Father:{" "}
                      {ledgerStudent.fatherName}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-6 font-mono tabular-nums">
                    <div>
                      <p className="text-[11px] text-slate-500">Billed</p>
                      <p className="font-semibold text-slate-900">
                        {formatCurrencyPkr(studentLedger.totalBilledPkr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Concessions</p>
                      <p className="font-semibold text-emerald-700">
                        -{formatCurrencyPkr(studentLedger.totalConcessionsPkr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Paid</p>
                      <p className="font-semibold text-emerald-700">
                        {formatCurrencyPkr(studentLedger.totalPaidPkr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Closing Balance</p>
                      <p className="font-bold text-rose-700">
                        {formatCurrencyPkr(studentLedger.outstandingBalancePkr)}
                      </p>
                    </div>
                  </div>
                </div>

                {studentLedger.entries.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No ledger transactions recorded for this student yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="px-4 py-2.5 font-semibold">Date</th>
                          <th className="px-4 py-2.5 font-semibold">Reference</th>
                          <th className="px-4 py-2.5 font-semibold">Description</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Debit</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Credit</th>
                          <th className="px-4 py-2.5 text-right font-semibold">
                            Running Balance
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentLedger.entries.map((entry) => (
                          <tr key={entry.id}>
                            <td className="px-4 py-2.5 font-mono text-slate-600 tabular-nums">
                              {entry.date}
                            </td>
                            <td className="px-4 py-2.5 font-mono font-semibold text-slate-800 tabular-nums">
                              {entry.referenceNo}
                            </td>
                            <td className="px-4 py-2.5 text-slate-700">
                              {entry.description}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-slate-900 tabular-nums">
                              {entry.debitPkr > 0
                                ? formatCurrencyPkr(entry.debitPkr)
                                : "—"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                              {entry.creditPkr > 0
                                ? formatCurrencyPkr(entry.creditPkr)
                                : "—"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                              {formatCurrencyPkr(entry.runningBalancePkr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                Select a student to inspect their financial ledger.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DAILY CASH & DEFAULTERS */}
      {tab === "reports" && !isStudentOnly && (
        <div className="space-y-6">
          {/* Daily Cash Collection Report */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daily Cash & Collection Summary
                </h2>
                <p className="text-xs text-slate-500">
                  Payment breakdown by channel for {dailyCashDate}
                </p>
              </div>
              <div className="no-print flex items-center gap-2">
                <input
                  type="date"
                  aria-label="Daily cash report date"
                  value={dailyCashDate}
                  onChange={(e) => setDailyCashDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => void openPrintablePdf("Finance Report")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Preview / Save PDF
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Total Collected</p>
                <p className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
                  {formatCurrencyPkr(dailyCashReport.totalCollectedPkr)}
                </p>
              </div>
              {(
                ["cash", "bank_challan", "bank_transfer", "online"] as const
              ).map((method) => (
                <div
                  key={method}
                  className="rounded-xl border border-slate-200 bg-white p-3"
                >
                  <p className="text-[11px] font-medium text-slate-500">
                    {PAYMENT_METHOD_LABELS[method]}
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatCurrencyPkr(dailyCashReport.byMethod[method])}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 overflow-x-auto">
              {dailyCashReport.payments.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No fee receipts recorded on {dailyCashDate}.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-2.5 font-semibold">Receipt #</th>
                      <th className="px-4 py-2.5 font-semibold">Student</th>
                      <th className="px-4 py-2.5 font-semibold">Method & Reference</th>
                      <th className="px-4 py-2.5 font-semibold">Received By</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dailyCashReport.payments.map((p) => {
                      const st = students.find((s) => s.id === p.studentId);
                      return (
                        <tr key={p.id}>
                          <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 tabular-nums">
                            {p.receiptNo}
                          </td>
                          <td className="px-4 py-2.5">
                            {st?.fullName ?? "—"} ({st?.rollNumber ?? "—"})
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                            {p.bankReference ? ` · ${p.bankReference}` : ""}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {p.receivedByName}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                            {formatCurrencyPkr(p.amountPkr)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Outstanding Dues / Defaulters */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-base font-bold text-slate-900">
                Outstanding Dues & Defaulters ({outstandingDues.length})
              </h2>
              <p className="text-xs text-slate-500">
                All unpaid and partially settled challans sorted by earliest due date
              </p>
            </div>

            {outstandingDues.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Zero outstanding fee balances for this college.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-2.5 font-semibold">Challan #</th>
                      <th className="px-4 py-2.5 font-semibold">Student</th>
                      <th className="px-4 py-2.5 font-semibold">Program</th>
                      <th className="px-4 py-2.5 font-semibold">Due Date</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Net</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Paid</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Balance Due</th>
                      <th className="no-print px-4 py-2.5 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {outstandingDues.map((due) => {
                      const voucher = scopedVouchers.find(
                        (v) => v.id === due.voucherId,
                      );
                      return (
                        <tr key={due.voucherId}>
                          <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 tabular-nums">
                            {due.voucherNo}
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-slate-900">
                              {due.studentName}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {due.rollNumber}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {due.programCode}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">
                            <span
                              className={
                                due.isOverdue
                                  ? "font-semibold text-rose-700"
                                  : "text-slate-600"
                              }
                            >
                              {due.dueDate}
                              {due.isOverdue ? " · Overdue" : ""}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {formatCurrencyPkr(due.netAmountPkr)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                            {formatCurrencyPkr(due.paidAmountPkr)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-rose-700 tabular-nums">
                            {formatCurrencyPkr(due.balanceDuePkr)}
                          </td>
                          <td className="no-print px-4 py-2.5 text-right">
                            {canCreateFinance && voucher && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(voucher)}
                                className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                              >
                                Collect
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAYMENT COLLECTION MODAL */}
      <Modal
        open={Boolean(payingVoucher)}
        onClose={() => setPayingVoucher(null)}
        title={`Collect Payment — ${payingVoucher?.voucherNo ?? ""}`}
        subtitle={
          payingVoucher
            ? `Remaining Balance: ${formatCurrencyPkr(Math.max(payingVoucher.netAmountPkr - payingVoucher.paidAmountPkr, 0))}`
            : undefined
        }
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Payment Amount (PKR)
              </label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Payment Method
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Bank / Transaction Ref (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., NBP-QTA-91021"
                value={payBankRef}
                onChange={(e) => setPayBankRef(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Notes
              </label>
              <input
                type="text"
                placeholder="Optional counter receipt remarks"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayingVoucher(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Confirm Payment & Issue Receipt
            </button>
          </div>
        </form>
      </Modal>

      {/* LATE FEE MODAL */}
      <Modal
        open={Boolean(lateFeeVoucher)}
        onClose={() => setLateFeeVoucher(null)}
        title={`Late Fee — ${lateFeeVoucher?.voucherNo ?? ""}`}
        subtitle="Adjust surcharge for overdue fee challan"
      >
        <form onSubmit={handleSubmitLateFee} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Late Fee Amount (PKR)
            </label>
            <input
              type="number"
              required
              min={0}
              value={lateFeeInput}
              onChange={(e) => setLateFeeInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLateFeeVoucher(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Update Late Fee
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
