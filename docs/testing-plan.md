# Quick Campus ERP — Testing & Verification Plan

- **Product:** Quick Campus (`quickcampus.online`)
- **Policy:** Every phase must pass automated checks and manual/UI smoke verification before moving forward.

---

## 1. Testing Layers

### Layer 1: Static Analysis & Type Safety
- `npm run typecheck` (`tsc --noEmit`) — zero TypeScript errors across all modules.
- `npm run lint` — clean ESLint output with no rule violations.
- `npm run build` — production Next.js build succeeds cleanly.

### Layer 2: Unit & Domain Logic Tests (Node Test Runner / Vitest)
- **Phase 1:** Validation schemas (college registration, settings, login), mock institution state transitions (approve, activate, suspend), search/filter helpers, KPI aggregation accuracy.
- **Phase 5–7 (Academic & Exam Engine):**
  - Registration & Roll Number formatting rules.
  - Configurable GPA & CGPA calculations (BS 8-semester & ADP 4-semester cases).
  - Transferred credit hours inclusion/exclusion rules.
  - Marks verification state transitions (`draft -> submitted -> verified -> locked`) and correction audit logging.
- **Phase 8 (Finance):**
  - Fee voucher net calculation (`gross - concession`), partial payments, ledger running balance.

### Layer 3: Database & Multi-Tenant Security Tests (Phase 2+)
- Verify every tenant table has `institution_id NOT NULL` and RLS enabled.
- **Cross-Tenant Isolation Tests:**
  - User A (`College A` Admin) cannot `SELECT`, `INSERT`, `UPDATE`, or `DELETE` rows belonging to `College B`.
  - `Student` role can read only their own attendance, published results, and fee vouchers.
  - `Teacher` role cannot modify locked marks or marks outside allocated offerings.
- Run Supabase `get_advisors` (security + performance) after migrations.

### Layer 4: UI & End-to-End Smoke Verification
- Verify responsive layouts on desktop (`1280px+`) and mobile/tablet (`375px–768px`).
- Verify print layouts (`@media print` A4) for Challans, DMC, Gazette, and Transcripts.
- Verify no console errors, broken links, or non-functional action buttons.

---

## 2. Phase 1 Test Checklist

- [x] `npm run typecheck` passes with 0 errors.
- [x] `npm run lint` passes with 0 errors.
- [x] `npm test` runs and passes unit tests for institution validation, status workflows, and KPI calculations.
- [x] `npm run build` completes cleanly.
- [x] All Phase 1 routes (`/login`, `/dashboard`, `/colleges`, `/colleges/[id]`, `/profile`, `/settings`) compile and render without runtime errors.

---

## 3. Phase 2 Test Checklist

- [x] All 3 ordered SQL migration files in `supabase/migrations/` define 48 core multi-tenant tables.
- [x] Every public table has Row-Level Security (`ENABLE ROW LEVEL SECURITY`) and `institution_id NOT NULL` on tenant-scoped tables.
- [x] `npm test` passes `tests/phase2-migrations.test.ts` (schema invariants and cross-tenant RLS denial simulation).

---

## 4. Phase 3 Test Checklist

- [x] Local mock mode is the default even when Supabase credentials are present; live Supabase requires the explicit `NEXT_PUBLIC_DATA_MODE=live` opt-in.
- [x] `@supabase/ssr` client, server, and `proxy.ts` session helpers compile cleanly and bypass Supabase in local mock mode.
- [x] Auth routes (`/login`, `/forgot-password`, `/reset-password`, `/auth/callback`) use local demo personas in mock mode and Supabase Auth in live mode.
- [x] 10-role RBAC permission matrix, multi-role union (`hod` + `teacher`), route guards (`canAccessRoute`), and server-side tenant guards (`assertTenantPermission`, `requireServerPermission`) pass all unit tests.
- [x] Role assignment UI (`EditUserRolesModal` on `/users`) and 403 guard audit logging (`AppShell`) verified via `typecheck`, `lint`, `test`, and `build`.

---

## 5. Phase 4 Test Checklist

- [x] `/college-setup` supports tenant-scoped CRUD for departments, degree programs (`BS`, `ADP`, `MS`, `OTHER`, and annual Intermediate/HSSC Part I/II), academic sessions, semesters (`upcoming -> active -> frozen -> completed`), and class sections (`morning`, `evening`, `weekend`).
- [x] `/colleges/[id]` supports institutional logo upload (`uploadCollegeLogo` via Supabase Storage or local demo Data URL) and branding preview.
- [x] `npm test` passes `tests/phase4-college-structure.test.ts` (cross-tenant department isolation, duplicate code checks, semester transitions, and `/college-setup` RBAC).

---

## 6. Phase 5 Test Checklist

