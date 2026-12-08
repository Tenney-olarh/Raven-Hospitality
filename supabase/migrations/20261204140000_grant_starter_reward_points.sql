-- Starter reward bonus awarded the moment an account is created.
--
-- The client can also seed the bonus the first time it sees a reward account,
-- but that relies on the insert being allowed by RLS and on the guest opening
-- the dashboard. This trigger makes the award part of sign-up itself, so every
-- new account has 10,000 points and a welcome notification even if the client
-- never creates the row.
--
-- This migration is idempotent and also (re)applies the reward/notification
-- table policies, so it fixes projects where only part of the earlier
-- migrations was run.

-- ---------------------------------------------------------------------------
-- Reward accounts
-- ---------------------------------------------------------------------------
create table if not exists public.reward_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  updated_at timestamptz not null default now()
);

alter table public.reward_accounts enable row level security;

drop policy if exists "Users can read own rewards" on public.reward_accounts;
create policy "Users can read own rewards"
  on public.reward_accounts
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can create own rewards" on public.reward_accounts;
create policy "Users can create own rewards"
  on public.reward_accounts
  for insert
  to authenticated
  with check (user_id = auth.uid());

grant select, insert on public.reward_accounts to authenticated;
grant all privileges on public.reward_accounts to service_role;

create or replace function public.adjust_reward_points(delta integer)
returns table (previous_points integer, points integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_points integer;
  next_points integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select r.points into current_points
  from public.reward_accounts r
  where r.user_id = auth.uid()
  for update;

  current_points := coalesce(current_points, 0);

  insert into public.reward_accounts (user_id, points)
  values (auth.uid(), greatest(0, current_points + coalesce(delta, 0)))
  on conflict (user_id) do update
    set points = greatest(
          0,
          public.reward_accounts.points + coalesce(delta, 0)
        ),
        updated_at = now();

  select r.points into next_points
  from public.reward_accounts r
  where r.user_id = auth.uid();

  return query select current_points, next_points;
end;
$$;

revoke all on function public.adjust_reward_points(integer) from public;
grant execute on function public.adjust_reward_points(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications (needed for the welcome message)
-- ---------------------------------------------------------------------------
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

alter table public.notifications enable row level security;
alter table public.notifications replica identity full;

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

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Award 10,000 points + a welcome notification when an account is created
-- ---------------------------------------------------------------------------
create or replace function public.grant_starter_reward_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  starter_points constant integer := 10000;
begin
  -- Each block is guarded and isolated so a rewards problem can never block
  -- sign-up. (An exception inside a block rolls back only that block.)
  if to_regclass('public.reward_accounts') is not null then
    begin
      insert into public.reward_accounts (user_id, points)
      values (new.id, starter_points)
      on conflict (user_id) do nothing;
    exception
      when others then
        raise warning 'Could not grant starter reward points to %: %',
          new.id, sqlerrm;
    end;
  end if;

  if to_regclass('public.notifications') is not null then
    begin
      insert into public.notifications (user_id, id, message, type)
      values (
        new.id,
        'starter-' || new.id::text,
        'Welcome to Raven Rewards! Your 10,000 starter points have been added.',
        'rewards'
      )
      on conflict (user_id, id) do nothing;
    exception
      when others then
        raise warning 'Could not create starter notification for %: %',
          new.id, sqlerrm;
    end;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_grant_rewards on auth.users;
create trigger on_auth_user_created_grant_rewards
  after insert on auth.users
  for each row execute function public.grant_starter_reward_points();

-- Backfill accounts that were created before the trigger existed. Existing
-- balances are preserved; only missing reward rows get the starter bonus.
insert into public.reward_accounts (user_id, points)
select u.id, 10000
from auth.users u
on conflict (user_id) do nothing;

insert into public.notifications (user_id, id, message, type)
select
  u.id,
  'starter-' || u.id::text,
  'Welcome to Raven Rewards! Your 10,000 starter points have been added.',
  'rewards'
from auth.users u
on conflict (user_id, id) do nothing;
