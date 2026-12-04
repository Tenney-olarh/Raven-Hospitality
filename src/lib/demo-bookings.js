// Demo bookings used when the create-booking Edge Function is not deployed.
//
// This keeps the fake-payment flow working end to end (confirmation page +
// dashboard + digital key) without a backend. Bookings are stored in this
// browser only and are replaced automatically once the real Edge Function is
// deployed. The dashboard merges these with Supabase bookings.

const STORAGE_KEY = "raven:demo-bookings";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function confirmationCode() {
  let code = "RVN-";
  for (let i = 0; i < 6; i += 1) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function isBookingServiceUnavailable(error) {
  if (!error) return false;

  const message = String(error.message ?? "");
  const status = error.context?.status ?? error.status;

  return (
    status === 404 ||
    error.name === "FunctionsFetchError" ||
    /failed to send a request to the edge function/i.test(message) ||
    /requested function was not found/i.test(message)
  );
}

export function createDemoBooking({
  stay,
  guestName,
  guestEmail,
  guestPhone,
  checkIn,
  checkOut,
  guests,
  nights,
  paymentMethod,
  subtotal,
  taxes,
  total,
}) {
  const id =
    globalThis.crypto?.randomUUID?.() ??
    `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return {
    id,
    confirmation_code: confirmationCode(),
    user_id: null,
    guest_name: guestName,
    guest_email: guestEmail,
    guest_phone: guestPhone,
    stay_id: stay.id,
    stay_title: stay.title,
    stay_city: stay.city,
    stay_country: stay.country,
    stay_image: stay.image,
    check_in: checkIn,
    check_out: checkOut,
    nights,
    guests,
    price_per_night: stay.price,
    subtotal,
    taxes,
    total,
    currency: "USD",
    payment_method: paymentMethod,
    payment_status: "confirmed",
    room_number: null,
    digital_key: null,
    created_at: new Date().toISOString(),
    demo: true,
  };
}

export function readDemoBookings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function updateDemoBooking(confirmationCode, updates) {
  try {
    const existing = readDemoBookings();
    let updated = null;

    const next = existing.map((booking) => {
      if (booking.confirmation_code !== confirmationCode) return booking;
      updated = { ...booking, ...updates };
      return updated;
    });

    if (!updated) return null;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return updated;
  } catch {
    return null;
  }
}

export function saveDemoBooking(booking) {
  try {
    const existing = readDemoBookings();
    const next = [
      booking,
      ...existing.filter(
        (item) => item.confirmation_code !== booking.confirmation_code
      ),
    ].slice(0, 20);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private browsing / storage disabled: the confirmation page still works.
  }

  return booking;
}
