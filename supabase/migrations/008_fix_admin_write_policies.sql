-- ============================================================
-- 008_fix_admin_write_policies.sql (findings 11 and 12)
--
-- 004 defined one FOR ALL write policy each on associations and events:
--   USING (is_association_admin(...) OR is_app_admin())  WITH CHECK (university_id = mine)
-- With FOR ALL:
--   finding 11: on INSERT only WITH CHECK runs, so any member of a university could create clubs,
--               and events for any club;
--   finding 12: USING also granted SELECT and DELETE, with no university condition, so an app admin
--               could read and delete other universities' clubs and events.
-- These are replaced by separate INSERT / UPDATE / DELETE policies, each TO authenticated and each
-- pinned to the actor's own university. There are no SELECT policies here: reads stay with
-- associations_read_own_university / events_read_own_university (002).
-- Tests: __tests__/db/rlsPolicies.db.test.ts, decision table docs/testing/rls-decision-table.md.
-- ============================================================

drop policy if exists "associations_write_if_admin" on associations;
drop policy if exists "events_write_if_association_admin" on events;

-- ── associations ───────────────────────────────────────────────────
-- Creating a club: app admins only (no one administers a club before it exists).
create policy "associations_insert_app_admin" on associations
  for insert to authenticated
  with check (university_id = get_my_university_id() and is_app_admin());

create policy "associations_update_admin" on associations
  for update to authenticated
  using (university_id = get_my_university_id() and (is_association_admin(id) or is_app_admin()))
  with check (university_id = get_my_university_id() and (is_association_admin(id) or is_app_admin()));

create policy "associations_delete_admin" on associations
  for delete to authenticated
  using (university_id = get_my_university_id() and (is_association_admin(id) or is_app_admin()));

-- ── events ─────────────────────────────────────────────────────────
-- Writes need: the actor's own university, admin of the event's club (or app admin), and, for
-- new or changed rows, the event's club must belong to the event's university.
create policy "events_insert_admin" on events
  for insert to authenticated
  with check (
    university_id = get_my_university_id()
    and (is_association_admin(association_id) or is_app_admin())
    and exists (
      select 1 from associations a
      where a.id = association_id and a.university_id = events.university_id
    )
  );

create policy "events_update_admin" on events
  for update to authenticated
  using (
    university_id = get_my_university_id()
    and (is_association_admin(association_id) or is_app_admin())
  )
  with check (
    university_id = get_my_university_id()
    and (is_association_admin(association_id) or is_app_admin())
    and exists (
      select 1 from associations a
      where a.id = association_id and a.university_id = events.university_id
    )
  );

create policy "events_delete_admin" on events
  for delete to authenticated
  using (
    university_id = get_my_university_id()
    and (is_association_admin(association_id) or is_app_admin())
  );
