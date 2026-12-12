-- ============================================================================
-- Quick Campus ERP — Migration 0002: Academic Structure, Faculty & Students
-- Target Engine: PostgreSQL 17 (Supabase Project: jnqicrrbbjrxmacbaauq)
-- Status: Prepared for Review (DO NOT apply without explicit user approval)
-- ============================================================================

-- 1. Departments
CREATE TABLE public.departments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  faculty_group text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, code)
);

CREATE INDEX departments_institution_active_idx ON public.departments (institution_id, is_active);
CREATE INDEX departments_created_by_idx ON public.departments (created_by);
CREATE INDEX departments_updated_by_idx ON public.departments (updated_by);

CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Employees (Unified HR record for Teachers & Non-Teaching Staff)
CREATE TABLE public.employees (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  department_id bigint REFERENCES public.departments(id) ON DELETE SET NULL,
  employee_code text NOT NULL,
  full_name text NOT NULL,
  cnic text,
  email text,
  phone text,
  designation text NOT NULL,
  employee_type text NOT NULL CHECK (employee_type IN ('faculty', 'staff', 'administration')),
  qualification text,
  experience_years numeric(4,1) NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  joining_date date NOT NULL,
  base_salary numeric(12,2) NOT NULL DEFAULT 0 CHECK (base_salary >= 0),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'on_leave', 'resigned', 'terminated', 'retired')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, employee_code)
);

CREATE INDEX employees_institution_status_idx ON public.employees (institution_id, status);
CREATE INDEX employees_profile_id_idx ON public.employees (profile_id);
CREATE INDEX employees_department_id_idx ON public.employees (department_id);
CREATE INDEX employees_created_by_idx ON public.employees (created_by);
CREATE INDEX employees_updated_by_idx ON public.employees (updated_by);

CREATE TRIGGER trg_employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Link department HOD back to employees after employees exists
ALTER TABLE public.departments
  ADD COLUMN hod_employee_id bigint REFERENCES public.employees(id) ON DELETE SET NULL;

CREATE INDEX departments_hod_employee_id_idx ON public.departments (hod_employee_id);

-- Link user_roles.department_scope_id to departments
ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_department_scope_fk
  FOREIGN KEY (department_scope_id) REFERENCES public.departments(id) ON DELETE CASCADE;

CREATE INDEX user_roles_department_scope_id_idx ON public.user_roles (department_scope_id);

-- 3. Teachers (Academic metadata extending employees)
CREATE TABLE public.teachers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  employee_id bigint NOT NULL UNIQUE REFERENCES public.employees(id) ON DELETE CASCADE,
  specialization text,
  highest_degree text,
  is_visiting boolean NOT NULL DEFAULT false,
  max_weekly_credit_hours integer CHECK (max_weekly_credit_hours IS NULL OR max_weekly_credit_hours > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX teachers_institution_id_idx ON public.teachers (institution_id);

CREATE TRIGGER trg_teachers_updated_at
  BEFORE UPDATE ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Degree Programs (BS, ADP, MS, Extensible)
CREATE TABLE public.programs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  department_id bigint NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  degree_level text NOT NULL CHECK (degree_level IN ('BS', 'ADP', 'MS', 'OTHER')),
  total_semesters integer NOT NULL CHECK (total_semesters >= 1 AND total_semesters <= 16),
  duration_years numeric(3,1) NOT NULL CHECK (duration_years > 0),
  min_credit_hours integer NOT NULL CHECK (min_credit_hours > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, code)
);

CREATE INDEX programs_institution_dept_idx ON public.programs (institution_id, department_id);
CREATE INDEX programs_department_id_idx ON public.programs (department_id);
CREATE INDEX programs_created_by_idx ON public.programs (created_by);
CREATE INDEX programs_updated_by_idx ON public.programs (updated_by);

CREATE TRIGGER trg_programs_updated_at
  BEFORE UPDATE ON public.programs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Academic Sessions (e.g., Fall 2026, 2026-2030)
CREATE TABLE public.academic_sessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  code text NOT NULL,
  title text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, code),
  CHECK (end_date >= start_date)
);

CREATE INDEX academic_sessions_institution_current_idx
  ON public.academic_sessions (institution_id, is_current);
CREATE INDEX academic_sessions_created_by_idx ON public.academic_sessions (created_by);

CREATE TRIGGER trg_academic_sessions_updated_at
  BEFORE UPDATE ON public.academic_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Semesters
