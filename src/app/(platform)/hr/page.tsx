"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Briefcase,
  CalendarOff,
  CheckCircle2,
  History,
  Pencil,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import {
  createEmployeeSchema,
  createSalaryRecordSchema,
  submitLeaveRequestSchema,
} from "@/features/attendance-hr/schemas";
import type {
  EmployeeRecord,
  EmployeeStatus,
  EmployeeType,
  LeaveType,
} from "@/features/attendance-hr/types";
import { getLibraryClearance } from "@/features/library/service";
import { useErp } from "@/features/platform/erp-context";
import {
  formatPakistaniIdentityNumber,
  type IdentityCountry,
} from "@/lib/pakistan-identity";
import { getEffectiveRoles, hasModulePermission } from "@/lib/permissions/rbac";
import { openPrintablePdf } from "@/lib/print";
import {
  cn,
  formatCurrencyPkr,
  formatShortDate,
} from "@/lib/utils/cn";

type HrTab = "directory" | "leaves" | "payroll";

export default function HrPayrollPage() {
  const {
    user,
    institutions,
    departments,
    employees,
    bookIssues,
    employeeServiceHistory,
    leaveRequests,
    salaryRecords,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    changeEmployeeStatus,
    generateRelievingCertificate,
    submitLeaveRequest,
    reviewLeaveRequest,
    addSalaryRecord,
    transitionSalaryStatus,
  } = useErp();

  const roles = getEffectiveRoles(user);
  const isSuperAdmin = roles.includes("platform_super_admin");
  const canCreateHr = hasModulePermission(user, "hr_payroll", "create");
  const canUpdateHr = hasModulePermission(user, "hr_payroll", "update");
  const canDeleteHr = hasModulePermission(user, "hr_payroll", "delete");
  const canApproveHr = hasModulePermission(user, "hr_payroll", "approve");

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "inst-qgc-01",
  );
  const activeInstitutionId = isSuperAdmin
    ? selectedInstitutionId
    : (user.institutionId ?? selectedInstitutionId);

  const activeInstitution = institutions.find(
    (i) => i.id === activeInstitutionId,
  );

  const [tab, setTab] = useState<HrTab>("directory");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const scopedDepartments = departments.filter(
    (d) => d.institutionId === activeInstitutionId,
  );
  const scopedEmployees = employees.filter(
    (e) => e.institutionId === activeInstitutionId,
  );
  const scopedLeaves = leaveRequests.filter(
    (l) => l.institutionId === activeInstitutionId,
  );
  const scopedSalaries = salaryRecords.filter(
    (s) => s.institutionId === activeInstitutionId,
  );

  // New employee form
  const [empCode, setEmpCode] = useState("");
  const [empName, setEmpName] = useState("");
  const [empCnic, setEmpCnic] = useState("");
  const [empIdentityCountry, setEmpIdentityCountry] =
    useState<IdentityCountry>("PK");
  const [empEmail, setEmpEmail] = useState("");
  const [empPhone, setEmpPhone] = useState("");
  const [empDesignation, setEmpDesignation] = useState("");
  const [empType, setEmpType] = useState<EmployeeType>("faculty");
  const [empDeptId, setEmpDeptId] = useState("");
  const [empQual, setEmpQual] = useState("MS / M.Phil");
  const [empSalary, setEmpSalary] = useState("95000");
  const [empJoining, setEmpJoining] = useState("2026-12-01");

  // Service History & Status modal
  const [selectedEmployee, setSelectedEmployee] =
    useState<EmployeeRecord | null>(null);
  const [relievingCertificate, setRelievingCertificate] = useState<{
    employee: EmployeeRecord;
    certificateNo: string;
    issuedAt: string;
  } | null>(null);
  const [editingEmployee, setEditingEmployee] =
    useState<EmployeeRecord | null>(null);
  const [nextEmpStatus, setNextEmpStatus] = useState<EmployeeStatus>("active");
  const [statusNote, setStatusNote] = useState("");

  useEffect(() => {
    if (!relievingCertificate) return;
    const printTimer = window.setTimeout(
      () => void openPrintablePdf("Relieving Certificate"),
      100,
    );
    const handleAfterPrint = () => setRelievingCertificate(null);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.clearTimeout(printTimer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [relievingCertificate]);

  function updateEditingEmployee<Key extends keyof EmployeeRecord>(
    key: Key,
    value: EmployeeRecord[Key],
  ) {
    setEditingEmployee((current) =>
      current ? { ...current, [key]: value } : current,
    );
  }

  function updateEditingIdentityCountry(country: IdentityCountry) {
    setEditingEmployee((current) =>
      current
        ? {
            ...current,
            identityCountry: country,
            cnic:
              country === "PK"
                ? formatPakistaniIdentityNumber(current.cnic)
                : current.cnic,
          }
        : current,
    );
  }

  // Leave form
  const [lvEmpId, setLvEmpId] = useState("");
  const [lvType, setLvType] = useState<LeaveType>("casual");
  const [lvStart, setLvStart] = useState("2026-12-15");
  const [lvEnd, setLvEnd] = useState("2026-12-16");
  const [lvReason, setLvReason] = useState("");

  // Payroll form
  const [salEmpId, setSalEmpId] = useState("");
  const [salMonth, setSalMonth] = useState("2026-12-01");
  const [salAllowances, setSalAllowances] = useState("10000");
  const [salDeductions, setSalDeductions] = useState("2500");

  const effectiveLeaveEmpId = scopedEmployees.some((e) => e.id === lvEmpId)
    ? lvEmpId
    : (scopedEmployees[0]?.id ?? "");

  const effectiveSalaryEmpId = scopedEmployees.some((e) => e.id === salEmpId)
    ? salEmpId
    : (scopedEmployees[0]?.id ?? "");

  const payrollTotalPkr = useMemo(
    () => scopedSalaries.reduce((sum, s) => sum + s.netSalaryPkr, 0),
    [scopedSalaries],
  );

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = createEmployeeSchema.safeParse({
      institutionId: activeInstitutionId,
      departmentId: empDeptId || null,
      employeeCode: empCode,
      fullName: empName,
      identityCountry: empIdentityCountry,
      cnic: empCnic,
      email: empEmail,
      phone: empPhone,
      designation: empDesignation,
      employeeType: empType,
      qualification: empQual,
      specialization: null,
      isVisiting: false,
      experienceYears: 2,
      joiningDate: empJoining,
      baseSalaryPkr: Number(empSalary),
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid employee details.",
      });
      return;
    }
    try {
      const created = addEmployee(parsed.data);
      setEmpCode("");
      setEmpName("");
      setEmpCnic("");
      setEmpIdentityCountry("PK");
      setEmpEmail("");
      setEmpPhone("");
      setEmpDesignation("");
      setFeedback({
        type: "success",
        text: `Registered ${created.fullName} (${created.employeeCode}).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to register employee.",
      });
    }
  };

  const handleUpdateEmpStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    try {
      changeEmployeeStatus(selectedEmployee.id, nextEmpStatus, statusNote);
      setStatusNote("");
      setSelectedEmployee(null);
      setFeedback({
        type: "success",
        text: `Updated service status for ${selectedEmployee.fullName}.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Could not update employee status.",
      });
    }
  };

  const handlePrintRelievingCertificate = (employee: EmployeeRecord) => {
    try {
      const certificateNo = generateRelievingCertificate(employee.id);
      setRelievingCertificate({
        employee,
        certificateNo,
        issuedAt: new Date().toISOString().slice(0, 10),
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not generate relieving certificate.",
      });
    }
  };

  const handleUpdateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setFeedback(null);
    const parsed = createEmployeeSchema.safeParse(editingEmployee);
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid employee details.",
      });
      return;
    }
    try {
      updateEmployee(editingEmployee.id, parsed.data);
      setFeedback({
        type: "success",
        text: `Updated ${editingEmployee.fullName}'s profile.`,
      });
      setEditingEmployee(null);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update employee.",
      });
    }
  };

  const handleDeleteEmployee = (employee: EmployeeRecord) => {
    if (
      !window.confirm(
        `Delete ${employee.fullName} (${employee.employeeCode})?`,
      )
    ) {
      return;
    }
    setFeedback(null);
    try {
      deleteEmployee(employee.id);
      setFeedback({
        type: "success",
        text: `Deleted ${employee.fullName}'s profile.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete employee.",
      });
    }
  };

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = submitLeaveRequestSchema.safeParse({
      institutionId: activeInstitutionId,
      employeeId: effectiveLeaveEmpId,
      leaveType: lvType,
      startDate: lvStart,
      endDate: lvEnd,
      reason: lvReason,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid leave request.",
      });
      return;
    }
    try {
      const created = submitLeaveRequest(parsed.data);
      setLvReason("");
      setFeedback({
        type: "success",
        text: `Submitted ${created.daysCount}-day ${created.leaveType} leave request.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not submit leave request.",
      });
    }
  };

  const handleAddSalary = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const emp = scopedEmployees.find((em) => em.id === effectiveSalaryEmpId);
    if (!emp) return;
    const parsed = createSalaryRecordSchema.safeParse({
      institutionId: activeInstitutionId,
      employeeId: emp.id,
      salaryMonth: salMonth,
      grossSalaryPkr: emp.baseSalaryPkr,
      allowancesPkr: Number(salAllowances || 0),
      deductionsPkr: Number(salDeductions || 0),
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Invalid salary record.",
      });
      return;
    }
    try {
      const created = addSalaryRecord(parsed.data);
      setFeedback({
        type: "success",
        text: `Prepared ${created.salaryMonth.slice(0, 7)} salary slip for ${emp.fullName} (Net ${formatCurrencyPkr(created.netSalaryPkr)}).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to generate salary record.",
      });
    }
  };

  const selectedEmployeeLibraryClearance = selectedEmployee
    ? getLibraryClearance({
        borrowerType: "employee",
        borrowerId: selectedEmployee.id,
        issues: bookIssues,
        asOfDate: new Date().toISOString().slice(0, 10),
      })
    : null;
  const selectedEmployeeHasLeft = Boolean(
    selectedEmployee &&
      ["resigned", "terminated", "retired", "transferred"].includes(
        selectedEmployee.status,
      ),
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Teachers & HR Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {activeInstitution?.name ?? "College"} · Employee Directory, Leave Approvals, Service History & Payroll
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSuperAdmin && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span>College</span>
              <select
                aria-label="Select college for HR"
                value={activeInstitutionId}
                onChange={(e) => setSelectedInstitutionId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.code} — {inst.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => void openPrintablePdf("HR Sheet")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Preview / Save PDF
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Faculty & Staff</span>
            <Briefcase className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {scopedEmployees.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopedEmployees.filter((e) => e.status === "active").length} active employees
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Leave Approvals</span>
            <CalendarOff className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {scopedLeaves.filter((l) => l.status === "pending").length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopedLeaves.length} total leave applications
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Payroll Register Volume</span>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyPkr(payrollTotalPkr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {scopedSalaries.length} salary record(s)
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            "no-print flex items-center gap-2 rounded-xl border px-4 py-3 text-sm",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800",
          )}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5">
        <button
          type="button"
          onClick={() => setTab("directory")}
          className={cn(
            "rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "directory"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          Employees & Service History
        </button>
        <button
          type="button"
          onClick={() => setTab("leaves")}
          className={cn(
            "rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "leaves"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          Leave Workflows
        </button>
        <button
          type="button"
          onClick={() => setTab("payroll")}
          className={cn(
            "rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition",
            tab === "payroll"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900",
          )}
        >
          Salary & Payroll Register
        </button>
      </div>

      {/* TAB 1: EMPLOYEES DIRECTORY */}
      {tab === "directory" && (
        <div className="space-y-6">
          {canCreateHr && (
            <FormDisclosure title="Register Faculty / Staff Member" className="no-print">
            <form
              onSubmit={handleAddEmployee}
              className="no-print rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Register Faculty / Staff Member
                  </h2>
                  <p className="text-xs text-slate-500">
                    Add teaching or administrative staff with initial service history entry
                  </p>
                </div>
                <UserPlus className="h-4 w-4 text-teal-600" />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-[11px] font-medium text-slate-700">
                  Employee Code
                  <input
                    type="text"
                    required
                    placeholder="e.g., QGC-FAC-004"
                    value={empCode}
                    onChange={(e) => setEmpCode(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Full Name
                  <input
                    type="text"
                    required
                    placeholder="e.g., Ayesha Khan"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Identity Country
                  <select
                    value={empIdentityCountry}
                    onChange={(e) => {
                      const country = e.target.value as IdentityCountry;
                      setEmpIdentityCountry(country);
                      if (country === "PK") {
                        setEmpCnic(formatPakistaniIdentityNumber(empCnic));
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="PK">Pakistan</option>
                    <option value="OTHER">Other country</option>
                  </select>
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  {empIdentityCountry === "PK" ? "CNIC" : "National ID / Passport"}
                  <input
                    type="text"
                    required
                    inputMode={empIdentityCountry === "PK" ? "numeric" : "text"}
                    maxLength={empIdentityCountry === "PK" ? 15 : undefined}
                    placeholder={
                      empIdentityCountry === "PK"
                        ? "e.g., 54400-1234567-1"
                        : "Enter national ID or passport number"
                    }
                    value={empCnic}
                    onChange={(e) =>
                      setEmpCnic(
                        empIdentityCountry === "PK"
                          ? formatPakistaniIdentityNumber(e.target.value)
                          : e.target.value,
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800"
                  />
                  {empIdentityCountry === "PK" && (
                    <span className="mt-1 block text-[10px] text-slate-500">
                      Enter 13 digits; hyphens are added automatically.
                    </span>
                  )}
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Email Address
                  <input
                    type="email"
                    required
                    placeholder="e.g., name@college.edu.pk"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Phone Number
                  <input
                    type="text"
                    required
                    placeholder="e.g., +92 300 1234567"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Job Title / Designation
                  <input
                    type="text"
                    required
                    placeholder="e.g., Lecturer in Computer Science"
                    value={empDesignation}
                    onChange={(e) => setEmpDesignation(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Employee Type
                  <select
                    value={empType}
                    onChange={(e) => setEmpType(e.target.value as EmployeeType)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="faculty">Faculty</option>
                    <option value="staff">Staff</option>
                    <option value="administration">Administration</option>
                  </select>
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Department
                  <select
                    value={empDeptId}
                    onChange={(e) => setEmpDeptId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="">General / No Department</option>
                    {scopedDepartments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Highest Qualification
                  <input
                    type="text"
                    required
                    placeholder="e.g., MS, M.Phil, PhD"
                    value={empQual}
                    onChange={(e) => setEmpQual(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Joining Date
                  <input
                    type="date"
                    value={empJoining}
                    onChange={(e) => setEmpJoining(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label
                  className="block text-[11px] font-medium text-slate-700"
                  title="Enter the employee's base monthly salary before allowances and deductions."
                >
                  Base Monthly Salary (PKR)
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="e.g., 95,000"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 tabular-nums"
                  />
                  <span className="mt-1 block text-[10px] text-slate-500">
                    Enter the monthly base amount before allowances or deductions.
                  </span>
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Employee
                </button>
              </div>
            </form>
            </FormDisclosure>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Name & Email</th>
                  <th className="px-4 py-3 font-semibold">Designation & Dept</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 text-right font-semibold">Base Salary</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="no-print px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedEmployees.map((emp) => {
                  const dept = departments.find((d) => d.id === emp.departmentId);
                  return (
                    <tr key={emp.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                        {emp.employeeCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{emp.fullName}</p>
                        <p className="text-[11px] text-slate-500">{emp.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{emp.designation}</p>
                        <p className="text-[11px] text-slate-500">
                          {dept?.name ?? "Administration"} · {emp.qualification}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">
                        {emp.joiningDate}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrencyPkr(emp.baseSalaryPkr)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                          {emp.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="no-print px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEmployee(emp);
                              setNextEmpStatus(emp.status);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <History className="h-3.5 w-3.5" />
                            History
                          </button>
                          {canUpdateHr && (
                            <button
                              type="button"
                              onClick={() => setEditingEmployee({ ...emp })}
                              className="rounded-lg bg-sky-50 p-1.5 text-sky-700 hover:bg-sky-100"
                              title="Edit employee"
                              aria-label={`Edit ${emp.fullName}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDeleteHr && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEmployee(emp)}
                              className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                              title="Delete employee"
                              aria-label={`Delete ${emp.fullName}`}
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
        </div>
      )}

      {/* TAB 2: LEAVE WORKFLOWS */}
      {tab === "leaves" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <FormDisclosure
            title="Submit Leave Application"
            className="no-print xl:col-span-1"
          >
          <form
            onSubmit={handleSubmitLeave}
            className="no-print rounded-2xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-base font-bold text-slate-900">
              Submit Leave Application
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Submitted requests await Principal or HOD approval
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Employee
                </label>
                <select
                  value={effectiveLeaveEmpId}
                  onChange={(e) => setLvEmpId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                >
                  {scopedEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeCode} — {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Leave Type
                </label>
                <select
                  value={lvType}
                  onChange={(e) => setLvType(e.target.value as LeaveType)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
                >
                  <option value="casual">Casual Leave</option>
                  <option value="medical">Medical Leave</option>
                  <option value="earned">Earned Leave</option>
                  <option value="academic">Academic / Duty Leave</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={lvStart}
                    onChange={(e) => setLvStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={lvEnd}
                    onChange={(e) => setLvEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reason
                </label>
                <textarea
                  rows={3}
                  required
                  value={lvReason}
                  onChange={(e) => setLvReason(e.target.value)}
                  placeholder="Provide reason for leave..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Submit Leave Request
              </button>
            </div>
          </form>
          </FormDisclosure>

          <div className="rounded-2xl border border-slate-200 bg-white xl:col-span-2 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Employee</th>
                  <th className="px-4 py-3 font-semibold">Type & Dates</th>
                  <th className="px-4 py-3 font-semibold">Reason</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="no-print px-4 py-3 text-right font-semibold">
                    Decision
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedLeaves.map((lv) => {
                  const emp = employees.find((e) => e.id === lv.employeeId);
                  return (
                    <tr key={lv.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {emp?.fullName ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium capitalize text-slate-800">
                          {lv.leaveType} ({lv.daysCount} day{lv.daysCount > 1 ? "s" : ""})
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {lv.startDate} → {lv.endDate}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{lv.reason}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize",
                            lv.status === "approved"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : lv.status === "rejected"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-amber-200 bg-amber-50 text-amber-700",
                          )}
                        >
                          {lv.status}
                        </span>
                      </td>
                      <td className="no-print px-4 py-3 text-right">
                        {canApproveHr && lv.status === "pending" ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => reviewLeaveRequest(lv.id, "approved")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewLeaveRequest(lv.id, "rejected")}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {lv.approvedByName ?? "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SALARY & PAYROLL REGISTER */}
      {tab === "payroll" && (
        <div className="space-y-6">
          {canCreateHr && (
            <FormDisclosure
              title="Prepare Monthly Salary Slip"
              className="no-print"
            >
            <form
              onSubmit={handleAddSalary}
              className="no-print rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-base font-bold text-slate-900">
                Prepare Monthly Salary Slip
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Base salary comes from the employee record; enter any extra monthly allowances and deductions below.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5">
                <label className="block text-[11px] font-medium text-slate-700 sm:col-span-2">
                  Employee
                  <select
                    value={effectiveSalaryEmpId}
                    onChange={(e) => setSalEmpId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                  >
                    {scopedEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} (Base {formatCurrencyPkr(emp.baseSalaryPkr)})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Salary Month
                  <input
                    type="date"
                    aria-label="Salary month"
                    value={salMonth}
                    onChange={(e) => setSalMonth(e.target.value.slice(0, 8) + "01")}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-700">
                  Allowances (PKR)
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g., 10,000"
                    value={salAllowances}
                    onChange={(e) => setSalAllowances(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 tabular-nums"
                  />
                </label>
                <div className="flex items-end gap-2">
                  <label className="block min-w-0 flex-1 text-[11px] font-medium text-slate-700">
                    Deductions (PKR)
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g., 2,500"
                      value={salDeductions}
                      onChange={(e) => setSalDeductions(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 tabular-nums"
                    />
                  </label>
                  <button
                    type="submit"
                    className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700"
                  >
                    Generate
                  </button>
                </div>
              </div>
            </form>
            </FormDisclosure>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Month</th>
                  <th className="px-4 py-3 font-semibold">Employee</th>
                  <th className="px-4 py-3 text-right font-semibold">Gross</th>
                  <th className="px-4 py-3 text-right font-semibold">Allowances</th>
                  <th className="px-4 py-3 text-right font-semibold">Deductions</th>
                  <th className="px-4 py-3 text-right font-semibold">Net Payable</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="no-print px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedSalaries.map((sal) => {
                  const emp = employees.find((e) => e.id === sal.employeeId);
                  return (
                    <tr key={sal.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                        {sal.salaryMonth.slice(0, 7)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {emp?.fullName ?? "—"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {emp?.designation ?? "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatCurrencyPkr(sal.grossSalaryPkr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                        +{formatCurrencyPkr(sal.allowancesPkr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-rose-700 tabular-nums">
                        -{formatCurrencyPkr(sal.deductionsPkr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrencyPkr(sal.netSalaryPkr)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                          {sal.status}
                        </span>
                      </td>
                      <td className="no-print px-4 py-3 text-right">
                        {canApproveHr && sal.status === "draft" && (
                          <button
                            type="button"
                            onClick={() =>
                              transitionSalaryStatus(sal.id, "approved")
                            }
                            className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                          >
                            Approve
                          </button>
                        )}
                        {canApproveHr && sal.status === "approved" && (
                          <button
                            type="button"
                            onClick={() => transitionSalaryStatus(sal.id, "paid")}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            Mark Paid
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SERVICE HISTORY MODAL */}
      <Modal
        open={Boolean(selectedEmployee)}
        onClose={() => setSelectedEmployee(null)}
        title={`Service History — ${selectedEmployee?.fullName ?? ""}`}
        subtitle={
          selectedEmployee
            ? `${selectedEmployee.employeeCode} · ${selectedEmployee.designation}`
            : undefined
        }
      >
        {selectedEmployee && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              {employeeServiceHistory
                .filter((h) => h.employeeId === selectedEmployee.id)
                .map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {entry.designation} ({entry.newStatus.replace("_", " ")})
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatShortDate(entry.changedAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{entry.note}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Recorded by {entry.changedByName}
                    </p>
                  </div>
                ))}
            </div>

            {selectedEmployeeHasLeft && selectedEmployee && (
              <div
                className={cn(
                  "rounded-xl border p-3 text-xs",
                  selectedEmployeeLibraryClearance?.isCleared
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-900",
                )}
              >
                <p className="font-semibold">
                  Library clearance:{" "}
                  {selectedEmployeeLibraryClearance?.isCleared
                    ? "Cleared"
                    : "Pending"}
                </p>
                {selectedEmployeeLibraryClearance?.isCleared ? (
                  <button
                    type="button"
                    onClick={() =>
                      handlePrintRelievingCertificate(selectedEmployee)
                    }
                    className="mt-2 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
                  >
                    Print Relieving Certificate
                  </button>
                ) : (
                  <p className="mt-1">
                    Return{" "}
                    {selectedEmployeeLibraryClearance?.activeIssueCount ?? 0}{" "}
                    outstanding book(s) and pay{" "}
                    {formatCurrencyPkr(
                      selectedEmployeeLibraryClearance?.unpaidFinePkr ?? 0,
                    )}{" "}
                    unpaid fines before a relieving certificate can be issued.
                  </p>
                )}
              </div>
            )}

            {canUpdateHr && (
              <form
                onSubmit={handleUpdateEmpStatus}
                className="space-y-3 border-t border-slate-200 pt-4"
              >
                <p className="text-xs font-semibold text-slate-800">
                  Update Employment Status
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-[11px] font-medium text-slate-700">
                    New Employment Status
                    <select
                      value={nextEmpStatus}
                      onChange={(e) =>
                        setNextEmpStatus(e.target.value as EmployeeStatus)
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                    >
                      <option value="active">Active</option>
                      <option value="on_leave">On Leave</option>
                      <option value="resigned">Resigned</option>
                      <option value="retired">Retired</option>
                      <option value="terminated">Terminated</option>
                      <option value="transferred">Transferred</option>
                    </select>
                  </label>
                  <label className="block text-[11px] font-medium text-slate-700">
                    Service Change Note
                    <input
                      type="text"
                      required
                      placeholder="e.g., Promoted to Senior Lecturer"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Record Service Change
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        title={`Edit Faculty / Staff — ${editingEmployee?.fullName ?? ""}`}
        subtitle="Update employee profile details. Employment status is managed through service history."
      >
        {editingEmployee && (
          <form
            onSubmit={handleUpdateEmployee}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <label className="block text-[11px] font-medium text-slate-700">
              Employee Code
              <input
                type="text"
                required
                aria-label="Employee code"
                placeholder="e.g., QGC-FAC-004"
                value={editingEmployee.employeeCode}
                onChange={(e) =>
                  updateEditingEmployee("employeeCode", e.target.value)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Full Name
              <input
                type="text"
                required
                aria-label="Full name"
                placeholder="e.g., Ayesha Khan"
                value={editingEmployee.fullName}
                onChange={(e) =>
                  updateEditingEmployee("fullName", e.target.value)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Identity Country
              <select
                value={editingEmployee.identityCountry ?? "PK"}
                onChange={(e) =>
                  updateEditingIdentityCountry(
                    e.target.value as IdentityCountry,
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="PK">Pakistan</option>
                <option value="OTHER">Other country</option>
              </select>
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              {(editingEmployee.identityCountry ?? "PK") === "PK"
                ? "CNIC"
                : "National ID / Passport"}
              <input
                type="text"
                required
                inputMode={
                  (editingEmployee.identityCountry ?? "PK") === "PK"
                    ? "numeric"
                    : "text"
                }
                maxLength={
                  (editingEmployee.identityCountry ?? "PK") === "PK"
                    ? 15
                    : undefined
                }
                aria-label="Identity number"
                placeholder={
                  (editingEmployee.identityCountry ?? "PK") === "PK"
                    ? "e.g., 54400-1234567-1"
                    : "Enter national ID or passport number"
                }
                value={editingEmployee.cnic}
                onChange={(e) =>
                  updateEditingEmployee(
                    "cnic",
                    (editingEmployee.identityCountry ?? "PK") === "PK"
                      ? formatPakistaniIdentityNumber(e.target.value)
                      : e.target.value,
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800"
              />
              {(editingEmployee.identityCountry ?? "PK") === "PK" && (
                <span className="mt-1 block text-[10px] text-slate-500">
                  Enter 13 digits; hyphens are added automatically.
                </span>
              )}
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Email Address
              <input
                type="email"
                required
                aria-label="Email"
                placeholder="e.g., name@college.edu.pk"
                value={editingEmployee.email}
                onChange={(e) => updateEditingEmployee("email", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Phone Number
              <input
                type="text"
                required
                aria-label="Phone"
                placeholder="e.g., +92 300 1234567"
                value={editingEmployee.phone}
                onChange={(e) => updateEditingEmployee("phone", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Job Title / Designation
              <input
                type="text"
                required
                aria-label="Designation"
                placeholder="e.g., Lecturer in Computer Science"
                value={editingEmployee.designation}
                onChange={(e) =>
                  updateEditingEmployee("designation", e.target.value)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Employee Type
              <select
                aria-label="Employee type"
                value={editingEmployee.employeeType}
                onChange={(e) =>
                  updateEditingEmployee(
                    "employeeType",
                    e.target.value as EmployeeType,
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              >
                <option value="faculty">Faculty</option>
                <option value="staff">Staff</option>
                <option value="administration">Administration</option>
              </select>
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Department
              <select
                aria-label="Department"
                value={editingEmployee.departmentId ?? ""}
                onChange={(e) =>
                  updateEditingEmployee("departmentId", e.target.value || null)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              >
                <option value="">General / No Department</option>
                {scopedDepartments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.code} — {department.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Highest Qualification
              <input
                type="text"
                required
                aria-label="Highest qualification"
                placeholder="e.g., MS, M.Phil, PhD"
                value={editingEmployee.qualification}
                onChange={(e) =>
                  updateEditingEmployee("qualification", e.target.value)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Specialization
              <input
                type="text"
                aria-label="Specialization"
                placeholder="e.g., Artificial Intelligence"
                value={editingEmployee.specialization ?? ""}
                onChange={(e) =>
                  updateEditingEmployee("specialization", e.target.value || null)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Experience (Years)
              <input
                type="number"
                min={0}
                max={60}
                aria-label="Experience in years"
                value={editingEmployee.experienceYears}
                onChange={(e) =>
                  updateEditingEmployee("experienceYears", Number(e.target.value))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Joining Date
              <input
                type="date"
                aria-label="Joining date"
                value={editingEmployee.joiningDate}
                onChange={(e) =>
                  updateEditingEmployee("joiningDate", e.target.value)
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-700">
              Base Monthly Salary (PKR)
              <input
                type="number"
                min={0}
                aria-label="Base salary in PKR"
                title="Monthly base salary before allowances and deductions."
                value={editingEmployee.baseSalaryPkr}
                onChange={(e) =>
                  updateEditingEmployee("baseSalaryPkr", Number(e.target.value))
                }
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 tabular-nums"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={editingEmployee.isVisiting}
                onChange={(e) =>
                  updateEditingEmployee("isVisiting", e.target.checked)
                }
              />
              Visiting employee
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {relievingCertificate && (
        <section
          className="relieving-certificate-page"
          aria-label="Relieving certificate"
        >
          <div className="no-print mb-4 flex justify-end">
            <button
              type="button"
              onClick={() => setRelievingCertificate(null)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            >
              Close Certificate
            </button>
          </div>
          <article className="mx-auto max-w-3xl border-2 border-slate-800 p-12 text-slate-900">
            <p className="text-center text-sm font-bold uppercase tracking-widest">
              {activeInstitution?.name ?? "College"}
            </p>
            <p className="mt-1 text-center text-xs text-slate-600">
              {activeInstitution?.city ?? ""}
            </p>
            <h1 className="mt-12 text-center text-2xl font-bold uppercase">
              Relieving Certificate
            </h1>
            <p className="mt-2 text-center font-mono text-sm">
              Certificate No: {relievingCertificate.certificateNo}
            </p>
            <p className="mt-10 text-justify text-base leading-8">
              This is to certify that{" "}
              <strong>{relievingCertificate.employee.fullName}</strong>, Employee
              Code{" "}
              <strong>{relievingCertificate.employee.employeeCode}</strong>,
              served as{" "}
              <strong>{relievingCertificate.employee.designation}</strong> at
              this institution from{" "}
              <strong>
                {formatShortDate(relievingCertificate.employee.joiningDate)}
              </strong>{" "}
              until the completion of their service. Their employment status is
              recorded as{" "}
              <strong>
                {relievingCertificate.employee.status.replace("_", " ")}
              </strong>
              . Library records have been checked and all issued books and fines
              are cleared as of{" "}
              <strong>{formatShortDate(relievingCertificate.issuedAt)}</strong>.
            </p>
            <div className="mt-24 grid grid-cols-2 gap-16 text-center text-sm">
              <p className="border-t border-slate-500 pt-2">Human Resources</p>
              <p className="border-t border-slate-500 pt-2">Principal / Authorized Officer</p>
            </div>
          </article>
        </section>
      )}
    </div>
  );
}
