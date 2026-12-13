import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MOCK_PROGRAMS, MOCK_SEMESTERS } from "@/features/college-structure/mock-data";
import {
  MOCK_FEE_CONCESSIONS,
  MOCK_FEE_PAYMENTS,
  MOCK_FEE_STRUCTURES,
  MOCK_FEE_VOUCHERS,
} from "@/features/finance/mock-data";
import {
  approveFeeVoucherRecord,
  applyLateFeeToVoucherRecord,
  buildDailyCashReport,
  buildOutstandingDuesReport,
  buildStudentFinancialLedger,
  calculateConcessionAmount,
  cancelFeeVoucherRecord,
  createFeeConcessionRecord,
  createFeeStructureRecord,
  generateFeeVoucherRecord,
  resolveLineItemsForStudent,
  recordFeePaymentRecord,
} from "@/features/finance/service";
import { MOCK_INSTITUTIONS } from "@/features/institutions/mock-data";
import { MOCK_STUDENTS } from "@/features/students/mock-data";
import { canAccessRoute, hasModulePermission } from "@/lib/permissions/rbac";

describe("Phase 8 — Finance Management (Fee Structures, Concessions, Challans, Payments & Ledger)", () => {
  const qgc = MOCK_INSTITUTIONS[0];

  it("blocks cross-tenant fee concession assignment and duplicate fee structures", () => {
    assert.throws(() =>
      createFeeStructureRecord(
        {
          institutionId: "inst-qgc-01",
          programId: "prog-qgc-bscs",
          academicSessionId: "sess-qgc-f26",
          semesterNumber: 1,
          feeHead: "tuition",
          title: "BS CS Semester 1 Tuition Fee",
          amountPkr: 36000,
          isRecurring: true,
        },
        MOCK_FEE_STRUCTURES,
      ),
    );

    // std-imc-01 belongs to inst-imc-02, so inst-qgc-01 cannot assign a concession to them
    assert.throws(() =>
      createFeeConcessionRecord(
        {
          institutionId: "inst-qgc-01",
          studentId: "std-imc-01",
          title: "Cross-tenant Waiver",
          discountType: "fixed",
          discountValue: 5000,
          validFrom: "2026-09-01",
          validUntil: null,
        },
        MOCK_STUDENTS,
        "Prof. Tariq Mahmood",
      ),
    );
  });

  it("loads college-defined fees by education level and science/arts category", () => {
    const student = MOCK_STUDENTS.find((s) => s.id === "std-qgc-01");
    assert.ok(student);
    const structures = [
      {
        ...MOCK_FEE_STRUCTURES[0],
        id: "fs-inter-science",
        title: "Inter Science Tuition",
        amountPkr: 9500,
        level: "intermediate" as const,
        category: "science" as const,
      },
      {
        ...MOCK_FEE_STRUCTURES[0],
        id: "fs-inter-arts",
        title: "Inter Arts Tuition",
        amountPkr: 7000,
        level: "intermediate" as const,
        category: "arts" as const,
      },
      {
        ...MOCK_FEE_STRUCTURES[0],
        id: "fs-bs-science",
        title: "BS Science Tuition",
        amountPkr: 36000,
        level: "bs" as const,
        category: "science" as const,
      },
    ];

    const scienceInterItems = resolveLineItemsForStudent({
      student,
      semesterNumber: 1,
      feeStructures: structures,
      level: "intermediate",
      category: "science",
    });
    assert.equal(scienceInterItems[0].title, "Inter Science Tuition");
    assert.equal(scienceInterItems[0].amountPkr, 9500);
  });

  it("calculates active date-bound percentage & fixed concessions capped at gross total", () => {
    const discount = calculateConcessionAmount(
      10000,
      [
        ...MOCK_FEE_CONCESSIONS.filter((c) => c.studentId === "std-qgc-01"),
        {
          id: "fc-expired",
          institutionId: "inst-qgc-01",
          studentId: "std-qgc-01",
          title: "Expired Aid",
          discountType: "fixed",
          discountValue: 4000,
          validFrom: "2025-01-01",
          validUntil: "2025-12-31",
          isActive: true,
          approvedByName: "Admin",
          createdAt: "2025-01-01T00:00:00Z",
        },
      ],
      "2026-10-01",
    );
    // 25% of 10,000 = 2,500 (expired aid excluded)
    assert.equal(discount, 2500);

    const capped = calculateConcessionAmount(
      3000,
      MOCK_FEE_CONCESSIONS.filter((c) => c.studentId === "std-qgc-02"),
      "2026-10-01",
    );
    // Fixed 5,000 capped at 3,000 gross
    assert.equal(capped, 3000);
  });

  it("generates sequential college-prefixed challans with automatic concessions and guards cancellation", () => {
    const voucher = generateFeeVoucherRecord({
      input: {
        institutionId: "inst-qgc-01",
        studentId: "std-qgc-01",
        semesterId: "sem-qgc-1",
        issueDate: "2026-12-12",
        dueDate: "2026-12-28",
        lateFeePkr: 0,
      },
      institution: qgc,
      students: MOCK_STUDENTS,
      semesters: MOCK_SEMESTERS,
      feeStructures: MOCK_FEE_STRUCTURES,
      concessions: MOCK_FEE_CONCESSIONS,
      existingVouchers: MOCK_FEE_VOUCHERS,
      actorName: "Imran Qureshi",
    });

    assert.equal(voucher.voucherNo, "QHDC-2026-0004");
    assert.equal(voucher.grossAmountPkr, 50500);
    assert.equal(voucher.concessionAmountPkr, 12625);
    assert.equal(voucher.netAmountPkr, 37875);
    assert.equal(voucher.status, "unpaid");

    const cancelled = cancelFeeVoucherRecord(voucher);
    assert.equal(cancelled.status, "cancelled");

    // Partial voucher fv-qgc-02 has paidAmountPkr = 15000 and cannot be cancelled
    assert.throws(() => cancelFeeVoucherRecord(MOCK_FEE_VOUCHERS[1]));
  });

  it("collects partial & full payments, blocks overpayment, and updates late fees cleanly", () => {
    const partialVoucher = MOCK_FEE_VOUCHERS[1]; // net 25500, paid 15000 -> remaining 10500

    // Reject overpayment
    assert.throws(() =>
      recordFeePaymentRecord({
        input: {
          institutionId: "inst-qgc-01",
          voucherId: partialVoucher.id,
          amountPkr: 11000,
          paymentMethod: "cash",
          paidAt: "2026-12-12",
        },
        institution: qgc,
        vouchers: MOCK_FEE_VOUCHERS,
        existingPayments: MOCK_FEE_PAYMENTS,
        actorName: "Imran Qureshi",
      }),
    );

    const withLateFee = applyLateFeeToVoucherRecord(partialVoucher, 500);
    assert.equal(withLateFee.netAmountPkr, 26000);
    assert.equal(withLateFee.status, "partial");

    const settled = recordFeePaymentRecord({
      input: {
        institutionId: "inst-qgc-01",
        voucherId: partialVoucher.id,
        amountPkr: 11000,
        paymentMethod: "bank_transfer",
        bankReference: "MCB-8812",
        paidAt: "2026-12-12",
      },
      institution: qgc,
      vouchers: MOCK_FEE_VOUCHERS.map((v) =>
        v.id === withLateFee.id ? withLateFee : v,
      ),
      existingPayments: MOCK_FEE_PAYMENTS,
      actorName: "Imran Qureshi",
    });

    assert.equal(settled.updatedVoucher.paidAmountPkr, 26000);
    assert.equal(settled.updatedVoucher.status, "paid");
    assert.equal(settled.payment.receiptNo, "RCPT-QHDC-0003");
  });

  it("builds accurate student financial ledger, daily cash summary, and outstanding dues", () => {
    const ledger = buildStudentFinancialLedger({
      studentId: "std-qgc-01",
      institutionId: "inst-qgc-01",
      vouchers: MOCK_FEE_VOUCHERS,
      payments: MOCK_FEE_PAYMENTS,
    });

    // fv-qgc-01: 50500 - 12625 - 37875 paid = 0
    // fv-qgc-03: 4000 - 1000 + 500 late fee = 3500
    assert.equal(ledger.totalBilledPkr, 54500);
    assert.equal(ledger.totalConcessionsPkr, 13625);
    assert.equal(ledger.totalLateFeesPkr, 500);
    assert.equal(ledger.totalPaidPkr, 37875);
    assert.equal(ledger.outstandingBalancePkr, 3500);

    const dailyCash = buildDailyCashReport({
      institutionId: "inst-qgc-01",
      date: "2026-12-12",
      payments: MOCK_FEE_PAYMENTS,
    });
    assert.equal(dailyCash.totalCollectedPkr, 15000);
    assert.equal(dailyCash.byMethod.cash, 15000);
    assert.equal(dailyCash.paymentCount, 1);

    const dues = buildOutstandingDuesReport({
      institutionId: "inst-qgc-01",
      vouchers: MOCK_FEE_VOUCHERS,
      students: MOCK_STUDENTS,
      programs: MOCK_PROGRAMS,
      asOfDate: "2026-12-12",
    });
    assert.equal(dues.length, 2);
    assert.equal(dues[0].isOverdue, true);
  });

  it("supports clerk-created challans and college-admin approval", () => {
    const pending = {
      ...MOCK_FEE_VOUCHERS[2],
      approvalStatus: "pending" as const,
      approvedByName: null,
      approvedAt: null,
      createdByRole: "admission_officer",
    };
    const approved = approveFeeVoucherRecord(pending, "Tariq Mahmood", "approved");
    assert.equal(approved.approvalStatus, "approved");
    assert.equal(approved.approvedByName, "Tariq Mahmood");

    assert.equal(
      hasModulePermission(
        { role: "admission_officer", roles: ["admission_officer"] },
        "finance",
        "create",
      ),
      true,
    );
    assert.equal(
      hasModulePermission(
        { role: "college_admin", roles: ["college_admin"] },
        "finance",
        "approve",
      ),
      true,
    );
  });

  it("enforces /finance RBAC route permissions per role", () => {
    assert.equal(
      canAccessRoute({ role: "accountant", roles: ["accountant"] }, "/finance").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "student", roles: ["student"] }, "/finance").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "teacher", roles: ["teacher"] }, "/finance").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "librarian", roles: ["librarian"] }, "/finance").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "exam_controller", roles: ["exam_controller"] }, "/finance").allowed,
      false,
    );
  });
});
