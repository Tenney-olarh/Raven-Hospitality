-- Raven admin side: role-gated access, service requests, and a manageable
-- stays catalogue.
--
-- To grant an account admin access after running this migration:
--   insert into public.admin_users (user_id)
--   select id from auth.users where email = 'you@example.com'
--   on conflict do nothing;
--
-- (Alternatively set app_metadata.role = 'admin' on the auth user.)

-- ---------------------------------------------------------------------------
-- Admin role
-- ---------------------------------------------------------------------------

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- Admin membership is managed with the service role / SQL editor only.
grant all privileges on public.admin_users to service_role;

-- Security definer so the check can read admin_users without triggering its
-- own RLS policy (and without recursion in the table policies below).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or exists (
      select 1 from public.admin_users a where a.user_id = auth.uid()
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Admin access to guest data
-- ---------------------------------------------------------------------------

drop policy if exists "Admins can read all bookings" on public.bookings;
create policy "Admins can read all bookings"
  on public.bookings
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update all bookings" on public.bookings;
create policy "Admins can update all bookings"
  on public.bookings
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can read all rewards" on public.reward_accounts;
create policy "Admins can read all rewards"
  on public.reward_accounts
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can read all notifications" on public.notifications;
create policy "Admins can read all notifications"
  on public.notifications
  for select
  to authenticated
  using (public.is_admin());

-- RLS only filters rows; the signed-in role still needs table privileges.
-- These are safe to re-run and are normally provided by the earlier
-- bookings/rewards/notifications migrations.
grant select, update on public.bookings to authenticated;
grant select on public.reward_accounts to authenticated;
grant select on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Service requests (food, drinks, spa, housekeeping, activities)
-- ---------------------------------------------------------------------------

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  guest_name text,
  guest_email text,
  category text not null,
  item text,
  details text,
  room_number text,
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'completed', 'cancelled')),
  points_awarded integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_requests_status_idx
  on public.service_requests (status, created_at desc);
create index if not exists service_requests_user_idx
  on public.service_requests (user_id);
create index if not exists service_requests_email_idx
  on public.service_requests (lower(guest_email));

alter table public.service_requests enable row level security;

drop policy if exists "Guests can read own requests" on public.service_requests;
create policy "Guests can read own requests"
  on public.service_requests
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Guests can create own requests" on public.service_requests;
create policy "Guests can create own requests"
  on public.service_requests
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Admins can read all requests" on public.service_requests;
create policy "Admins can read all requests"
  on public.service_requests
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update all requests" on public.service_requests;
create policy "Admins can update all requests"
  on public.service_requests
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert on public.service_requests to authenticated;
grant update on public.service_requests to authenticated;
grant all privileges on public.service_requests to service_role;

drop trigger if exists on_service_requests_touch_updated_at
  on public.service_requests;
create trigger on_service_requests_touch_updated_at
  before update on public.service_requests
  for each row execute function public.touch_booking_updated_at();

-- ---------------------------------------------------------------------------
-- Stays catalogue (guest site reads active rows; admins manage all rows)
-- ---------------------------------------------------------------------------

