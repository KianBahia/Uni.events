-- Local test seed (supabase db reset). LOCAL STACK ONLY; never applied to the real project.
--
-- 001_initial_schema.sql already inserts the supported universities, including EPFL (epfl.ch).
-- This statement pins the one row the tests rely on (users are created as test-<uuid>@epfl.ch),
-- and is a no-op when 001 has already inserted it. Users are NOT seeded: each DB test creates its
-- own through the auth admin API and deletes it afterwards (__tests__/db/helpers/localSupabase.ts).
insert into universities (name, email_domain)
values ('EPFL', 'epfl.ch')
on conflict (email_domain) do nothing;
