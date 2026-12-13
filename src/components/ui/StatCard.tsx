import React from "react";
import { cn } from "@/lib/utils/cn";

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  accent?: "teal" | "indigo" | "amber" | "emerald" | "slate";
}

const ACCENT_CLASSES: Record<NonNullable<StatCardProps["accent"]>, string> = {
  teal: "bg-teal-50 text-teal-700 ring-teal-600/15",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-600/15",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/15",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  slate: "bg-slate-100 text-slate-700 ring-slate-600/15",
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = "teal",
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {label}
          </p>
          <p className="mt-2 break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl xl:text-3xl">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1",
            ACCENT_CLASSES[accent],
          )}
        >
          {icon}
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">{hint}</p>
    </div>
  );
}