CREATE TABLE public.semesters (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  academic_session_id bigint NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  program_id bigint REFERENCES public.programs(id) ON DELETE SET NULL,
  semester_number integer NOT NULL CHECK (semester_number >= 1 AND semester_number <= 16),
  title text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'active', 'frozen', 'completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX semesters_institution_session_idx
  ON public.semesters (institution_id, academic_session_id, status);
CREATE INDEX semesters_academic_session_id_idx ON public.semesters (academic_session_id);
CREATE INDEX semesters_program_id_idx ON public.semesters (program_id);

CREATE TRIGGER trg_semesters_updated_at
  BEFORE UPDATE ON public.semesters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Sections (Class / Shift divisions)
CREATE TABLE public.sections (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  program_id bigint NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  academic_session_id bigint NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  name text NOT NULL,
  shift text NOT NULL DEFAULT 'morning' CHECK (shift IN ('morning', 'evening', 'weekend')),
  capacity integer NOT NULL DEFAULT 50 CHECK (capacity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, program_id, academic_session_id, name)
);

CREATE INDEX sections_institution_program_idx ON public.sections (institution_id, program_id);
CREATE INDEX sections_program_id_idx ON public.sections (program_id);
CREATE INDEX sections_academic_session_id_idx ON public.sections (academic_session_id);

CREATE TRIGGER trg_sections_updated_at
  BEFORE UPDATE ON public.sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Courses (Subjects Catalog)
CREATE TABLE public.courses (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  department_id bigint NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  course_code text NOT NULL,
  title text NOT NULL,
  credit_hours numeric(3,1) NOT NULL CHECK (credit_hours > 0),
  theory_credits numeric(3,1) NOT NULL DEFAULT 3.0 CHECK (theory_credits >= 0),
  lab_credits numeric(3,1) NOT NULL DEFAULT 0.0 CHECK (lab_credits >= 0),
  prerequisite_course_id bigint REFERENCES public.courses(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, course_code)
);

CREATE INDEX courses_institution_dept_idx ON public.courses (institution_id, department_id);
CREATE INDEX courses_department_id_idx ON public.courses (department_id);
CREATE INDEX courses_prerequisite_id_idx ON public.courses (prerequisite_course_id);
CREATE INDEX courses_created_by_idx ON public.courses (created_by);
CREATE INDEX courses_updated_by_idx ON public.courses (updated_by);

CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Study Schemes (Session-wise Program Curriculum Blueprint)
CREATE TABLE public.study_schemes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  program_id bigint NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  academic_session_id bigint NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  semester_number integer NOT NULL CHECK (semester_number >= 1 AND semester_number <= 16),
  course_id bigint NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  is_elective boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, program_id, academic_session_id, semester_number, course_id)
);

CREATE INDEX study_schemes_institution_program_idx
  ON public.study_schemes (institution_id, program_id, academic_session_id);
CREATE INDEX study_schemes_program_id_idx ON public.study_schemes (program_id);
CREATE INDEX study_schemes_academic_session_id_idx ON public.study_schemes (academic_session_id);
CREATE INDEX study_schemes_course_id_idx ON public.study_schemes (course_id);

-- 10. Course Offerings (Active course instance per semester/section)
CREATE TABLE public.course_offerings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_id bigint NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  semester_id bigint NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  section_id bigint REFERENCES public.sections(id) ON DELETE SET NULL,
  max_marks numeric(6,2) NOT NULL DEFAULT 100.00 CHECK (max_marks > 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'locked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX course_offerings_unique_idx
  ON public.course_offerings (institution_id, course_id, semester_id, COALESCE(section_id, 0));

CREATE INDEX course_offerings_institution_semester_idx
  ON public.course_offerings (institution_id, semester_id);
CREATE INDEX course_offerings_course_id_idx ON public.course_offerings (course_id);
CREATE INDEX course_offerings_semester_id_idx ON public.course_offerings (semester_id);
CREATE INDEX course_offerings_section_id_idx ON public.course_offerings (section_id);

CREATE TRIGGER trg_course_offerings_updated_at
  BEFORE UPDATE ON public.course_offerings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Course Allocations (Teacher -> Course Offering)
CREATE TABLE public.course_allocations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id bigint NOT NULL REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  teacher_id bigint NOT NULL REFERENCES public.teachers(id) ON DELETE RESTRICT,
  is_primary boolean NOT NULL DEFAULT true,
  allocated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, course_offering_id, teacher_id)
);

