# Quick Campus ERP — Database Design Document

- **Database Engine:** PostgreSQL 17 (hosted on Supabase — Project Ref `jnqicrrbbjrxmacbaauq`)
- **Tenancy Model:** Centralized multi-college schema with mandatory `institution_id` isolation and PostgreSQL Row-Level Security (RLS).
- **Status:** Blueprint / Migration Plan (NOT YET APPLIED to Supabase — requires explicit approval before running migrations).

---

## 1. PostgreSQL & Supabase Design Standards

Following Supabase PostgreSQL best practices:
1. **Primary Keys:** Use `bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY` for internal domain tables (sequential, compact, zero index fragmentation). `profiles.id` uses `uuid` referencing `auth.users(id)`.
2. **Data Types:**
   - `timestamptz` for all timestamps (UTC-normalized).
   - `text` with `CHECK` constraints (or Postgres `ENUM`s) instead of arbitrary `varchar(n)`.
   - `numeric(12,2)` for all currency/fee amounts and `numeric(6,2)` / `numeric(4,2)` for marks/GPA/CGPA (exact decimal arithmetic, never `float`).
3. **Foreign Key & Tenant Indexes:** Every foreign key column and every `(institution_id, ...)` lookup path receives an explicit B-tree index.
4. **Standard Audit Columns:** Core tables include `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`, `created_by uuid REFERENCES auth.users(id)`, `updated_by uuid REFERENCES auth.users(id)`.
5. **RLS Performance & Security:**
   - RLS enabled (`ENABLE ROW LEVEL SECURITY`) on every public table.
   - Helper functions (`private.is_platform_super_admin()`, `private.current_user_institution_ids()`, `private.has_institution_role(...)`) live in a non-exposed `private` schema with `SET search_path = ''`, explicit `(select auth.uid())` checks, and `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated`.
   - Policies wrap `auth.uid()` and helper calls in `(select ...)` so PostgreSQL evaluates them once per statement instead of per row.
   - Views use `WITH (security_invoker = true)` so caller RLS is always respected.

---

## 2. Logical Table Groups (35+ Tables)

### A. Platform & Multi-College Core (Central + Tenant Root)
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 1 | `subscription_plans` | Platform | Future SaaS plans, limits (max students, max staff, enabled modules), pricing. |
| 2 | `institutions` | Platform | Registered colleges (`code`, `name`, `slug`, `logo_url`, `status`, `city`, `affiliation`, `principal_name`). |
| 3 | `institution_subscriptions` | Tenant | Links an institution to a `subscription_plan`, billing period, and status. |
| 4 | `institution_settings` | Tenant | College-specific configuration: grading policy mode, attendance threshold, challan prefix, academic defaults (`jsonb` + typed columns). |

### B. Identity, Profiles & RBAC
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 5 | `profiles` | User | Extends `auth.users` (`id uuid PK`, `full_name`, `email`, `phone`, `avatar_url`, `default_institution_id`, `is_platform_super_admin`, `is_active`). |
| 6 | `roles` | Platform/System | Master role catalog (`platform_super_admin`, `college_admin`, `principal`, `admission_officer`, `exam_controller`, `accountant`, `hod`, `teacher`, `student`, `librarian`). |
| 7 | `permissions` | Platform/System | Granular permission keys (`module.resource.action`, e.g., `exams.marks.verify`). |
| 8 | `role_permissions` | Platform/System | Maps roles to default permissions. |
| 9 | `user_roles` | Tenant (nullable for platform role) | Assigns a `user_id` a `role_id` within an `institution_id` (and optional `department_id` for HOD), with `is_active`. |

