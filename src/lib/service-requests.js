import { supabase } from "./supabase";
import { readDemoBookings } from "./demo-bookings";

// Sends a guest service request to the admin dashboard. Best-effort: the
// reward/notification flow must still succeed if the request cannot be saved.
export async function createServiceRequest({
  user,
  category,
  item,
  details = "",
}) {
  if (!supabase || !user || !category) return null;

  let bookingId = null;
  let roomNumber = readDemoBookings()[0]?.room_number ?? null;

  try {
    const { data, error } = await supabase
      .from("bookings")
      .select("id, room_number")
      .eq("user_id", user.id)
      .order("check_in", { ascending: false })
      .limit(1);

    if (!error && data?.[0]) {
      bookingId = data[0].id;
      roomNumber = data[0].room_number ?? roomNumber;
    }
  } catch {
    // Keep the request even when the booking lookup fails.
  }

  const guestName =
    user.user_metadata?.full_name?.trim() || user.email || "Guest";

  const { data, error } = await supabase
    .from("service_requests")
    .insert({
      user_id: user.id,
      booking_id: bookingId,
      guest_name: guestName,
      guest_email: user.email ?? null,
      category,
      item: item || null,
      details: details || null,
      room_number: roomNumber,
      points_awarded: 500,
    })
    .select()
    .single();

  if (error) {
    console.warn("Could not save service request", error);
    return null;
  }

  return data;
}
