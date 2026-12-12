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
