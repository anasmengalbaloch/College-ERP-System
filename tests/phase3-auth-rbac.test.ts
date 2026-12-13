import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MOCK_INSTITUTIONS } from "@/features/institutions/mock-data";
import { MOCK_MANAGED_USERS } from "@/features/users/mock-data";
import { createUserSchema } from "@/features/users/schemas";
import {
  createManagedUserRecord,
  filterManagedUsers,
} from "@/features/users/service";
import {
  assertTenantPermission,
  AuthorizationError,
  canAccessRoute,
  getEffectiveRoles,
  hasModulePermission,
  ROLE_PERMISSION_MATRIX,
} from "@/lib/permissions/rbac";
import { passwordChangeSchema } from "@/features/auth/schemas";
import { passwordResetRequestSchema } from "@/features/users/schemas";
import { buildSessionUserFromProfile } from "@/lib/auth/session-mapper";
import {
  getSupabaseEnvConfig,
  isPublicAuthPath,
} from "@/lib/supabase/config";

describe("Phase 3 — Authentication, 10-Role RBAC & Tenant Guards", () => {
  it("computes multi-role union permissions for dual-role users (HOD + Teacher)", () => {
    const hodTeacher = MOCK_MANAGED_USERS.find(
      (u) => u.id === "usr-qgc-hod-teacher",
    );
    assert.ok(hodTeacher);

    const effective = getEffectiveRoles({
      role: hodTeacher.roles[0],
      roles: hodTeacher.roles,
    });
    assert.deepEqual(effective, ["hod", "teacher"]);

    // From HOD role: can approve examinations & create/update academics
    assert.equal(
      hasModulePermission(effective, "examinations", "approve"),
      true,
    );
    assert.equal(hasModulePermission(effective, "academics", "create"), true);
    // From Teacher role: can create attendance
    assert.equal(hasModulePermission(effective, "attendance", "create"), true);
    // Neither role grants finance or platform_colleges
    assert.equal(hasModulePermission(effective, "finance", "read"), false);
    assert.equal(
      hasModulePermission(effective, "platform_colleges", "read"),
      false,
    );
  });

  it("allows platform admins to manage college structure, academics, exams, results, and admissions", () => {
    const platformAdmin = {
      id: "usr-platform-admin",
      fullName: "Platform Admin",
      email: "platform@example.com",
      phone: "",
      designation: "Platform Admin",
      role: "platform_super_admin" as const,
      roles: ["platform_super_admin" as const],
      organization: "Quick Campus",
      institutionId: null,
    };

    for (const action of ["create", "read", "update", "delete"] as const) {
      assert.equal(
        hasModulePermission(platformAdmin, "college_structure", action),
        true,
      );
    }
    for (const action of ["create", "read", "update", "delete"] as const) {
      assert.equal(hasModulePermission(platformAdmin, "academics", action), true);
    }
    for (const moduleKey of [
      "admissions_students",
      "examinations",
      "results_transcripts",
    ] as const) {
      for (const action of [
        "create",
        "read",
        "update",
        "delete",
        "approve",
      ] as const) {
        assert.equal(
          hasModulePermission(platformAdmin, moduleKey, action),
          true,
        );
      }
      for (const action of ["create", "delete"] as const) {
        assert.doesNotThrow(() =>
          assertTenantPermission({
            actor: platformAdmin,
            module: moduleKey,
            action,
            targetInstitutionId: "inst-qgc-01",
          }),
        );
      }
    }
    for (const action of ["create", "read", "update", "delete"] as const) {
      assert.equal(
        hasModulePermission(platformAdmin, "library", action),
        true,
      );
    }
    assert.doesNotThrow(() =>
      assertTenantPermission({
        actor: platformAdmin,
        module: "college_structure",
        action: "create",
        targetInstitutionId: "inst-qgc-01",
      }),
    );
    assert.doesNotThrow(() =>
      assertTenantPermission({
        actor: platformAdmin,
        module: "academics",
        action: "create",
        targetInstitutionId: "inst-qgc-01",
      }),
    );
    assert.doesNotThrow(() =>
      assertTenantPermission({
        actor: platformAdmin,
        module: "college_structure",
        action: "update",
        targetInstitutionId: "inst-qgc-01",
      }),
    );
    assert.doesNotThrow(() =>
      assertTenantPermission({
        actor: platformAdmin,
        module: "college_structure",
        action: "delete",
        targetInstitutionId: "inst-qgc-01",
      }),
    );
  });

  it("limits librarians to college library records and blocks edits to HR and student records", () => {
    const librarian = {
      role: "librarian" as const,
      roles: ["librarian" as const],
    };
    for (const action of ["create", "read", "update", "delete"] as const) {
      assert.equal(hasModulePermission(librarian, "library", action), true);
    }
    assert.equal(
      hasModulePermission(librarian, "admissions_students", "update"),
      false,
    );
    assert.equal(hasModulePermission(librarian, "hr_payroll", "update"), false);
  });

  it("enforces route-level RBAC guards per role", () => {
    assert.equal(
      canAccessRoute({ role: "platform_super_admin" }, "/colleges").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "platform_super_admin" }, "/settings").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "college_admin" }, "/users").allowed,
      true,
    );
    assert.equal(
      canAccessRoute({ role: "college_admin" }, "/settings").allowed,
      false,
    );
    assert.equal(canAccessRoute({ role: "student" }, "/users").allowed, false);
    assert.equal(
      canAccessRoute({ role: "student" }, "/colleges").allowed,
      false,
    );
    assert.equal(
      canAccessRoute({ role: "student" }, "/dashboard").allowed,
      true,
    );
  });

  it("allows college admins and admission officers to manage student records", () => {
    const collegeAdmin = {
      id: "usr-college-admin",
      fullName: "College Admin",
      email: "admin@example.com",
      phone: "",
      designation: "College Admin",
      role: "college_admin" as const,
      roles: ["college_admin" as const],
      organization: "Quick Campus",
      institutionId: "inst-qgc-01",
    };
    for (const moduleKey of [
      "admissions_students",
      "examinations",
      "results_transcripts",
    ] as const) {
      for (const action of [
        "create",
        "read",
        "update",
        "delete",
        "approve",
      ] as const) {
        assert.equal(
          hasModulePermission(collegeAdmin, moduleKey, action),
          true,
        );
      }
    }

    assert.equal(
      hasModulePermission(
        { role: "exam_controller" },
        "results_transcripts",
        "delete",
      ),
      true,
    );
    for (const action of [
      "create",
      "read",
      "update",
      "delete",
      "approve",
    ] as const) {
      assert.equal(
        hasModulePermission(["admission_officer"], "admissions_students", action),
        true,
      );
    }
  });

  it("blocks unauthenticated, unauthorized, and cross-tenant mutations via assertTenantPermission", () => {
    assert.throws(
      () =>
        assertTenantPermission({
          actor: null,
          module: "users_roles",
          action: "read",
        }),
      (err: unknown) =>
        err instanceof AuthorizationError && err.statusCode === 401,
    );

    const collegeAAdmin = {
      id: "usr-qgc-admin",
      fullName: "Tariq Mahmood",
      email: "admin@quettahorizon.edu.pk",
      phone: "+92 81 2841920",
      designation: "College Admin",
      role: "college_admin" as const,
      roles: ["college_admin" as const],
      organization: "Quetta Horizon Degree College",
      institutionId: "inst-qgc-01",
    };

    // Allowed inside own college
    assert.doesNotThrow(() =>
      assertTenantPermission({
        actor: collegeAAdmin,
        module: "users_roles",
        action: "create",
        targetInstitutionId: "inst-qgc-01",
      }),
    );

    // Cross-tenant denied (College A admin targeting College B)
    assert.throws(
      () =>
        assertTenantPermission({
          actor: collegeAAdmin,
          module: "users_roles",
          action: "create",
          targetInstitutionId: "inst-imc-02",
        }),
      (err: unknown) =>
        err instanceof AuthorizationError && err.statusCode === 403,
    );

    // Role permission denied (College Admin cannot create platform colleges)
    assert.throws(
      () =>
        assertTenantPermission({
          actor: collegeAAdmin,
          module: "platform_colleges",
          action: "create",
        }),
      (err: unknown) =>
        err instanceof AuthorizationError && err.statusCode === 403,
    );
  });

  it("validates user creation schema and creates tenant-scoped accounts", () => {
    const invalid = createUserSchema.safeParse({
      fullName: "Ali Khan",
      email: "ali@college.edu.pk",
      phone: "+92 300 1112233",
      designation: "Lecturer",
      roles: ["teacher"],
      institutionId: null, // invalid for non-super-admin
    });
    assert.equal(invalid.success, false);

    const valid = createUserSchema.safeParse({
      fullName: "Dr. Nadia Baloch",
      email: "nadia@quettahorizon.edu.pk",
      phone: "+92 300 1112233",
      designation: "Assistant Professor",
      roles: ["hod", "teacher"],
      institutionId: "inst-qgc-01",
      departmentScope: "Computer Science",
    });
    assert.equal(valid.success, true);
    if (!valid.success) return;

    const created = createManagedUserRecord(
      valid.data,
      MOCK_MANAGED_USERS,
      MOCK_INSTITUTIONS,
    );
    assert.equal(created.institutionId, "inst-qgc-01");
    assert.equal(created.institutionName, "Quetta Horizon Degree College");
    assert.deepEqual(created.roles, ["hod", "teacher"]);

    const qgcOnly = filterManagedUsers([created, ...MOCK_MANAGED_USERS], {
      institutionId: "inst-qgc-01",
    });
    assert.ok(qgcOnly.every((u) => u.institutionId === "inst-qgc-01"));
  });

  it("reports Supabase SSR config safely as unconfigured when env placeholders are used", () => {
    const cfg = getSupabaseEnvConfig();
    assert.equal(cfg.isConfigured, false);
  });

  it("uses mock mode by default and requires an explicit live-mode opt-in", () => {
    const credentials = {
      url: "https://college-erp.supabase.co",
      anonKey: "publishable-test-key",
    };

    assert.equal(
      getSupabaseEnvConfig({ ...credentials, dataMode: "mock" }).isConfigured,
      false,
    );
    assert.equal(getSupabaseEnvConfig(credentials).isConfigured, false);
    assert.equal(
      getSupabaseEnvConfig({ ...credentials, dataMode: "live" }).isConfigured,
      true,
    );
    assert.equal(
      getSupabaseEnvConfig({
        url: "https://YOUR_PROJECT_REF.supabase.co",
        anonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY",
        dataMode: "live",
      }).isConfigured,
      false,
    );
  });

  it("identifies public auth routes vs protected ERP routes in proxy-session", () => {
    assert.equal(isPublicAuthPath("/login"), true);
    assert.equal(isPublicAuthPath("/forgot-password"), true);
    assert.equal(isPublicAuthPath("/reset-password"), true);
    assert.equal(isPublicAuthPath("/auth/callback"), true);
    assert.equal(isPublicAuthPath("/dashboard"), false);
    assert.equal(isPublicAuthPath("/users"), false);
    assert.equal(isPublicAuthPath("/colleges"), false);
    assert.equal(isPublicAuthPath("/settings"), false);
  });

  it("maps active Supabase profiles and multi-role rows into SessionUser while blocking inactive profiles", () => {
    const inactive = buildSessionUserFromProfile(
      {
        id: "u-inactive",
        full_name: "Inactive User",
        email: "inactive@college.edu.pk",
        phone: null,
        designation: null,
        default_institution_id: 1,
        is_platform_super_admin: false,
        is_active: false,
      },
      [{ role_key: "teacher", institution_id: 1, is_active: true }],
    );
    assert.equal(inactive, null);

    const activeDualRole = buildSessionUserFromProfile(
      {
        id: "u-hod",
        full_name: "Dr. Tariq",
        email: "tariq@college.edu.pk",
        phone: "+92 300 0000000",
        designation: "HOD CS",
        default_institution_id: 2,
        is_platform_super_admin: false,
        is_active: true,
      },
      [
        { role_key: "hod", institution_id: 2, is_active: true },
        { role_key: "teacher", institution_id: 2, is_active: true },
        { role_key: "accountant", institution_id: 2, is_active: false },
      ],
    );
    assert.ok(activeDualRole);
    assert.deepEqual(activeDualRole.roles, ["hod", "teacher"]);
    assert.equal(activeDualRole.institutionId, "2");
  });

  it("validates password change and reset schemas and 10-role RBAC invariants", () => {
    const mismatch = passwordChangeSchema.safeParse({
      currentPassword: "oldPassword1",
      newPassword: "newPassword123",
      confirmPassword: "differentPassword",
    });
    assert.equal(mismatch.success, false);

    const validReset = passwordResetRequestSchema.safeParse({
      email: "principal@quettahorizon.edu.pk",
    });
    assert.equal(validReset.success, true);

    assert.equal(Object.keys(ROLE_PERMISSION_MATRIX).length, 10);
    const studentGrants = Object.values(ROLE_PERMISSION_MATRIX.student);
    assert.ok(
      studentGrants.every(
        (grant) =>
          grant &&
          grant.scope === "own" &&
          grant.actions.every((action) => action === "read"),
      ),
    );
  });
});
