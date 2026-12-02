-- Guest bookings created during checkout.
-- A booking can exist before the guest has an account (user_id null).
-- When the guest registers/signs in with the same email, we link it.

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  confirmation_code text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  guest_name text not null,
  guest_email text not null,
  guest_phone text not null,
  stay_id text not null,
  stay_title text not null,
  stay_city text not null,
  stay_country text not null,
  stay_image text not null,
  check_in date not null,
  check_out date not null,
  nights integer not null check (nights > 0),
  guests integer not null check (guests > 0),
  price_per_night integer not null check (price_per_night >= 0),
  subtotal integer not null check (subtotal >= 0),
  taxes integer not null check (taxes >= 0),
  total integer not null check (total >= 0),
  currency text not null default 'USD',
  payment_method text not null,
  payment_status text not null default 'confirmed' check (payment_status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists bookings_user_id_idx on public.bookings(user_id);
create index if not exists bookings_guest_email_idx on public.bookings(lower(guest_email));
create index if not exists bookings_confirmation_code_idx on public.bookings(confirmation_code);

alter table public.bookings enable row level security;

-- Authenticated users can read bookings they own or that match their email.
drop policy if exists "Users can read own bookings" on public.bookings;
create policy "Users can read own bookings"
  on public.bookings
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or lower(guest_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Link existing guest bookings when a user account is created.
create or replace function public.link_bookings_to_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bookings
  set user_id = new.id
  where user_id is null
    and lower(guest_email) = lower(new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_link_bookings on auth.users;
create trigger on_auth_user_created_link_bookings
  after insert on auth.users
  for each row execute function public.link_bookings_to_new_user();

-- Allow a signed-in user to claim any matching guest bookings (e.g. existing account).
create or replace function public.link_my_bookings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  linked_count integer;
  user_email text;
begin
  user_email := coalesce(auth.jwt() ->> 'email', '');
  if user_email = '' then
    return 0;
  end if;

  update public.bookings
  set user_id = auth.uid()
  where user_id is null
    and lower(guest_email) = lower(user_email);

  get diagnostics linked_count = row_count;
  return linked_count;
end;
$$;

revoke all on function public.link_my_bookings() from public;
grant execute on function public.link_my_bookings() to authenticated;
