"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  PauseCircle,
  PowerOff,
  Save,
  Upload,
} from "lucide-react";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import { uploadCollegeLogo } from "@/features/institutions/supabase-repo";
import {
  InstitutionStatusBadge,
  SubscriptionTierBadge,
} from "@/components/ui/StatusBadge";
import { updateInstitutionSettingsSchema } from "@/features/institutions/schemas";
import { useErp } from "@/features/platform/erp-context";
import {
  formatCurrencyPkr,
  formatNumber,
  formatShortDate,
} from "@/lib/utils/cn";
import type { Institution } from "@/types/erp";

function CollegeSettingsForm({
  institution,
  onSave,
}: {
  institution: Institution;
  onSave: (
    id: string,
    data: ReturnType<typeof updateInstitutionSettingsSchema.parse>,
  ) => void;
}) {
  const [principalName, setPrincipalName] = useState(institution.principalName);
  const [contactEmail, setContactEmail] = useState(institution.contactEmail);
  const [contactPhone, setContactPhone] = useState(institution.contactPhone);
  const [activeSession, setActiveSession] = useState(institution.activeSession);
  const [challanPrefix, setChallanPrefix] = useState(institution.challanPrefix);
  const [scaleName, setScaleName] = useState(institution.gradingPolicy.scaleName);
  const [passingPercentage, setPassingPercentage] = useState(
    String(institution.gradingPolicy.passingPercentage),
  );
  const [minAttendancePercentage, setMinAttendancePercentage] = useState(
    String(institution.gradingPolicy.minAttendancePercentage),
  );
  const [includeTransferCreditsInCgpa, setIncludeTransferCreditsInCgpa] =
    useState(institution.gradingPolicy.includeTransferCreditsInCgpa);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = updateInstitutionSettingsSchema.safeParse({
      principalName,
      contactEmail,
      contactPhone,
      activeSession,
      challanPrefix,
      scaleName,
      passingPercentage,
      minAttendancePercentage,
      includeTransferCreditsInCgpa,
    });

    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Please verify the settings fields.",
      });
      return;
    }

    onSave(institution.id, parsed.data);
    setFeedback({
      type: "success",
      text: "College contact & academic policy settings updated.",
    });
  };

  return (
    <FormDisclosure title="College Contact & Policy Settings">
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-base font-semibold text-slate-900">
          College Contact & Configurable Policy Settings
        </h2>
        <p className="text-xs text-slate-500">
          Changes update local demo state immediately and write a live audit entry.
        </p>
      </div>

      {feedback && (
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Principal Name
          </label>
          <input
            type="text"
            value={principalName}
            onChange={(e) => setPrincipalName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Official Email
          </label>
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Contact Phone
          </label>
          <input
            type="text"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Active Academic Session
          </label>
          <input
            type="text"
            value={activeSession}
            onChange={(e) => setActiveSession(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Challan Voucher Prefix
          </label>
          <input
            type="text"
            value={challanPrefix}
            onChange={(e) => setChallanPrefix(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Grading Scale Policy Name
          </label>
          <input
            type="text"
            value={scaleName}
            onChange={(e) => setScaleName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Passing Percentage (%)
          </label>
          <input
            type="number"
            value={passingPercentage}
            onChange={(e) => setPassingPercentage(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Minimum Attendance Eligibility (%)
          </label>
          <input
            type="number"
            value={minAttendancePercentage}
            onChange={(e) => setMinAttendancePercentage(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </div>

      <label className="mt-4 flex items-center gap-2.5 text-xs font-medium text-slate-700">
        <input
          type="checkbox"
          checked={includeTransferCreditsInCgpa}
          onChange={(e) => setIncludeTransferCreditsInCgpa(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
        />
        Include transferred credit hours in cumulative CGPA calculation
      </label>

      <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
        >
          <Save className="h-4 w-4" />
          Save College Settings
        </button>
      </div>
      </form>
    </FormDisclosure>
  );
}

export default function CollegeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    institutions,
    changeInstitutionStatus,
    saveInstitutionSettings,
    updateInstitutionLogo,
  } = useErp();
  const [logoStatus, setLogoStatus] = useState<string | null>(null);
  const institution = institutions.find((item) => item.id === id);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !institution) return;
    const res = await uploadCollegeLogo(institution.id, file);
    if (!res.ok || !res.url) {
      setLogoStatus(res.error ?? "Logo upload failed.");
      return;
    }
    updateInstitutionLogo(institution.id, res.url);
    setLogoStatus("Institutional logo updated.");
  };

  if (!institution) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <Building2 className="mx-auto h-10 w-10 text-slate-300" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">
          College Not Found
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This tenant record may have been reset or does not exist.
        </p>
        <Link
          href="/colleges"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Colleges
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/colleges"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Colleges
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {institution.name}
            </h1>
            <InstitutionStatusBadge status={institution.status} />
            <SubscriptionTierBadge tier={institution.subscriptionTier} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {institution.code} • {institution.city}, {institution.province} •
            Affiliated with {institution.affiliation} (Est. {institution.establishedYear})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/college-setup"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            <Building2 className="h-4 w-4" />
            Departments & Programs
          </Link>
          {institution.status !== "active" && (
            <button
              type="button"
              onClick={() => changeInstitutionStatus(institution.id, "active")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              {institution.status === "pending" ? "Approve College" : "Activate"}
            </button>
          )}
          {institution.status === "active" && (
            <button
              type="button"
              onClick={() => changeInstitutionStatus(institution.id, "suspended")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <PauseCircle className="h-4 w-4" />
              Suspend College
            </button>
          )}
          {institution.status !== "inactive" && (
            <button
              type="button"
              onClick={() => changeInstitutionStatus(institution.id, "inactive")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <PowerOff className="h-4 w-4" />
              Deactivate
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">Students</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatNumber(institution.studentsCount)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            Departments & Faculty
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {institution.departmentsCount} / {institution.facultyCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            Monthly Fee Volume
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatCurrencyPkr(institution.monthlyFeeCollectedPkr)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            Last Updated
          </p>
          <p className="mt-1 text-lg font-bold text-slate-900">
            {formatShortDate(institution.updatedAt)}
          </p>
        </div>
      </div>

      {institution.gradingPolicy.requiresInstitutionalConfirmation && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold">
              Configurable Academic Policy — Confirmation Required Before Phase 7 Exam Lock
            </p>
            <p className="mt-0.5 text-amber-800">
              GPA tables, passing rules, attendance thresholds, and transfer-credit
              inclusion are stored per college and never hardcoded. Confirm exact rules
              against the college&apos;s examination policy before compiling live results.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            {institution.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={institution.logoUrl}
                alt={`${institution.name} logo`}
                className="h-full w-full object-cover"
              />
            ) : (
              <Building2 className="h-7 w-7 text-slate-400" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              College Logo & Branding
            </h2>
            <p className="text-xs text-slate-500">
              Displayed on official DMC, Fee Challans, and college portal headers (PNG/JPG/SVG, max 2 MB).
            </p>
            {logoStatus && (
              <p className="mt-1 text-xs font-medium text-teal-700">{logoStatus}</p>
            )}
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:self-center">
          <Upload className="h-4 w-4 text-teal-600" />
          Upload Logo
          <input
            type="file"
            accept="image/*"
            onChange={handleLogoChange}
            className="hidden"
          />
        </label>
      </div>

      <CollegeSettingsForm
        key={institution.id}
        institution={institution}
        onSave={saveInstitutionSettings}
      />
    </div>
  );
}