CREATE INDEX course_allocations_institution_teacher_idx
  ON public.course_allocations (institution_id, teacher_id);
CREATE INDEX course_allocations_offering_id_idx ON public.course_allocations (course_offering_id);
CREATE INDEX course_allocations_teacher_id_idx ON public.course_allocations (teacher_id);
CREATE INDEX course_allocations_allocated_by_idx ON public.course_allocations (allocated_by);

-- 12. Timetables
CREATE TABLE public.timetables (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  course_offering_id bigint NOT NULL REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time time NOT NULL,
  end_time time NOT NULL,
  room_label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time)
);

CREATE INDEX timetables_institution_day_idx ON public.timetables (institution_id, day_of_week);
CREATE INDEX timetables_course_offering_id_idx ON public.timetables (course_offering_id);

CREATE TRIGGER trg_timetables_updated_at
  BEFORE UPDATE ON public.timetables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. Admission Applications (Online & Walk-in Admission Intake)
CREATE TABLE public.admission_applications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  application_no text NOT NULL,
  program_id bigint NOT NULL REFERENCES public.programs(id) ON DELETE RESTRICT,
  academic_session_id bigint NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  applicant_name text NOT NULL,
  father_name text NOT NULL,
  cnic_or_bform text NOT NULL,
  email text,
  phone text NOT NULL,
  is_transfer_applicant boolean NOT NULL DEFAULT false,
  previous_qualification_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'enrolled')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, application_no)
);

CREATE INDEX admission_applications_institution_status_idx
  ON public.admission_applications (institution_id, status, created_at DESC);
CREATE INDEX admission_applications_program_id_idx ON public.admission_applications (program_id);
CREATE INDEX admission_applications_session_id_idx ON public.admission_applications (academic_session_id);
CREATE INDEX admission_applications_reviewed_by_idx ON public.admission_applications (reviewed_by);

CREATE TRIGGER trg_admission_applications_updated_at
  BEFORE UPDATE ON public.admission_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. Students (Master Student Record)
CREATE TABLE public.students (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  admission_application_id bigint REFERENCES public.admission_applications(id) ON DELETE SET NULL,
  registration_no text NOT NULL,
  full_name text NOT NULL,
  father_name text NOT NULL,
  cnic_or_bform text NOT NULL,
  date_of_birth date NOT NULL,
  gender text NOT NULL CHECK (gender IN ('male', 'female', 'other')),
  email text,
  phone text NOT NULL,
  guardian_name text,
  guardian_phone text,
  address text,
  domicile_district text,
  photo_url text,
  is_transfer_student boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'graduated', 'withdrawn', 'suspended', 'migrated_out')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, registration_no)
);

CREATE INDEX students_institution_status_idx ON public.students (institution_id, status);
CREATE INDEX students_profile_id_idx ON public.students (profile_id);
CREATE INDEX students_admission_app_id_idx ON public.students (admission_application_id);
CREATE INDEX students_created_by_idx ON public.students (created_by);
CREATE INDEX students_updated_by_idx ON public.students (updated_by);

CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 15. Student Enrollments (Program / Session / Semester / Roll No)
CREATE TABLE public.student_enrollments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  program_id bigint NOT NULL REFERENCES public.programs(id) ON DELETE RESTRICT,
  academic_session_id bigint NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  current_semester_id bigint REFERENCES public.semesters(id) ON DELETE SET NULL,
  section_id bigint REFERENCES public.sections(id) ON DELETE SET NULL,
  roll_no text NOT NULL,
  admission_date date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'promoted', 'frozen', 'completed', 'withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, roll_no),
  UNIQUE (institution_id, student_id, program_id, academic_session_id)
);

CREATE INDEX student_enrollments_institution_program_idx
  ON public.student_enrollments (institution_id, program_id, current_semester_id);
CREATE INDEX student_enrollments_student_id_idx ON public.student_enrollments (student_id);
CREATE INDEX student_enrollments_program_id_idx ON public.student_enrollments (program_id);
CREATE INDEX student_enrollments_session_id_idx ON public.student_enrollments (academic_session_id);
CREATE INDEX student_enrollments_semester_id_idx ON public.student_enrollments (current_semester_id);
CREATE INDEX student_enrollments_section_id_idx ON public.student_enrollments (section_id);

CREATE TRIGGER trg_student_enrollments_updated_at
  BEFORE UPDATE ON public.student_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 16. Student Lifecycle Status History (Append-only)
