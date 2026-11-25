-- ============================================================
-- 009_fix_storage_policies.sql (finding 17)
--
-- 002 gave each image bucket one bucket-wide write policy:
--   INSERT TO authenticated WITH CHECK (bucket_id = ...)
-- and no UPDATE or DELETE policy. So any signed-in user could upload anywhere in both public
-- buckets (other users' profile folders, any club's folder), and nobody could replace (upsert) or
-- delete their own files: the API reported success while the file stayed.
--
-- They are replaced by per-operation policies (INSERT, UPDATE, DELETE), each TO authenticated and
-- scoped by path. The paths are the ones the app really writes:
--   association-images/users/<uid>/...          profile photo     (userRepositorySupabase.ts:365)
--   association-images/<clubId>/{logo,banner}/  club images       (associationRepositorySupabase.ts:103)
--   event-images/<clubId>/events/...            event images      (useAddEditEventViewModel.ts:171)
-- Profile photos: only that user. Club and event folders: that club's admin, or an app admin, and
-- only for a club in the actor's own university. Every other path matches no write policy, so it
-- is denied (this includes event-images/<eventId>/..., written only by the uncalled
-- eventRepositorySupabase.uploadEventImage).
-- Upsert is INSERT ... ON CONFLICT DO UPDATE, so it needs the INSERT and UPDATE policies (plus the
-- existing public SELECT). Reads are unchanged: *_read policies from 002 stay public.
--
-- can_manage_club_files(text) checks the club folder. It tests the folder against the uuid format
-- BEFORE casting, so a non-uuid folder is simply denied instead of raising a cast error. Its
-- EXECUTE right is revoked from anon and public and granted to authenticated only.
--
-- Production: not applied by this repo. K applies this file in the SQL Editor.
-- Tests: __tests__/db/storagePolicies.db.test.ts (decision table, 186 cells).
-- ============================================================

drop policy if exists "association_images_upload" on storage.objects;
drop policy if exists "event_images_upload" on storage.objects;

-- ── helper ─────────────────────────────────────────────────────────
create or replace function public.can_manage_club_files(folder text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when folder ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      exists (
        select 1 from associations a
        where a.id = folder::uuid
          and a.university_id = get_my_university_id()
          and (is_association_admin(a.id) or is_app_admin())
      )
    else false
  end
$$;

revoke execute on function public.can_manage_club_files(text) from anon, public;
grant execute on function public.can_manage_club_files(text) to authenticated;

-- ── profile photos: association-images/users/<uid>/... ────────────
create policy "profile_images_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'association-images'
    and (storage.foldername(name))[1] = 'users'
    and (storage.foldername(name))[2] = auth.uid()::text);

create policy "profile_images_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'association-images'
    and (storage.foldername(name))[1] = 'users'
    and (storage.foldername(name))[2] = auth.uid()::text)
  with check (bucket_id = 'association-images'
    and (storage.foldername(name))[1] = 'users'
    and (storage.foldername(name))[2] = auth.uid()::text);

create policy "profile_images_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'association-images'
    and (storage.foldername(name))[1] = 'users'
    and (storage.foldername(name))[2] = auth.uid()::text);

-- ── club images: association-images/<clubId>/{logo,banner}/... ────
create policy "club_images_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'association-images'
    and (storage.foldername(name))[2] in ('logo', 'banner')
    and public.can_manage_club_files((storage.foldername(name))[1]));

create policy "club_images_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'association-images'
    and (storage.foldername(name))[2] in ('logo', 'banner')
    and public.can_manage_club_files((storage.foldername(name))[1]))
  with check (bucket_id = 'association-images'
    and (storage.foldername(name))[2] in ('logo', 'banner')
    and public.can_manage_club_files((storage.foldername(name))[1]));

create policy "club_images_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'association-images'
    and (storage.foldername(name))[2] in ('logo', 'banner')
    and public.can_manage_club_files((storage.foldername(name))[1]));

-- ── event images: event-images/<clubId>/events/... ────────────────
create policy "event_images_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'event-images'
    and (storage.foldername(name))[2] = 'events'
    and public.can_manage_club_files((storage.foldername(name))[1]));

create policy "event_images_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'event-images'
    and (storage.foldername(name))[2] = 'events'
    and public.can_manage_club_files((storage.foldername(name))[1]))
  with check (bucket_id = 'event-images'
    and (storage.foldername(name))[2] = 'events'
    and public.can_manage_club_files((storage.foldername(name))[1]));

create policy "event_images_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'event-images'
    and (storage.foldername(name))[2] = 'events'
    and public.can_manage_club_files((storage.foldername(name))[1]));
