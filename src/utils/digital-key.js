// Digital key helpers.
//
// The preferred source of truth is the booking row (room_number / digital_key
// columns added by the add_digital_key_to_bookings migration). Older bookings
// created before that migration may not have those values yet, so we derive a
// stable fallback from the booking id + confirmation code. The fallback keeps
// the demo working without a database change while the real columns roll out.

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getDigitalKey(booking) {
  if (!booking) return null;

  const seed = [
    booking.id ?? "",
    booking.confirmation_code ?? "",
    booking.check_in ?? "",
  ].join("|");
  const hash = hashString(seed);

  const roomNumber =
    booking.room_number || String(100 + (hash % 800));
  const code =
    booking.digital_key || String(100000 + (hash % 900000));

  return {
    roomNumber,
    code,
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    hotelName: booking.stay_city ? `Raven ${booking.stay_city}` : "Raven",
    roomType: booking.stay_title || "Your room",
  };
}

export function formatDigitalKey(code) {
  if (!code) return "";
  return String(code).replace(/(\d{3})(?=\d)/g, "$1 ");
}