create table if not exists public.stays (
  id text primary key,
  title text not null,
  city text not null,
  country text not null,
  price integer not null check (price >= 0),
  max_guests integer not null default 2 check (max_guests > 0),
  beds text,
  size text,
  rating numeric(2, 1) not null default 5.0,
  reviews integer not null default 0,
  image text,
  tag text,
  description text,
  amenities jsonb not null default '[]'::jsonb,
  keywords jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.stays enable row level security;

drop policy if exists "Anyone can read active stays" on public.stays;
create policy "Anyone can read active stays"
  on public.stays
  for select
  to anon, authenticated
  using (active = true);

drop policy if exists "Admins can read all stays" on public.stays;
create policy "Admins can read all stays"
  on public.stays
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can insert stays" on public.stays;
create policy "Admins can insert stays"
  on public.stays
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update stays" on public.stays;
create policy "Admins can update stays"
  on public.stays
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete stays" on public.stays;
create policy "Admins can delete stays"
  on public.stays
  for delete
  to authenticated
  using (public.is_admin());

grant select on public.stays to anon, authenticated;
grant insert, update, delete on public.stays to authenticated;
grant all privileges on public.stays to service_role;

drop trigger if exists on_stays_touch_updated_at on public.stays;
create trigger on_stays_touch_updated_at
  before update on public.stays
  for each row execute function public.touch_booking_updated_at();

insert into public.stays
  (id, title, city, country, price, max_guests, beds, size, rating, reviews,
   image, tag, description, amenities, keywords, sort_order)
values
  ('eko-royal-suite', 'The Eko Royal Suite', 'Lagos', 'Nigeria', 245, 3,
   '1 king bed + sofa bed', '68 m²', 4.9, 214, '/stay-royal.webp',
   'Ocean view',
   'Ocean view, private balcony, and 24-hour dedicated butler service in the heart of Victoria Island.',
   '["Ocean view", "Private balcony", "Butler service", "Free Wi-Fi"]'::jsonb,
   '["eko", "victoria island", "lekki", "lagos island"]'::jsonb, 1),
  ('heritage-loft', 'Heritage Loft', 'Lagos', 'Nigeria', 180, 2,
   '1 queen bed', '46 m²', 4.8, 168, '/stay-loft.webp',
   'Creative retreat',
   'Industrial aesthetics meet African craft. A calm, design-led retreat perfect for creative stays.',
   '["City view", "Work desk", "Rain shower", "Free Wi-Fi"]'::jsonb,
   '["ikoyi", "yaba", "lagos mainland"]'::jsonb, 2),
  ('savanna-presidential', 'Savanna Presidential', 'Abuja', 'Nigeria', 310, 4,
   '2 king beds', '94 m²', 5.0, 96, '/stay-savanna.webp',
   'Presidential',
   'Expansive living space with floor-to-ceiling windows, a premium bar, and skyline views.',
   '["Skyline view", "Private bar", "Lounge access", "Free Wi-Fi"]'::jsonb,
   '["fct", "maitama", "asokoro", "wuse"]'::jsonb, 3),
  ('luxury-king-suite', 'Luxury King Suite', 'London', 'United Kingdom', 225, 2,
   '1 king bed', '52 m²', 4.8, 302, '/payment-room.webp',
   'Raven London',
   'A refined central London suite with tailored concierge service and classic Raven comfort.',
   '["City view", "Concierge", "Espresso bar", "Free Wi-Fi"]'::jsonb,
   '["uk", "england", "britain", "london central"]'::jsonb, 4),
  ('calabar-riverside-villa', 'Calabar Riverside Villa', 'Calabar', 'Nigeria', 165, 4,
   '1 king bed + 2 singles', '82 m²', 4.7, 84, '/room1.webp',
   'Riverside',
   'A private villa framed by tropical gardens, with a shaded terrace and easy river access.',
   '["Garden terrace", "River access", "Family friendly", "Free Wi-Fi"]'::jsonb,
   '["cross river", "tinapa", "marina resort"]'::jsonb, 5),
  ('ph-skyline-room', 'Port Harcourt Skyline Room', 'Port Harcourt', 'Nigeria', 140, 2,
   '1 queen bed', '38 m²', 4.6, 121, '/hero-room.webp',
   'Skyline view',
   'A smart, elevated room with panoramic city views and fast access to the business district.',
   '["Skyline view", "Fast Wi-Fi", "Work desk", "Breakfast"]'::jsonb,
   '["ph", "rivers state", "garden city"]'::jsonb, 6),
  ('gold-coast-ocean-suite', 'Gold Coast Ocean Suite', 'Accra', 'Ghana', 260, 3,
   '1 king bed + day bed', '72 m²', 4.8, 143, '/stay-royal.webp',
   'Beachfront',
   'Wake up to Atlantic views in a bright suite with a private lounge and beachfront access.',
   '["Beachfront", "Private lounge", "Pool access", "Free Wi-Fi"]'::jsonb,
   '["ghana", "osu", "labadi", "airport city"]'::jsonb, 7),
  ('obudu-hills-lodge', 'Obudu Hills Family Lodge', 'Obudu', 'Nigeria', 210, 6,
   '3 bedrooms', '120 m²', 4.7, 61, '/stay-loft.webp',
   'Mountain escape',
   'A spacious family lodge in the hills with a fireplace, wraparound deck, and cool mountain air.',
   '["Mountain view", "Fireplace", "Family friendly", "Free parking"]'::jsonb,
   '["cross river", "ranch", "mountain resort"]'::jsonb, 8)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Admin RPCs
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_guests()
returns table (
  user_id uuid,
  email text,
  full_name text,
  phone text,
  points integer,
  bookings_count bigint,
  total_spend bigint,
  last_stay date,
  first_seen timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  return query
    select *
    from (
      -- Every registered account, even if they have not booked yet.
      select
        u.id as user_id,
        lower(u.email) as email,
        coalesce(
          max(b.guest_name),
          max(nullif(u.raw_user_meta_data ->> 'full_name', ''))
        ) as full_name,
        coalesce(
          max(b.guest_phone),
          max(nullif(u.raw_user_meta_data ->> 'phone', ''))
        ) as phone,
        coalesce(max(ra.points), 0)::integer as points,
        count(b.id) as bookings_count,
        coalesce(
          sum(case when b.payment_status = 'confirmed' then b.total else 0 end),
          0
        )::bigint as total_spend,
        max(b.check_in) as last_stay,
        coalesce(min(b.created_at), u.created_at) as first_seen
      from auth.users u
      left join public.bookings b
        on b.user_id = u.id or lower(b.guest_email) = lower(u.email)
      left join public.reward_accounts ra on ra.user_id = u.id
      where u.email is not null
      group by u.id, u.email, u.created_at

      union all

      -- Guests who booked before creating an account.
      select
        null::uuid as user_id,
        lower(b.guest_email) as email,
        max(b.guest_name) as full_name,
        max(b.guest_phone) as phone,
        0::integer as points,
        count(b.id) as bookings_count,
        coalesce(
          sum(case when b.payment_status = 'confirmed' then b.total else 0 end),
          0
        )::bigint as total_spend,
        max(b.check_in) as last_stay,
        min(b.created_at) as first_seen
      from public.bookings b
      where b.guest_email is not null
        and not exists (
          select 1
          from auth.users u
          where u.id = b.user_id or lower(u.email) = lower(b.guest_email)
        )
      group by lower(b.guest_email)
    ) guests
    order by guests.last_stay desc nulls last, guests.first_seen desc;
end;
$$;

revoke all on function public.admin_list_guests() from public;
grant execute on function public.admin_list_guests() to authenticated;

create or replace function public.admin_adjust_reward_points(
  target_user_id uuid,
  delta integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_points integer;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  if target_user_id is null then
    raise exception 'A guest account is required';
  end if;

  insert into public.reward_accounts (user_id, points)
  values (target_user_id, greatest(0, coalesce(delta, 0)))
  on conflict (user_id) do update
    set points = greatest(
          0,
          public.reward_accounts.points + coalesce(delta, 0)
        ),
        updated_at = now();

  select r.points into next_points
  from public.reward_accounts r
  where r.user_id = target_user_id;

  return next_points;
end;
$$;

revoke all on function public.admin_adjust_reward_points(uuid, integer) from public;
grant execute on function public.admin_adjust_reward_points(uuid, integer)
  to authenticated;

create or replace function public.admin_broadcast_notification(
  message text,
  notification_type text default 'info',
  target_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
  notification_id text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  if message is null or length(trim(message)) = 0 then
    raise exception 'A notification message is required';
  end if;

  notification_id := 'broadcast-' || gen_random_uuid()::text;

  if target_user_id is not null then
    insert into public.notifications (user_id, id, message, type)
    values (target_user_id, notification_id, message, coalesce(notification_type, 'info'))
    on conflict (user_id, id) do nothing;
  else
    insert into public.notifications (user_id, id, message, type)
    select u.id, notification_id, message, coalesce(notification_type, 'info')
    from auth.users u
    on conflict (user_id, id) do nothing;
  end if;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.admin_broadcast_notification(text, text, uuid)
  from public;
grant execute on function public.admin_broadcast_notification(text, text, uuid)
  to authenticated;
