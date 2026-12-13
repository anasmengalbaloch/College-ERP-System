-- ============================================================================
-- Quick Campus ERP — Migration 0003: Exams, Finance, Attendance, HR & Library
-- Target Engine: PostgreSQL 17 (Supabase Project: jnqicrrbbjrxmacbaauq)
-- Status: Prepared for Review (DO NOT apply without explicit user approval)
-- ============================================================================

-- 1. Configurable Grading Policies & Scale Rules (Never hardcoded)
CREATE TABLE public.grading_policies (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  program_id bigint REFERENCES public.programs(id) ON DELETE SET NULL,
  name text NOT NULL,
  cgpa_scale numeric(4,2) NOT NULL DEFAULT 4.00 CHECK (cgpa_scale > 0),
  passing_percentage numeric(5,2) NOT NULL DEFAULT 50.00
    CHECK (passing_percentage >= 0 AND passing_percentage <= 100),
  percentage_rounding text NOT NULL DEFAULT 'two_decimals'
    CHECK (percentage_rounding IN ('two_decimals', 'nearest_integer')),
  repeat_course_rule text NOT NULL DEFAULT 'latest_attempt'
    CHECK (repeat_course_rule IN ('latest_attempt', 'highest_grade', 'average_attempts')),
  include_transfer_in_cgpa boolean NOT NULL DEFAULT false,
  require_separate_mid_final_pass boolean NOT NULL DEFAULT false,
  report_marks_on_transcript boolean NOT NULL DEFAULT true,
  promotion_cgpa_by_semester numeric(4,2)[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  confirmed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX grading_policies_institution_active_idx
  ON public.grading_policies (institution_id, is_active);
CREATE INDEX grading_policies_program_id_idx ON public.grading_policies (program_id);
CREATE INDEX grading_policies_confirmed_by_idx ON public.grading_policies (confirmed_by);

CREATE TRIGGER trg_grading_policies_updated_at
  BEFORE UPDATE ON public.grading_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.grading_scale_rules (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  grading_policy_id bigint NOT NULL REFERENCES public.grading_policies(id) ON DELETE CASCADE,
  min_percentage numeric(5,2) NOT NULL CHECK (min_percentage >= 0 AND min_percentage <= 100),
  max_percentage numeric(5,2) NOT NULL CHECK (max_percentage >= min_percentage AND max_percentage <= 100),
  letter_grade text NOT NULL,
  grade_point numeric(4,2) NOT NULL CHECK (grade_point >= 0),
  grade_point_increment numeric(4,2) NOT NULL DEFAULT 0 CHECK (grade_point_increment >= 0),
  is_passing boolean NOT NULL DEFAULT true,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX grading_scale_rules_institution_policy_idx
  ON public.grading_scale_rules (institution_id, grading_policy_id);
CREATE INDEX grading_scale_rules_policy_id_idx ON public.grading_scale_rules (grading_policy_id);

-- 2. Examinations
CREATE TABLE public.examinations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  semester_id bigint NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  grading_policy_id bigint REFERENCES public.grading_policies(id) ON DELETE RESTRICT,
  title text NOT NULL,
  exam_type text NOT NULL CHECK (exam_type IN ('midterm', 'final', 'practical', 'supplementary', 'consolidated')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'marks_open', 'verified', 'published', 'locked')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX examinations_institution_semester_idx
  ON public.examinations (institution_id, semester_id, status);
CREATE INDEX examinations_semester_id_idx ON public.examinations (semester_id);
CREATE INDEX examinations_grading_policy_id_idx ON public.examinations (grading_policy_id);
CREATE INDEX examinations_created_by_idx ON public.examinations (created_by);
CREATE INDEX examinations_approved_by_idx ON public.examinations (approved_by);

CREATE TRIGGER trg_examinations_updated_at
  BEFORE UPDATE ON public.examinations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Assessments (Midterm / Final / Practical / Sessional components per offering)
CREATE TABLE public.assessments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  examination_id bigint NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
  course_offering_id bigint NOT NULL REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  component_type text NOT NULL CHECK (component_type IN ('midterm', 'final', 'practical', 'sessional', 'quiz', 'assignment', 'viva')),
  title text NOT NULL,
  max_marks numeric(6,2) NOT NULL CHECK (max_marks > 0),
  weightage_pct numeric(5,2) NOT NULL CHECK (weightage_pct > 0 AND weightage_pct <= 100),
  passing_marks numeric(6,2) NOT NULL DEFAULT 0 CHECK (passing_marks >= 0 AND passing_marks <= max_marks),
  exam_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX assessments_institution_exam_idx
  ON public.assessments (institution_id, examination_id, course_offering_id);
CREATE INDEX assessments_examination_id_idx ON public.assessments (examination_id);
CREATE INDEX assessments_course_offering_id_idx ON public.assessments (course_offering_id);

CREATE TRIGGER trg_assessments_updated_at
  BEFORE UPDATE ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Marks Entry & Verification Workflow
CREATE TABLE public.marks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  assessment_id bigint NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  course_offering_id bigint NOT NULL REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  obtained_marks numeric(6,2) NOT NULL DEFAULT 0 CHECK (obtained_marks >= 0),
  is_absent boolean NOT NULL DEFAULT false,
  is_exempted boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'draft'
    CHECK (verification_status IN ('draft', 'submitted', 'verified', 'locked')),
  entered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, assessment_id, student_id)
);

CREATE INDEX marks_institution_offering_idx ON public.marks (institution_id, course_offering_id);
CREATE INDEX marks_assessment_id_idx ON public.marks (assessment_id);
CREATE INDEX marks_course_offering_id_idx ON public.marks (course_offering_id);
CREATE INDEX marks_student_id_idx ON public.marks (student_id);
CREATE INDEX marks_entered_by_idx ON public.marks (entered_by);
CREATE INDEX marks_verified_by_idx ON public.marks (verified_by);

CREATE TRIGGER trg_marks_updated_at
  BEFORE UPDATE ON public.marks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Compiled Course & Semester Results (GPA / CGPA)
CREATE TABLE public.results (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  examination_id bigint NOT NULL REFERENCES public.examinations(id) ON DELETE CASCADE,
  semester_id bigint NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  course_offering_id bigint NOT NULL REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  total_max_marks numeric(6,2) NOT NULL CHECK (total_max_marks > 0),
  total_obtained_marks numeric(6,2) NOT NULL CHECK (total_obtained_marks >= 0),
  percentage numeric(5,2) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  letter_grade text NOT NULL,
  grade_point numeric(4,2) NOT NULL CHECK (grade_point >= 0),
  credit_hours numeric(3,1) NOT NULL CHECK (credit_hours > 0),
  quality_points numeric(6,2) NOT NULL CHECK (quality_points >= 0),
  semester_gpa numeric(4,2) CHECK (semester_gpa IS NULL OR semester_gpa >= 0),
  cumulative_cgpa numeric(4,2) CHECK (cumulative_cgpa IS NULL OR cumulative_cgpa >= 0),
  is_repeat boolean NOT NULL DEFAULT false,
  is_pass boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'compiled'
    CHECK (status IN ('compiled', 'verified', 'published', 'locked')),
  published_at timestamptz,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, examination_id, course_offering_id, student_id)
);

