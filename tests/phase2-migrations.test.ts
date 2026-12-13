import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  parseMigrationMetadata,
  simulateRlsMatrix,
} from "@/features/database/inspector";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase", "migrations");

const MIGRATION_FILES = [
  "202612110001_core_platform_rbac.sql",
  "202612110002_academics_students.sql",
  "202612110003_exams_finance_hr_library.sql",
  "202612130001_intermediate_programs.sql",
];

function readAllMigrations(): { filename: string; sql: string }[] {
  return MIGRATION_FILES.map((filename) => ({
    filename,
    sql: fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8"),
  }));
}

describe("Phase 2 — PostgreSQL Migrations & Multi-Tenant RLS Security", () => {
  it("contains all 4 ordered migration files and defines 48 core tables", () => {
    const migrations = readAllMigrations();
    const combinedSql = migrations.map((m) => m.sql).join("\n");

    const tableMatches = [
      ...combinedSql.matchAll(/CREATE TABLE public\.([a-z0-9_]+)\s*\(/g),
    ].map((m) => m[1]);

    assert.equal(tableMatches.length, 48, `Expected 48 tables, found ${tableMatches.length}`);
    assert.equal(new Set(tableMatches).size, 48, "Duplicate table definition found");
  });

  it("enables Row-Level Security on every single public table", () => {
    const combinedSql = readAllMigrations()
      .map((m) => m.sql)
      .join("\n");

    const createdTables = [
      ...combinedSql.matchAll(/CREATE TABLE public\.([a-z0-9_]+)\s*\(/g),
    ].map((m) => m[1]);

    const rlsEnabledTables = new Set(
      [
        ...combinedSql.matchAll(
          /ALTER TABLE public\.([a-z0-9_]+)\s+ENABLE ROW LEVEL SECURITY;/g,
        ),
      ].map((m) => m[1]),
    );

    for (const table of createdTables) {
      assert.ok(
        rlsEnabledTables.has(table),
        `Table public.${table} is missing ENABLE ROW LEVEL SECURITY`,
      );
    }
  });

  it("enforces institution_id NOT NULL on all tenant-scoped tables", () => {
    const combinedSql = readAllMigrations()
      .map((m) => m.sql)
      .join("\n");

    const platformOrUserScoped = new Set([
      "platform_settings",
      "subscription_plans",
      "institutions",
      "profiles",
      "roles",
      "permissions",
      "role_permissions",
      "user_roles", // nullable only for platform_super_admin via CHECK constraint
      "notifications", // nullable for platform-wide notifications
      "audit_logs", // nullable for platform-wide audit logs
    ]);

    const tableBlocks = [
      ...combinedSql.matchAll(
        /CREATE TABLE public\.([a-z0-9_]+)\s*\(([\s\S]*?)\n\);/g,
      ),
    ];

    for (const [, tableName, body] of tableBlocks) {
      if (platformOrUserScoped.has(tableName)) continue;
      assert.match(
        body,
        /institution_id\s+bigint\s+NOT NULL\s+(UNIQUE\s+)?REFERENCES\s+public\.institutions\(id\)/,
        `Tenant table public.${tableName} must enforce institution_id bigint NOT NULL REFERENCES public.institutions(id)`,
      );
    }
  });

  it("follows Supabase RLS & function security best practices", () => {
    const combinedSql = readAllMigrations()
      .map((m) => m.sql)
      .join("\n");

    // 1. Never use deprecated auth.role()
    assert.equal(
      /auth\.role\(\)/.test(combinedSql),
      false,
      "Deprecated auth.role() must not appear in RLS policies",
    );

    // 2. Every SECURITY DEFINER function pins search_path = '' and lives in private schema
    const fnBlocks = combinedSql
      .split(/CREATE OR REPLACE FUNCTION\s+/)
      .slice(1)
      .map((chunk) => chunk.split(/\$\$/)[0] ?? "");

    const secDefBlocks = fnBlocks.filter((block) => /SECURITY DEFINER/i.test(block));
    assert.ok(secDefBlocks.length >= 6, "Expected >= 6 private SECURITY DEFINER helpers");
    for (const block of secDefBlocks) {
      const fnName = block.split("(")[0]?.trim() ?? "unknown";
      assert.ok(
        fnName.startsWith("private."),
        `SECURITY DEFINER function ${fnName} must live in private schema`,
      );
      assert.match(
        block,
        /SET search_path = ''/,
        `SECURITY DEFINER function ${fnName} must set search_path = ''`,
      );
    }

    // 3. No bare auth.uid() without SELECT wrapper in policies
    const policyBlocks = [
      ...combinedSql.matchAll(/CREATE POLICY [\s\S]*?;/g),
    ].map((m) => m[0]);

    assert.ok(policyBlocks.length >= 50, "Expected comprehensive RLS policies");
    for (const policy of policyBlocks) {
      // Check every occurrence of auth.uid() is preceded by SELECT
      const matches = [...policy.matchAll(/.{0,10}auth\.uid\(\)/gi)];
      for (const match of matches) {
        assert.match(
          match[0],
          /SELECT\s+auth\.uid\(\)/i,
          `Policy must wrap auth.uid() in (SELECT auth.uid()): ${policy.slice(0, 80)}`,
        );
      }
      // Every FOR UPDATE / FOR ALL policy must include WITH CHECK
      if (/FOR\s+(UPDATE|ALL)\b/i.test(policy)) {
        assert.match(
          policy,
          /WITH CHECK\s*\(/i,
          `UPDATE/ALL policy must define WITH CHECK: ${policy.slice(0, 80)}`,
        );
      }
    }
  });

  it("parses migration metadata and simulates cross-tenant RLS denial", () => {
    const files = MIGRATION_FILES.map((filename) => ({
      filename,
      title: filename,
      sql: fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8"),
    }));
    const { migrations, tables } = parseMigrationMetadata(files);
    assert.equal(migrations.length, 4);
    assert.equal(tables.length, 48);

    const crossTenant = simulateRlsMatrix({
      actorRole: "college_admin",
      actorInstitutionId: "college-a",
      targetInstitutionId: "college-b",
    });
    assert.ok(
      crossTenant.every(
        (row) =>
          !row.selectAllowed &&
          !row.insertAllowed &&
          !row.updateAllowed &&
          !row.deleteAllowed,
      ),
      "Cross-tenant access must be completely denied",
    );

    const sameCollegeAdmin = simulateRlsMatrix({
      actorRole: "college_admin",
      actorInstitutionId: "college-a",
      targetInstitutionId: "college-a",
    });
    const auditRow = sameCollegeAdmin.find((r) => r.table === "audit_logs");
    assert.ok(auditRow);
    assert.equal(auditRow.selectAllowed, true);
    assert.equal(auditRow.updateAllowed, false);
    assert.equal(auditRow.deleteAllowed, false);
  });

  it("allows Intermediate programs to use two annual parts without credit hours", () => {
    const migration = readAllMigrations()[3]?.sql ?? "";
    assert.match(migration, /'INTERMEDIATE'/);
    assert.match(migration, /min_credit_hours = 0/);
  });
});
