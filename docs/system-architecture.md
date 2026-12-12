# Quick Campus ERP — System Architecture Document

- **Product:** Quick Campus (`quickcampus.online`)
- **Company:** QuickTouch Technologies Ltd.
- **Pattern:** Modular Monolith (Next.js App Router) + Multi-Tenant PostgreSQL (Supabase)

---

## 1. High-Level Architecture

```text
+-------------------------------------------------------------------+
|                        Quick Campus Clients                       |
|  Super Admin | College Admin | Principal | Faculty | Student      |
+---------------------------------+---------------------------------+
                                  | HTTPS (TLS)
                                  v
+-------------------------------------------------------------------+
|               Next.js App Router (Vercel / Node.js)               |
|  +---------------------------+  +------------------------------+  |
|  | App Routes & Portals      |  | Server Actions / Route APIs  |  |
|  | (SSR + Client Components) |  | (Validation, Auth, Reports)  |  |
|  +-------------+-------------+  +--------------+---------------+  |
|                |                               |                  |
|  +-------------v-------------------------------v---------------+  |
|  | Feature Modules (src/features/*)                            |  |
|  | Domain Types | Validation | UI | Repository Interfaces      |  |
|  +-----------------------------+-------------------------------+  |
|                                |                                  |
|  +-----------------------------v-------------------------------+  |
|  | Data Access Layer (src/lib/supabase/* vs mock repositories) |  |
|  +-----------------------------+-------------------------------+  |
+--------------------------------+----------------------------------+
                                 | PostgREST / Auth / Storage
                                 v
+-------------------------------------------------------------------+
|                 Supabase Platform (Central Backend)               |
|  +------------------+  +------------------+  +-----------------+  |
|  | Supabase Auth    |  | PostgreSQL 17    |  | Supabase Storage|  |
|  | (JWT + Sessions) |  | + Row Level Sec. |  | (Logos, Photos, |  |
|  |                  |  | + Audit Triggers |  |  Docs, PDFs)    |  |
|  +------------------+  +------------------+  +-----------------+  |
+-------------------------------------------------------------------+
```

---

## 2. Multi-Tenancy Strategy

Quick Campus uses a **Shared Database, Shared Schema, Discriminator-Column (`institution_id`)** multi-tenant architecture:

1. **Central Control Tables (Platform-Scoped):**
   - `institutions`, `subscription_plans`, `institution_subscriptions`, `platform_settings`
   - Managed by `platform_super_admin`.
2. **Tenant-Scoped Tables (`institution_id` Required):**
   - Every college-owned table (`departments`, `programs`, `academic_sessions`, `semesters`, `students`, `examinations`, `marks`, `results`, `fee_vouchers`, `attendance`, `employees`, `books`, `audit_logs`, etc.) carries `institution_id bigint NOT NULL REFERENCES institutions(id)`.
3. **Database-Enforced Isolation (Defense in Depth):**
   - **Layer 1 (Middleware & Routing):** Validates authenticated session and active portal context.
   - **Layer 2 (Application Service / Repository):** Scopes queries by the user's authorized `institution_id` and checks RBAC permissions before executing mutations.
   - **Layer 3 (PostgreSQL RLS — Authoritative Boundary):** Even if an application query omits a `WHERE institution_id = ...` filter, PostgreSQL RLS policies deny cross-college reads and writes at the database level.

---

## 3. Data Flow & Separation of Concerns

### Phase 1 vs. Production Data Access
- UI components never call `supabase.from(...)` directly.
- Each feature exposes a clean **Service / Repository interface** (e.g., `InstitutionRepository`), backed by:
  - **Phase 1 Mock Provider** (`mock-data.ts` + browser/in-memory state for immediate testable workflows without touching production DB).
  - **Phase 2+ Supabase Provider** (Server Components, Server Actions, and Route Handlers using `@supabase/ssr` with user-scoped JWTs so RLS enforces tenant isolation).

### Sensitive Operations
- Administrative actions that require elevated authority (e.g., onboarding a new college, publishing verified results, recording fee payments, correcting locked marks) execute on the server, validate inputs with TypeScript schemas, verify role permissions, and write audit records.
- Secret keys (`SUPABASE_SERVICE_ROLE_KEY`, database credentials) are **server-only** environment variables and are never prefixed with `NEXT_PUBLIC_`.

---

## 4. Document Generation & Printing Architecture

- **Printable Views:** Dedicated A4 print-optimized React routes/templates using CSS `@media print` (`@page { size: A4; margin: 12mm; }`) for **Fee Challans**, **DMCs**, **Result Gazettes**, **Official Transcripts**, and **Attendance Sheets**.
- **PDF Export:** Browser-native high-fidelity print-to-PDF plus server-side/client PDF export utilities in Phase 11, ensuring crisp institutional headers, logos, verification stamps, and signature blocks.

---

## 5. Scalability, Reliability & Future SaaS Readiness

- **Indexing:** Composite indexes leading with `institution_id` on all tenant tables (`(institution_id, ...)`), plus indexes on all foreign keys.
- **Connection Management:** Supabase connection pooling (Supavisor) for serverless Next.js workloads on Vercel.
- **Subscription Hooks:** `institutions` links to `institution_subscriptions` and `subscription_plans` (student/staff quotas, enabled modules, billing status) so future SaaS monetization requires no schema rewrite.
- **Auditability & Compliance:** Standard `created_at`, `updated_at`, `created_by`, `updated_by` columns on core entities, plus immutable `audit_logs`, `result_correction_history`, and financial ledger append-only semantics.