CREATE INDEX results_institution_student_semester_idx
  ON public.results (institution_id, student_id, semester_id);
CREATE INDEX results_examination_id_idx ON public.results (examination_id);
CREATE INDEX results_semester_id_idx ON public.results (semester_id);
CREATE INDEX results_course_offering_id_idx ON public.results (course_offering_id);
CREATE INDEX results_student_id_idx ON public.results (student_id);
CREATE INDEX results_approved_by_idx ON public.results (approved_by);

CREATE TRIGGER trg_results_updated_at
  BEFORE UPDATE ON public.results
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Immutable Result Correction History
CREATE TABLE public.result_correction_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  marks_id bigint REFERENCES public.marks(id) ON DELETE SET NULL,
  result_id bigint REFERENCES public.results(id) ON DELETE SET NULL,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  old_marks numeric(6,2),
  new_marks numeric(6,2),
  old_grade text,
  new_grade text,
  reason text NOT NULL,
  requested_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX result_correction_history_institution_student_idx
  ON public.result_correction_history (institution_id, student_id, created_at DESC);
CREATE INDEX result_correction_history_marks_id_idx ON public.result_correction_history (marks_id);
CREATE INDEX result_correction_history_result_id_idx ON public.result_correction_history (result_id);
CREATE INDEX result_correction_history_student_id_idx ON public.result_correction_history (student_id);
CREATE INDEX result_correction_history_requested_by_idx ON public.result_correction_history (requested_by);
CREATE INDEX result_correction_history_approved_by_idx ON public.result_correction_history (approved_by);

