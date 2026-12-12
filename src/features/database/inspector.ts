import type { UserRole } from "@/types/erp";

export type SchemaDomain =
  | "Platform & Tenants"
  | "Identity & RBAC"
  | "Academics & Faculty"
  | "Admissions & Students"
  | "Examinations & Results"
  | "Finance & Fees"
  | "Attendance, HR & Library"
  | "Notifications & Audit";

export interface MigrationFileSummary {
  filename: string;
  title: string;
  sql: string;
  lineCount: number;
  tableCount: number;
  policyCount: number;
  indexCount: number;
}

export interface TableSchemaInfo {
  name: string;
  domain: SchemaDomain;
  migrationFile: string;
  isTenantScoped: boolean;
  rlsEnabled: boolean;
  columnCount: number;
  policyNames: string[];
  indexNames: string[];
  createSql: string;
}

export interface RlsSimulationCheck {
  table: string;
  domain: SchemaDomain;
  selectAllowed: boolean;
  insertAllowed: boolean;
  updateAllowed: boolean;
  deleteAllowed: boolean;
  reason: string;
}

const DOMAIN_MAP: Record<string, SchemaDomain> = {
  platform_settings: "Platform & Tenants",
  subscription_plans: "Platform & Tenants",
  institutions: "Platform & Tenants",
  institution_subscriptions: "Platform & Tenants",
  institution_settings: "Platform & Tenants",
  profiles: "Identity & RBAC",
  roles: "Identity & RBAC",
  permissions: "Identity & RBAC",
  role_permissions: "Identity & RBAC",
  user_roles: "Identity & RBAC",
  departments: "Academics & Faculty",
  employees: "Attendance, HR & Library",
  teachers: "Academics & Faculty",
  programs: "Academics & Faculty",
  academic_sessions: "Academics & Faculty",
  semesters: "Academics & Faculty",
  sections: "Academics & Faculty",
  courses: "Academics & Faculty",
  study_schemes: "Academics & Faculty",
  course_offerings: "Academics & Faculty",
  course_allocations: "Academics & Faculty",
  timetables: "Academics & Faculty",
  admission_applications: "Admissions & Students",
  students: "Admissions & Students",
  student_enrollments: "Admissions & Students",
  student_status_history: "Admissions & Students",
  previous_academic_records: "Admissions & Students",
  transfer_records: "Admissions & Students",
  transferred_course_credits: "Admissions & Students",
  student_documents: "Admissions & Students",
  grading_policies: "Examinations & Results",
  grading_scale_rules: "Examinations & Results",
  examinations: "Examinations & Results",
  assessments: "Examinations & Results",
  marks: "Examinations & Results",
  results: "Examinations & Results",
  result_correction_history: "Examinations & Results",
  fee_structures: "Finance & Fees",
  fee_concessions: "Finance & Fees",
  fee_vouchers: "Finance & Fees",
  fee_payments: "Finance & Fees",
  attendance: "Attendance, HR & Library",
  leave_records: "Attendance, HR & Library",
  salary_records: "Attendance, HR & Library",
  books: "Attendance, HR & Library",
  book_issues: "Attendance, HR & Library",
  notifications: "Notifications & Audit",
  audit_logs: "Notifications & Audit",
};

