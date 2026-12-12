"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type {
  Institution,
  InstitutionStatus,
  PlatformAuditEvent,
  PlatformNotification,
  PlatformSettings,
  SessionUser,
  UserRole,
} from "@/types/erp";
import {
  DEFAULT_DEMO_USER,
  DEFAULT_PLATFORM_SETTINGS,
  MOCK_AUDIT_EVENTS,
  MOCK_INSTITUTIONS,
  MOCK_NOTIFICATIONS,
} from "@/features/institutions/mock-data";
import {
  createInstitutionRecord,
  transitionInstitutionStatus,
  updateInstitutionPolicy,
} from "@/features/institutions/service";
import type {
  CreateInstitutionInput,
  UpdateInstitutionSettingsInput,
} from "@/features/institutions/schemas";
import type { ProfileUpdateInput } from "@/features/auth/schemas";
import {
  MOCK_LOGIN_HISTORY,
  MOCK_MANAGED_USERS,
} from "@/features/users/mock-data";
import type { CreateUserInput } from "@/features/users/schemas";
import {
  createManagedUserRecord,
  toSessionUser,
} from "@/features/users/service";
import type { LoginHistoryEntry, ManagedUser } from "@/features/users/types";
import {
  MOCK_ACADEMIC_SESSIONS,
  MOCK_DEPARTMENTS,
  MOCK_PROGRAMS,
  MOCK_SECTIONS,
  MOCK_SEMESTERS,
} from "@/features/college-structure/mock-data";
import {
  MOCK_COURSE_ALLOCATIONS,
  MOCK_COURSE_OFFERINGS,
  MOCK_COURSES,
  MOCK_STUDY_SCHEMES,
  MOCK_TIMETABLE_SLOTS,
} from "@/features/academics/mock-data";
import type {
  CreateAllocationInput,
  CreateCourseInput,
  CreateCourseOfferingInput,
  CreateStudySchemeInput,
  CreateTimetableSlotInput,
} from "@/features/academics/schemas";
import {
  createAllocationRecord,
  createCourseOfferingRecord,
  createCourseRecord,
  createStudySchemeEntryRecord,
  createTimetableSlotRecord,
} from "@/features/academics/service";
import type {
  Course,
  CourseAllocation,
  CourseOffering,
  StudySchemeEntry,
  TimetableSlot,
} from "@/features/academics/types";
import type {
  CreateAcademicSessionInput,
  CreateDepartmentInput,
  CreateProgramInput,
  CreateSectionInput,
  CreateSemesterInput,
} from "@/features/college-structure/schemas";
import {
  createAcademicSessionRecord,
  createDepartmentRecord,
  createProgramRecord,
  createSectionRecord,
  createSemesterRecord,
  transitionSemesterStatusRecord,
} from "@/features/college-structure/service";
import type {
  AcademicSession,
  ClassSection,
  DegreeProgram,
  Department,
  Semester,
  SemesterStatus,
} from "@/features/college-structure/types";
import {
  MOCK_ADMISSION_APPLICATIONS,
  MOCK_PREVIOUS_ACADEMIC_RECORDS,
  MOCK_STUDENT_DOCUMENTS,
  MOCK_STUDENT_STATUS_HISTORY,
  MOCK_STUDENTS,
  MOCK_TRANSFER_CREDITS,
} from "@/features/students/mock-data";
import type {
  AdmissionApplicationInput,
  PreviousAcademicInput,
  RegisterStudentInput,
  TransferCreditInput,
} from "@/features/students/schemas";
import {
  createAdmissionApplicationRecord,
  createPreviousAcademicRecord,
  createStudentRecord,
  createTransferCreditRecord,
  transitionStudentStatusRecord,
} from "@/features/students/service";
import type {
  AdmissionApplication,
  PreviousAcademicRecord,
  StudentDocument,
  StudentRecord,
  StudentStatus,
  StudentStatusHistoryEntry,
  TransferCreditRecord,
} from "@/features/students/types";
import { assertTenantPermission } from "@/lib/permissions/rbac";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnvConfig } from "@/lib/supabase/config";

const STORAGE_KEY = "quick-campus-erp-phase3-v1";

