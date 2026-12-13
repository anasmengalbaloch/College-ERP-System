import type { SessionUser, UserRole } from "@/types/erp";

export type ErpModuleKey =
  | "platform_colleges"
  | "database_inspector"
  | "college_settings"
  | "users_roles"
  | "academics"
  | "college_structure"
  | "admissions_students"
  | "examinations"
  | "results_transcripts"
  | "finance"
  | "attendance"
  | "hr_payroll"
  | "library"
  | "reports"
  | "audit_logs"
  | "system_settings";

export type PermissionAction = "create" | "read" | "update" | "delete" | "approve";

export interface RoleModulePermissions {
  actions: PermissionAction[];
  scope: "all" | "institution" | "department" | "assigned" | "own";
}

/**
 * Authoritative 10-role RBAC Permission Matrix matching docs/roles-permissions.md.
 * Used identically by UI navigation, route guards, and server-side action guards.
 */
export const ROLE_PERMISSION_MATRIX: Record<
  UserRole,
  Partial<Record<ErpModuleKey, RoleModulePermissions>>
> = {
  platform_super_admin: {
    platform_colleges: { actions: ["create", "read", "update", "delete", "approve"], scope: "all" },
    database_inspector: { actions: ["read"], scope: "all" },
    college_settings: { actions: ["read", "update"], scope: "all" },
    users_roles: { actions: ["create", "read", "update", "delete"], scope: "all" },
    academics: { actions: ["create", "read", "update", "delete"], scope: "all" },
    admissions_students: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "all",
    },
    examinations: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "all",
    },
    results_transcripts: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "all",
    },
    finance: { actions: ["read"], scope: "all" },
    attendance: {
      actions: ["create", "read", "update", "delete"],
      scope: "all",
    },
    hr_payroll: {
      actions: ["create", "read", "update", "delete"],
      scope: "all",
    },
    library: {
      actions: ["create", "read", "update", "delete"],
      scope: "all",
    },
    reports: { actions: ["read"], scope: "all" },
    audit_logs: { actions: ["read"], scope: "all" },
    system_settings: { actions: ["read", "update"], scope: "all" },
    college_structure: {
      actions: ["create", "read", "update", "delete"],
      scope: "all",
    },
  },
  college_admin: {
    platform_colleges: { actions: ["read"], scope: "institution" },
    college_settings: { actions: ["read", "update"], scope: "institution" },
    users_roles: { actions: ["create", "read", "update", "delete"], scope: "institution" },
    academics: { actions: ["create", "read", "update", "delete"], scope: "institution" },
    college_structure: {
      actions: ["create", "read", "update", "delete"],
      scope: "institution",
    },
    admissions_students: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "institution",
    },
    examinations: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "institution",
    },
    results_transcripts: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "institution",
    },
    finance: { actions: ["create", "read", "update", "delete", "approve"], scope: "institution" },
    attendance: {
      actions: ["create", "read", "update", "delete"],
      scope: "institution",
    },
    hr_payroll: { actions: ["create", "read", "update", "delete"], scope: "institution" },
    library: { actions: ["read"], scope: "institution" },
    reports: { actions: ["read"], scope: "institution" },
    audit_logs: { actions: ["read"], scope: "institution" },
  },
  principal: {
    platform_colleges: { actions: ["read"], scope: "institution" },
    college_settings: { actions: ["read"], scope: "institution" },
    users_roles: { actions: ["read"], scope: "institution" },
    academics: { actions: ["read", "approve"], scope: "institution" },
    admissions_students: { actions: ["read", "approve"], scope: "institution" },
    examinations: { actions: ["read", "approve"], scope: "institution" },
    results_transcripts: { actions: ["read", "approve"], scope: "institution" },
    finance: { actions: ["read", "approve"], scope: "institution" },
    attendance: { actions: ["read"], scope: "institution" },
    hr_payroll: { actions: ["read", "approve"], scope: "institution" },
    library: { actions: ["read"], scope: "institution" },
    reports: { actions: ["read"], scope: "institution" },
    audit_logs: { actions: ["read"], scope: "institution" },
  },
  admission_officer: {
    academics: { actions: ["read"], scope: "institution" },
    admissions_students: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "institution",
    },
    finance: { actions: ["create", "read", "update"], scope: "institution" },
    reports: { actions: ["read"], scope: "institution" },
  },
  exam_controller: {
    academics: { actions: ["read"], scope: "institution" },
    admissions_students: { actions: ["read"], scope: "institution" },
    examinations: { actions: ["create", "read", "update", "delete", "approve"], scope: "institution" },
    results_transcripts: {
      actions: ["create", "read", "update", "delete", "approve"],
      scope: "institution",
    },
    attendance: { actions: ["read"], scope: "institution" },
    reports: { actions: ["read"], scope: "institution" },
  },
  accountant: {
    academics: { actions: ["read"], scope: "institution" },
    admissions_students: { actions: ["read"], scope: "institution" },
    finance: { actions: ["create", "read", "update", "delete", "approve"], scope: "institution" },
    hr_payroll: { actions: ["read"], scope: "institution" },
    reports: { actions: ["read"], scope: "institution" },
  },
  hod: {
    academics: { actions: ["create", "read", "update"], scope: "department" },
    college_structure: { actions: ["create"], scope: "department" },
    admissions_students: { actions: ["read"], scope: "department" },
    examinations: { actions: ["read", "approve"], scope: "department" },
    results_transcripts: { actions: ["read"], scope: "department" },
    attendance: { actions: ["read"], scope: "department" },
    hr_payroll: { actions: ["read", "approve"], scope: "department" },
    reports: { actions: ["read"], scope: "department" },
  },
  teacher: {
    academics: { actions: ["read"], scope: "assigned" },
    admissions_students: { actions: ["read"], scope: "assigned" },
    examinations: { actions: ["create", "read", "update"], scope: "assigned" },
    results_transcripts: { actions: ["read"], scope: "assigned" },
    attendance: { actions: ["create", "read", "update"], scope: "assigned" },
    hr_payroll: { actions: ["read"], scope: "own" },
    library: { actions: ["read"], scope: "own" },
    reports: { actions: ["read"], scope: "assigned" },
  },
  student: {
    academics: { actions: ["read"], scope: "own" },
    admissions_students: { actions: ["read"], scope: "own" },
    examinations: { actions: ["read"], scope: "own" },
    results_transcripts: { actions: ["read"], scope: "own" },
    finance: { actions: ["read"], scope: "own" },
    attendance: { actions: ["read"], scope: "own" },
    library: { actions: ["read"], scope: "own" },
  },
  librarian: {
    admissions_students: { actions: ["read"], scope: "institution" },
    hr_payroll: { actions: ["read"], scope: "own" },
    library: { actions: ["create", "read", "update", "delete"], scope: "institution" },
    reports: { actions: ["read"], scope: "institution" },
  },
};

