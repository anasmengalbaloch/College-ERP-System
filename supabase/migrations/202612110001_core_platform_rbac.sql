-- ============================================================================
-- Quick Campus ERP — Migration 0001: Core Platform, Multi-Tenancy, RBAC & Audit
-- Target Engine: PostgreSQL 17 (Supabase Project: jnqicrrbbjrxmacbaauq)
-- Status: Prepared for Review (DO NOT apply without explicit user approval)
-- ============================================================================

-- 1. Private non-exposed schema for SECURITY DEFINER RLS helper functions
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

-- 2. Shared updated_at trigger function (SECURITY INVOKER, pinned search_path)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 3. Central platform settings (singleton / platform-scoped)
CREATE TABLE public.platform_settings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  platform_name text NOT NULL DEFAULT 'Quick Campus ERP',
  company_name text NOT NULL DEFAULT 'QuickTouch Technologies Ltd.',
  domain text NOT NULL DEFAULT 'quickcampus.online',
  support_email text NOT NULL DEFAULT 'support@quickcampus.online',
  default_session_label text NOT NULL DEFAULT 'Fall 2026',
  default_min_attendance_pct numeric(5,2) NOT NULL DEFAULT 75.00
    CHECK (default_min_attendance_pct >= 0 AND default_min_attendance_pct <= 100),
  default_passing_pct numeric(5,2) NOT NULL DEFAULT 50.00
    CHECK (default_passing_pct >= 0 AND default_passing_pct <= 100),
  enforce_mfa_for_super_admin boolean NOT NULL DEFAULT true,
  audit_retention_days integer NOT NULL DEFAULT 365 CHECK (audit_retention_days >= 30),
  maintenance_mode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Subscription plans (future-ready SaaS billing catalog)
CREATE TABLE public.subscription_plans (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('trial', 'starter', 'standard', 'enterprise')),
  monthly_price_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (monthly_price_pkr >= 0),
  max_students integer CHECK (max_students IS NULL OR max_students > 0),
  max_staff integer CHECK (max_staff IS NULL OR max_staff > 0),
  enabled_modules jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Institutions (Colleges — Tenant Root Table)
CREATE TABLE public.institutions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  logo_url text,
  city text NOT NULL,
  province text NOT NULL,
  address text,
  affiliation text NOT NULL,
  established_year integer CHECK (established_year IS NULL OR (established_year >= 1850 AND established_year <= 2100)),
  principal_name text NOT NULL,
  contact_email text NOT NULL,
  contact_phone text NOT NULL,
  website text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'suspended', 'inactive')),
  subscription_tier text NOT NULL DEFAULT 'trial'
    CHECK (subscription_tier IN ('trial', 'starter', 'standard', 'enterprise')),
  supported_programs text[] NOT NULL DEFAULT ARRAY['BS', 'ADP']::text[],
  challan_prefix text NOT NULL,
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX institutions_status_idx ON public.institutions (status);
CREATE INDEX institutions_approved_by_idx ON public.institutions (approved_by);
CREATE INDEX institutions_created_by_idx ON public.institutions (created_by);
CREATE INDEX institutions_updated_by_idx ON public.institutions (updated_by);

CREATE TRIGGER trg_institutions_updated_at
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Institution subscriptions (links college to plan)
CREATE TABLE public.institution_subscriptions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  plan_id bigint NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'active', 'past_due', 'cancelled')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX institution_subscriptions_institution_id_idx
  ON public.institution_subscriptions (institution_id, status);
CREATE INDEX institution_subscriptions_plan_id_idx
  ON public.institution_subscriptions (plan_id);

CREATE TRIGGER trg_institution_subscriptions_updated_at
  BEFORE UPDATE ON public.institution_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Institution settings (per-college configurable academic & financial rules)