interface PersistedErpState {
  isAuthenticated: boolean;
  user: SessionUser;
  institutions: Institution[];
  managedUsers: ManagedUser[];
  loginHistory: LoginHistoryEntry[];
  auditEvents: PlatformAuditEvent[];
  notifications: PlatformNotification[];
  platformSettings: PlatformSettings;
  departments: Department[];
  programs: DegreeProgram[];
  academicSessions: AcademicSession[];
  semesters: Semester[];
  sections: ClassSection[];
  admissionApplications: AdmissionApplication[];
  students: StudentRecord[];
  studentStatusHistory: StudentStatusHistoryEntry[];
  previousAcademicRecords: PreviousAcademicRecord[];
  transferCredits: TransferCreditRecord[];
  studentDocuments: StudentDocument[];
  courses: Course[];
  studySchemes: StudySchemeEntry[];
  courseOfferings: CourseOffering[];
  courseAllocations: CourseAllocation[];
  timetableSlots: TimetableSlot[];
}

interface ErpContextValue extends PersistedErpState {
  hydrated: boolean;
  login: (email: string) => { ok: boolean; error?: string };
  switchDemoUser: (userId: string) => { ok: boolean; error?: string };
  logout: () => void;
  updateProfile: (input: ProfileUpdateInput) => void;
  registerInstitution: (input: CreateInstitutionInput) => Institution;
  changeInstitutionStatus: (id: string, nextStatus: InstitutionStatus) => void;
  saveInstitutionSettings: (id: string, input: UpdateInstitutionSettingsInput) => void;
  updateInstitutionLogo: (id: string, logoUrl: string) => void;
  addDepartment: (input: CreateDepartmentInput) => Department;
  toggleDepartmentActive: (id: string) => void;
  addProgram: (input: CreateProgramInput) => DegreeProgram;
  addAcademicSession: (input: CreateAcademicSessionInput) => AcademicSession;
  setCurrentAcademicSession: (id: string) => void;
  addSemester: (input: CreateSemesterInput) => Semester;
  transitionSemesterStatus: (id: string, nextStatus: SemesterStatus) => void;
  addSection: (input: CreateSectionInput) => ClassSection;
  submitAdmissionApplication: (
    input: AdmissionApplicationInput,
  ) => AdmissionApplication;
  reviewAdmissionApplication: (
    id: string,
    decision: "approved" | "rejected",
  ) => StudentRecord | null;
  registerStudent: (input: RegisterStudentInput) => StudentRecord;
  changeStudentStatus: (
    studentId: string,
    nextStatus: StudentStatus,
    reason: string,
  ) => void;
  addPreviousAcademicRecord: (
    input: PreviousAcademicInput,
  ) => PreviousAcademicRecord;
  addTransferCredit: (input: TransferCreditInput) => TransferCreditRecord;
  addStudentDocument: (doc: {
    institutionId: string;
    studentId: string;
    documentType: StudentDocument["documentType"];
    title: string;
    fileName: string;
  }) => void;
  addCourse: (input: CreateCourseInput) => Course;
  addStudySchemeEntry: (input: CreateStudySchemeInput) => StudySchemeEntry;
  addCourseOffering: (input: CreateCourseOfferingInput) => CourseOffering;
  allocateTeacherToOffering: (
    input: CreateAllocationInput,
  ) => CourseAllocation;
  addTimetableSlot: (input: CreateTimetableSlotInput) => TimetableSlot;
  registerUser: (input: CreateUserInput) => ManagedUser;
  toggleUserActive: (userId: string) => void;
  updateUserRoles: (userId: string, roles: UserRole[]) => void;
  recordAccessDenied: (pathname: string, missingModule: string) => void;
  savePlatformSettings: (nextSettings: PlatformSettings) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoState: () => void;
}

