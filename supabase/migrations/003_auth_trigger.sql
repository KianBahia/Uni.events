-- ============================================================
-- 003_auth_trigger.sql
-- Run in Supabase Dashboard → SQL Editor → New Query
--
-- Fixes:
-- 1. Trigger to auto-create public.users row on auth signup
-- 2. RLS: allow users to always read their own row (breaks circular dep)
-- ============================================================

-- ── 1. Trigger function (SECURITY DEFINER bypasses RLS) ──────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_university_id UUID;
  v_domain TEXT;
BEGIN
  v_domain := split_part(NEW.email, '@', 2);

  SELECT id INTO v_university_id
  FROM public.universities
  WHERE email_domain = v_domain;

  IF v_university_id IS NOT NULL THEN
    INSERT INTO public.users (id, email, display_name, university_id, role, created_at)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
      v_university_id,
      'student',
      NOW()
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- ── 2. Attach trigger to auth.users ─────────────────────────────
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ── 3. Fix circular RLS: let users always read their own row ─────
-- Without this, a brand-new user has no row yet, get_my_university_id()
-- returns NULL, and the existing "users_read_own_university" policy blocks
-- even reading their own row.
DROP POLICY IF EXISTS "users_read_own" ON users;
CREATE POLICY "users_read_own" ON users
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- ── 4. Backfill: create rows for any auth users missing from public.users ──
DO $$
DECLARE
  r RECORD;
  v_university_id UUID;
  v_domain TEXT;
BEGIN
  FOR r IN SELECT * FROM auth.users LOOP
    v_domain := split_part(r.email, '@', 2);
    SELECT id INTO v_university_id
    FROM public.universities
    WHERE email_domain = v_domain;

    IF v_university_id IS NOT NULL THEN
      INSERT INTO public.users (id, email, display_name, university_id, role, created_at)
      VALUES (
        r.id,
        r.email,
        COALESCE(r.raw_user_meta_data->>'display_name', split_part(r.email, '@', 1)),
        v_university_id,
        'student',
        COALESCE(r.created_at, NOW())
      )
      ON CONFLICT (id) DO NOTHING;
    END IF;
  END LOOP;
END;
$$;
