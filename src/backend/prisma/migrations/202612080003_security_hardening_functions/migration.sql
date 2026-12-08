-- Supabase Security Advisor hardening:
-- 1. Pin immutable search_path on all 10 FitHub trigger/helper functions (lint 0011_function_search_path_mutable)
ALTER FUNCTION public.fithub_access_window_snapshot() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_capture_access_window() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_draft_trainer_profile(uuid) SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_equipment_invariants() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_membership_payment_consistent() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_membership_snapshot() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_payment_history() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_profile_role() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_trainer_account_role() SET search_path = public, pg_catalog;
ALTER FUNCTION public.fithub_trainer_profile_role() SET search_path = public, pg_catalog;

-- 2. Revoke public/anon/authenticated EXECUTE on Supabase's SECURITY DEFINER rls_auto_enable()
--    (lints 0028_anon_security_definer_function_executable & 0029_authenticated_security_definer_function_executable).
--    Guarded so local PostgreSQL test instances without Supabase roles/event-trigger still migrate cleanly.
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM authenticated;
    END IF;
  END IF;
END
$$;
