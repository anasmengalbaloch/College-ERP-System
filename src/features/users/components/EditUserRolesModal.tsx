"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ROLE_LABELS } from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import type { ManagedUser } from "@/features/users/types";
import { getEffectiveRoles } from "@/lib/permissions/rbac";
import type { UserRole } from "@/types/erp";

const ASSIGNABLE_ROLES: UserRole[] = [
  "platform_super_admin",
  "college_admin",
  "principal",
  "admission_officer",
  "exam_controller",
  "accountant",
  "hod",
  "teacher",
  "student",
  "librarian",
];

interface EditUserRolesModalProps {
  targetUser: ManagedUser | null;
  onClose: () => void;
}

export function EditUserRolesModal({
  targetUser,
  onClose,
}: EditUserRolesModalProps) {
  const { user, updateUserRoles } = useErp();
  const isSuperAdmin = getEffectiveRoles(user).includes("platform_super_admin");
  const [selectedRoles, setSelectedRoles] = useState<UserRole[]>(
    targetUser?.roles ?? [],
  );
  const [error, setError] = useState<string | null>(null);

  if (!targetUser) return null;

  const availableRoles = isSuperAdmin
    ? ASSIGNABLE_ROLES
    : ASSIGNABLE_ROLES.filter((r) => r !== "platform_super_admin");

  const toggleRole = (role: UserRole) => {
    setError(null);
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRoles.length === 0) {
      setError("Select at least one role for this user.");
      return;
    }
    try {
      updateUserRoles(targetUser.id, selectedRoles);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update user roles.",
      );
    }
  };

  return (
    <Modal
      open={Boolean(targetUser)}
      onClose={onClose}
      title={`Edit Roles — ${targetUser.fullName}`}
      description={`${targetUser.email} • ${targetUser.institutionName}`}
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div>
          <p className="text-xs font-semibold text-slate-700">
            Assigned RBAC Roles (Multi-Role Union Supported)
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {availableRoles.map((roleKey) => {
              const checked = selectedRoles.includes(roleKey);
              return (
                <label
                  key={roleKey}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    checked
                      ? "border-teal-600 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleRole(roleKey)}
                    className="h-3.5 w-3.5 accent-teal-600"
                  />
                  <span>{ROLE_LABELS[roleKey] ?? roleKey}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Save Role Assignments
          </button>
        </div>
      </form>
    </Modal>
  );
}
