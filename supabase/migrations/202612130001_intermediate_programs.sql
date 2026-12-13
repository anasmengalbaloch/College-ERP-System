ALTER TABLE public.programs
  DROP CONSTRAINT IF EXISTS programs_degree_level_check,
  DROP CONSTRAINT IF EXISTS programs_min_credit_hours_check;

ALTER TABLE public.programs
  ADD CONSTRAINT programs_degree_level_check
    CHECK (degree_level IN ('BS', 'ADP', 'MS', 'OTHER', 'INTERMEDIATE')),
  ADD CONSTRAINT programs_min_credit_hours_check
    CHECK (
      (degree_level = 'INTERMEDIATE' AND min_credit_hours = 0)
      OR (degree_level <> 'INTERMEDIATE' AND min_credit_hours > 0)
    );