const DEFAULT_STATE: PersistedErpState = {
  isAuthenticated: true,
  user: {
    ...DEFAULT_DEMO_USER,
    roles: ["platform_super_admin"],
    isActive: true,
  },
  institutions: MOCK_INSTITUTIONS,
  managedUsers: MOCK_MANAGED_USERS,
  loginHistory: MOCK_LOGIN_HISTORY,
  auditEvents: MOCK_AUDIT_EVENTS,
  notifications: MOCK_NOTIFICATIONS,
  platformSettings: DEFAULT_PLATFORM_SETTINGS,
  departments: MOCK_DEPARTMENTS,
  programs: MOCK_PROGRAMS,
  academicSessions: MOCK_ACADEMIC_SESSIONS,
  semesters: MOCK_SEMESTERS,
  sections: MOCK_SECTIONS,
  admissionApplications: MOCK_ADMISSION_APPLICATIONS,
  students: MOCK_STUDENTS,
  studentStatusHistory: MOCK_STUDENT_STATUS_HISTORY,
  previousAcademicRecords: MOCK_PREVIOUS_ACADEMIC_RECORDS,
  transferCredits: MOCK_TRANSFER_CREDITS,
  studentDocuments: MOCK_STUDENT_DOCUMENTS,
  courses: MOCK_COURSES,
  studySchemes: MOCK_STUDY_SCHEMES,
  courseOfferings: MOCK_COURSE_OFFERINGS,
  courseAllocations: MOCK_COURSE_ALLOCATIONS,
  timetableSlots: MOCK_TIMETABLE_SLOTS,
};

const ErpContext = createContext<ErpContextValue | null>(null);

