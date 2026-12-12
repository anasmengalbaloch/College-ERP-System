import type { InstitutionStatus, SubscriptionTier } from "@/types/erp";
import { cn } from "@/lib/utils/cn";

const STATUS_STYLES: Record<InstitutionStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  suspended: "bg-rose-50 text-rose-700 ring-rose-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

const STATUS_DOT: Record<InstitutionStatus, string> = {
  active: "bg-emerald-500",
  pending: "bg-amber-500",
  suspended: "bg-rose-500",
  inactive: "bg-slate-400",
};

const STATUS_LABELS: Record<InstitutionStatus, string> = {
  active: "Active",
  pending: "Pending Approval",
  suspended: "Suspended",
  inactive: "Inactive",
};

export function InstitutionStatusBadge({ status }: { status: InstitutionStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        STATUS_STYLES[status],
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status])} />
      {STATUS_LABELS[status]}
    </span>
  );
}

const TIER_STYLES: Record<SubscriptionTier, string> = {
  enterprise: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  standard: "bg-teal-50 text-teal-700 ring-teal-600/20",
  starter: "bg-slate-100 text-slate-700 ring-slate-500/20",
  trial: "bg-sky-50 text-sky-700 ring-sky-600/20",
};

export function SubscriptionTierBadge({ tier }: { tier: SubscriptionTier }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset",
        TIER_STYLES[tier],
      )}
    >
      {tier}
    </span>
  );
}
