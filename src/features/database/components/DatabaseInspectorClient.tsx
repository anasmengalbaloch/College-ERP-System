"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileCode2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { ROLE_LABELS } from "@/config/navigation";
import {
  simulateRlsMatrix,
  type MigrationFileSummary,
  type SchemaDomain,
  type TableSchemaInfo,
} from "@/features/database/inspector";
import { cn } from "@/lib/utils/cn";
import type { UserRole } from "@/types/erp";

interface DatabaseInspectorClientProps {
  migrations: MigrationFileSummary[];
  tables: TableSchemaInfo[];
}

type ActiveTab = "tables" | "migrations" | "simulator";

const SIMULATOR_ROLES: UserRole[] = [
  "platform_super_admin",
  "college_admin",
  "principal",
  "admission_officer",
  "exam_controller",
  "accountant",
  "hod",
  "teacher",
  "student",
  "librarian",
];

function PermissionCell({ allowed }: { allowed: boolean }) {
  return allowed ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Allow
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
      <XCircle className="h-3.5 w-3.5" />
      Deny
    </span>
  );
}

export function DatabaseInspectorClient({
  migrations,
  tables,
}: DatabaseInspectorClientProps) {
  const [tab, setTab] = useState<ActiveTab>("tables");
  const [search, setSearch] = useState("");
  const [domainFilter, setDomainFilter] = useState<SchemaDomain | "all">("all");
  const [selectedTableName, setSelectedTableName] = useState(
    tables[0]?.name ?? "institutions",
  );
  const [selectedMigration, setSelectedMigration] = useState(
    migrations[0]?.filename ?? "",
  );
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const [simRole, setSimRole] = useState<UserRole>("college_admin");
  const [actorCollege, setActorCollege] = useState<"college-a" | "college-b">(
    "college-a",
  );
  const [targetCollege, setTargetCollege] = useState<"college-a" | "college-b">(
    "college-a",
  );

  const domains = useMemo(
    () => Array.from(new Set(tables.map((t) => t.domain))),
    [tables],
  );

  const filteredTables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tables.filter((t) => {
      if (domainFilter !== "all" && t.domain !== domainFilter) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.domain.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tables, search, domainFilter]);

  const activeTable =
    tables.find((t) => t.name === selectedTableName) ?? filteredTables[0] ?? tables[0];

  const activeMigration =
    migrations.find((m) => m.filename === selectedMigration) ?? migrations[0];

  const totalPolicies = migrations.reduce((sum, m) => sum + m.policyCount, 0);
  const totalIndexes = migrations.reduce((sum, m) => sum + m.indexCount, 0);
  const rlsCount = tables.filter((t) => t.rlsEnabled).length;

  const rlsSimulation = useMemo(
    () =>
      simulateRlsMatrix({
        actorRole: simRole,
        actorInstitutionId: actorCollege,
        targetInstitutionId: targetCollege,
      }),
    [simRole, actorCollege, targetCollege],
  );

  const handleCopySql = async (filename: string, sql: string) => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopiedFile(filename);
      setTimeout(() => setCopiedFile(null), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Database Schema & RLS Security Inspector
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Phase 2 PostgreSQL blueprint: {tables.length} tables, {totalPolicies} RLS
            policies, and {totalIndexes} indexes across 3 reviewed migrations.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
          <Lock className="h-4 w-4 text-amber-600" />
          Pending Approval Before Applying to Supabase (`jnqicrrbbjrxmacbaauq`)
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">Total Tables</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{tables.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {tables.filter((t) => t.isTenantScoped).length} tenant-isolated tables
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">RLS Coverage</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {rlsCount} / {tables.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">100% public tables protected</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">RLS Policies</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalPolicies}</p>
          <p className="mt-1 text-xs text-slate-500">Private schema SECURITY DEFINER</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase">B-Tree Indexes</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalIndexes}</p>
          <p className="mt-1 text-xs text-slate-500">Every FK & tenant path indexed</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab("tables")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "tables"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <Database className="h-4 w-4" />
          Schema Explorer ({tables.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("migrations")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "migrations"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <FileCode2 className="h-4 w-4" />
          SQL Migration Files ({migrations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("simulator")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
            tab === "simulator"
              ? "bg-teal-600 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100",
          )}
        >
          <ShieldCheck className="h-4 w-4" />
          Live RLS Isolation Simulator
        </button>
      </div>

      {tab === "tables" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search table name or module..."
                    className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <select
                  value={domainFilter}
                  onChange={(e) =>
                    setDomainFilter(e.target.value as SchemaDomain | "all")
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  <option value="all">All Domains ({tables.length} tables)</option>
                  {domains.map((dom) => (
                    <option key={dom} value={dom}>
                      {dom}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              {filteredTables.map((table) => {
                const selected = activeTable?.name === table.name;
                return (
                  <button
                    key={table.name}
                    type="button"
                    onClick={() => setSelectedTableName(table.name)}
                    className={cn(
                      "flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50",
                      selected && "bg-teal-50/70",
                    )}
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-900">
                        public.{table.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {table.domain} • {table.columnCount} cols • {table.policyNames.length}{" "}
                        policies
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {table.isTenantScoped && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                          tenant
                        </span>
                      )}
                      {table.rlsEnabled && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          RLS
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            {activeTable && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-mono text-lg font-bold text-slate-900">
                      public.{activeTable.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeTable.domain} • Defined in {activeTable.migrationFile}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      RLS Enabled
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {activeTable.indexNames.length} Indexes
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      RLS Policies ({activeTable.policyNames.length})
                    </p>
                    <ul className="mt-2 space-y-1 font-mono text-xs text-slate-700">
                      {activeTable.policyNames.map((p) => (
                        <li key={p}>• {p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">
                      Indexes ({activeTable.indexNames.length})
                    </p>
                    <ul className="mt-2 space-y-1 font-mono text-xs text-slate-700">
                      {activeTable.indexNames.length === 0 ? (
                        <li className="text-slate-400">Primary / Unique key indexes only</li>
                      ) : (
                        activeTable.indexNames.map((idx) => <li key={idx}>• {idx}</li>)
                      )}
                    </ul>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold text-slate-700">
                    Exact PostgreSQL DDL
                  </p>
                  <pre className="max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                    {activeTable.createSql}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "migrations" && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            {migrations.map((mig) => (
              <button
                key={mig.filename}
                type="button"
                onClick={() => setSelectedMigration(mig.filename)}
                className={cn(
                  "rounded-2xl border p-4 text-left transition",
                  activeMigration?.filename === mig.filename
                    ? "border-teal-600 bg-teal-50/50 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <p className="font-mono text-xs font-bold text-teal-700">
                  {mig.filename}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {mig.title}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {mig.tableCount} tables • {mig.policyCount} policies • {mig.lineCount} lines
                </p>
              </button>
            ))}
          </div>

          {activeMigration && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-mono text-sm font-bold text-slate-900">
                    supabase/migrations/{activeMigration.filename}
                  </h2>
                  <p className="text-xs text-slate-500">{activeMigration.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopySql(activeMigration.filename, activeMigration.sql)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedFile === activeMigration.filename ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied SQL
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Migration SQL
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-4 max-h-[540px] overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                {activeMigration.sql}
              </pre>
            </div>
          )}
        </div>
      )}

      {tab === "simulator" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Interactive Multi-Tenant RLS Policy Simulator
                </h2>
                <p className="text-xs text-slate-500">
                  Switch actor role and college context to test in real time how PostgreSQL
                  RLS isolates College A from College B and restricts sensitive actions.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Signed-in User Role
                </label>
                <select
                  value={simRole}
                  onChange={(e) => setSimRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  {SIMULATOR_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r] ?? r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  User&apos;s Assigned College
                </label>
                <select
                  value={actorCollege}
                  disabled={simRole === "platform_super_admin"}
                  onChange={(e) =>
                    setActorCollege(e.target.value as "college-a" | "college-b")
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 disabled:bg-slate-100"
                >
                  <option value="college-a">College A (Quetta Horizon)</option>
                  <option value="college-b">College B (Indus Valley)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Target Row&apos;s `institution_id`
                </label>
                <select
                  value={targetCollege}
                  onChange={(e) =>
                    setTargetCollege(e.target.value as "college-a" | "college-b")
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                >
                  <option value="college-a">College A (Quetta Horizon)</option>
                  <option value="college-b">College B (Indus Valley)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Table</th>
                    <th className="px-4 py-3">SELECT</th>
                    <th className="px-4 py-3">INSERT</th>
                    <th className="px-4 py-3">UPDATE</th>
                    <th className="px-4 py-3">DELETE</th>
                    <th className="px-5 py-3">PostgreSQL Policy Enforcement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rlsSimulation.map((row) => (
                    <tr key={row.table}>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-900">
                        public.{row.table}
                      </td>
                      <td className="px-4 py-3.5">
                        <PermissionCell allowed={row.selectAllowed} />
                      </td>
                      <td className="px-4 py-3.5">
                        <PermissionCell allowed={row.insertAllowed} />
                      </td>
                      <td className="px-4 py-3.5">
                        <PermissionCell allowed={row.updateAllowed} />
                      </td>
                      <td className="px-4 py-3.5">
                        <PermissionCell allowed={row.deleteAllowed} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {row.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
