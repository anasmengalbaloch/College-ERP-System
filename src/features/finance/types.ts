export type FeeHead =
  | "admission"
  | "tuition"
  | "semester"
  | "examination"
  | "registration"
  | "library"
  | "other";

export interface FeeStructure {
  id: string;
  institutionId: string;
  programId: string | null;
  academicSessionId: string | null;
  semesterNumber: number | null;
  feeHead: FeeHead;
  title: string;
  amountPkr: number;
  isRecurring: boolean;
  isActive: boolean;
  createdAt: string;
}

export type ConcessionDiscountType = "percentage" | "fixed";

export interface FeeConcession {
  id: string;
  institutionId: string;
  studentId: string;
  title: string;
  discountType: ConcessionDiscountType;
  discountValue: number;
  validFrom: string;
  validUntil: string | null;
  isActive: boolean;
  approvedByName: string;
  createdAt: string;
}

export interface VoucherLineItem {
  feeStructureId?: string | null;
  feeHead: FeeHead;
  title: string;
  amountPkr: number;
}

export type VoucherStatus = "unpaid" | "partial" | "paid" | "cancelled";

export interface FeeVoucher {
  id: string;
  institutionId: string;
  studentId: string;
  semesterId: string | null;
  voucherNo: string;
  issueDate: string;
  dueDate: string;
  grossAmountPkr: number;
  concessionAmountPkr: number;
  lateFeePkr: number;
  netAmountPkr: number;
  paidAmountPkr: number;
  status: VoucherStatus;
  lineItems: VoucherLineItem[];
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = "cash" | "bank_challan" | "bank_transfer" | "online";

export interface FeePayment {
  id: string;
  institutionId: string;
  voucherId: string;
  studentId: string;
  receiptNo: string;
  amountPkr: number;
  paymentMethod: PaymentMethod;
  bankReference: string | null;
  paidAt: string;
  receivedByName: string;
  notes: string | null;
}

export interface StudentLedgerEntry {
  id: string;
  date: string;
  entryType: "voucher_charge" | "concession" | "late_fee" | "payment";
  referenceNo: string;
  description: string;
  debitPkr: number;
  creditPkr: number;
  runningBalancePkr: number;
}

export interface StudentLedgerSummary {
  studentId: string;
  totalBilledPkr: number;
  totalConcessionsPkr: number;
  totalLateFeesPkr: number;
  totalPaidPkr: number;
  outstandingBalancePkr: number;
  entries: StudentLedgerEntry[];
}

export interface DailyCashSummary {
  date: string;
  totalCollectedPkr: number;
  paymentCount: number;
  byMethod: Record<PaymentMethod, number>;
  payments: FeePayment[];
}

export interface OutstandingDueRow {
  voucherId: string;
  voucherNo: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  programCode: string;
  issueDate: string;
  dueDate: string;
  netAmountPkr: number;
  paidAmountPkr: number;
  balanceDuePkr: number;
  isOverdue: boolean;
  status: VoucherStatus;
}
