"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  createInstitutionSchema,
  type CreateInstitutionInput,
} from "@/features/institutions/schemas";
import { useErp } from "@/features/platform/erp-context";
import type { DegreeLevel, SubscriptionTier } from "@/types/erp";

interface RegisterCollegeModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (collegeId: string) => void;
}

const DEGREE_OPTIONS: DegreeLevel[] = [
  "BS",
  "ADP",
  "MS",
  "OTHER",
  "INTERMEDIATE",
];
const TIER_OPTIONS: SubscriptionTier[] = ["trial", "starter", "standard", "enterprise"];

export function RegisterCollegeModal({
  open,
  onClose,
  onCreated,
}: RegisterCollegeModalProps) {
  const { registerInstitution } = useErp();

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [establishedYear, setEstablishedYear] = useState("2020");
  const [principalName, setPrincipalName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [challanPrefix, setChallanPrefix] = useState("");
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>("standard");
  const [initialStatus, setInitialStatus] = useState<"active" | "pending">("pending");
  const [supportedPrograms, setSupportedPrograms] = useState<DegreeLevel[]>([
    "BS",
    "ADP",
  ]);
  const [error, setError] = useState<string | null>(null);

  const toggleProgram = (level: DegreeLevel) => {
    setSupportedPrograms((prev) =>
      prev.includes(level) ? prev.filter((item) => item !== level) : [...prev, level],
    );
  };

  const resetForm = () => {
    setName("");
    setCode("");
    setCity("");
    setProvince("");
    setAffiliation("");
    setEstablishedYear("2020");
    setPrincipalName("");
    setContactEmail("");
    setContactPhone("");
    setChallanPrefix("");
    setSubscriptionTier("standard");
    setInitialStatus("pending");
    setSupportedPrograms(["BS", "ADP"]);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createInstitutionSchema.safeParse({
      name,
      code,
      city,
      province,
      affiliation,
      establishedYear,
      principalName,
      contactEmail,
      contactPhone,
      challanPrefix,
      subscriptionTier,
      initialStatus,
      supportedPrograms,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid college registration details.");
      return;
    }

    try {
      const created = registerInstitution(parsed.data as CreateInstitutionInput);
      resetForm();
      onClose();
      onCreated?.(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register college.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Register New College"
      subtitle="Onboard an independent tenant college into the central Quick Campus platform."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              College Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Bolan Science & Degree College"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Short Code
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., BSDC-QTA"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Challan Prefix (2–6 chars)
            </label>
            <input
              type="text"
              value={challanPrefix}
              onChange={(e) => setChallanPrefix(e.target.value)}
              placeholder="e.g., BSDC"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Quetta"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Province / Region
            </label>
            <input
              type="text"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              placeholder="Balochistan"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Affiliated University / Board
            </label>
            <input
              type="text"
              value={affiliation}
              onChange={(e) => setAffiliation(e.target.value)}
              placeholder="University of Balochistan"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Established Year
            </label>
            <input
              type="number"
              value={establishedYear}
              onChange={(e) => setEstablishedYear(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Principal Name
            </label>
            <input
              type="text"
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              placeholder="Prof. Abdul Karim"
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
              placeholder="admin@college.edu.pk"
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
              placeholder="+92 81 0000000"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Subscription Plan
            </label>
            <select
              value={subscriptionTier}
              onChange={(e) => setSubscriptionTier(e.target.value as SubscriptionTier)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            >
              {TIER_OPTIONS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Initial Status
            </label>
            <select
              value={initialStatus}
              onChange={(e) =>
                setInitialStatus(e.target.value as "active" | "pending")
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="pending">Pending Approval</option>
              <option value="active">Active Immediately</option>
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700">
            Supported Programs
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEGREE_OPTIONS.map((level) => {
              const selected = supportedPrograms.includes(level);
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => toggleProgram(level)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "border-teal-600 bg-teal-50 text-teal-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {level === "INTERMEDIATE" ? "Intermediate / HSSC" : level}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
          >
            Register College
          </button>
        </div>
      </form>
    </Modal>
  );
}