CREATE TABLE public.student_status_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  previous_status text,
  new_status text NOT NULL,
  reason text NOT NULL,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX student_status_history_institution_student_idx
  ON public.student_status_history (institution_id, student_id, created_at DESC);
CREATE INDEX student_status_history_student_id_idx ON public.student_status_history (student_id);
CREATE INDEX student_status_history_changed_by_idx ON public.student_status_history (changed_by);

-- 17. Previous Academic Records (Matric, Inter, Prior Degree)
CREATE TABLE public.previous_academic_records (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  qualification_level text NOT NULL CHECK (qualification_level IN ('SSC', 'HSSC', 'ADP', 'BA_BSC', 'BS', 'OTHER')),
  board_or_university text NOT NULL,
  passing_year integer NOT NULL CHECK (passing_year >= 1970 AND passing_year <= 2100),
  roll_no text,
  total_marks numeric(7,2) NOT NULL CHECK (total_marks > 0),
  obtained_marks numeric(7,2) NOT NULL CHECK (obtained_marks >= 0 AND obtained_marks <= total_marks),
  percentage numeric(5,2) GENERATED ALWAYS AS (ROUND((obtained_marks / total_marks) * 100.0, 2)) STORED,
  certificate_no text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX previous_academic_records_institution_student_idx
  ON public.previous_academic_records (institution_id, student_id);
CREATE INDEX previous_academic_records_student_id_idx
  ON public.previous_academic_records (student_id);

-- 18. Transfer Records (Incoming / Outgoing Migration)
CREATE TABLE public.transfer_records (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'incoming' CHECK (direction IN ('incoming', 'outgoing')),
  other_institution_name text NOT NULL,
  noc_reference text,
  transfer_date date NOT NULL,
  total_transferred_credits numeric(5,1) NOT NULL DEFAULT 0 CHECK (total_transferred_credits >= 0),
  approval_status text NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX transfer_records_institution_student_idx
  ON public.transfer_records (institution_id, student_id);
CREATE INDEX transfer_records_student_id_idx ON public.transfer_records (student_id);
CREATE INDEX transfer_records_approved_by_idx ON public.transfer_records (approved_by);

CREATE TRIGGER trg_transfer_records_updated_at
  BEFORE UPDATE ON public.transfer_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 19. Transferred Course Credits (Equivalency mapping for transcript & CGPA policy)
CREATE TABLE public.transferred_course_credits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  transfer_record_id bigint NOT NULL REFERENCES public.transfer_records(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  mapped_course_id bigint REFERENCES public.courses(id) ON DELETE SET NULL,
  external_course_code text NOT NULL,
  external_course_title text NOT NULL,
  credits_awarded numeric(3,1) NOT NULL CHECK (credits_awarded > 0),
  external_grade text,
  external_grade_point numeric(4,2) CHECK (external_grade_point IS NULL OR external_grade_point >= 0),
  include_in_cgpa boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX transferred_course_credits_institution_student_idx
  ON public.transferred_course_credits (institution_id, student_id);
CREATE INDEX transferred_course_credits_transfer_id_idx
  ON public.transferred_course_credits (transfer_record_id);
CREATE INDEX transferred_course_credits_student_id_idx
  ON public.transferred_course_credits (student_id);
CREATE INDEX transferred_course_credits_course_id_idx
  ON public.transferred_course_credits (mapped_course_id);

-- 20. Student Documents (Supabase Storage metadata)
CREATE TABLE public.student_documents (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id bigint NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  document_type text NOT NULL
    CHECK (document_type IN ('photo', 'cnic_bform', 'ssc_certificate', 'hssc_certificate', 'noc', 'transcript', 'domicile', 'other')),
  storage_path text NOT NULL,
  file_name text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX student_documents_institution_student_idx
  ON public.student_documents (institution_id, student_id);
CREATE INDEX student_documents_student_id_idx ON public.student_documents (student_id);
CREATE INDEX student_documents_verified_by_idx ON public.student_documents (verified_by);
CREATE INDEX student_documents_uploaded_by_idx ON public.student_documents (uploaded_by);

-- ============================================================================
-- Additional Private RLS Helpers for Student & Teacher Scoping
-- ============================================================================

CREATE OR REPLACE FUNCTION private.current_user_student_ids()
RETURNS SETOF bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.id
  FROM public.students s
  WHERE s.profile_id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.is_teacher_for_offering(p_offering_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.course_allocations ca
    JOIN public.teachers t ON t.id = ca.teacher_id
    JOIN public.employees e ON e.id = t.employee_id
    WHERE ca.course_offering_id = p_offering_id
      AND e.profile_id = (SELECT auth.uid())
      AND e.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION private.current_user_student_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_teacher_for_offering(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_user_student_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_teacher_for_offering(bigint) TO authenticated;

-- ============================================================================
-- Enable Row Level Security & Define Tenant/Role Policies
-- ============================================================================

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_schemes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.previous_academic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfer_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transferred_course_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;

-- Academic catalog tables: institution members read; college_admin/hod manage
CREATE POLICY departments_select ON public.departments
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY departments_manage ON public.departments
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])));

CREATE POLICY programs_select ON public.programs
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY programs_manage ON public.programs
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])));

