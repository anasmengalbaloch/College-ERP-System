import type { Institution, SessionUser, UserRole } from "@/types/erp";
import type { CreateUserInput } from "./schemas";
import type { ManagedUser } from "./types";

export function filterManagedUsers(
  users: ManagedUser[],
  criteria: {
    search?: string;
    role?: UserRole | "all";
    institutionId?: string | "all";
  },
): ManagedUser[] {
  const query = (criteria.search ?? "").trim().toLowerCase();
  const role = criteria.role ?? "all";
  const institutionId = criteria.institutionId ?? "all";

  return users.filter((user) => {
    if (role !== "all" && !user.roles.includes(role)) return false;
    if (institutionId !== "all") {
      if (institutionId === "central" && user.institutionId !== null) return false;
      if (institutionId !== "central" && user.institutionId !== institutionId) {
        return false;
      }
    }
    if (query.length > 0) {
      const haystack = [
        user.fullName,
        user.email,
        user.designation,
        user.institutionName,
        ...user.roles,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function createManagedUserRecord(
  input: CreateUserInput,
  existingUsers: ManagedUser[],
  institutions: Institution[],
): ManagedUser {
  const duplicateEmail = existingUsers.some(
    (u) => u.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (duplicateEmail) {
    throw new Error(`A user with email "${input.email}" already exists.`);
  }

  const isSuperAdmin = input.roles.includes("platform_super_admin");
  const resolvedInstitutionId = isSuperAdmin ? null : input.institutionId;
  const college = resolvedInstitutionId
    ? institutions.find((i) => i.id === resolvedInstitutionId)
    : null;

  if (!isSuperAdmin && !college) {
    throw new Error("Selected college was not found.");
  }

  return {
    id: `usr-${Date.now()}`,
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    phone: input.phone,
    designation: input.designation,
    roles: input.roles,
    institutionId: resolvedInstitutionId,
    institutionName: college ? college.name : "Central Platform (All Colleges)",
    departmentScope: input.departmentScope || null,
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
  };
}

export function toSessionUser(user: ManagedUser): SessionUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    designation: user.designation,
    role: user.roles[0] ?? "student",
    roles: user.roles,
    organization: user.institutionName,
    institutionId: user.institutionId,
    isActive: user.isActive,
  };
}
