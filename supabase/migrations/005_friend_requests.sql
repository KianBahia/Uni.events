create table friend_requests (
  id              uuid primary key default gen_random_uuid(),
  requester_id    uuid not null references users(id) on delete cascade,
  addressee_id    uuid not null references users(id) on delete cascade,
  status          text not null default 'pending'
                    check (status in ('pending', 'accepted', 'declined')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

alter table friend_requests enable row level security;

-- You can see a row if you are either party
create policy "friend_requests_read" on friend_requests
  for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

-- You can only insert as the requester
create policy "friend_requests_insert" on friend_requests
  for insert to authenticated
  with check (requester_id = auth.uid());

-- You can only update/delete rows you are part of
create policy "friend_requests_update" on friend_requests
  for update to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "friend_requests_delete" on friend_requests
  for delete to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());