CREATE TABLE public.institution_settings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint NOT NULL UNIQUE REFERENCES public.institutions(id) ON DELETE CASCADE,
  active_session_label text NOT NULL DEFAULT 'Fall 2026',
  grading_scale_name text NOT NULL DEFAULT 'Configurable 4.00 Scale (Pending Confirmation)',
  passing_percentage numeric(5,2) NOT NULL DEFAULT 50.00
    CHECK (passing_percentage >= 0 AND passing_percentage <= 100),
  min_attendance_percentage numeric(5,2) NOT NULL DEFAULT 75.00
    CHECK (min_attendance_percentage >= 0 AND min_attendance_percentage <= 100),
  include_transfer_credits_in_cgpa boolean NOT NULL DEFAULT false,
  repeat_course_policy text NOT NULL DEFAULT 'latest_attempt'
    CHECK (repeat_course_policy IN ('latest_attempt', 'highest_grade', 'average_attempts')),
  late_fee_grace_days integer NOT NULL DEFAULT 7 CHECK (late_fee_grace_days >= 0),
  late_fee_flat_pkr numeric(12,2) NOT NULL DEFAULT 0 CHECK (late_fee_flat_pkr >= 0),
  policy_confirmed_by_college boolean NOT NULL DEFAULT false,
  custom_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX institution_settings_updated_by_idx ON public.institution_settings (updated_by);