-- 7. Finance: Fee Structures, Concessions, Vouchers (Challans) & Payments
CREATE TABLE public.fee_structures (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  program_id bigint REFERENCES public.programs(id) ON DELETE CASCADE,
  academic_session_id bigint REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  semester_number integer CHECK (semester_number IS NULL OR semester_number >= 1),
  level text CHECK (level IN ('intermediate', 'bs')),
  category text CHECK (category IN ('science', 'arts')),
  fee_head text NOT NULL CHECK (fee_head IN ('admission', 'tuition', 'semester', 'examination', 'registration', 'library', 'other')),
  title text NOT NULL,
  amount_pkr numeric(12,2) NOT NULL CHECK (amount_pkr >= 0),
  is_recurring boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX fee_structures_institution_program_idx
  ON public.fee_structures (institution_id, program_id, is_active);
CREATE INDEX fee_structures_program_id_idx ON public.fee_structures (program_id);
CREATE INDEX fee_structures_session_id_idx ON public.fee_structures (academic_session_id);

CREATE TRIGGER trg_fee_structures_updated_at
  BEFORE UPDATE ON public.fee_structures
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.fee_concessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  title text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value >= 0),
  valid_from date NOT NULL,
  valid_until date,
  is_active boolean NOT NULL DEFAULT true,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX fee_concessions_institution_student_idx
  ON public.fee_concessions (institution_id, student_id, is_active);
CREATE INDEX fee_concessions_student_id_idx ON public.fee_concessions (student_id);
CREATE INDEX fee_concessions_approved_by_idx ON public.fee_concessions (approved_by);

CREATE TRIGGER trg_fee_concessions_updated_at
  BEFORE UPDATE ON public.fee_concessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.fee_vouchers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  semester_id bigint REFERENCES public.semesters(id) ON DELETE SET NULL,
  voucher_no text NOT NULL,
  issue_date date NOT NULL DEFAULT current_date,
  due_date date NOT NULL,
  gross_amount_pkr numeric(12,2) NOT NULL CHECK (gross_amount_pkr >= 0),
  concession_amount_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (concession_amount_pkr >= 0),
  late_fee_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (late_fee_pkr >= 0),
  net_amount_pkr numeric(12,2) GENERATED ALWAYS AS (
    GREATEST(gross_amount_pkr - concession_amount_pkr + late_fee_pkr, 0)
  ) STORED,
  paid_amount_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount_pkr >= 0),
  status text NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('unpaid', 'partial', 'paid', 'cancelled')),
  approval_status text NOT NULL DEFAULT 'approved'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, voucher_no),
  CHECK (due_date >= issue_date)
);

CREATE INDEX fee_vouchers_institution_student_idx
  ON public.fee_vouchers (institution_id, student_id, status);
CREATE INDEX fee_vouchers_student_id_idx ON public.fee_vouchers (student_id);
CREATE INDEX fee_vouchers_semester_id_idx ON public.fee_vouchers (semester_id);
CREATE INDEX fee_vouchers_created_by_idx ON public.fee_vouchers (created_by);

