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

- [x] `@supabase/ssr` client, server, and `proxy.ts` session helpers compile cleanly and handle local demo mode safely when env keys are not set.
- [x] Auth routes (`/login`, `/forgot-password`, `/reset-password`, `/auth/callback`) wire Supabase Auth (`signInWithPassword`, `resetPasswordForEmail`, `updateUser`, `exchangeCodeForSession`, `signOut`).
- [x] 10-role RBAC permission matrix, multi-role union (`hod` + `teacher`), route guards (`canAccessRoute`), and server-side tenant guards (`assertTenantPermission`, `requireServerPermission`) pass all unit tests.
- [x] Role assignment UI (`EditUserRolesModal` on `/users`) and 403 guard audit logging (`AppShell`) verified via `typecheck`, `lint`, `test`, and `build`.

---

## 5. Phase 4 Test Checklist

- [x] `/college-setup` supports tenant-scoped CRUD for departments, degree programs (`BS`, `ADP`, `MS`, `OTHER`), academic sessions, semesters (`upcoming -> active -> frozen -> completed`), and class sections (`morning`, `evening`, `weekend`).
- [x] `/colleges/[id]` supports institutional logo upload (`uploadCollegeLogo` via Supabase Storage or local demo Data URL) and branding preview.
- [x] `npm test` passes `tests/phase4-college-structure.test.ts` (cross-tenant department isolation, duplicate code checks, semester transitions, and `/college-setup` RBAC).

---

## 6. Phase 5 Test Checklist

- [x] `/students` supports tenant-scoped Students Directory, Admission Applications intake + Approve/Reject enrollment workflow, and Transfer & Migration view.
- [x] `/students/[id]` supports student status lifecycle (`active`, `graduated`, `withdrawn`, `suspended`, `migrated`) with immutable history, previous academic records, transferred course credits, and document checklist.
- [x] `npm test` passes `tests/phase5-students.test.ts` (auto Registration & Roll Number generation, duplicate CNIC guard, transfer credits, and `/students` RBAC).

---

## 7. Phase 6 Test Checklist

- [x] `/academics` supports tenant-scoped Courses Catalog (with theory + lab credit hours & prerequisites), Study Schemes, Course Offerings & Teacher Allocations, and Timetable Builder.
- [x] `npm test` passes `tests/phase6-academics.test.ts` (duplicate course code checks, cross-tenant guards, timetable room clash detection, and `/academics` RBAC).
