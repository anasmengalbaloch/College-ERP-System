import type { UserRole } from "@/types/erp";

export interface ManagedUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  roles: UserRole[];
  institutionId: string | null;
  institutionName: string;
  departmentScope?: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface LoginHistoryEntry {
  id: string;
  userId: string;
  userName: string;
  email: string;
  role: UserRole;
  institutionId: string | null;
  outcome: "success" | "blocked_inactive" | "denied_permission";
  details: string;
  createdAt: string;
}