- [x] `/students` supports tenant-scoped Students Directory, Admission Applications intake + Approve/Reject enrollment workflow, and Transfer & Migration view.
- [x] `/students/[id]` supports student status lifecycle (`active`, `graduated`, `withdrawn`, `suspended`, `migrated`) with immutable history, previous academic records, transferred course credits, and document checklist.
- [x] `npm test` passes `tests/phase5-students.test.ts` (auto Registration & Roll Number generation, duplicate CNIC guard, transfer credits, and `/students` RBAC).

---

## 7. Phase 6 Test Checklist

- [x] `/academics` supports tenant-scoped Courses Catalog (with theory + lab credit hours & prerequisites), Study Schemes, Course Offerings (including status transitions) & Teacher Allocations, and printable Timetable Builder (room + teacher clash detection).
- [x] Active HR employees marked as faculty can be allocated without a separate user account; teacher accounts remain supported, and employee allocations participate in workload reports and timetable clash checks.
- [x] `npm test` passes `tests/phase6-academics.test.ts` (duplicate course code checks, cross-tenant guards, timetable room & teacher clash detection, offering locks, and `/academics` RBAC).

---

## 8. Phase 7 Test Checklist

- [x] `/exams` supports tenant-scoped Examination Setup, Assessments with 100% weightage guard, Marks Entry & Verification (`draft -> submitted -> verified -> locked`), and audited Result Corrections.
- [x] Configurable Grading Policies support dynamic percentage-to-GPA scales, `repeatCourseRule` (`latest_attempt`, `highest_grade`, `average_attempts`), and `includeTransferInCgpa` toggles.
- [x] Printable A4 outputs implemented for **Result Gazette**, **DMC**, and **Official Academic Transcript** (with transferred credit hours & immutable correction log).
- [x] `npm test` passes `tests/phase7-exams-results.test.ts` and `/exams` RBAC route guards.

---

## 9. Phase 8 Test Checklist

- [x] `/finance` supports tenant-scoped Fee Structures, Scholarships/Concessions, Single & Bulk Semester Fee Challan generation, Payment Collection (cash/bank challan/IBFT/online), Late Fee adjustments, and Voucher cancellation guards.
- [x] Printable A4 outputs implemented for **3-Copy Fee Challan** (Bank/College/Student Copy), **Student Financial Ledger**, and **Daily Cash Collection Summary**.
- [x] `npm test` passes `tests/phase8-finance.test.ts` (concessions, overpayment guard, ledger running balance, daily cash & defaulters report, and `/finance` RBAC).

---

## 10. Phase 9 Test Checklist

- [x] `/attendance` supports subject-wise student attendance batch marking, session lock/unlock protection, configurable threshold shortage alerts (`minAttendancePercentage`), daily staff attendance, and printable shortage reports.
- [x] `/hr` supports tenant-scoped Employees directory (with service history timeline), Leave requests & approval/rejection workflows, and monthly Salary/Payroll registers (`draft -> approved -> paid`).
- [x] `npm test` passes `tests/phase9-10-attendance-hr-portals.test.ts` (attendance locks, threshold shortage alerts, duplicate employee checks, leave & payroll guards, and `/attendance` + `/hr` RBAC).

---

## 11. Phase 10 Test Checklist

- [x] `/dashboard` renders dedicated Role-Based Portals across all 10 ERP roles (`platform_super_admin`, `college_admin`, `principal`, `admission_officer`, `exam_controller`, `accountant`, `hod`, `teacher`, `student`, `librarian`) with multi-role tab switching (`hod + teacher`, `principal + college_admin`).
- [x] `npm test` passes `tests/phase9-10-attendance-hr-portals.test.ts` verifying role portal metadata, teacher offering scoping, student self-service scoping, and cross-college isolation.

---

## 12. Phase 11 Test Checklist

- [x] `/library` supports tenant-scoped book cataloging (duplicate accession guard), student/employee circulation, book returns with automatic overdue fine calculation (`PKR 20/day`), fine payment settlement, and student/teacher self-service view.
- [x] `/reports` supports printable A4 reports across Admissions & Student Strength, Finance & Defaulters, Academics & Teacher Workload, Attendance Shortages, Library Summary, and Campus Notification broadcasting.
- [x] `npm test` passes `tests/phase11-12-library-reports-hardening.test.ts` covering library, reports, and `/library` + `/reports` RBAC guards.

---

## 13. Phase 12 Test, Hardening & Deployment Checklist

- [x] `next.config.ts` enforces HTTP security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) and `allowedDevOrigins` for embedded preview compatibility.
- [x] `/api/health` reports service readiness and Supabase vs. local demo mode without exposing secrets.
- [x] `tests/phase11-12-library-reports-hardening.test.ts` verifies zero `service_role` secret exposure in client components and full `ROUTE_REQUIRED_PERMISSIONS` coverage across all 13 protected ERP routes.
- [x] `docs/deployment-onboarding-playbook.md` documents Supabase migration execution, `get_advisors` RLS checks, Vercel deployment (`quickcampus.online`), backup procedures, and new college onboarding.

