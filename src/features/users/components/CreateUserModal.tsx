"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { ROLE_LABELS } from "@/config/navigation";
import { useErp } from "@/features/platform/erp-context";
import { createUserSchema } from "@/features/users/schemas";
import type { UserRole } from "@/types/erp";

interface CreateUserModalProps {
  open: boolean;
  onClose: () => void;
}

const COLLEGE_ROLES: UserRole[] = [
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

export function CreateUserModal({ open, onClose }: CreateUserModalProps) {
  const { user, institutions, registerUser } = useErp();
  const isSuperAdmin = user.role === "platform_super_admin";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<UserRole[]>(["teacher"]);
  const [institutionId, setInstitutionId] = useState<string>(
    user.institutionId ?? institutions[0]?.id ?? "",
  );
  const [departmentScope, setDepartmentScope] = useState("");
  const [error, setError] = useState<string | null>(null);

  const availableRoles: UserRole[] = isSuperAdmin
    ? ["platform_super_admin", ...COLLEGE_ROLES]
    : COLLEGE_ROLES;

  const toggleRole = (role: UserRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isCreatingSuperAdmin = selectedRoles.includes("platform_super_admin");
    const parsed = createUserSchema.safeParse({
      fullName,
      email,
      phone,
      designation,
      roles: selectedRoles,
      institutionId: isCreatingSuperAdmin
        ? null
        : isSuperAdmin
          ? institutionId
          : user.institutionId,
      departmentScope,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please verify user details.");
      return;
    }

    try {
      registerUser(parsed.data);
      setFullName("");
      setEmail("");
      setPhone("");
      setDesignation("");
      setDepartmentScope("");
      setSelectedRoles(["teacher"]);
      setError(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create user.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create User & Assign Roles"
      subtitle="Users can hold multiple roles within a single college (e.g., Teacher + HOD)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Dr. Nadia Baloch"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Official Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nadia@quettahorizon.edu.pk"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Phone Number
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 1234567"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Designation
            </label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="Lecturer / Exam Officer / Student"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          {!selectedRoles.includes("platform_super_admin") && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Assigned College
              </label>
              <select
                value={isSuperAdmin ? institutionId : (user.institutionId ?? "")}
                disabled={!isSuperAdmin}
                onChange={(e) => setInstitutionId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 disabled:bg-slate-100"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Department Scope (Optional, for HOD/Teacher)
            </label>
            <input
              type="text"
              value={departmentScope}
              onChange={(e) => setDepartmentScope(e.target.value)}
              placeholder="e.g., Computer Science"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700">
            Assigned Roles (Multi-Role Union Supported)
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {availableRoles.map((role) => {
              const selected = selectedRoles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleRole(role)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "border-teal-600 bg-teal-50 text-teal-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {ROLE_LABELS[role] ?? role}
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
            className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Create User Account
          </button>
        </div>
      </form>
    </Modal>
  );
}
