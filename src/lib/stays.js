import { supabase } from "./supabase";
import { stays as staticStays } from "../data/stays";

// The guest site reads the live catalogue from Supabase and falls back to the
// bundled stays when the database is unavailable or not seeded yet.

export function rowToStay(row) {
  return {
    id: row.id,
    title: row.title,
    city: row.city,
    country: row.country,
    price: Number(row.price) || 0,
    maxGuests: Number(row.max_guests) || 1,
    beds: row.beds ?? "",
    size: row.size ?? "",
    rating: Number(row.rating) || 0,
    reviews: Number(row.reviews) || 0,
    image: row.image ?? "",
    tag: row.tag ?? "",
    description: row.description ?? "",
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    active: row.active !== false,
    sortOrder: Number(row.sort_order) || 0,
  };
}

export async function fetchPublicStays() {
  if (!supabase) return staticStays;

  const { data, error } = await supabase
    .from("stays")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });

  if (error) {
    console.warn("Could not load stays", error);
    return staticStays;
  }

  if (!data?.length) return staticStays;
  return data.map(rowToStay);
}

export async function fetchStayById(id) {
  if (!supabase || !id) return null;

  const { data, error } = await supabase
    .from("stays")
    .select("*")
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();

  if (error || !data) return null;
  return rowToStay(data);
}

export function searchStayList(
  list,
  { destination = "", guests = 1 } = {}
) {
  const guestCount = Math.max(1, Number(guests) || 1);
  const tokens = destination
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);

  return list.filter((stay) => {
    if (stay.maxGuests < guestCount) return false;
    if (!tokens.length) return true;

    const haystack = [
      stay.title,
      stay.city,
      stay.country,
      `${stay.city}, ${stay.country}`,
      stay.description,
      ...(stay.amenities ?? []),
      ...(stay.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

export function destinationGroupsFor(list) {
  return Object.values(
    list.reduce((groups, stay) => {
      if (!groups[stay.country]) {
        groups[stay.country] = { country: stay.country, cities: new Set() };
      }
      groups[stay.country].cities.add(stay.city);
      return groups;
    }, {})
  )
    .map(({ country, cities }) => ({
      country,
      cities: [...cities].sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.country.localeCompare(b.country));
}
