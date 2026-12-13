import type { DegreeProgram, Semester } from "@/features/college-structure/types";
import type { StudentRecord } from "@/features/students/types";
import type { Institution } from "@/types/erp";
import type {
  CreateFeeConcessionInput,
  CreateFeeStructureInput,
  GenerateFeeVoucherInput,
  RecordFeePaymentInput,
} from "./schemas";
import type {
  DailyCashSummary,
  FeeConcession,
  FeePayment,
  FeeStructure,
  FeeVoucher,
  OutstandingDueRow,
  PaymentMethod,
  StudentLedgerEntry,
  StudentLedgerSummary,
  VoucherLineItem,
} from "./types";

function roundPkr(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeVoucherNetAmount(
  grossAmountPkr: number,
  concessionAmountPkr: number,
  lateFeePkr: number,
): number {
  return roundPkr(Math.max(grossAmountPkr - concessionAmountPkr + lateFeePkr, 0));
}

export function calculateConcessionAmount(
  grossAmountPkr: number,
  concessions: FeeConcession[],
  asOfDate: string,
): number {
  if (grossAmountPkr <= 0) return 0;

  let totalDiscount = 0;
  for (const concession of concessions) {
    if (!concession.isActive) continue;
    if (asOfDate < concession.validFrom) continue;
    if (concession.validUntil && asOfDate > concession.validUntil) continue;

    if (concession.discountType === "percentage") {
      totalDiscount += (grossAmountPkr * concession.discountValue) / 100;
    } else {
      totalDiscount += concession.discountValue;
    }
  }

  return roundPkr(Math.min(totalDiscount, grossAmountPkr));
}

export function generateNextVoucherNumber(
  institution: Institution,
  existingVouchers: FeeVoucher[],
  issueDate: string,
): string {
  const year = issueDate.slice(0, 4) || String(new Date().getFullYear());
  const prefix = `${institution.challanPrefix.toUpperCase()}-${year}-`;
  const maxSeq = existingVouchers
    .filter((v) => v.institutionId === institution.id && v.voucherNo.startsWith(prefix))
    .reduce((max, v) => {
      const tail = Number.parseInt(v.voucherNo.slice(prefix.length), 10);
      return Number.isNaN(tail) ? max : Math.max(max, tail);
    }, 0);

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function generateNextReceiptNumber(
  institution: Institution,
  existingPayments: FeePayment[],
): string {
  const prefix = `RCPT-${institution.challanPrefix.toUpperCase()}-`;
  const maxSeq = existingPayments
    .filter((p) => p.institutionId === institution.id && p.receiptNo.startsWith(prefix))
    .reduce((max, p) => {
      const tail = Number.parseInt(p.receiptNo.slice(prefix.length), 10);
      return Number.isNaN(tail) ? max : Math.max(max, tail);
    }, 0);

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function createFeeStructureRecord(
  input: CreateFeeStructureInput,
  existing: FeeStructure[],
): FeeStructure {
  const duplicate = existing.some(
    (s) =>
      s.institutionId === input.institutionId &&
      (s.programId ?? null) === (input.programId ?? null) &&
      (s.semesterNumber ?? null) === (input.semesterNumber ?? null) &&
      s.feeHead === input.feeHead &&
      s.title.toLowerCase() === input.title.trim().toLowerCase(),
  );
  if (duplicate) {
    throw new Error("A matching fee structure item already exists for this scope.");
  }

  return {
    id: `fs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    programId: input.programId || null,
    academicSessionId: input.academicSessionId || null,
    semesterNumber: input.semesterNumber ?? null,
    level: input.level ?? null,
    category: input.category ?? null,
    feeHead: input.feeHead,
    title: input.title.trim(),
    amountPkr: roundPkr(input.amountPkr),
    isRecurring: input.isRecurring,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

export function createFeeConcessionRecord(
  input: CreateFeeConcessionInput,
  students: StudentRecord[],
  actorName: string,
): FeeConcession {
  const student = students.find((s) => s.id === input.studentId);
  if (!student || student.institutionId !== input.institutionId) {
    throw new Error("Selected student does not belong to this college.");
  }

  return {
    id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    studentId: input.studentId,
    title: input.title.trim(),
    discountType: input.discountType,
    discountValue: roundPkr(input.discountValue),
    validFrom: input.validFrom,
    validUntil: input.validUntil || null,
    isActive: true,
    approvedByName: actorName,
    createdAt: new Date().toISOString(),
  };
}

export function resolveLineItemsForStudent(params: {
  student: StudentRecord;
  semesterNumber: number;
  feeStructures: FeeStructure[];
  level?: "intermediate" | "bs" | null;
  category?: "science" | "arts" | null;
}): VoucherLineItem[] {
  const { student, semesterNumber, feeStructures, level, category } = params;
  return feeStructures
    .filter((fs) => {
      if (fs.institutionId !== student.institutionId || !fs.isActive) return false;
      const programMatch = fs.programId === null || fs.programId === student.programId;
      const semesterMatch =
        fs.semesterNumber === null || fs.semesterNumber === semesterNumber;
      const sessionMatch =
        fs.academicSessionId === null ||
        fs.academicSessionId === student.academicSessionId;
      const levelMatch =
        fs.level === null || level === null || level === undefined || fs.level === level;
      const categoryMatch =
        fs.category === null ||
        category === null ||
        category === undefined ||
        fs.category === category;
      return programMatch && semesterMatch && sessionMatch && levelMatch && categoryMatch;
    })
    .map((fs) => ({
      feeStructureId: fs.id,
      feeHead: fs.feeHead,
      title: fs.title,
      amountPkr: fs.amountPkr,
    }));
}

export function generateFeeVoucherRecord(params: {
  input: GenerateFeeVoucherInput;
  institution: Institution;
  students: StudentRecord[];
  semesters: Semester[];
  feeStructures: FeeStructure[];
  concessions: FeeConcession[];
  existingVouchers: FeeVoucher[];
  actorName: string;
  actorRole?: string;
}): FeeVoucher {
  const {
    input,
    institution,
    students,
    semesters,
    feeStructures,
    concessions,
    existingVouchers,
    actorName,
    actorRole,
  } = params;

  if (institution.id !== input.institutionId) {
    throw new Error("Institution mismatch when generating voucher.");
  }

  const student = students.find((s) => s.id === input.studentId);
  if (!student || student.institutionId !== input.institutionId) {
    throw new Error("Student does not belong to this college.");
  }

  const semester = input.semesterId
    ? semesters.find(
        (sem) =>
          sem.id === input.semesterId && sem.institutionId === input.institutionId,
      )
    : undefined;
  const targetSemesterNumber =
    semester?.semesterNumber ?? student.currentSemesterNumber;

  const lineItems: VoucherLineItem[] =
    input.lineItems && input.lineItems.length > 0
      ? input.lineItems.map((item) => ({
          feeStructureId: item.feeStructureId ?? null,
          feeHead: item.feeHead,
          title: item.title.trim(),
          amountPkr: roundPkr(item.amountPkr),
        }))
      : resolveLineItemsForStudent({
          student,
          semesterNumber: targetSemesterNumber,
          feeStructures,
          level: input.level,
          category: input.category,
        });

  if (lineItems.length === 0) {
    throw new Error(
      "No active fee structure items matched this student's program/semester. Add a fee structure or specify custom items.",
    );
  }

  const grossAmountPkr = roundPkr(
    lineItems.reduce((sum, item) => sum + item.amountPkr, 0),
  );
  const studentConcessions = concessions.filter(
    (c) => c.institutionId === input.institutionId && c.studentId === student.id,
  );
  const concessionAmountPkr = calculateConcessionAmount(
    grossAmountPkr,
    studentConcessions,
    input.issueDate,
  );
  const lateFeePkr = roundPkr(input.lateFeePkr ?? 0);
  const netAmountPkr = computeVoucherNetAmount(
    grossAmountPkr,
    concessionAmountPkr,
    lateFeePkr,
  );

  const voucherNo = generateNextVoucherNumber(
    institution,
    existingVouchers,
    input.issueDate,
  );
  const now = new Date().toISOString();

  return {
    id: `fv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    studentId: student.id,
    semesterId: input.semesterId || null,
    voucherNo,
    issueDate: input.issueDate,
    dueDate: input.dueDate,
    grossAmountPkr,
    concessionAmountPkr,
    lateFeePkr,
    netAmountPkr,
    paidAmountPkr: 0,
    status: netAmountPkr === 0 ? "paid" : "unpaid",
    approvalStatus:
      actorRole && ["admission_officer"].includes(actorRole) ? "pending" : "approved",
    approvedByName:
      actorRole && ["admission_officer"].includes(actorRole) ? null : actorName,
    approvedAt:
      actorRole && ["admission_officer"].includes(actorRole) ? null : now,
    createdByRole: actorRole ?? null,
    lineItems,
    createdByName: actorName,
    createdAt: now,
    updatedAt: now,
  };
}

export function applyLateFeeToVoucherRecord(
  voucher: FeeVoucher,
  lateFeePkr: number,
): FeeVoucher {
  if (voucher.status === "paid" || voucher.status === "cancelled") {
    throw new Error(`Cannot add late fee to a ${voucher.status} voucher.`);
  }
  if (lateFeePkr < 0) {
    throw new Error("Late fee cannot be negative.");
  }

  const nextLateFee = roundPkr(lateFeePkr);
  const nextNet = computeVoucherNetAmount(
    voucher.grossAmountPkr,
    voucher.concessionAmountPkr,
    nextLateFee,
  );

  return {
    ...voucher,
    lateFeePkr: nextLateFee,
    netAmountPkr: nextNet,
    status:
      voucher.paidAmountPkr >= nextNet
        ? "paid"
        : voucher.paidAmountPkr > 0
          ? "partial"
          : "unpaid",
    updatedAt: new Date().toISOString(),
  };
}

export function cancelFeeVoucherRecord(voucher: FeeVoucher): FeeVoucher {
  if (voucher.paidAmountPkr > 0) {
    throw new Error(
      "Cannot cancel a voucher that already has recorded payments.",
    );
  }
  if (voucher.status === "cancelled") {
    return voucher;
  }
  return {
    ...voucher,
    status: "cancelled",
    updatedAt: new Date().toISOString(),
  };
}

export function approveFeeVoucherRecord(
  voucher: FeeVoucher,
  actorName: string,
  decision: "approved" | "rejected" = "approved",
): FeeVoucher {
  if (voucher.status === "cancelled") {
    throw new Error("Cannot approve a cancelled fee challan.");
  }
  if (voucher.approvalStatus === "approved" && decision === "approved") {
    return voucher;
  }
  const now = new Date().toISOString();
  return {
    ...voucher,
    approvalStatus: decision,
    approvedByName: actorName,
    approvedAt: now,
    updatedAt: now,
  };
}

export function recordFeePaymentRecord(params: {
  input: RecordFeePaymentInput;
  institution: Institution;
  vouchers: FeeVoucher[];
  existingPayments: FeePayment[];
  actorName: string;
}): { updatedVoucher: FeeVoucher; payment: FeePayment } {
  const { input, institution, vouchers, existingPayments, actorName } = params;

  const voucher = vouchers.find((v) => v.id === input.voucherId);
  if (!voucher || voucher.institutionId !== input.institutionId) {
    throw new Error("Fee voucher not found in this college.");
  }
  if (voucher.status === "cancelled") {
    throw new Error("Cannot collect payment against a cancelled voucher.");
  }
  if (voucher.status === "paid") {
    throw new Error("This fee voucher is already settled in full.");
  }

  const remainingDue = roundPkr(voucher.netAmountPkr - voucher.paidAmountPkr);
  const amountPkr = roundPkr(input.amountPkr);
  if (amountPkr > remainingDue) {
    throw new Error(
      `Payment PKR ${amountPkr.toLocaleString()} exceeds remaining voucher balance PKR ${remainingDue.toLocaleString()}.`,
    );
  }

  const nextPaid = roundPkr(voucher.paidAmountPkr + amountPkr);
  const nextStatus = nextPaid >= voucher.netAmountPkr ? "paid" : "partial";
  const receiptNo = generateNextReceiptNumber(institution, existingPayments);
  const paidIso = input.paidAt.includes("T")
    ? input.paidAt
    : `${input.paidAt}T12:00:00Z`;

  const updatedVoucher: FeeVoucher = {
    ...voucher,
    paidAmountPkr: nextPaid,
    status: nextStatus,
    updatedAt: paidIso,
  };

  const payment: FeePayment = {
    id: `fp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId: input.institutionId,
    voucherId: voucher.id,
    studentId: voucher.studentId,
    receiptNo,
    amountPkr,
    paymentMethod: input.paymentMethod,
    bankReference: input.bankReference?.trim() || null,
    paidAt: paidIso,
    receivedByName: actorName,
    notes: input.notes?.trim() || null,
  };

  return { updatedVoucher, payment };
}

export function buildStudentFinancialLedger(params: {
  studentId: string;
  institutionId: string;
  vouchers: FeeVoucher[];
  payments: FeePayment[];
}): StudentLedgerSummary {
  const { studentId, institutionId, vouchers, payments } = params;

  const studentVouchers = vouchers.filter(
    (v) =>
      v.institutionId === institutionId &&
      v.studentId === studentId &&
      v.status !== "cancelled",
  );
  const studentPayments = payments.filter(
    (p) => p.institutionId === institutionId && p.studentId === studentId,
  );

  interface RawLedgerEvent {
    id: string;
    date: string;
    sortOrder: number;
    entryType: StudentLedgerEntry["entryType"];
    referenceNo: string;
    description: string;
    debitPkr: number;
    creditPkr: number;
  }

  const events: RawLedgerEvent[] = [];

  for (const v of studentVouchers) {
    events.push({
      id: `led-v-${v.id}`,
      date: v.issueDate,
      sortOrder: 1,
      entryType: "voucher_charge",
      referenceNo: v.voucherNo,
      description: `Fee Challan Issued (${v.lineItems.map((l) => l.title).join(", ")})`,
      debitPkr: v.grossAmountPkr,
      creditPkr: 0,
    });
    if (v.concessionAmountPkr > 0) {
      events.push({
        id: `led-c-${v.id}`,
        date: v.issueDate,
        sortOrder: 2,
        entryType: "concession",
        referenceNo: v.voucherNo,
        description: `Scholarship / Fee Concession Applied`,
        debitPkr: 0,
        creditPkr: v.concessionAmountPkr,
      });
    }
    if (v.lateFeePkr > 0) {
      events.push({
        id: `led-lf-${v.id}`,
        date: v.dueDate,
        sortOrder: 3,
        entryType: "late_fee",
        referenceNo: v.voucherNo,
        description: `Late Payment Surcharge`,
        debitPkr: v.lateFeePkr,
        creditPkr: 0,
      });
    }
  }

  for (const p of studentPayments) {
    const voucher = vouchers.find((v) => v.id === p.voucherId);
    events.push({
      id: `led-p-${p.id}`,
      date: p.paidAt.slice(0, 10),
      sortOrder: 4,
      entryType: "payment",
      referenceNo: p.receiptNo,
      description: `Payment (${p.paymentMethod.replace("_", " ")})${voucher ? ` for ${voucher.voucherNo}` : ""}${p.bankReference ? ` · Ref: ${p.bankReference}` : ""}`,
      debitPkr: 0,
      creditPkr: p.amountPkr,
    });
  }

  events.sort(
    (a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder,
  );

  let runningBalancePkr = 0;
  const entries: StudentLedgerEntry[] = events.map((ev) => {
    runningBalancePkr = roundPkr(runningBalancePkr + ev.debitPkr - ev.creditPkr);
    return {
      id: ev.id,
      date: ev.date,
      entryType: ev.entryType,
      referenceNo: ev.referenceNo,
      description: ev.description,
      debitPkr: ev.debitPkr,
      creditPkr: ev.creditPkr,
      runningBalancePkr,
    };
  });

  const totalBilledPkr = roundPkr(
    studentVouchers.reduce((sum, v) => sum + v.grossAmountPkr, 0),
  );
  const totalConcessionsPkr = roundPkr(
    studentVouchers.reduce((sum, v) => sum + v.concessionAmountPkr, 0),
  );
  const totalLateFeesPkr = roundPkr(
    studentVouchers.reduce((sum, v) => sum + v.lateFeePkr, 0),
  );
  const totalPaidPkr = roundPkr(
    studentPayments.reduce((sum, p) => sum + p.amountPkr, 0),
  );

  return {
    studentId,
    totalBilledPkr,
    totalConcessionsPkr,
    totalLateFeesPkr,
    totalPaidPkr,
    outstandingBalancePkr: runningBalancePkr,
    entries,
  };
}

export function buildDailyCashReport(params: {
  institutionId: string;
  date: string;
  payments: FeePayment[];
}): DailyCashSummary {
  const { institutionId, date, payments } = params;
  const matching = payments
    .filter(
      (p) => p.institutionId === institutionId && p.paidAt.slice(0, 10) === date,
    )
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));

  const byMethod: Record<PaymentMethod, number> = {
    cash: 0,
    bank_challan: 0,
    bank_transfer: 0,
    online: 0,
  };

  let totalCollectedPkr = 0;
  for (const p of matching) {
    byMethod[p.paymentMethod] = roundPkr(byMethod[p.paymentMethod] + p.amountPkr);
    totalCollectedPkr = roundPkr(totalCollectedPkr + p.amountPkr);
  }

  return {
    date,
    totalCollectedPkr,
    paymentCount: matching.length,
    byMethod,
    payments: matching,
  };
}

export function buildOutstandingDuesReport(params: {
  institutionId: string;
  vouchers: FeeVoucher[];
  students: StudentRecord[];
  programs: DegreeProgram[];
  asOfDate: string;
}): OutstandingDueRow[] {
  const { institutionId, vouchers, students, programs, asOfDate } = params;

  return vouchers
    .filter(
      (v) =>
        v.institutionId === institutionId &&
        v.status !== "cancelled" &&
        v.status !== "paid" &&
        v.netAmountPkr - v.paidAmountPkr > 0,
    )
    .map((v) => {
      const student = students.find((s) => s.id === v.studentId);
      const program = programs.find((p) => p.id === student?.programId);
      const balanceDuePkr = roundPkr(v.netAmountPkr - v.paidAmountPkr);
      return {
        voucherId: v.id,
        voucherNo: v.voucherNo,
        studentId: v.studentId,
        studentName: student?.fullName ?? "Unknown Student",
        rollNumber: student?.rollNumber ?? "—",
        programCode: program?.code ?? "—",
        issueDate: v.issueDate,
        dueDate: v.dueDate,
        netAmountPkr: v.netAmountPkr,
        paidAmountPkr: v.paidAmountPkr,
        balanceDuePkr,
        isOverdue: v.dueDate < asOfDate,
        status: v.status,
      };
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
