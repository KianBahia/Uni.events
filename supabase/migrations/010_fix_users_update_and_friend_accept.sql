-- 010: findings 46 and 47 (code review CR-01, CR-02). Idempotent: safe to run again, and safe to paste
-- into the Supabase SQL Editor for production.
--
-- Finding 46: users_update_own_profile (002) was FOR UPDATE USING (id = auth.uid()) with no WITH CHECK
-- and no column limits, so a student could change their own role (to app_admin), university_id or email.
-- A column-level REVOKE would break the app, which sends the whole row on a profile save
-- (useManageProfileViewModel -> userRepositorySupabase.updateUser). Instead, a BEFORE UPDATE trigger
-- rejects a change to an identity column (id, role, university_id, email) when the caller is an API user
-- (role authenticated or anon). Unchanged values in the payload are fine. The service role (edge
-- functions, test fixtures) and postgres (SQL Editor, migrations) can still change them.
--
-- Finding 47: friend_requests_update (005) was USING (requester OR addressee) with no WITH CHECK, so the
-- requester could accept their own request. Two more routes to the same forced friendship are closed:
--   (a) friend_requests_insert only checked requester_id, so a request could be inserted as 'accepted';
--   (b) an update could swap requester_id and addressee_id, making the actor the addressee of the new row.
-- Legal transitions (docs/testing/stt-friend-requests.md) still work: the addressee accepts or declines,
-- the requester re-sends after a decline (declined -> pending), either party deletes.
--
-- Tests: __tests__/db/usersSelfUpdate.db.test.ts (U1-U9), __tests__/db/friendRequestPolicies.db.test.ts
-- (F1-F8). Red run: docs/testing/evidence/cr01-cr02-red.txt.

-- ── Finding 46: users ───────────────────────────────────────────────────────
drop policy if exists "users_update_own_profile" on public.users;
create policy "users_update_own_profile" on public.users
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create or replace function public.users_protect_identity_columns()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- current_user is the role PostgREST switched to for this request (the function is SECURITY INVOKER).
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
       or new.role is distinct from old.role
       or new.university_id is distinct from old.university_id
       or new.email is distinct from old.email then
      raise exception 'users: id, role, university_id and email cannot be changed by the user'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists users_protect_identity_columns on public.users;
create trigger users_protect_identity_columns
  before update on public.users
  for each row execute function public.users_protect_identity_columns();

-- ── Finding 47: friend_requests ─────────────────────────────────────────────
-- (a) a new request is always pending.
drop policy if exists "friend_requests_insert" on public.friend_requests;
create policy "friend_requests_insert" on public.friend_requests
  for insert to authenticated
  with check (requester_id = auth.uid() and status = 'pending');

-- Only the addressee may leave a row in the 'accepted' state.
drop policy if exists "friend_requests_update" on public.friend_requests;
create policy "friend_requests_update" on public.friend_requests
  for update to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid())
  with check (
    (requester_id = auth.uid() or addressee_id = auth.uid())
    and (status <> 'accepted' or addressee_id = auth.uid())
  );

-- (b) the parties of a request never change through the API.
create or replace function public.friend_requests_protect_parties()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.requester_id is distinct from old.requester_id
       or new.addressee_id is distinct from old.addressee_id then
      raise exception 'friend_requests: requester_id and addressee_id cannot be changed'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists friend_requests_protect_parties on public.friend_requests;
create trigger friend_requests_protect_parties
  before update on public.friend_requests
  for each row execute function public.friend_requests_protect_parties();