CREATE TRIGGER trg_fee_vouchers_updated_at
  BEFORE UPDATE ON public.fee_vouchers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.fee_payments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  voucher_id bigint NOT NULL REFERENCES public.fee_vouchers(id) ON DELETE RESTRICT,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  receipt_no text NOT NULL,
  amount_pkr numeric(12,2) NOT NULL CHECK (amount_pkr > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'bank_challan', 'bank_transfer', 'online')),
  bank_reference text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  received_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, receipt_no)
);

CREATE INDEX fee_payments_institution_paid_idx
  ON public.fee_payments (institution_id, paid_at DESC);
CREATE INDEX fee_payments_voucher_id_idx ON public.fee_payments (voucher_id);
CREATE INDEX fee_payments_student_id_idx ON public.fee_payments (student_id);
CREATE INDEX fee_payments_received_by_idx ON public.fee_payments (received_by);

-- 8. Attendance (Student & Employee)
CREATE TABLE public.attendance (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  subject_type text NOT NULL CHECK (subject_type IN ('student', 'employee')),
  student_id bigint REFERENCES public.students(id) ON DELETE CASCADE,
  employee_id bigint REFERENCES public.employees(id) ON DELETE CASCADE,
  course_offering_id bigint REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'leave')),
  is_locked boolean NOT NULL DEFAULT false,
  marked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_subject_target_chk CHECK (
    (subject_type = 'student' AND student_id IS NOT NULL AND employee_id IS NULL)
    OR (subject_type = 'employee' AND employee_id IS NOT NULL AND student_id IS NULL)
  )
);

CREATE UNIQUE INDEX attendance_student_unique_idx
  ON public.attendance (institution_id, attendance_date, student_id, COALESCE(course_offering_id, 0))
  WHERE subject_type = 'student';

CREATE UNIQUE INDEX attendance_employee_unique_idx
  ON public.attendance (institution_id, attendance_date, employee_id)
  WHERE subject_type = 'employee';

CREATE INDEX attendance_institution_date_idx
  ON public.attendance (institution_id, attendance_date DESC);
CREATE INDEX attendance_student_id_idx ON public.attendance (student_id);
CREATE INDEX attendance_employee_id_idx ON public.attendance (employee_id);
CREATE INDEX attendance_course_offering_id_idx ON public.attendance (course_offering_id);
CREATE INDEX attendance_marked_by_idx ON public.attendance (marked_by);

CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. HR: Leave Records & Salary Records
CREATE TABLE public.leave_records (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  employee_id bigint NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type text NOT NULL CHECK (leave_type IN ('casual', 'medical', 'earned', 'academic', 'unpaid')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX leave_records_institution_employee_idx
  ON public.leave_records (institution_id, employee_id, status);
CREATE INDEX leave_records_employee_id_idx ON public.leave_records (employee_id);
CREATE INDEX leave_records_approved_by_idx ON public.leave_records (approved_by);

CREATE TRIGGER trg_leave_records_updated_at
  BEFORE UPDATE ON public.leave_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.salary_records (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  employee_id bigint NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  salary_month date NOT NULL, -- Normalized to first day of month (YYYY-MM-01)
  gross_salary_pkr numeric(12,2) NOT NULL CHECK (gross_salary_pkr >= 0),
  allowances_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (allowances_pkr >= 0),
  deductions_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (deductions_pkr >= 0),
  net_salary_pkr numeric(12,2) GENERATED ALWAYS AS (
    GREATEST(gross_salary_pkr + allowances_pkr - deductions_pkr, 0)
  ) STORED,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'paid')),
  paid_at timestamptz,
  processed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, employee_id, salary_month)
);

CREATE INDEX salary_records_institution_month_idx
  ON public.salary_records (institution_id, salary_month DESC);
CREATE INDEX salary_records_employee_id_idx ON public.salary_records (employee_id);
CREATE INDEX salary_records_processed_by_idx ON public.salary_records (processed_by);

