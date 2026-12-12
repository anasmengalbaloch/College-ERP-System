import type {
  DegreeLevel,
  Institution,
  InstitutionStatus,
} from "@/types/erp";
import type {
  CreateInstitutionInput,
  UpdateInstitutionSettingsInput,
} from "./schemas";
import { slugify } from "@/lib/utils/cn";

export interface PlatformStats {
  totalColleges: number;
  activeColleges: number;
  pendingColleges: number;
  suspendedOrInactiveColleges: number;
  totalStudents: number;
  totalFaculty: number;
  totalDepartments: number;
  totalMonthlyFeePkr: number;
}

export interface InstitutionFilterCriteria {
  search?: string;
  status?: InstitutionStatus | "all";
  program?: DegreeLevel | "all";
}

export function computePlatformStats(institutions: Institution[]): PlatformStats {
  return institutions.reduce<PlatformStats>(
    (acc, inst) => {
      acc.totalColleges += 1;
      if (inst.status === "active") acc.activeColleges += 1;
      else if (inst.status === "pending") acc.pendingColleges += 1;
      else acc.suspendedOrInactiveColleges += 1;

      acc.totalStudents += inst.studentsCount;
      acc.totalFaculty += inst.facultyCount;
      acc.totalDepartments += inst.departmentsCount;
      acc.totalMonthlyFeePkr += inst.monthlyFeeCollectedPkr;
      return acc;
    },
    {
      totalColleges: 0,
      activeColleges: 0,
      pendingColleges: 0,
      suspendedOrInactiveColleges: 0,
      totalStudents: 0,
      totalFaculty: 0,
      totalDepartments: 0,
      totalMonthlyFeePkr: 0,
    },
  );
}

export function filterInstitutions(
  institutions: Institution[],
  criteria: InstitutionFilterCriteria,
): Institution[] {
  const query = (criteria.search ?? "").trim().toLowerCase();
  const status = criteria.status ?? "all";
  const program = criteria.program ?? "all";

  return institutions.filter((inst) => {
    if (status !== "all" && inst.status !== status) {
      return false;
    }
    if (program !== "all" && !inst.supportedPrograms.includes(program)) {
      return false;
    }
    if (query.length > 0) {
      const haystack = [
        inst.name,
        inst.code,
        inst.city,
        inst.province,
        inst.principalName,
        inst.affiliation,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

export function createInstitutionRecord(
  input: CreateInstitutionInput,
  existing: Institution[],
): Institution {
  const duplicateCode = existing.some(
    (item) => item.code.toUpperCase() === input.code.toUpperCase(),
  );
  if (duplicateCode) {
    throw new Error(`College code "${input.code}" is already registered.`);
  }

  const now = new Date().toISOString();
  return {
    id: `inst-${Date.now()}`,
    code: input.code.toUpperCase(),
    name: input.name,
    slug: slugify(input.name) || input.code.toLowerCase(),
    city: input.city,
    province: input.province,
    affiliation: input.affiliation,
    establishedYear: input.establishedYear,
    principalName: input.principalName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    status: input.initialStatus,
    subscriptionTier: input.subscriptionTier,
    supportedPrograms: input.supportedPrograms,
    departmentsCount: 0,
    studentsCount: 0,
    facultyCount: 0,
    activeSession: "Fall 2026",
    monthlyFeeCollectedPkr: 0,
    challanPrefix: input.challanPrefix.toUpperCase(),
    gradingPolicy: {
      scaleName: "Configurable 4.00 GPA Scale (Pending Confirmation)",
      passingPercentage: 50,
      minAttendancePercentage: 75,
      includeTransferCreditsInCgpa: false,
      requiresInstitutionalConfirmation: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function transitionInstitutionStatus(
  institution: Institution,
  nextStatus: InstitutionStatus,
): Institution {
  return {
    ...institution,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

export function updateInstitutionPolicy(
  institution: Institution,
  input: UpdateInstitutionSettingsInput,
): Institution {
  return {
    ...institution,
    principalName: input.principalName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    activeSession: input.activeSession,
    challanPrefix: input.challanPrefix.toUpperCase(),
    gradingPolicy: {
      ...institution.gradingPolicy,
      scaleName: input.scaleName,
      passingPercentage: input.passingPercentage,
      minAttendancePercentage: input.minAttendancePercentage,
      includeTransferCreditsInCgpa: input.includeTransferCreditsInCgpa,
    },
    updatedAt: new Date().toISOString(),
  };
}