export const ROUTE_REQUIRED_PERMISSIONS: Array<{
  prefix: string;
  module: ErpModuleKey;
  action: PermissionAction;
  label: string;
}> = [
  { prefix: "/colleges", module: "platform_colleges", action: "read", label: "Colleges Management" },
  { prefix: "/college-setup", module: "academics", action: "read", label: "College Structure Setup" },
  { prefix: "/academics", module: "academics", action: "read", label: "Academic Management & Timetable" },
  { prefix: "/exams", module: "results_transcripts", action: "read", label: "Examinations & Results" },
  { prefix: "/finance", module: "finance", action: "read", label: "Finance & Fee Challans" },
  { prefix: "/attendance", module: "attendance", action: "read", label: "Attendance Management" },
  { prefix: "/hr", module: "hr_payroll", action: "read", label: "HR, Leave & Payroll" },
  { prefix: "/library", module: "library", action: "read", label: "Library Management" },
  { prefix: "/reports", module: "reports", action: "read", label: "Institutional Reports & Alerts" },
  { prefix: "/students", module: "admissions_students", action: "read", label: "Students & Admissions" },
  { prefix: "/database", module: "database_inspector", action: "read", label: "Database & RLS Inspector" },
  { prefix: "/users", module: "users_roles", action: "read", label: "Users & Role Management" },
  { prefix: "/settings", module: "system_settings", action: "read", label: "System Settings" },
];

export function getEffectiveRoles(user: Pick<SessionUser, "role" | "roles">): UserRole[] {
  const combined = user.roles && user.roles.length > 0 ? user.roles : [user.role];
  return Array.from(new Set(combined));
}

export function hasModulePermission(
  userOrRoles: Pick<SessionUser, "role" | "roles"> | UserRole[],
  module: ErpModuleKey,
  action: PermissionAction = "read",
): boolean {
  const roles = Array.isArray(userOrRoles)
    ? userOrRoles
    : getEffectiveRoles(userOrRoles);

  return roles.some((role) => {
    const grant = ROLE_PERMISSION_MATRIX[role]?.[module];
    return Boolean(grant && grant.actions.includes(action));
  });
}

export function canAccessRoute(
  user: Pick<SessionUser, "role" | "roles">,
  pathname: string,
): { allowed: boolean; requiredModule?: ErpModuleKey; routeLabel?: string } {
  const rule = ROUTE_REQUIRED_PERMISSIONS.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`),
  );
  if (!rule) {
    return { allowed: true };
  }
  const allowed = hasModulePermission(user, rule.module, rule.action);
  return {
    allowed,
    requiredModule: rule.module,
    routeLabel: rule.label,
  };
}

export class AuthorizationError extends Error {
  statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403 = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

/**
 * Authoritative guard for server actions, route handlers, and repository services.
 * Verifies both RBAC permission and institution_id tenant boundary.
 */
export function assertTenantPermission(params: {
  actor: SessionUser | null;
  module: ErpModuleKey;
  action: PermissionAction;
  targetInstitutionId?: string | null;
}): void {
  const { actor, module, action, targetInstitutionId } = params;
  if (!actor) {
    throw new AuthorizationError("Authentication required.", 401);
  }

  const roles = getEffectiveRoles(actor);
  if (!hasModulePermission(roles, module, action)) {
    throw new AuthorizationError(
      `Role(s) [${roles.join(", ")}] lack "${action}" permission on "${module}".`,
      403,
    );
  }

  const isSuperAdmin = roles.includes("platform_super_admin");
  if (!isSuperAdmin && targetInstitutionId && actor.institutionId !== targetInstitutionId) {
    throw new AuthorizationError(
      `Cross-tenant access denied: user belongs to "${actor.institutionId ?? "none"}" and cannot access "${targetInstitutionId}".`,
      403,
    );
  }
}