CREATE TRIGGER trg_salary_records_updated_at
  BEFORE UPDATE ON public.salary_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Library: Books & Book Issues
CREATE TABLE public.books (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  accession_no text NOT NULL,
  isbn text,
  title text NOT NULL,
  author text NOT NULL,
  publisher text,
  edition text,
  category text NOT NULL,
  total_copies integer NOT NULL DEFAULT 1 CHECK (total_copies >= 0),
  available_copies integer NOT NULL DEFAULT 1 CHECK (available_copies >= 0 AND available_copies <= total_copies),
  shelf_location text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, accession_no)
);

CREATE INDEX books_institution_category_idx ON public.books (institution_id, category);

CREATE TRIGGER trg_books_updated_at
  BEFORE UPDATE ON public.books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.book_issues (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  book_id bigint NOT NULL REFERENCES public.books(id) ON DELETE RESTRICT,
  borrower_type text NOT NULL CHECK (borrower_type IN ('student', 'employee')),
  student_id bigint REFERENCES public.students(id) ON DELETE CASCADE,
  employee_id bigint REFERENCES public.employees(id) ON DELETE CASCADE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL,
  returned_at timestamptz,
  fine_amount_pkr numeric(10,2) NOT NULL DEFAULT 0 CHECK (fine_amount_pkr >= 0),
  fine_paid boolean NOT NULL DEFAULT false,
  issued_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT book_issues_borrower_chk CHECK (
    (borrower_type = 'student' AND student_id IS NOT NULL AND employee_id IS NULL)
    OR (borrower_type = 'employee' AND employee_id IS NOT NULL AND student_id IS NULL)
  )
);

CREATE INDEX book_issues_institution_due_idx ON public.book_issues (institution_id, due_at) WHERE returned_at IS NULL;
CREATE INDEX book_issues_book_id_idx ON public.book_issues (book_id);
CREATE INDEX book_issues_student_id_idx ON public.book_issues (student_id);
CREATE INDEX book_issues_employee_id_idx ON public.book_issues (employee_id);
CREATE INDEX book_issues_issued_by_idx ON public.book_issues (issued_by);

CREATE TRIGGER trg_book_issues_updated_at
  BEFORE UPDATE ON public.book_issues
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Enable Row Level Security & Define Strict Role-Scoped Policies
-- ============================================================================

ALTER TABLE public.grading_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_scale_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.examinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.result_correction_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_concessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_issues ENABLE ROW LEVEL SECURITY;

-- Grading policies & rules
CREATE POLICY grading_policies_select ON public.grading_policies
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY grading_policies_manage ON public.grading_policies
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller'])));

CREATE POLICY grading_scale_rules_select ON public.grading_scale_rules
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY grading_scale_rules_manage ON public.grading_scale_rules
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller'])));

-- Examinations & Assessments
CREATE POLICY examinations_select ON public.examinations
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY examinations_manage ON public.examinations
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller', 'principal'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller', 'principal'])));

CREATE POLICY assessments_select ON public.assessments
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY assessments_manage ON public.assessments
  FOR ALL TO authenticated
  USING (
    (SELECT private.has_institution_role(institution_id, ARRAY['exam_controller']))
    OR (SELECT private.is_teacher_for_offering(course_offering_id))
  )
  WITH CHECK (
    (SELECT private.has_institution_role(institution_id, ARRAY['exam_controller']))
    OR (SELECT private.is_teacher_for_offering(course_offering_id))
  );

-- Marks: teachers only for allocated offerings & never after verified/locked; exam_controller verifies/locks
CREATE POLICY marks_select ON public.marks
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['exam_controller', 'hod', 'principal']))
    OR (SELECT private.is_teacher_for_offering(course_offering_id))
    OR (
      student_id IN (SELECT private.current_user_student_ids())
      AND verification_status IN ('verified', 'locked')
    )
  );

CREATE POLICY marks_insert ON public.marks
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_institution_role(institution_id, ARRAY['exam_controller']))
    OR (
      verification_status IN ('draft', 'submitted')
      AND (SELECT private.is_teacher_for_offering(course_offering_id))
    )
  );