export function parseMigrationMetadata(
  files: Array<{ filename: string; title: string; sql: string }>,
): {
  migrations: MigrationFileSummary[];
  tables: TableSchemaInfo[];
} {
  const combinedSql = files.map((f) => f.sql).join("\n");

  const rlsEnabledSet = new Set(
    [
      ...combinedSql.matchAll(
        /ALTER TABLE public\.([a-z0-9_]+)\s+ENABLE ROW LEVEL SECURITY;/g,
      ),
    ].map((m) => m[1]),
  );

  const policyByTable = new Map<string, string[]>();
  for (const match of combinedSql.matchAll(
    /CREATE POLICY\s+([a-z0-9_]+)\s+ON\s+public\.([a-z0-9_]+)/g,
  )) {
    const [, policyName, tableName] = match;
    const list = policyByTable.get(tableName) ?? [];
    list.push(policyName);
    policyByTable.set(tableName, list);
  }

  const indexByTable = new Map<string, string[]>();
  for (const match of combinedSql.matchAll(
    /CREATE\s+(?:UNIQUE\s+)?INDEX\s+([a-z0-9_]+)\s+ON\s+public\.([a-z0-9_]+)/g,
  )) {
    const [, indexName, tableName] = match;
    const list = indexByTable.get(tableName) ?? [];
    list.push(indexName);
    indexByTable.set(tableName, list);
  }

  const migrations: MigrationFileSummary[] = [];
  const tables: TableSchemaInfo[] = [];

  for (const file of files) {
    const tableBlocks = [
      ...file.sql.matchAll(
        /CREATE TABLE public\.([a-z0-9_]+)\s*\(([\s\S]*?)\n\);/g,
      ),
    ];

    for (const [fullMatch, tableName, body] of tableBlocks) {
      const columnLines = body
        .split("\n")
        .map((line) => line.trim())
        .filter(
          (line) =>
            line.length > 0 &&
            !line.startsWith("--") &&
            !line.startsWith("UNIQUE") &&
            !line.startsWith("CHECK") &&
            !line.startsWith("PRIMARY KEY") &&
            !line.startsWith("CONSTRAINT") &&
            !line.startsWith("FOREIGN KEY") &&
            !line.startsWith("OR ") &&
            !line.startsWith(")"),
        );

      tables.push({
        name: tableName,
        domain: DOMAIN_MAP[tableName] ?? "Platform & Tenants",
        migrationFile: file.filename,
        isTenantScoped: /\binstitution_id\s+bigint\b/.test(body),
        rlsEnabled: rlsEnabledSet.has(tableName),
        columnCount: columnLines.length,
        policyNames: policyByTable.get(tableName) ?? [],
        indexNames: indexByTable.get(tableName) ?? [],
        createSql: fullMatch,
      });
    }

    const policiesInFile = [
      ...file.sql.matchAll(/CREATE POLICY\s+/g),
    ].length;
    const indexesInFile = [
      ...file.sql.matchAll(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+/g),
    ].length;

    migrations.push({
      filename: file.filename,
      title: file.title,
      sql: file.sql,
      lineCount: file.sql.split("\n").length,
      tableCount: tableBlocks.length,
      policyCount: policiesInFile,
      indexCount: indexesInFile,
    });
  }

  return { migrations, tables };
}

/**
 * Simulates the PostgreSQL RLS policy matrix defined in migrations 0001–0003
 * so reviewers can test cross-tenant isolation and role scoping interactively.
 */
