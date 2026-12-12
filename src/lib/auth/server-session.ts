import {
  assertTenantPermission,
  type ErpModuleKey,
  type PermissionAction,
} from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SessionUser, UserRole } from "@/types/erp";

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  designation: string | null;
  default_institution_id: number | null;
  is_platform_super_admin: boolean;
  is_active: boolean;
}

interface UserRoleRow {
  role_key: UserRole;
  institution_id: number | null;
  is_active: boolean;
}

/**
 * Loads the authenticated user's profile and active RBAC roles on the server.
 * Returns null when Supabase is unconfigured (local demo mode) or unauthenticated.
 */
export async function getServerSessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, phone, designation, default_institution_id, is_platform_super_admin, is_active",
    )
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("role_key, institution_id, is_active")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .returns<UserRoleRow[]>();

  const activeRoleKeys = Array.from(
    new Set((roleRows ?? []).map((row) => row.role_key)),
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
    roleRows?.find((r) => r.institution_id !== null)?.institution_id ??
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

/**
 * Enforces server-side authentication, RBAC permission, and institution_id isolation.
 * Throws AuthorizationError (401 or 403) if access is denied.
 */
export async function requireServerPermission(params: {
  module: ErpModuleKey;
  action: PermissionAction;
  targetInstitutionId?: string | null;
}): Promise<SessionUser> {
  const actor = await getServerSessionUser();
  assertTenantPermission({
    actor,
    module: params.module,
    action: params.action,
    targetInstitutionId: params.targetInstitutionId,
  });
  return actor as SessionUser;
}
