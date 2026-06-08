-- ============================================================
-- 002_rls_policies.sql
-- Run after 001_initial_schema.sql
-- ============================================================

-- Enable RLS on all tables
alter table universities enable row level security;
alter table users enable row level security;
alter table associations enable row level security;
alter table events enable row level security;
alter table event_attendees enable row level security;
alter table user_association_subscriptions enable row level security;
alter table association_admins enable row level security;
alter table user_follows enable row level security;

-- Helper: get the current user's university_id
create or replace function get_my_university_id()
returns uuid language sql stable security definer as $$
  select university_id from users where id = auth.uid()
$$;

-- Helper: check if current user admins a given association
create or replace function is_association_admin(assoc_id uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from association_admins
    where user_id = auth.uid() and association_id = assoc_id
  )
$$;

-- Universities: any authenticated user can read
create policy "universities_read" on universities
  for select to authenticated using (true);

-- Users: read only users in same university
create policy "users_read_own_university" on users
  for select to authenticated
  using (university_id = get_my_university_id());

create policy "users_update_own_profile" on users
  for update to authenticated
  using (id = auth.uid());

-- Associations: read own university; write only if association admin or app_admin
create policy "associations_read_own_university" on associations
  for select to authenticated
  using (university_id = get_my_university_id());

create policy "associations_write_if_admin" on associations
  for all to authenticated
  using (is_association_admin(id))
  with check (university_id = get_my_university_id());

-- Events: read own university; write only if admin of the posting association
create policy "events_read_own_university" on events
  for select to authenticated
  using (university_id = get_my_university_id());

create policy "events_write_if_association_admin" on events
  for all to authenticated
  using (is_association_admin(association_id))
  with check (university_id = get_my_university_id());

-- Event attendees: read events in own university; users manage their own rows
create policy "attendees_read" on event_attendees
  for select to authenticated
  using (
    exists (
      select 1 from events e
      where e.id = event_id and e.university_id = get_my_university_id()
    )
  );

create policy "attendees_insert_own" on event_attendees
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "attendees_delete_own" on event_attendees
  for delete to authenticated
  using (user_id = auth.uid());

-- Subscriptions: users manage their own rows only
create policy "subscriptions_read" on user_association_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

create policy "subscriptions_write_own" on user_association_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Association admins: users can see their own admin rows
create policy "assoc_admins_read_own" on association_admins
  for select to authenticated
  using (user_id = auth.uid());

-- User follows: users can read/manage their own follow relationships
create policy "follows_read" on user_follows
  for select to authenticated
  using (follower_id = auth.uid() or following_id = auth.uid());

create policy "follows_write_own" on user_follows
  for all to authenticated
  using (follower_id = auth.uid())
  with check (follower_id = auth.uid());

-- ============================================================
-- Storage buckets
-- Run this section too — it creates the image storage buckets
-- ============================================================

insert into storage.buckets (id, name, public)
values
  ('event-images', 'event-images', true),
  ('association-images', 'association-images', true);

create policy "event_images_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'event-images');

create policy "event_images_read" on storage.objects
  for select using (bucket_id = 'event-images');

create policy "association_images_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'association-images');

create policy "association_images_read" on storage.objects
  for select using (bucket_id = 'association-images');
