"use client";

import { useState } from "react";
import { KeyRound, Save, Shield, UserCircle } from "lucide-react";
import { FormDisclosure } from "@/components/ui/FormDisclosure";
import { ROLE_LABELS } from "@/config/navigation";
import {
  passwordChangeSchema,
  profileUpdateSchema,
  type ProfileUpdateInput,
} from "@/features/auth/schemas";
import { useErp } from "@/features/platform/erp-context";
import type { SessionUser } from "@/types/erp";

function ProfileDetailsForm({
  user,
  onSave,
}: {
  user: SessionUser;
  onSave: (input: ProfileUpdateInput) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [designation, setDesignation] = useState(user.designation);
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileUpdateSchema.safeParse({
      fullName,
      phone,
      designation,
    });
    if (!parsed.success) {
      setProfileMsg({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Please check profile fields.",
      });
      return;
    }
    onSave(parsed.data);
    setProfileMsg({
      type: "success",
      text: "Profile updated in real time (reflected in header and audit trail).",
    });
  };

  return (
    <FormDisclosure title="Account Information" className="lg:col-span-2">
      <form
        onSubmit={handleProfileSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
        <Shield className="h-4 w-4 text-teal-600" />
        <h2 className="text-base font-semibold text-slate-900">
          Account Information
        </h2>
      </div>

      {profileMsg && (
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            profileMsg.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {profileMsg.text}
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Full Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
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
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700">
            Designation
          </label>
          <input
            type="text"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Save className="h-4 w-4" />
          Save Profile
        </button>
      </div>
      </form>
    </FormDisclosure>
  );
}

export default function ProfilePage() {
  const { user, updateProfile } = useErp();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handlePasswordSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordChangeSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setPasswordMsg({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check password fields.",
      });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordMsg({
      type: "success",
      text: "Password validation passed (live auth update connects in Phase 3).",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          User Profile
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your central platform identity, role visibility, and security preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white">
              <UserCircle className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {user.fullName}
              </h2>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">System Role</dt>
              <dd className="font-semibold text-teal-700">
                {ROLE_LABELS[user.role] ?? user.role}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Organization</dt>
              <dd className="font-semibold text-slate-800">{user.organization}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Tenant Scope</dt>
              <dd className="font-semibold text-slate-800">
                {user.institutionId ? user.institutionId : "Central (All Colleges)"}
              </dd>
            </div>
          </dl>
        </div>

        <ProfileDetailsForm
          key={`${user.id}-${user.fullName}-${user.phone}-${user.designation}`}
          user={user}
          onSave={updateProfile}
        />
      </div>

      <FormDisclosure title="Change Password">
        <form
          onSubmit={handlePasswordSave}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
          <KeyRound className="h-4 w-4 text-teal-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Change Password
          </h2>
        </div>

        {passwordMsg && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              passwordMsg.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {passwordMsg.text}
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            className="rounded-xl border border-slate-200 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Update Password
          </button>
        </div>
        </form>
      </FormDisclosure>
    </div>
  );
}
