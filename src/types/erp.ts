export type UserRole =
  | "platform_super_admin"
  | "college_admin"
  | "principal"
  | "admission_officer"
  | "exam_controller"
  | "accountant"
  | "hod"
  | "teacher"
  | "student"
  | "librarian";

export type InstitutionStatus = "active" | "pending" | "suspended" | "inactive";

export type SubscriptionTier = "starter" | "standard" | "enterprise" | "trial";

export type DegreeLevel = "BS" | "ADP" | "MS" | "OTHER" | "INTERMEDIATE";

export interface GradingPolicySummary {
  scaleName: string;
  passingPercentage: number;
  minAttendancePercentage: number;
  includeTransferCreditsInCgpa: boolean;
  requiresInstitutionalConfirmation: boolean;
}

export interface Institution {
  id: string;
  code: string;
  name: string;
  slug: string;
  city: string;
  province: string;
  affiliation: string;
  establishedYear: number;
  principalName: string;
  contactEmail: string;
  contactPhone: string;
  website?: string;
  logoUrl?: string;
  status: InstitutionStatus;
  subscriptionTier: SubscriptionTier;
  supportedPrograms: DegreeLevel[];
  departmentsCount: number;
  studentsCount: number;
  facultyCount: number;
  activeSession: string;
  monthlyFeeCollectedPkr: number;
  challanPrefix: string;
  gradingPolicy: GradingPolicySummary;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformAuditEvent {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: "institution" | "settings" | "profile" | "auth";
  targetName: string;
  details: string;
  createdAt: string;
}

export interface PlatformNotification {
  id: string;
  institutionId?: string | null;
  title: string;
  message: string;
  category: "approval" | "system" | "security" | "academic" | "finance" | "library";
  read: boolean;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  role: UserRole;
  roles?: UserRole[];
  organization: string;
  institutionId: string | null;
  isActive?: boolean;
}

export interface PlatformSettings {
  platformName: string;
  companyName: string;
  domain: string;
  supportEmail: string;
  defaultSessionLabel: string;
  defaultMinAttendancePct: number;
  defaultPassingPct: number;
  enforceMfaForSuperAdmin: boolean;
  auditRetentionDays: number;
  maintenanceMode: boolean;
}