CREATE TRIGGER trg_institution_settings_updated_at
  BEFORE UPDATE ON public.institution_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Profiles (1:1 extension of auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  designation text,
  avatar_url text,
  default_institution_id bigint REFERENCES public.institutions(id) ON DELETE SET NULL,
  is_platform_super_admin boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX profiles_default_institution_id_idx ON public.profiles (default_institution_id);
CREATE INDEX profiles_super_admin_idx ON public.profiles (id) WHERE is_platform_super_admin = true;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Roles & Permissions Catalog (10 Core System Roles)
CREATE TABLE public.roles (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role_key text NOT NULL UNIQUE CHECK (
    role_key IN (
      'platform_super_admin',
      'college_admin',
      'principal',
      'admission_officer',
      'exam_controller',
      'accountant',
      'hod',
      'teacher',
      'student',
      'librarian'
    )
  ),
  display_name text NOT NULL,
  scope text NOT NULL CHECK (scope IN ('platform', 'institution', 'department', 'self')),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.permissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  permission_key text NOT NULL UNIQUE,
  module_name text NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.role_permissions (
  role_id bigint NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id bigint NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX role_permissions_permission_id_idx ON public.role_permissions (permission_id);

-- 10. User Role Assignments (Multi-tenant RBAC mapping)
CREATE TABLE public.user_roles (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id bigint NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  role_key text NOT NULL,
  institution_id bigint REFERENCES public.institutions(id) ON DELETE CASCADE,
  department_scope_id bigint, -- Populated/linked in Migration 2 for HOD scoping
  is_active boolean NOT NULL DEFAULT true,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_roles_tenant_scope_chk CHECK (
    (role_key = 'platform_super_admin' AND institution_id IS NULL)
    OR (role_key <> 'platform_super_admin' AND institution_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX user_roles_unique_assignment_idx
  ON public.user_roles (user_id, role_key, COALESCE(institution_id, 0), COALESCE(department_scope_id, 0));
CREATE INDEX user_roles_user_active_idx ON public.user_roles (user_id, is_active);
CREATE INDEX user_roles_institution_role_idx ON public.user_roles (institution_id, role_key, is_active);
CREATE INDEX user_roles_role_id_idx ON public.user_roles (role_id);
CREATE INDEX user_roles_assigned_by_idx ON public.user_roles (assigned_by);

CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Notifications (Platform & Tenant-scoped)
CREATE TABLE public.notifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint REFERENCES public.institutions(id) ON DELETE CASCADE,
  recipient_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role_key text,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'system'
    CHECK (category IN ('approval', 'academic', 'exam', 'finance', 'attendance', 'library', 'system', 'security')),
  read_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_institution_recipient_idx
  ON public.notifications (institution_id, recipient_user_id, created_at DESC);
CREATE INDEX notifications_recipient_unread_idx
  ON public.notifications (recipient_user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX notifications_created_by_idx ON public.notifications (created_by);

-- 12. Immutable Append-Only Audit Logs
CREATE TABLE public.audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  institution_id bigint REFERENCES public.institutions(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  old_data jsonb,
  new_data jsonb,
  details text,
  ip_address inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_institution_created_idx
  ON public.audit_logs (institution_id, created_at DESC);
CREATE INDEX audit_logs_actor_user_id_idx ON public.audit_logs (actor_user_id);

-- ============================================================================
-- Seed 10 Master System Roles & Platform Settings Baseline
-- ============================================================================
INSERT INTO public.roles (role_key, display_name, scope, description) VALUES
  ('platform_super_admin', 'Platform Super Admin', 'platform', 'Central Quick Campus operator managing all colleges and platform policies.'),
  ('college_admin', 'College Admin', 'institution', 'Full administrative control inside one assigned college.'),
  ('principal', 'Principal', 'institution', 'Executive oversight, approvals, and institutional reporting.'),
  ('admission_officer', 'Admission Officer', 'institution', 'Online/manual admissions, student registration, and transfers.'),
  ('exam_controller', 'Examination Controller', 'institution', 'Exam setup, marks verification/locking, GPA/CGPA, Gazette, DMC, Transcripts.'),
  ('accountant', 'Accountant', 'institution', 'Fee structures, challans, payments, concessions, and financial ledgers.'),
  ('hod', 'Head of Department', 'department', 'Departmental study schemes, course allocations, and marks verification.'),
  ('teacher', 'Teacher / Faculty', 'department', 'Assigned class attendance and subject marks entry.'),
  ('student', 'Student', 'self', 'Self-service access to own attendance, published results, and fee challans.'),
  ('librarian', 'Librarian', 'institution', 'Library book catalog, circulation, and overdue fine management.')
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO public.platform_settings (platform_name, company_name, domain, support_email)
SELECT 'Quick Campus ERP', 'QuickTouch Technologies Ltd.', 'quickcampus.online', 'support@quickcampus.online'
WHERE NOT EXISTS (SELECT 1 FROM public.platform_settings);

-- ============================================================================
-- Private RLS Helper Functions (Never exposed to PostgREST Data API)
-- Every helper derives identity strictly from (select auth.uid()).
-- ============================================================================

CREATE OR REPLACE FUNCTION private.is_platform_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.is_active = true
      AND p.is_platform_super_admin = true
  );
$$;

CREATE OR REPLACE FUNCTION private.current_user_institution_ids()
RETURNS SETOF bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT ur.institution_id
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.user_id = (SELECT auth.uid())
    AND ur.is_active = true
    AND p.is_active = true
    AND ur.institution_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION private.has_institution_role(
  p_institution_id bigint,
  p_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.is_active = true
      AND p.is_active = true
      AND ur.institution_id = p_institution_id
      AND ur.role_key = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION private.has_department_role(
  p_institution_id bigint,
  p_department_id bigint,
  p_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.is_active = true
      AND p.is_active = true
      AND ur.institution_id = p_institution_id
      AND ur.role_key = ANY(p_roles)
      AND (ur.department_scope_id IS NULL OR ur.department_scope_id = p_department_id)
  );
$$;

REVOKE ALL ON FUNCTION private.is_platform_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.current_user_institution_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_institution_role(bigint, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_department_role(bigint, bigint, text[]) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.is_platform_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_user_institution_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_institution_role(bigint, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_department_role(bigint, bigint, text[]) TO authenticated;

-- ============================================================================
-- Enable Row Level Security & Define Least-Privilege Policies
-- ============================================================================

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- platform_settings: authenticated read, super admin write
CREATE POLICY platform_settings_select ON public.platform_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY platform_settings_update ON public.platform_settings
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_platform_super_admin()))
  WITH CHECK ((SELECT private.is_platform_super_admin()));

-- subscription_plans: authenticated read active plans, super admin manage
CREATE POLICY subscription_plans_select ON public.subscription_plans
  FOR SELECT TO authenticated
  USING (is_active = true OR (SELECT private.is_platform_super_admin()));

CREATE POLICY subscription_plans_manage ON public.subscription_plans
  FOR ALL TO authenticated
  USING ((SELECT private.is_platform_super_admin()))
  WITH CHECK ((SELECT private.is_platform_super_admin()));

-- institutions: super admin all; college members read own institution only
CREATE POLICY institutions_select ON public.institutions
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR id IN (SELECT private.current_user_institution_ids())
  );

CREATE POLICY institutions_insert ON public.institutions
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_platform_super_admin()));

CREATE POLICY institutions_update ON public.institutions
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(id, ARRAY['college_admin']))
  )
  WITH CHECK (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(id, ARRAY['college_admin']))
  );

-- institution_subscriptions: super admin manage, college admin/principal read own
CREATE POLICY institution_subscriptions_select ON public.institution_subscriptions
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal']))
  );

CREATE POLICY institution_subscriptions_manage ON public.institution_subscriptions
  FOR ALL TO authenticated
  USING ((SELECT private.is_platform_super_admin()))
  WITH CHECK ((SELECT private.is_platform_super_admin()));

-- institution_settings: super admin or own college members read; super admin or college_admin update
CREATE POLICY institution_settings_select ON public.institution_settings
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR institution_id IN (SELECT private.current_user_institution_ids())
  );

