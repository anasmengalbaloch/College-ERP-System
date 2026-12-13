"use client";

import { useState } from "react";
import { RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import { useErp } from "@/features/platform/erp-context";
import type { PlatformSettings } from "@/types/erp";

function SettingsForm({
  initialSettings,
  onSave,
}: {
  initialSettings: PlatformSettings;
  onSave: (next: PlatformSettings) => void;
}) {
  const [form, setForm] = useState(initialSettings);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
        <SlidersHorizontal className="h-4 w-4 text-teal-600" />
        <h2 className="text-base font-semibold text-slate-900">
          Platform Configuration
        </h2>
      </div>

      {savedNotice && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
          System settings saved! Notice header & audit log updated in real time.
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Platform Display Name
          </label>
          <input
            type="text"
            value={form.platformName}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, platformName: e.target.value }))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Support Email
          </label>
          <input
            type="email"
            value={form.supportEmail}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, supportEmail: e.target.value }))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Default Academic Session
          </label>
          <input
            type="text"
            value={form.defaultSessionLabel}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                defaultSessionLabel: e.target.value,
              }))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Audit Log Retention (Days)
          </label>
          <input
            type="number"
            value={form.auditRetentionDays}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                auditRetentionDays: Number(e.target.value) || 365,
              }))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Default Minimum Attendance (%)
          </label>
          <input
            type="number"
            value={form.defaultMinAttendancePct}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                defaultMinAttendancePct: Number(e.target.value) || 75,
              }))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Default Passing Percentage (%)
          </label>
          <input
            type="number"
            value={form.defaultPassingPct}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                defaultPassingPct: Number(e.target.value) || 50,
              }))
            }
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.enforceMfaForSuperAdmin}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                enforceMfaForSuperAdmin: e.target.checked,
              }))
            }
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
          />
          Enforce Multi-Factor Authentication (MFA) for Super Admin accounts
        </label>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.maintenanceMode}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                maintenanceMode: e.target.checked,
              }))
            }
            className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
          />
          Enable Platform Maintenance Banner (visible in top header immediately)
        </label>
      </div>

      <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
        >
          <Save className="h-4 w-4" />
          Save System Settings
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { platformSettings, savePlatformSettings, resetDemoState } = useErp();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            System Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Central platform defaults, academic baseline thresholds, and security controls.
          </p>
        </div>

        <button
          type="button"
          onClick={resetDemoState}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Demo Data
        </button>
      </div>

      <FormDisclosure title="Platform Configuration">
        <SettingsForm
          key={JSON.stringify(platformSettings)}
          initialSettings={platformSettings}
          onSave={savePlatformSettings}
        />
      </FormDisclosure>
    </div>
  );
}
