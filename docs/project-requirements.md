# Quick Campus ERP — Project Requirements Document

- **Product:** Quick Campus
- **Company:** QuickTouch Technologies Ltd.
- **Domain:** `quickcampus.online`
- **Architecture Model:** One Central ERP — Multiple Colleges (Multi-Tenant SaaS)
- **Target Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, PostgreSQL, Supabase (Database, Auth, Storage), GitHub, Vercel

---

## 1. Executive Summary & Core Vision

Quick Campus is a centralized, multi-college Enterprise Resource Planning (ERP) platform designed to run multiple independent colleges from a single application deployment and a single PostgreSQL database.

### Non-Negotiable Architectural Principles
1. **One Central ERP, Multiple Colleges:** Every college shares the same core codebase and database engine while maintaining strict data isolation via `institution_id` and PostgreSQL Row-Level Security (RLS).
2. **Dual Governance Tier:**
   - **Platform Super Admin (QuickTouch / Central Operator):** Registers, approves, activates/suspends colleges, monitors platform-wide health/reports, manages subscriptions (future-ready), and audits system activity.
   - **College Administration (College Admin / Principal):** Independently manages their own college's profile, departments, programs, sessions, students, faculty, exams, finance, attendance, HR, and library without ever seeing another college's private data.
3. **Configurable Academic Rules (No Hardcoded Institutional Policies):** Grading scales, GPA/CGPA rounding, pass/fail thresholds, attendance shortage limits, and credit transfer rules are stored as institution/program configuration rather than hardcoded formulas. Policies awaiting institutional confirmation are explicitly flagged.

---

## 2. Functional Modules (12 Core Areas)

### Module 1: Platform Administration (Central Control Room)
- **Super Admin Dashboard:** Platform KPIs (total colleges, active/pending/suspended colleges, total students, total staff, fee volume, recent audit events, college growth & status distribution).
- **College Management:** Register new colleges, approve pending applications, activate/deactivate/suspend colleges, edit college metadata/branding/logo/settings, view cross-college aggregate reports.
- **Platform Audit Trail:** Immutable log of platform-level and college-level critical actions.
- **Subscription Readiness:** `subscription_plans` and `institution_subscriptions` structure prepared for future SaaS billing and feature/seat limits.

### Module 2: College Administration
- College profile, logo, address, affiliation details, and institutional settings.
- Principal management and campus leadership assignment.
- Departments, degree programs, academic sessions, classes/semesters, sections, and academic calendar.

### Module 3: Student Management & Admissions
- Online admission workflow & new student registration.
- Complete student profile (personal, guardian, contact, photo, uploaded documents).
- Permanent institutional **Registration Number** and semester/program **Roll Number** generation.
- **Previous Academic Record:** Matric/SSC, Intermediate/HSSC, or prior degree marks, board/university, passing year, and certificate references.
- **Migration & Transfer Students:** Incoming/outgoing migration tracking, previous institution details, **transferred credit hours**, and **exempted/transferred course grades** mapped to the target study scheme.
- **Student Lifecycle Status:** `active`, `graduated`, `withdrawn`, `suspended`, `migrated_out`, with full status transition history.

### Module 4: Academic Management
- Faculty & department management.
- Degree programs: **BS (4-Year / 8-Semester)**, **ADP (2-Year / 4-Semester)**, and extensible future programs.
- Courses/subjects with course codes, theory/lab split, and **credit hours**.
- Flexible semester system (configurable semester counts and sequencing).
- **Study Schemes (Curriculum Blueprints):** Mapping courses to specific programs, sessions, and semesters.
- Course offerings per semester, course allocation to teachers, and class timetables.

### Module 5: Examination & Result Management (Priority Academic Engine)
- Examination setup per session/semester: **Midterm**, **Final**, **Practical**, and **Internal Assessment / Sessional**.
- Configurable assessment weightages per course offering / institution policy.
- **Marks Entry & Marks Verification Workflow:** Draft entry by teacher/examiner -> HOD/Controller verification -> Lock/Published state.
- **Result Compilation:** Total marks, grade point, **Semester GPA**, and cumulative **CGPA** calculation driven by configurable grading policies.
- **Transfer Credit Integration:** Policy-driven inclusion or exclusion of transferred credits in CGPA while showing earned/transferred credits on transcripts.
- **Official Academic Outputs (Print / A4 PDF):**
  - **Result Gazette** (class/semester-wide consolidated sheet)
  - **DMC (Detailed Marks Certificate)** (per-semester student mark sheet)
  - **Official Transcript** (complete multi-semester + transfer credit record)