CREATE POLICY institution_settings_insert ON public.institution_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
  );

CREATE POLICY institution_settings_update ON public.institution_settings
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
  )
  WITH CHECK (
    (SELECT private.is_platform_super_admin())
    OR (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
  );

-- profiles: self read/update; super admin or college_admin read users within own institution
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT private.is_platform_super_admin())
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = profiles.id
        AND ur.is_active = true
        AND ur.institution_id IN (SELECT private.current_user_institution_ids())
    )
  );

CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT private.is_platform_super_admin()))
  WITH CHECK (id = (SELECT auth.uid()) OR (SELECT private.is_platform_super_admin()));

-- roles, permissions, role_permissions: read-only catalog for authenticated users
CREATE POLICY roles_select ON public.roles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY permissions_select ON public.permissions
  FOR SELECT TO authenticated USING (true);

CREATE POLICY role_permissions_select ON public.role_permissions
  FOR SELECT TO authenticated USING (true);

-- user_roles: own roles, or college_admin for own institution, or super admin
CREATE POLICY user_roles_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.is_platform_super_admin())
    OR (
      institution_id IS NOT NULL
      AND (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal']))
    )
  );

CREATE POLICY user_roles_insert ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_platform_super_admin())
    OR (
      institution_id IS NOT NULL
      AND role_key <> 'platform_super_admin'
      AND (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
    )
  );

CREATE POLICY user_roles_update ON public.user_roles
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (
      institution_id IS NOT NULL
      AND role_key <> 'platform_super_admin'
      AND (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
    )
  )
  WITH CHECK (
    (SELECT private.is_platform_super_admin())
    OR (
      institution_id IS NOT NULL
      AND role_key <> 'platform_super_admin'
      AND (SELECT private.has_institution_role(institution_id, ARRAY['college_admin']))
    )
  );

-- notifications: recipient reads/marks read own notifications; college staff/super admin insert
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR recipient_user_id = (SELECT auth.uid())
    OR (
      recipient_user_id IS NULL
      AND institution_id IN (SELECT private.current_user_institution_ids())
    )
  );

CREATE POLICY notifications_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.is_platform_super_admin())
    OR (
      institution_id IS NOT NULL
      AND (SELECT private.has_institution_role(
        institution_id,
        ARRAY['college_admin', 'principal', 'admission_officer', 'exam_controller', 'accountant', 'hod']
      ))
    )
  );

CREATE POLICY notifications_update_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()))
  WITH CHECK (recipient_user_id = (SELECT auth.uid()));

-- audit_logs: append-only (INSERT allowed for authenticated actors; SELECT scoped; NO UPDATE/DELETE)
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    (SELECT private.is_platform_super_admin())
    OR (
      institution_id IS NOT NULL
      AND (SELECT private.has_institution_role(institution_id, ARRAY['college_admin', 'principal']))
    )
  );

CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_user_id = (SELECT auth.uid())
    AND (
      (SELECT private.is_platform_super_admin())
      OR institution_id IN (SELECT private.current_user_institution_ids())
    )
  );
