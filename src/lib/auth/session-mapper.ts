import type { SessionUser, UserRole } from "@/types/erp";

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  designation: string | null;
  default_institution_id: number | null;
  is_platform_super_admin: boolean;
  is_active: boolean;
}

export interface UserRoleRow {
  role_key: UserRole;
  institution_id: number | null;
  is_active: boolean;
}

/**
 * Pure mapper from Supabase `profiles` + `user_roles` rows into SessionUser.
 * Returns null if the profile is missing or deactivated.
 */
export function buildSessionUserFromProfile(
  profile: ProfileRow | null,
  roleRows: UserRoleRow[] | null,
): SessionUser | null {
  if (!profile || !profile.is_active) {
    return null;
  }

  const activeRoleKeys = Array.from(
    new Set(
      (roleRows ?? [])
        .filter((row) => row.is_active)
        .map((row) => row.role_key),
    ),
  );

  if (
    profile.is_platform_super_admin &&
    !activeRoleKeys.includes("platform_super_admin")
  ) {
    activeRoleKeys.unshift("platform_super_admin");
  }

  const primaryRole: UserRole = activeRoleKeys[0] ?? "student";
  const resolvedInstitutionId =
    profile.default_institution_id ??
    roleRows?.find((r) => r.is_active && r.institution_id !== null)
      ?.institution_id ??
    null;

  return {
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email,
    phone: profile.phone ?? "",
    designation: profile.designation ?? "Staff",
    role: primaryRole,
    roles: activeRoleKeys.length > 0 ? activeRoleKeys : [primaryRole],
    organization:
      primaryRole === "platform_super_admin"
        ? "Central Platform (All Colleges)"
        : "Assigned Institution",
    institutionId:
      resolvedInstitutionId !== null ? String(resolvedInstitutionId) : null,
    isActive: profile.is_active,
  };
}
