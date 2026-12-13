# Quick Campus ERP — Production Deployment, Backup & New College Onboarding Playbook

- **Product:** Quick Campus (`quickcampus.online`)
- **Company:** QuickTouch Technologies Ltd.
- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Supabase (PostgreSQL + Auth + Storage), Vercel

---

## 1. Pre-Deployment Security & Hardening Checklist

1. **Automated Verification Gates:**
   - `npm test` — All 12 test suites pass cleanly (RLS invariants, 10-role RBAC, student lifecycle, academics & clash detection, GPA/CGPA & grading rules, finance ledger, attendance threshold alerts, HR payroll, role portals, library circulation, and client secret scan).
   - `npm run typecheck` — `tsc --noEmit` exits with 0 errors.
   - `npm run lint` — `eslint .` exits cleanly.
   - `npm run build` — Production Next.js standalone build succeeds.
2. **Client vs. Server Secret Boundary:**
   - Never expose `SUPABASE_SERVICE_ROLE_KEY` in `"use client"` components or `NEXT_PUBLIC_*` environment variables.
   - Verify server boundaries via `/api/health` (`supabaseConfigured` and `mode` returned without leaking credentials).
3. **HTTP Security Headers (`next.config.ts`):**
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=()`

---

## 2. Supabase Database Migration & Advisor Checklist

When ready to attach live PostgreSQL (`jnqicrrbbjrxmacbaauq`):

1. **Apply Ordered SQL Migrations (`supabase/migrations/`):**
   - `202612110001_core_platform_rbac.sql` — Institutions, profiles, 10 roles, audit logs, notifications, and `private.*` RLS helper functions.
   - `202612110002_academics_students.sql` — Departments, degree programs, sessions, semesters, sections, admissions, students, transfer credits, courses, study schemes, offerings, and timetables.
   - `202612110003_exams_finance_hr_library.sql` — Configurable grading policies, exams, assessments, marks, results, correction history, finance challans/payments, attendance, HR leaves/salaries, and library books/issues.
2. **Run Supabase Advisors:**
   - Execute Security & Performance advisors (`get_advisors`) to verify every public table has `ENABLE ROW LEVEL SECURITY` and indexes on all foreign keys (`institution_id`, `student_id`, `course_offering_id`).
3. **Configure Storage Bucket:**
   - Create `institution-logos` and `student-documents` buckets scoped by `institution_id` folder policies.

---

## 3. Vercel Production Deployment (`quickcampus.online`)

1. Connect GitHub repository `anasmengalbaloch/College-ERP-System` to Vercel.
2. Configure Environment Variables in Vercel Project Settings (Production & Preview):
   - `NEXT_PUBLIC_DATA_MODE=live` (explicitly opt in to live Supabase mode)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL=https://quickcampus.online`
   - `SUPABASE_SERVICE_ROLE_KEY` (Server-side only — never `NEXT_PUBLIC_`)
3. Assign custom domain `quickcampus.online` (and `www.quickcampus.online` redirect) in Vercel Domains and add Supabase Auth Redirect URLs:
   - `https://quickcampus.online/auth/callback`
   - `https://quickcampus.online/reset-password`
4. Verify `/api/health` returns `{"status":"ok","mode":"supabase_live"}` after deployment.

---

## 4. Backup & Disaster Recovery Procedure

- **Automated Daily Backups:** Enable Supabase Point-in-Time Recovery (PITR) or automated daily `pg_dump` backups on the PostgreSQL database.
- **Logical Export Before Major Schema Changes:** Run `pg_dump --schema=public --format=custom` prior to running any migration on production.
- **Immutable Audit & Correction Trail:** `audit_logs` and `result_correction_history` are append-only (`UPDATE` and `DELETE` disabled via RLS), ensuring post-incident forensic traceability.

---

## 5. New College Onboarding Playbook (Multi-Tenant SaaS)

1. **Register College:** Platform Super Admin creates the college from `/colleges` (setting college code, affiliation, city/province, challan prefix, and subscription tier) and transitions status from `pending` to `active`.
2. **Confirm Institutional Academic Policies:** Inside `/colleges/[id]` and `/exams`, confirm the college's:
   - Grading Scale & GPA Table
   - Passing Percentage & Minimum Attendance Eligibility Threshold (e.g., `75%`)
   - Transfer Credit CGPA Inclusion Rule & Repeat Course Rule (`latest_attempt` / `highest_grade` / `average_attempts`)
3. **Assign College Leadership Accounts:** From `/users`, create the `principal` and `college_admin` accounts scoped to the new `institution_id`.
4. **Setup Campus Structure:** College Admin configures Departments, BS/ADP degree programs, Intermediate/HSSC programs (annual Part I/II), Academic Sessions, Semesters, and Class Sections on `/college-setup`.
5. **Go-Live:** Enable Admissions Intake (`/students`), Study Schemes & Timetable (`/academics`), Fee Structures (`/finance`), and Staff Directory (`/hr`).
