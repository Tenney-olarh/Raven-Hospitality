-- Notification history for the guest dashboard.
--
-- Rows are owned by the signed-in account so the bell follows the guest
-- across devices and browsers. The client also keeps a localStorage cache for
-- instant rendering and offline use, and syncs it here when connectivity
-- returns. Notifications older than one week are pruned by the client.

create table if not exists public.notifications (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  message text not null,
  type text not null default 'info',
  read boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;ount befo

drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
  on public.notifications
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can create own notifications" on public.notifications;
create policy "Users can create own notifications"
  on public.notifications
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users can delete own notifications" on public.notifications;
create policy "Users can delete own notifications"
  on public.notifications
  for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.notifications to authenticated;
grant all privileges on public.notifications to service_role;

-- Include the whole row in realtime payloads (needed for filtered deletes).
alter table public.notifications replica identity full;

-- Live updates keep an open dashboard in sync when a notification is added
-- or read on another device.
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