CREATE POLICY academic_sessions_select ON public.academic_sessions
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY academic_sessions_manage ON public.academic_sessions
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])));

CREATE POLICY semesters_select ON public.semesters
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY semesters_manage ON public.semesters
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'exam_controller'])));

CREATE POLICY sections_select ON public.sections
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY sections_manage ON public.sections
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])));

CREATE POLICY courses_select ON public.courses
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY courses_manage ON public.courses
  FOR ALL TO authenticated
  USING ((SELECT private.has_department_role(institution_id, department_id, ARRAY['college_admin', 'hod'])))
  WITH CHECK ((SELECT private.has_department_role(institution_id, department_id, ARRAY['college_admin', 'hod'])));

CREATE POLICY study_schemes_select ON public.study_schemes
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY study_schemes_manage ON public.study_schemes
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod'])));

CREATE POLICY course_offerings_select ON public.course_offerings
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY course_offerings_manage ON public.course_offerings
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod', 'exam_controller'])));

CREATE POLICY course_allocations_select ON public.course_allocations
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY course_allocations_manage ON public.course_allocations
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod'])));

CREATE POLICY timetables_select ON public.timetables
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY timetables_manage ON public.timetables
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'hod'])));

-- Employees & Teachers: own record or HR/Admin/Principal/HOD read; college_admin manage
CREATE POLICY employees_select ON public.employees
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR profile_id = (SELECT auth.uid())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'accountant', 'hod']
    ))
  );

CREATE POLICY employees_manage ON public.employees
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])));

CREATE POLICY teachers_select ON public.teachers
  FOR SELECT TO authenticated
  USING ((SELECT private.is_platform_super_admin()) OR institution_id IN (SELECT private.current_user_institution_ids()));

CREATE POLICY teachers_manage ON public.teachers
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin'])));

-- Admissions & Students: staff roles scoped to institution; students see ONLY own records
CREATE POLICY admission_applications_select ON public.admission_applications
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'hod']
    ))
  );

CREATE POLICY admission_applications_manage ON public.admission_applications
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])));

CREATE POLICY students_select ON public.students
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'accountant', 'hod', 'teacher', 'librarian']
    ))
  );

CREATE POLICY students_manage ON public.students
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])));

CREATE POLICY student_enrollments_select ON public.student_enrollments
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'accountant', 'hod', 'teacher']
    ))
  );

CREATE POLICY student_enrollments_manage ON public.student_enrollments
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'exam_controller'])));

CREATE POLICY student_status_history_select ON public.student_status_history
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'hod']
    ))
  );

CREATE POLICY student_status_history_insert ON public.student_status_history
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'principal'])));

CREATE POLICY previous_academic_records_select ON public.previous_academic_records
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'hod']
    ))
  );

CREATE POLICY previous_academic_records_manage ON public.previous_academic_records
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])));

CREATE POLICY transfer_records_select ON public.transfer_records
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'hod']
    ))
  );

CREATE POLICY transfer_records_manage ON public.transfer_records
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'exam_controller'])));

CREATE POLICY transferred_course_credits_select ON public.transferred_course_credits
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'hod']
    ))
  );

CREATE POLICY transferred_course_credits_manage ON public.transferred_course_credits
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'exam_controller'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer', 'exam_controller'])));

CREATE POLICY student_documents_select ON public.student_documents
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR student_id IN (SELECT private.current_user_student_ids())
    OR (SELECT private.has_institution_role(
      institution_id,
      ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'hod']
    ))
  );

CREATE POLICY student_documents_manage ON public.student_documents
  FOR ALL TO authenticated
  USING ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])))
  WITH CHECK ((SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'admission_officer'])));