export function simulateRlsMatrix(params: {
  actorRole: UserRole;
  actorInstitutionId: string;
  targetInstitutionId: string;
}): RlsSimulationCheck[] {
  const { actorRole, actorInstitutionId, targetInstitutionId } = params;
  const sameCollege = actorInstitutionId === targetInstitutionId;
  const isSuperAdmin = actorRole === "platform_super_admin";

  if (!isSuperAdmin && !sameCollege) {
    return [
      {
        table: "institutions",
        domain: "Platform & Tenants",
        selectAllowed: false,
        insertAllowed: false,
        updateAllowed: false,
        deleteAllowed: false,
        reason: "Denied: target institution_id is not in private.current_user_institution_ids().",
      },
      {
        table: "students",
        domain: "Admissions & Students",
        selectAllowed: false,
        insertAllowed: false,
        updateAllowed: false,
        deleteAllowed: false,
        reason: "Cross-tenant isolation: College A user cannot access College B students.",
      },
      {
        table: "marks",
        domain: "Examinations & Results",
        selectAllowed: false,
        insertAllowed: false,
        updateAllowed: false,
        deleteAllowed: false,
        reason: "Cross-tenant isolation: marks locked to matching institution_id.",
      },
      {
        table: "results",
        domain: "Examinations & Results",
        selectAllowed: false,
        insertAllowed: false,
        updateAllowed: false,
        deleteAllowed: false,
        reason: "Cross-tenant isolation: published results isolated per college.",
      },
      {
        table: "fee_vouchers",
        domain: "Finance & Fees",
        selectAllowed: false,
        insertAllowed: false,
        updateAllowed: false,
        deleteAllowed: false,
        reason: "Cross-tenant isolation: challans isolated by institution_id.",
      },
      {
        table: "audit_logs",
        domain: "Notifications & Audit",
        selectAllowed: false,
        insertAllowed: false,
        updateAllowed: false,
        deleteAllowed: false,
        reason: "Cross-tenant isolation: college audit logs cannot be read across tenants.",
      },
    ];
  }

  return [
    {
      table: "institutions",
      domain: "Platform & Tenants",
      selectAllowed: isSuperAdmin || sameCollege,
      insertAllowed: isSuperAdmin,
      updateAllowed: isSuperAdmin || actorRole === "college_admin",
      deleteAllowed: false,
      reason: isSuperAdmin
        ? "Platform Super Admin can onboard and update colleges (no hard DELETE)."
        : actorRole === "college_admin"
          ? "College Admin can read & update own college profile only."
          : "Read-only access to own college metadata.",
    },
    {
      table: "students",
      domain: "Admissions & Students",
      selectAllowed: true,
      insertAllowed: actorRole === "college_admin" || actorRole === "admission_officer",
      updateAllowed: actorRole === "college_admin" || actorRole === "admission_officer",
      deleteAllowed: false,
      reason:
        actorRole === "student"
          ? "Student sees ONLY own row via private.current_user_student_ids()."
          : actorRole === "college_admin" || actorRole === "admission_officer"
            ? "College Admin / Admission Officer can register and update students in own college."
            : "Read-only visibility within same college.",
    },
    {
      table: "marks",
      domain: "Examinations & Results",
      selectAllowed:
        isSuperAdmin ||
        ["exam_controller", "hod", "principal", "teacher", "student"].includes(
          actorRole,
        ),
      insertAllowed: actorRole === "exam_controller" || actorRole === "teacher",
      updateAllowed:
        actorRole === "exam_controller" ||
        actorRole === "hod" ||
        actorRole === "teacher",
      deleteAllowed: false,
      reason:
        actorRole === "teacher"
          ? "Teacher can edit ONLY allocated offerings while verification_status IN ('draft', 'submitted')."
          : actorRole === "student"
            ? "Student sees ONLY own verified/locked marks."
            : actorRole === "exam_controller"
              ? "Exam Controller can verify, lock, and review marks."
              : "Restricted by role policy.",
    },
    {
      table: "results",
      domain: "Examinations & Results",
      selectAllowed:
        isSuperAdmin ||
        ["college_admin", "principal", "exam_controller", "hod", "teacher", "student"].includes(
          actorRole,
        ),
      insertAllowed: actorRole === "exam_controller" || actorRole === "principal",
      updateAllowed: actorRole === "exam_controller" || actorRole === "principal",
      deleteAllowed: false,
      reason:
        actorRole === "student"
          ? "Student sees ONLY own rows where status IN ('published', 'locked')."
          : actorRole === "exam_controller" || actorRole === "principal"
            ? "Exam Controller / Principal can compile and publish results."
            : "Read-scoped to college role.",
    },
    {
      table: "fee_vouchers",
      domain: "Finance & Fees",
      selectAllowed:
        isSuperAdmin ||
        ["college_admin", "principal", "accountant", "admission_officer", "student"].includes(
          actorRole,
        ),
      insertAllowed:
        actorRole === "college_admin" ||
        actorRole === "accountant" ||
        actorRole === "admission_officer",
      updateAllowed:
        actorRole === "college_admin" ||
        actorRole === "accountant" ||
        actorRole === "admission_officer",
      deleteAllowed: false,
      reason:
        actorRole === "student"
          ? "Student sees ONLY own fee challans."
          : actorRole === "accountant" || actorRole === "college_admin"
            ? "Accountant & College Admin manage challans in own college."
            : "Restricted to finance & admin roles.",
    },
    {
      table: "audit_logs",
      domain: "Notifications & Audit",
      selectAllowed:
        isSuperAdmin || actorRole === "college_admin" || actorRole === "principal",
      insertAllowed: true,
      updateAllowed: false,
      deleteAllowed: false,
      reason: "Append-only immutable audit table: UPDATE and DELETE are blocked for all roles.",
    },
  ];
}
