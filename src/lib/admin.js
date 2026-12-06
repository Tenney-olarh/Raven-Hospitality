import { supabase } from "./supabase";

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
    );
  }
  return supabase;
}

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

export async function fetchAdminBookings() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("bookings")
    .select("*")
    .order("check_in", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function updateAdminBooking(id, patch) {
  const client = requireSupabase();
  const { data, error } = await client
    .from("bookings")
    .update(patch)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Guests + rewards
// ---------------------------------------------------------------------------

export async function fetchAdminGuests() {
  const client = requireSupabase();
  const { data, error } = await client.rpc("admin_list_guests");

  if (error) throw error;
  return data ?? [];
}

export async function adjustGuestPoints(userId, delta) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("admin_adjust_reward_points", {
    target_user_id: userId,
    delta,
  });

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Service requests
// ---------------------------------------------------------------------------

export async function fetchAdminRequests() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("service_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function updateAdminRequest(id, patch) {
  const client = requireSupabase();
  const { data, error } = await client
    .from("service_requests")
    .update(patch)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Stays catalogue
// ---------------------------------------------------------------------------

export const EMPTY_STAY = {
  id: "",
  title: "",
  city: "",
  country: "Nigeria",
  price: 0,
  max_guests: 2,
  beds: "",
  size: "",
  rating: 5,
  reviews: 0,
  image: "",
  tag: "",
  description: "",
  amenities: [],
  keywords: [],
  active: true,
  sort_order: 0,
};

export function stayRowToForm(row) {
  return {
    ...EMPTY_STAY,
    ...row,
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
  };
}

export function stayFormToPayload(form) {
  return {
    id: form.id.trim(),
    title: form.title.trim(),
    city: form.city.trim(),
    country: form.country.trim(),
    price: Number(form.price) || 0,
    max_guests: Number(form.max_guests) || 1,
    beds: form.beds?.trim() || "",
    size: form.size?.trim() || "",
    rating: Number(form.rating) || 0,
    reviews: Number(form.reviews) || 0,
    image: form.image?.trim() || "",
    tag: form.tag?.trim() || "",
    description: form.description?.trim() || "",
    amenities: form.amenities,
    keywords: form.keywords,
    active: Boolean(form.active),
    sort_order: Number(form.sort_order) || 0,
  };
}

export async function fetchAdminStays() {
  const client = requireSupabase();
  const { data, error } = await client
    .from("stays")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function saveAdminStay(form) {
  const client = requireSupabase();
  const { data, error } = await client
    .from("stays")
    .upsert(stayFormToPayload(form), { onConflict: "id" })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteAdminStay(id) {
  const client = requireSupabase();
  const { error } = await client.from("stays").delete().eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export async function fetchAdminNotifications(limit = 60) {
  const client = requireSupabase();
  const { data, error } = await client
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}

export async function sendAdminBroadcast({ message, type = "info", userId = null }) {
  const client = requireSupabase();
  const { data, error } = await client.rpc("admin_broadcast_notification", {
    message,
    notification_type: type,
    target_user_id: userId,
  });

  if (error) throw error;
  return data ?? 0;
}