### C. Academic Structure
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 10 | `departments` | Tenant | Academic departments (`code`, `name`, `hod_employee_id`). |
| 11 | `programs` | Tenant | Degree programs (`code`, `name`, `degree_level`: `BS`, `ADP`, `OTHER`, `total_semesters`, `min_credit_hours`). |
| 12 | `academic_sessions` | Tenant | Intakes/batches (e.g., `Fall 2026`, `2026-2030`, `start_date`, `end_date`, `is_current`). |
| 13 | `semesters` | Tenant | Semester terms per session/program (`semester_number`, `title`, `start_date`, `end_date`, `status`). |
| 14 | `sections` | Tenant | Class sections (`name`, e.g., `Morning-A`, `Evening-B`, `capacity`). |
| 15 | `courses` | Tenant | Course catalog (`course_code`, `title`, `credit_hours`, `theory_credits`, `lab_credits`, `department_id`). |
| 16 | `study_schemes` | Tenant | Program curriculum mapping courses to semesters (`program_id`, `session_id`, `semester_number`, `course_id`, `is_elective`). |
| 17 | `course_offerings` | Tenant | Active course instances in a semester/section (`course_id`, `semester_id`, `section_id`, `max_marks`). |
| 18 | `course_allocations` | Tenant | Assigns teachers to `course_offerings`. |
| 19 | `timetables` | Tenant | Weekly class schedule slots (`course_offering_id`, `day_of_week`, `start_time`, `end_time`, `room`). |

### D. Students, Admissions & Transfers
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 20 | `students` | Tenant | Master student profile (`registration_no` unique per institution, `full_name`, `father_name`, `cnic_or_bform`, `dob`, `gender`, `email`, `phone`, `address`, `photo_url`, `status`: `active`/`graduated`/`withdrawn`/`suspended`/`migrated_out`, `is_transfer_student`). |
| 21 | `student_enrollments` | Tenant | Links student to `program_id`, `academic_session_id`, `current_semester_id`, `section_id`, `roll_no`, `admission_date`, `status`. |
| 22 | `previous_academic_records` | Tenant | Prior education (Matric/SSC, Inter/HSSC, prior degree: `qualification_level`, `board_or_university`, `passing_year`, `roll_no`, `total_marks`, `obtained_marks`, `percentage`). |
| 23 | `transfer_records` | Tenant | Migration / transfer details (`previous_institution`, `noc_reference`, `transfer_date`, `total_transferred_credits`, `approval_status`, `notes`). |
| 24 | `transferred_course_credits` | Tenant | Course-by-course transferred credit & grade equivalency mapped to `course_id` (`external_course_code`, `external_course_title`, `credits_awarded`, `external_marks_or_grade`, `include_in_cgpa`). |
| 25 | `student_documents` | Tenant | Storage references for CNIC, transcripts, NOC, domicile, photographs. |

### E. Examinations, Grading & Results
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 26 | `grading_policies` | Tenant | Configurable grading policy header (`name`, `program_id` nullable, `cgpa_scale`, `repeat_course_rule`, `include_transfer_in_cgpa`, `is_active`). |
| 27 | `grading_scale_rules` | Tenant | Percentage ranges -> letter grade, grade point, pass/fail flag (`min_pct`, `max_pct`, `letter_grade`, `grade_point`, `is_passing`). |
| 28 | `examinations` | Tenant | Exam cycle (`semester_id`, `title`, `exam_type`: `midterm`/`final`/`practical`/`supplementary`, `start_date`, `end_date`, `status`: `draft`/`scheduled`/`marks_open`/`published`/`locked`). |
| 29 | `assessments` | Tenant | Assessment components per `course_offering_id` & `examination_id` (`component_type`: `midterm`/`final`/`practical`/`sessional`, `max_marks`, `weightage_pct`, `passing_marks`). |
| 30 | `marks` | Tenant | Student marks per `assessment_id` (`student_id`, `obtained_marks`, `is_absent`, `verification_status`: `draft`/`submitted`/`verified`/`locked`, `entered_by`, `verified_by`, `verified_at`). |
| 31 | `results` | Tenant | Compiled course/semester results (`student_id`, `semester_id`, `course_offering_id`, `total_obtained`, `total_max`, `percentage`, `letter_grade`, `grade_point`, `credit_hours`, `quality_points`, `semester_gpa`, `cumulative_cgpa`, `status`). |
| 32 | `result_correction_history` | Tenant | Immutable audit trail of any post-submission/post-publication mark or result correction (`marks_id`/`result_id`, `old_value`, `new_value`, `reason`, `requested_by`, `approved_by`, `created_at`). |

