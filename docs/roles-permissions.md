# Quick Campus ERP — Roles & Permissions Matrix (RBAC)

- **Product:** Quick Campus (`quickcampus.online`)
- **Authorization Model:** Multi-Tenant Role-Based Access Control (RBAC) enforced at **UI + Server + Database RLS** layers.

---

## 1. Role Definitions (10 System Roles)

| # | Role Key | Display Name | Scope | Primary Responsibility |
|---|----------|--------------|-------|------------------------|
| 1 | `platform_super_admin` | Platform Super Admin | Central Platform (All Colleges) | Register, approve, activate/suspend colleges; view cross-college summaries; manage subscriptions, platform settings, and college library records. |
| 2 | `college_admin` | College Admin | Single Assigned College | Full administrative control of their college: users, roles, departments, programs, settings, modules. |
| 3 | `principal` | Principal | Single Assigned College | Executive oversight: approvals, academic/financial/attendance monitoring, result review, institutional reports. |
| 4 | `admission_officer` | Admission Officer | Single Assigned College | Online admissions, student registration, roll numbers, document verification, transfer/migration intake. |
| 5 | `exam_controller` | Exam Controller | Single Assigned College | Exam schedules, assessment weightages, marks verification, result compilation, Gazette, DMC, Transcripts, correction approvals. |
| 6 | `accountant` | Accountant | Single Assigned College | Fee structures, fee vouchers/challans, payment collection, concessions, student ledgers, daily cash & financial reports. |
| 7 | `hod` | Head of Department (HOD) | Assigned Department(s) | Department courses, study schemes, teacher course allocations, timetable review, departmental marks verification. |
| 8 | `teacher` | Teacher / Faculty | Assigned Course Offerings | View allocated classes, mark subject attendance, enter draft/submitted marks, view student rosters. |
| 9 | `student` | Student | Own Records Only | View own profile, enrolled courses, timetable, attendance, fee vouchers/ledger, published results/DMC after library clearance, and library books. |
| 10 | `librarian` | Librarian | Single Assigned College | Manage the assigned college's book catalog, circulation, returns, borrower clearance, and library fines; cannot edit student, HR, exam, or finance records. |

---

## 2. Permission Matrix by Module

Legend: **C** = Create, **R** = Read, **U** = Update, **D** = Delete/Deactivate, **A** = Approve/Verify, **Own** = Own records only, **Dept** = Department scope only, **—** = No access.

| Module / Capability | Super Admin | College Admin | Principal | Admission Officer | Exam Controller | Accountant | HOD | Teacher | Student | Librarian |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Colleges & Platform** | C R U D A | R (own) | R (own) | — | — | — | — | — | — | — |
| **Subscriptions (Future)** | C R U D | R (own) | R (own) | — | — | — | — | — | — | — |
| **College Settings** | R U | R U | R | — | — | — | — | — | — | — |
| **Users & Role Assignment** | C R U D | C R U D | R | — | — | — | — | — | — | — |
| **College Structure Setup (Departments, Programs, Sessions, Semesters, Sections)** | C R U D | C R U D | R | R | R | R | C (Dept) | R | R | — |
| **Courses & Study Schemes** | C R U D | C R U D | R A | R | R | — | C R U (Dept) | R | R | — |
| **Course Allocation & Timetable** | C R U D | C R U D | R | — | R | — | C R U (Dept) | R (Own) | R (Own) | — |
| **Admissions & Student Profiles** | C R U D A | C R U D A | R | C R U D A | R | R | R (Dept) | R (Class) | R (Own) | R |
| **Transfer & Previous Records** | C R U D A | C R U D A | R A | C R U D A | R | — | R (Dept) | — | R (Own) | — |
| **Examinations Setup** | C R U D A | C R U D A | R A | — | C R U D A | — | R | C R U (Assigned) | R (Schedule) | — |
| **Marks Entry** | C R U D | C R U D | — | — | R U | — | R | C R U (Assigned) | — | — |
| **Marks Verification & Lock** | — | — | R | — | R U A | — | A (Dept) | — | — | — |
| **Results, Gazette, DMC, Transcript** | C R U D A | C R U D A | R A | — | C R U D A | — | R (Dept) | R (Own course) | R (Published Own) | — |
| **Result Correction History** | R | R | R A | — | C R A | — | R | — | — | — |
| **Fee Structures & Vouchers** | R | R | R | R (Admission) | — | C R U D | — | — | R (Own) | — |
| **Fee Payments & Concessions** | R | R A | R A | — | — | C R U A | — | — | R (Own) | — |
| **Student Attendance** | C R U D | C R U D | R | — | R | — | R (Dept) | C R U (Assigned) | R (Own) | — |
| **HR, Staff & Leave** | C R U D | C R U D | R A | — | — | R (Payroll) | R A (Dept) | R/Leave (Own) | — | R/Leave (Own) |
| **Library Catalog & Circulation** | C R U D | R | R | — | — | — | — | R (Own) | R (Own) | C R U D |
| **Audit Logs** | R (All) | R (Own College) | R (Own College) | — | — | — | — | — | — | — |

---

## 3. Enforcement Rules

1. **Multi-Role Users:** A user may hold multiple roles in one college (e.g., `teacher` + `hod`). Effective permissions are the union of active roles within the selected `institution_id`.
2. **Cross-College Denial:** Even a `college_admin` has zero visibility into any other college's `institution_id`.
3. **Immutable Audit:** Role grants, revocations, result verifications, mark corrections, and fee receipts always record `actor_user_id` and timestamp.
4. **No Frontend-Only Guards:** Route protection and UI button hiding are for UX only; every server action, API route, and PostgreSQL RLS policy enforces authorization independently.
5. **Library Clearance:** An active library loan or unpaid overdue fine blocks student DMC/transcript release and graduation, migration, or withdrawal status changes. The same outstanding balance blocks employee resignation, retirement, termination, transfer, and relieving-certificate generation.
