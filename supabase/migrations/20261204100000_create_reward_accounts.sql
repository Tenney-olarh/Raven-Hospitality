-- Reward points for the four-tier membership programme.
--
-- Points live on the account so they follow the guest across devices. The
-- adjust_reward_points RPC changes the balance atomically and never allows it
-- to go below zero (cancellations are capped at the guest's current balance).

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

-- The client creates the row once, seeding it with any points earned before
-- signing up. Changes after that go through the RPC below.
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