function makeAuditEvent(
  user: SessionUser,
  action: string,
  targetType: PlatformAuditEvent["targetType"],
  targetName: string,
  details: string,
): PlatformAuditEvent {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: user.fullName,
    actorRole: user.role,
    action,
    targetType,
    targetName,
    details,
    createdAt: new Date().toISOString(),
  };
}

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedErpState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedErpState>;
          setState({
            isAuthenticated: parsed.isAuthenticated ?? true,
            user: parsed.user ?? DEFAULT_STATE.user,
            institutions: parsed.institutions ?? MOCK_INSTITUTIONS,
            managedUsers: parsed.managedUsers ?? MOCK_MANAGED_USERS,
            loginHistory: parsed.loginHistory ?? MOCK_LOGIN_HISTORY,
            auditEvents: parsed.auditEvents ?? MOCK_AUDIT_EVENTS,
            notifications: parsed.notifications ?? MOCK_NOTIFICATIONS,
            platformSettings: parsed.platformSettings ?? DEFAULT_PLATFORM_SETTINGS,
            departments: parsed.departments ?? MOCK_DEPARTMENTS,
            programs: parsed.programs ?? MOCK_PROGRAMS,
            academicSessions: parsed.academicSessions ?? MOCK_ACADEMIC_SESSIONS,
            semesters: parsed.semesters ?? MOCK_SEMESTERS,
            sections: parsed.sections ?? MOCK_SECTIONS,
            admissionApplications:
              parsed.admissionApplications ?? MOCK_ADMISSION_APPLICATIONS,
            students: parsed.students ?? MOCK_STUDENTS,
            studentStatusHistory:
              parsed.studentStatusHistory ?? MOCK_STUDENT_STATUS_HISTORY,
            previousAcademicRecords:
              parsed.previousAcademicRecords ?? MOCK_PREVIOUS_ACADEMIC_RECORDS,
            transferCredits: parsed.transferCredits ?? MOCK_TRANSFER_CREDITS,
            studentDocuments:
              parsed.studentDocuments ?? MOCK_STUDENT_DOCUMENTS,
            courses: parsed.courses ?? MOCK_COURSES,
            studySchemes: parsed.studySchemes ?? MOCK_STUDY_SCHEMES,
            courseOfferings: parsed.courseOfferings ?? MOCK_COURSE_OFFERINGS,
            courseAllocations:
              parsed.courseAllocations ?? MOCK_COURSE_ALLOCATIONS,
            timetableSlots: parsed.timetableSlots ?? MOCK_TIMETABLE_SLOTS,
          });
        }
      } catch {
        // Fall back to clean defaults if localStorage is unavailable or malformed
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }, [state, hydrated]);

  const login = (email: string): { ok: boolean; error?: string } => {
    const normalized = email.trim().toLowerCase();
    const matched = state.managedUsers.find(
      (u) => u.email.toLowerCase() === normalized,
    );

    if (matched && !matched.isActive) {
      setState((prev) => ({
        ...prev,
        loginHistory: [
          {
            id: `lh-${Date.now()}`,
            userId: matched.id,
            userName: matched.fullName,
            email: matched.email,
            role: matched.roles[0] ?? "student",
            institutionId: matched.institutionId,
            outcome: "blocked_inactive",
            details: "Blocked sign-in attempt for deactivated account.",
            createdAt: new Date().toISOString(),
          },
          ...prev.loginHistory,
        ],
      }));
      return {
        ok: false,
        error: "This account is deactivated. Contact your College Admin or Super Admin.",
      };
    }

    const nextUser: SessionUser = matched
      ? toSessionUser(matched)
      : {
          ...state.user,
          email: normalized || state.user.email,
        };

    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user: nextUser,
      managedUsers: prev.managedUsers.map((u) =>
        u.id === nextUser.id ? { ...u, lastLoginAt: now } : u,
      ),
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          userId: nextUser.id,
          userName: nextUser.fullName,
          email: nextUser.email,
          role: nextUser.role,
          institutionId: nextUser.institutionId,
          outcome: "success",
          details: `Signed in as ${nextUser.role} (${nextUser.organization}).`,
          createdAt: now,
        },
        ...prev.loginHistory,
      ],
      auditEvents: [
        makeAuditEvent(
          nextUser,
          "Signed In",
          "auth",
          nextUser.email,
          `Authenticated as ${nextUser.role} (${nextUser.organization}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const switchDemoUser = (userId: string): { ok: boolean; error?: string } => {
    const target = state.managedUsers.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: "Demo user not found." };
    }
    if (!target.isActive) {
      return {
        ok: false,
        error: `${target.fullName} is deactivated. Re-activate the account first.`,
      };
    }
    const nextUser = toSessionUser(target);
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user: nextUser,
      managedUsers: prev.managedUsers.map((u) =>
        u.id === target.id ? { ...u, lastLoginAt: now } : u,
      ),
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          userId: nextUser.id,
          userName: nextUser.fullName,
          email: nextUser.email,
          role: nextUser.role,
          institutionId: nextUser.institutionId,
          outcome: "success",
          details: `Switched active RBAC persona to ${nextUser.roles?.join(", ") ?? nextUser.role}.`,
          createdAt: now,
        },
        ...prev.loginHistory,
      ],
      auditEvents: [
        makeAuditEvent(
          nextUser,
          "Switched Active Role Persona",
          "auth",
          nextUser.fullName,
          `Active session switched to ${nextUser.roles?.join(" + ") ?? nextUser.role} (${nextUser.organization}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return { ok: true };
  };

  const logout = () => {
    if (getSupabaseEnvConfig().isConfigured) {
      try {
        void createSupabaseBrowserClient().auth.signOut();
      } catch {
        // Ignore signOut errors if client is unavailable
      }
    }
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
    }));
  };

  const updateProfile = (input: ProfileUpdateInput) => {
    setState((prev) => {
      const nextUser: SessionUser = {
        ...prev.user,
        fullName: input.fullName,
        phone: input.phone,
        designation: input.designation,
      };
      return {
        ...prev,
        user: nextUser,
        managedUsers: prev.managedUsers.map((u) =>
          u.id === nextUser.id
            ? {
                ...u,
                fullName: input.fullName,
                phone: input.phone,
                designation: input.designation,
              }
            : u,
        ),
        auditEvents: [
          makeAuditEvent(
            nextUser,
            "Updated Profile",
            "profile",
            nextUser.fullName,
            "Updated user profile information.",
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const registerInstitution = (input: CreateInstitutionInput): Institution => {
    assertTenantPermission({
      actor: state.user,
      module: "platform_colleges",
      action: "create",
    });
    const created = createInstitutionRecord(input, state.institutions);
    setState((prev) => ({
      ...prev,
      institutions: [created, ...prev.institutions],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Registered College",
          "institution",
          created.name,
          `Registered ${created.code} (${created.city}, ${created.province}) with status "${created.status}".`,
        ),
        ...prev.auditEvents,
      ],
      notifications: [
        {
          id: `notif-${Date.now()}`,
          title: `New College Added: ${created.code}`,
          message: `${created.name} was registered with status ${created.status}.`,
          category: "approval",
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));
    return created;
  };

  const changeInstitutionStatus = (id: string, nextStatus: InstitutionStatus) => {
    assertTenantPermission({
      actor: state.user,
      module: "platform_colleges",
      action: "approve",
    });
    setState((prev) => {
      const target = prev.institutions.find((inst) => inst.id === id);
      if (!target) return prev;
      return {
        ...prev,
        institutions: prev.institutions.map((inst) =>
          inst.id === id ? transitionInstitutionStatus(inst, nextStatus) : inst,
        ),
        auditEvents: [
          makeAuditEvent(
            prev.user,
            `Changed Status to ${nextStatus}`,
            "institution",
            target.name,
            `College ${target.code} transitioned from "${target.status}" to "${nextStatus}".`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const saveInstitutionSettings = (
    id: string,
    input: UpdateInstitutionSettingsInput,
  ) => {
    assertTenantPermission({
      actor: state.user,
      module: "college_settings",
      action: "update",
      targetInstitutionId: id,
    });
    setState((prev) => {
      const target = prev.institutions.find((inst) => inst.id === id);
      if (!target) return prev;
      return {
        ...prev,
        institutions: prev.institutions.map((inst) =>
          inst.id === id ? updateInstitutionPolicy(inst, input) : inst,
        ),
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Updated College Settings",
            "institution",
            target.name,
            `Updated contact/academic policy (${input.scaleName}, attendance ${input.minAttendancePercentage}%).`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const registerUser = (input: CreateUserInput): ManagedUser => {
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createManagedUserRecord(
      input,
      state.managedUsers,
      state.institutions,
    );
    setState((prev) => ({
      ...prev,
      managedUsers: [created, ...prev.managedUsers],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created User Account",
          "auth",
          created.email,
          `Assigned roles [${created.roles.join(", ")}] for ${created.institutionName}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const toggleUserActive = (userId: string) => {
    const target = state.managedUsers.find((u) => u.id === userId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.map((u) =>
        u.id === userId ? { ...u, isActive: !u.isActive } : u,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          target.isActive ? "Deactivated User" : "Activated User",
          "auth",
          target.email,
          `${target.fullName} account ${target.isActive ? "deactivated" : "re-activated"}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const updateUserRoles = (userId: string, roles: UserRole[]) => {
    if (roles.length === 0) return;
    const target = state.managedUsers.find((u) => u.id === userId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "users_roles",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => {
      const nextUsers = prev.managedUsers.map((u) =>
        u.id === userId ? { ...u, roles } : u,
      );
      const updatedSession =
        prev.user.id === userId
          ? { ...prev.user, role: roles[0], roles }
          : prev.user;
      return {
        ...prev,
        user: updatedSession,
        managedUsers: nextUsers,
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Updated User Roles",
            "auth",
            target.email,
            `Updated roles for ${target.fullName} to [${roles.join(", ")}].`,
          ),
          ...prev.auditEvents,
        ],
      };
    });
  };

  const recordAccessDenied = (pathname: string, missingModule: string) => {
    setState((prev) => ({
      ...prev,
      loginHistory: [
        {
          id: `lh-${Date.now()}`,
          userId: prev.user.id,
          userName: prev.user.fullName,
          email: prev.user.email,
          role: prev.user.role,
          institutionId: prev.user.institutionId,
          outcome: "denied_permission",
          details: `RBAC guard blocked route ${pathname} (missing "${missingModule}").`,
          createdAt: new Date().toISOString(),
        },
        ...prev.loginHistory,
      ],
    }));
  };

  const savePlatformSettings = (nextSettings: PlatformSettings) => {
    assertTenantPermission({
      actor: state.user,
      module: "system_settings",
      action: "update",
    });
    setState((prev) => ({
      ...prev,
      platformSettings: nextSettings,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated System Settings",
          "settings",
          nextSettings.platformName,
          "Updated central Quick Campus configuration and default academic thresholds.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const updateInstitutionLogo = (id: string, logoUrl: string) => {
    assertTenantPermission({
      actor: state.user,
      module: "college_settings",
      action: "update",
      targetInstitutionId: id,
    });
    const target = state.institutions.find((i) => i.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      institutions: prev.institutions.map((i) =>
        i.id === id ? { ...i, logoUrl, updatedAt: new Date().toISOString() } : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated College Logo",
          "institution",
          target.name,
          "Uploaded new institutional branding logo.",
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addDepartment = (input: CreateDepartmentInput): Department => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createDepartmentRecord(input, state.departments);
    setState((prev) => ({
      ...prev,
      departments: [created, ...prev.departments],
      institutions: prev.institutions.map((i) =>
        i.id === input.institutionId
          ? { ...i, departmentsCount: i.departmentsCount + 1 }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Department",
          "institution",
          `${created.code} — ${created.name}`,
          `Added department under ${created.facultyGroup}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const toggleDepartmentActive = (id: string) => {
    const target = state.departments.find((d) => d.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) =>
        d.id === id ? { ...d, isActive: !d.isActive } : d,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          target.isActive ? "Deactivated Department" : "Activated Department",
          "institution",
          target.name,
          `Department ${target.code} marked ${target.isActive ? "inactive" : "active"}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addProgram = (input: CreateProgramInput): DegreeProgram => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createProgramRecord(input, state.programs, state.departments);
    setState((prev) => ({
      ...prev,
      programs: [created, ...prev.programs],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Degree Program",
          "institution",
          `${created.code} — ${created.name}`,
          `${created.degreeLevel} (${created.totalSemesters} semesters, ${created.minCreditHours} credit hrs).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const addAcademicSession = (
    input: CreateAcademicSessionInput,
  ): AcademicSession => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createAcademicSessionRecord(input, state.academicSessions);
    setState((prev) => ({
      ...prev,
      academicSessions: [
        created,
        ...prev.academicSessions.map((s) =>
          created.isCurrent && s.institutionId === created.institutionId
            ? { ...s, isCurrent: false }
            : s,
        ),
      ],
      institutions: created.isCurrent
        ? prev.institutions.map((i) =>
            i.id === created.institutionId
              ? { ...i, activeSession: created.title }
              : i,
          )
        : prev.institutions,
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Academic Session",
          "institution",
          created.title,
          `Session ${created.code} (${created.startDate} to ${created.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const setCurrentAcademicSession = (id: string) => {
    const target = state.academicSessions.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      academicSessions: prev.academicSessions.map((s) =>
        s.institutionId === target.institutionId
          ? { ...s, isCurrent: s.id === id }
          : s,
      ),
      institutions: prev.institutions.map((i) =>
        i.id === target.institutionId
          ? { ...i, activeSession: target.title }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Set Active Academic Session",
          "institution",
          target.title,
          `Switched active session to ${target.code}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addSemester = (input: CreateSemesterInput): Semester => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createSemesterRecord(input, state.academicSessions);
    setState((prev) => ({
      ...prev,
      semesters: [created, ...prev.semesters],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Semester",
          "institution",
          created.title,
          `Semester #${created.semesterNumber} (${created.startDate} to ${created.endDate}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const transitionSemesterStatus = (id: string, nextStatus: SemesterStatus) => {
    const target = state.semesters.find((s) => s.id === id);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((s) =>
        s.id === id ? transitionSemesterStatusRecord(s, nextStatus) : s,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Semester Status",
          "institution",
          target.title,
          `Transitioned semester from ${target.status} to ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addSection = (input: CreateSectionInput): ClassSection => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createSectionRecord(
      input,
      state.sections,
      state.programs,
      state.academicSessions,
    );
    setState((prev) => ({
      ...prev,
      sections: [created, ...prev.sections],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Class Section",
          "institution",
          `${created.name} (${created.shift})`,
          `Added section with capacity ${created.capacity}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const submitAdmissionApplication = (
    input: AdmissionApplicationInput,
  ): AdmissionApplication => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createAdmissionApplicationRecord(
      input,
      state.admissionApplications,
      state.institutions,
    );
    setState((prev) => ({
      ...prev,
      admissionApplications: [created, ...prev.admissionApplications],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Submitted Admission Application",
          "institution",
          created.applicationNo,
          `${created.fullName} (${created.source}) applied.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const reviewAdmissionApplication = (
    id: string,
    decision: "approved" | "rejected",
  ): StudentRecord | null => {
    const app = state.admissionApplications.find((a) => a.id === id);
    if (!app) return null;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "approve",
      targetInstitutionId: app.institutionId,
    });

    if (decision === "rejected") {
      setState((prev) => ({
        ...prev,
        admissionApplications: prev.admissionApplications.map((a) =>
          a.id === id ? { ...a, status: "rejected" } : a,
        ),
        auditEvents: [
          makeAuditEvent(
            prev.user,
            "Rejected Admission Application",
            "institution",
            app.applicationNo,
            `Application for ${app.fullName} rejected.`,
          ),
          ...prev.auditEvents,
        ],
      }));
      return null;
    }

    const program = state.programs.find((p) => p.id === app.programId);
    const createdStudent = createStudentRecord({
      input: {
        institutionId: app.institutionId,
        fullName: app.fullName,
        fatherName: app.fatherName,
        cnicOrBForm: app.cnicOrBForm,
        dateOfBirth: "2006-01-01",
        gender: app.gender,
        email: app.email,
        phone: app.phone,
        guardianPhone: app.phone,
        domicileDistrict: app.domicileDistrict,
        address: app.address,
        departmentId: program?.departmentId ?? "",
        programId: app.programId,
        academicSessionId: app.academicSessionId,
        currentSemesterNumber: 1,
        sectionId: null,
        isTransferStudent: app.isTransferApplicant,
        previousInstitution: app.previousInstitution,
      },
      existingStudents: state.students,
      institutions: state.institutions,
      programs: state.programs,
      sessions: state.academicSessions,
      admissionSource: app.source,
    });

    const historyEntry: StudentStatusHistoryEntry = {
      id: `ssh-${Date.now()}`,
      institutionId: createdStudent.institutionId,
      studentId: createdStudent.id,
      previousStatus: null,
      newStatus: "active",
      reason: `Admitted via application ${app.applicationNo}`,
      changedByName: state.user.fullName,
      changedAt: createdStudent.enrolledAt,
    };

    setState((prev) => ({
      ...prev,
      admissionApplications: prev.admissionApplications.map((a) =>
        a.id === id ? { ...a, status: "approved" } : a,
      ),
      students: [createdStudent, ...prev.students],
      studentStatusHistory: [historyEntry, ...prev.studentStatusHistory],
      institutions: prev.institutions.map((i) =>
        i.id === createdStudent.institutionId
          ? { ...i, studentsCount: i.studentsCount + 1 }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Approved Admission & Enrolled Student",
          "institution",
          createdStudent.registrationNumber,
          `${createdStudent.fullName} enrolled (${createdStudent.rollNumber}).`,
        ),
        ...prev.auditEvents,
      ],
    }));

    return createdStudent;
  };

  const registerStudent = (input: RegisterStudentInput): StudentRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createStudentRecord({
      input,
      existingStudents: state.students,
      institutions: state.institutions,
      programs: state.programs,
      sessions: state.academicSessions,
      admissionSource: "manual",
    });
    const historyEntry: StudentStatusHistoryEntry = {
      id: `ssh-${Date.now()}`,
      institutionId: created.institutionId,
      studentId: created.id,
      previousStatus: null,
      newStatus: "active",
      reason: created.isTransferStudent
        ? `Transfer student registered from ${created.previousInstitution ?? "previous college"}`
        : "Direct manual student registration",
      changedByName: state.user.fullName,
      changedAt: created.enrolledAt,
    };
    setState((prev) => ({
      ...prev,
      students: [created, ...prev.students],
      studentStatusHistory: [historyEntry, ...prev.studentStatusHistory],
      institutions: prev.institutions.map((i) =>
        i.id === created.institutionId
          ? { ...i, studentsCount: i.studentsCount + 1 }
          : i,
      ),
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Registered Student",
          "institution",
          created.registrationNumber,
          `${created.fullName} (${created.rollNumber}) registered.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const changeStudentStatus = (
    studentId: string,
    nextStatus: StudentStatus,
    reason: string,
  ) => {
    const target = state.students.find((s) => s.id === studentId);
    if (!target) return;
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: target.institutionId,
    });
    const { updatedStudent, historyEntry } = transitionStudentStatusRecord({
      student: target,
      nextStatus,
      reason,
      actorName: state.user.fullName,
    });
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? updatedStudent : s,
      ),
      studentStatusHistory: [historyEntry, ...prev.studentStatusHistory],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Updated Student Status",
          "institution",
          target.registrationNumber,
          `${target.fullName}: ${target.status} -> ${nextStatus}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
  };

  const addPreviousAcademicRecord = (
    input: PreviousAcademicInput,
  ): PreviousAcademicRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const created = createPreviousAcademicRecord(input);
    setState((prev) => ({
      ...prev,
      previousAcademicRecords: [created, ...prev.previousAcademicRecords],
    }));
    return created;
  };

  const addTransferCredit = (
    input: TransferCreditInput,
  ): TransferCreditRecord => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const created = createTransferCreditRecord(input, state.user.fullName);
    setState((prev) => ({
      ...prev,
      transferCredits: [created, ...prev.transferCredits],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Added Transfer Credit",
          "institution",
          created.courseCode,
          `${created.courseTitle} (${created.creditHours} Cr.Hrs, ${created.gradeEarned}).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const addStudentDocument = (doc: {
    institutionId: string;
    studentId: string;
    documentType: StudentDocument["documentType"];
    title: string;
    fileName: string;
  }) => {
    assertTenantPermission({
      actor: state.user,
      module: "admissions_students",
      action: "update",
      targetInstitutionId: doc.institutionId,
    });
    const entry: StudentDocument = {
      id: `sdoc-${Date.now()}`,
      ...doc,
      verified: true,
      uploadedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      studentDocuments: [entry, ...prev.studentDocuments],
    }));
  };

  const addCourse = (input: CreateCourseInput): Course => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createCourseRecord(input, state.courses, state.departments);
    setState((prev) => ({
      ...prev,
      courses: [created, ...prev.courses],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Created Course",
          "institution",
          `${created.courseCode} — ${created.title}`,
          `${created.creditHours} Cr.Hrs (${created.theoryCredits} Theory + ${created.labCredits} Lab).`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const addStudySchemeEntry = (
    input: CreateStudySchemeInput,
  ): StudySchemeEntry => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createStudySchemeEntryRecord(
      input,
      state.studySchemes,
      state.programs,
      state.academicSessions,
      state.courses,
    );
    setState((prev) => ({
      ...prev,
      studySchemes: [created, ...prev.studySchemes],
    }));
    return created;
  };

  const addCourseOffering = (
    input: CreateCourseOfferingInput,
  ): CourseOffering => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createCourseOfferingRecord(
      input,
      state.courseOfferings,
      state.courses,
      state.semesters,
    );
    setState((prev) => ({
      ...prev,
      courseOfferings: [created, ...prev.courseOfferings],
    }));
    return created;
  };

  const allocateTeacherToOffering = (
    input: CreateAllocationInput,
  ): CourseAllocation => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "update",
      targetInstitutionId: input.institutionId,
    });
    const created = createAllocationRecord(
      input,
      state.courseAllocations,
      state.courseOfferings,
      state.managedUsers,
    );
    setState((prev) => ({
      ...prev,
      courseAllocations: [created, ...prev.courseAllocations],
      auditEvents: [
        makeAuditEvent(
          prev.user,
          "Allocated Teacher to Course",
          "institution",
          created.courseOfferingId,
          `Assigned teacher ${created.teacherUserId}.`,
        ),
        ...prev.auditEvents,
      ],
    }));
    return created;
  };

  const addTimetableSlot = (
    input: CreateTimetableSlotInput,
  ): TimetableSlot => {
    assertTenantPermission({
      actor: state.user,
      module: "academics",
      action: "create",
      targetInstitutionId: input.institutionId,
    });
    const created = createTimetableSlotRecord(
      input,
      state.timetableSlots,
      state.courseOfferings,
    );
    setState((prev) => ({
      ...prev,
      timetableSlots: [created, ...prev.timetableSlots],
    }));
    return created;
  };

  const resetDemoState = () => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <ErpContext.Provider
      value={{
        ...state,
        hydrated,
        login,
        switchDemoUser,
        logout,
        updateProfile,
        registerInstitution,
        changeInstitutionStatus,
        saveInstitutionSettings,
        updateInstitutionLogo,
        addDepartment,
        toggleDepartmentActive,
        addProgram,
        addAcademicSession,
        setCurrentAcademicSession,
        addSemester,
        transitionSemesterStatus,
        addSection,
        submitAdmissionApplication,
        reviewAdmissionApplication,
        registerStudent,
        changeStudentStatus,
        addPreviousAcademicRecord,
        addTransferCredit,
        addStudentDocument,
        addCourse,
        addStudySchemeEntry,
        addCourseOffering,
        allocateTeacherToOffering,
        addTimetableSlot,
        registerUser,
        toggleUserActive,
        updateUserRoles,
        recordAccessDenied,
        savePlatformSettings,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoState,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) {
    throw new Error("useErp must be used inside <ErpProvider>");
  }
  return ctx;
}
