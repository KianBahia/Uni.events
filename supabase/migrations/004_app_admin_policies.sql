-- ============================================================
-- 004_app_admin_policies.sql
-- Run in Supabase Dashboard → SQL Editor → New Query
--
-- Fixes:
-- 1. app_admin role can UPDATE/DELETE associations and events
--    (previous policies only allowed association_admin via join table)
-- 2. Grants test@epfl.ch the app_admin role
-- ============================================================

-- ── 1. Helper: check if current user has app_admin role ───────────
CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'app_admin'
  );
$$;

-- ── 2. Fix associations write policy ─────────────────────────────
-- Old: only is_association_admin(id) in USING — blocks app_admin UPDATE/DELETE
-- New: also allow if is_app_admin()
DROP POLICY IF EXISTS "associations_write_if_admin" ON associations;
CREATE POLICY "associations_write_if_admin" ON associations
  FOR ALL TO authenticated
  USING (is_association_admin(id) OR is_app_admin())
  WITH CHECK (university_id = get_my_university_id());

-- ── 3. Fix events write policy ────────────────────────────────────
DROP POLICY IF EXISTS "events_write_if_association_admin" ON events;
CREATE POLICY "events_write_if_association_admin" ON events
  FOR ALL TO authenticated
  USING (is_association_admin(association_id) OR is_app_admin())
  WITH CHECK (university_id = get_my_university_id());

-- ── 4. Grant app_admin to test account ───────────────────────────
UPDATE public.users SET role = 'app_admin' WHERE email = 'test@epfl.ch';