### F. Finance & Fee Management
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 33 | `fee_structures` | Tenant | Fee templates per program/session/semester (`fee_head`: `admission`/`tuition`/`semester`/`exam`/`other`, `amount`, `is_recurring`). |
| 34 | `fee_concessions` | Tenant | Scholarships and fee waivers assigned to students (`title`, `discount_type`: `percentage`/`fixed`, `value`, `approved_by`). |
| 35 | `fee_vouchers` | Tenant | Generated fee challans (`voucher_no` unique per institution, `student_id`, `semester_id`, `gross_amount`, `concession_amount`, `net_amount`, `paid_amount`, `due_date`, `status`: `unpaid`/`partial`/`paid`/`cancelled`). |
| 36 | `fee_payments` | Tenant | Payment receipts (`voucher_id`, `amount`, `payment_method`: `cash`/`bank`/`online`, `receipt_no`, `reference_no`, `paid_at`, `received_by`). |

### G. Attendance, HR & Library
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 37 | `employees` | Tenant | Unified HR record for teachers & staff (`employee_code`, `profile_id`, `department_id`, `designation`, `employee_type`: `faculty`/`staff`, `joining_date`, `base_salary`, `status`). |
| 38 | `teachers` | Tenant | Faculty-specific academic metadata (`employee_id`, `qualification`, `specialization`, `is_visiting`). |
| 39 | `attendance` | Tenant | Daily/subject attendance (`institution_id`, `attendance_date`, `subject_type`: `student`/`employee`, `student_id` or `employee_id`, `course_offering_id` nullable, `status`: `present`/`absent`/`late`/`leave`, `marked_by`). |
| 40 | `leave_records` | Tenant | Employee/student leave applications (`employee_id`, `leave_type`, `start_date`, `end_date`, `reason`, `status`, `approved_by`). |
| 41 | `salary_records` | Tenant | Monthly payroll register (`employee_id`, `month_year`, `gross_salary`, `deductions`, `net_salary`, `paid_at`, `status`). |
| 42 | `books` | Tenant | Library book inventory (`accession_no`, `isbn`, `title`, `author`, `category`, `total_copies`, `available_copies`). |
| 43 | `book_issues` | Tenant | Circulation & fine tracking (`book_id`, `student_id`, `employee_id`, `issued_at`, `due_at`, `returned_at`, `fine_amount`, `fine_paid`). |

### H. Notifications & System Audit
| # | Table | Scope | Purpose |
|---|-------|-------|---------|
| 44 | `notifications` | Tenant/User | In-app announcements and alerts (`institution_id` nullable for platform-wide, `recipient_user_id`, `title`, `body`, `category`, `read_at`). |
| 45 | `audit_logs` | Platform/Tenant | Immutable append-only audit log (`institution_id` nullable, `actor_user_id`, `action`, `entity_type`, `entity_id`, `old_data` `jsonb`, `new_data` `jsonb`, `ip_address`, `created_at`). |

---

## 3. Key Relationships & Constraints

- **Tenant Integrity:** Composite unique keys `(institution_id, registration_no)` on `students`, `(institution_id, course_code)` on `courses`, `(institution_id, voucher_no)` on `fee_vouchers`, and `(institution_id, code)` on `departments` & `programs`.
- **Enrollment Uniqueness:** `UNIQUE (institution_id, student_id, program_id, academic_session_id)` prevents duplicate active enrollments.
- **Marks Uniqueness:** `UNIQUE (institution_id, assessment_id, student_id)` ensures one mark record per student per assessment component.
- **Non-Negative Checks:** `CHECK (credit_hours > 0)`, `CHECK (obtained_marks >= 0)`, `CHECK (net_amount >= 0)`, `CHECK (available_copies >= 0 AND available_copies <= total_copies)`.

---

## 4. Row-Level Security (RLS) Policy Blueprint

Every tenant table enforces:
1. **Platform Super Admin Override:** Permitted when `(select private.is_platform_super_admin())` is `true` (logged in `audit_logs`).
2. **Institution Isolation:** `institution_id IN (select private.current_user_institution_ids())`.
3. **Role-Scoped Mutations:** Write policies check `private.has_institution_role(institution_id, ARRAY['college_admin', ...])`.
4. **Student Self-Service Isolation:** Users with only the `student` role can `SELECT` only rows where `student_id` maps to their own `profiles.id` (for marks, published results, fee vouchers, attendance, library issues).

---

## 5. Migration Plan Policy

No migrations will be executed against `jnqicrrbbjrxmacbaauq` until:
1. Phase 1 UI/blueprint foundation is verified.
2. The exact SQL migration files in `supabase/migrations/` are presented to the user.
3. Explicit user approval is granted.
