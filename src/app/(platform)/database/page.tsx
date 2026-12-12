import fs from "node:fs";
import path from "node:path";
import { DatabaseInspectorClient } from "@/features/database/components/DatabaseInspectorClient";
import { parseMigrationMetadata } from "@/features/database/inspector";

const MIGRATION_SPECS = [
  {
    filename: "202612110001_core_platform_rbac.sql",
    title: "Core Platform, Multi-Tenancy, RBAC & Private RLS Helpers",
  },
  {
    filename: "202612110002_academics_students.sql",
    title: "Departments, Programs, Faculty, Admissions & Student Records",
  },
  {
    filename: "202612110003_exams_finance_hr_library.sql",
    title: "Examinations, Grading, Finance Challans, Attendance, HR & Library",
  },
];

export default function DatabasePage() {
  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  const loadedFiles = MIGRATION_SPECS.map((spec) => ({
    ...spec,
    sql: fs.readFileSync(path.join(migrationsDir, spec.filename), "utf8"),
  }));

  const { migrations, tables } = parseMigrationMetadata(loadedFiles);

  return <DatabaseInspectorClient migrations={migrations} tables={tables} />;
}