- **Result Correction History:** Every post-publication or post-verification mark/result edit requires a reason and writes an immutable correction log (`before`, `after`, `approved_by`, `timestamp`).

### Module 6: Finance & Fee Management
- Configurable fee heads: Admission Fee, Tuition Fee, Semester Fee, Examination Fee, Library/Other Charges.
- Fee structures per program/session/semester.
- **Fee Vouchers (Challans):** Generation, due dates, printable A4 challan layout.
- Fee collection & partial/full payment recording.
- **Scholarships & Fee Concessions:** Percentage or fixed waivers linked to student vouchers/ledger.
- Student financial ledger, outstanding dues tracking, daily cash report, and financial summaries.

### Module 7: Attendance Management
- Student attendance (subject-wise, daily, monthly rollups).
- Teacher/staff attendance.
- Attendance shortage report (configurable minimum percentage threshold, e.g., for exam eligibility) and printable attendance sheets.

### Module 8: Teachers & HR Management
- Teacher and non-teaching staff registration, employee profiles, designations, and department allocation.
- Leave management (leave types, requests, approvals, balances).
- Salary records & service history.

### Module 9: Role-Based Portals
Dedicated tailored views/workspaces based on assigned role:
1. Super Admin Portal
2. College Admin Portal
3. Principal Portal
4. Admission Branch Portal
5. Examination Branch Portal
6. Accountant Portal
7. HOD / Department Portal
8. Teacher Portal
9. Student Portal
10. Librarian Portal

### Module 10: Library Management
- Book catalog, book categories, ISBN/accession numbers, copies available.
- Book issue, return, overdue fine management, and student library history.

### Module 11: Reports & Printable Documents
- Admission reports & student strength summaries.
- Semester results, Gazette, DMC, Transcripts.
- Fee collection, defaulters, daily cash, and student ledger reports.
- Attendance shortage and teacher workload reports.
- College performance reports (all print/PDF ready in A4 and standard formats).

### Module 12: System Settings & Security
- User management and multi-role assignment per institution.
- Fine-grained Role-Based Access Control (RBAC).
- Database-enforced college-level data isolation (RLS).
- Comprehensive audit logs, password security, backup procedures, and notification settings.

---

## 3. Policies Requiring Institutional Confirmation (Configurable — Never Hardcoded)

The following rules MUST remain configurable in `institution_settings` / `grading_policies` and confirmed with college administration before production lock:
1. **Grading Scale & GPA Table:** Exact percentage-to-grade-point mapping (e.g., 4.00 absolute scale vs. HEC/affiliated university relative or step scale, minimum passing percentage per component).
2. **Midterm / Final / Sessional / Practical Split:** Default weightage percentages and whether passing midterm and final separately is mandatory.
3. **CGPA Calculation on Repeated/Improved Courses:** Whether latest attempt replaces old grade or highest grade is kept.
4. **Transfer Credit Policy:** Whether transferred credit hours count toward earned credits only or also toward CGPA calculation.
5. **Attendance Eligibility Threshold:** Minimum attendance percentage required to sit in final exams (commonly 75%, configurable per college/program).
6. **Challan / Late Fee Policy:** Grace days and late fee fine rules.

---

## 4. Non-Functional & Quality Requirements

- **Security:** Supabase Auth + PostgreSQL RLS on all tenant tables + server-side permission checks; never expose `service_role` keys to client code.
- **Usability & Responsiveness:** Clean desktop-first operational layouts (for data-heavy tables/forms) that adapt cleanly to tablets and mobile viewports.
- **Beginner-Friendly Maintainability:** Modular `src/features/<module>/` structure, TypeScript strict typing, Zod/schema form validation, clear inline comments explaining *why* business rules exist.
- **Data Separation:** Mock data used in Phase 1 lives strictly in `src/features/*/mock/` or `src/lib/mock/`, completely decoupled from future Supabase repository services.