CREATE POLICY marks_update ON public.marks
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_institution_role(institution_id, ARRAY['exam_controller', 'hod']))
    OR (
      verification_status IN ('draft', 'submitted')
      AND (SELECT private.is_teacher_for_offering(course_offering_id))
    )
  )
  WITH CHECK (
    (SELECT private.has_institution_role(institution_id, ARRAY['exam_controller', 'hod']))
    OR (
      verification_status IN ('draft', 'submitted')
      AND (SELECT private.is_teacher_for_offering(course_offering_id))
    )
  );

-- Results: students see only published/locked own results
CREATE POLICY results_select ON public.results
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'exam_controller', 'hod']))
    OR (SELECT private.is_teacher_for_offering(course_offering_id))
    OR (
      student_id IN (SELECT private.current_user_student_ids())
      AND status IN ('published', 'locked')
    )
  );

CREATE POLICY results_manage ON public.results
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['exam_controller', 'principal'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['exam_controller', 'principal'])));

-- Result correction history: immutable append-only
CREATE POLICY result_correction_history_select ON public.result_correction_history
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'exam_controller', 'hod']))
  );

CREATE POLICY result_correction_history_insert ON public.result_correction_history
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['exam_controller', 'principal'])));

-- Finance: structures, concessions, vouchers, payments
CREATE POLICY fee_structures_select ON public.fee_structures
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY fee_structures_manage ON public.fee_structures
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant'])));

CREATE POLICY fee_concessions_select ON public.fee_concessions
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'accountant']))
  );

CREATE POLICY fee_concessions_manage ON public.fee_concessions
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'accountant'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'accountant'])));

CREATE POLICY fee_vouchers_select ON public.fee_vouchers
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'accountant', 'admission_officer']))
  );

CREATE POLICY fee_vouchers_manage ON public.fee_vouchers
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant', 'admission_officer'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant', 'admission_officer'])));

-- fee_payments: append-only receipts
CREATE POLICY fee_payments_select ON public.fee_payments
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'accountant', 'admission_officer']))
  );

CREATE POLICY fee_payments_insert ON public.fee_payments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant', 'admission_officer'])));

-- Attendance
CREATE POLICY attendance_select ON public.attendance
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = attendance.employee_id AND e.profile_id = (SELECT auth.uid())
    )
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'exam_controller', 'hod']))
    OR (course_offering_id IS NOT NULL AND (SELECT private.is_teacher_for_offering(course_offering_id)))
  );

CREATE POLICY attendance_manage ON public.attendance
  FOR ALL TO authenticated
  USING (
    (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod']))
    OR (
      is_locked = false
      AND course_offering_id IS NOT NULL
      AND (SELECT private.is_teacher_for_offering(course_offering_id))
    )
  )
  WITH CHECK (
    (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod']))
    OR (
      is_locked = false
      AND course_offering_id IS NOT NULL
      AND (SELECT private.is_teacher_for_offering(course_offering_id))
    )
  );

-- HR: leave_records & salary_records
CREATE POLICY leave_records_select ON public.leave_records
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'hod']))
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_records.employee_id AND e.profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY leave_records_insert_own ON public.leave_records
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = leave_records.employee_id
        AND e.institution_id = leave_records.institution_id
        AND e.profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY leave_records_update_approve ON public.leave_records
  FOR UPDATE TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'hod'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'hod'])));

CREATE POLICY salary_records_select ON public.salary_records
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'accountant']))
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = salary_records.employee_id AND e.profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY salary_records_manage ON public.salary_records
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'accountant'])));

-- Library: books & book_issues
CREATE POLICY books_select ON public.books
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY books_manage ON public.books
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'librarian'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'librarian'])));

CREATE POLICY book_issues_select ON public.book_issues
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal', 'librarian']))
  );

CREATE POLICY book_issues_manage ON public.book_issues
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'librarian'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'librarian'])));
