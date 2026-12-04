-- "Manage my stay": extending a stay and early departure with refund details.
--
-- Guests can change their own booking from the dashboard once signed in. Demo
-- bookings never reach this table; they are updated in localStorage.

alter table public.bookings
  add column if not exists early_departure boolean not null default false,
  add column if not exists refund_amount integer,
  add column if not exists refund_status text
    check (refund_status in ('pending', 'processing', 'paid', 'cancelled')),
  add column if not exists refund_account_name text,
  add column if not exists refund_bank text,
  add column if not exists refund_account_number text,
  add column if not exists updated_at timestamptz not null default now();

-- Keep updated_at accurate without the client having to send it.
create or replace function public.touch_booking_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_bookings_touch_updated_at on public.bookings;
create trigger on_bookings_touch_updated_at
  before update on public.bookings
  for each row execute function public.touch_booking_updated_at();

-- Guests may update their own booking (by linked account or matching email).
drop policy if exists "Users can update own bookings" on public.bookings;
create policy "Users can update own bookings"
  on public.bookings
  for update
  to authenticated
  using (
    user_id = auth.uid()
    or lower(guest_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
  with check (
    user_id = auth.uid()
    or lower(guest_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
grant update on public.bookings to authenticated;
