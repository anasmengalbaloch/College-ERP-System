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
