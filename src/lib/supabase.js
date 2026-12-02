import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const REMEMBER_KEY = "raven:remember-session";

function prefersPersistentSession() {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== "false";
  } catch {
    return true;
  }
}

// Supabase keeps the session in local storage by default. When the guest
// unchecks "Remember me", we keep it in session storage instead so the login
// survives refreshes but ends when the browser tab is closed.
const authStorage = {
  getItem(key) {
    try {
      return (prefersPersistentSession()
        ? localStorage
        : sessionStorage
      ).getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      const persistent = prefersPersistentSession();
      const target = persistent ? localStorage : sessionStorage;
      const other = persistent ? sessionStorage : localStorage;
      target.setItem(key, value);
      other.removeItem(key);
    } catch {
      // Storage can be unavailable in private browsing; the auth request can
      // still complete, it just will not be persisted.
    }
  },
  removeItem(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors.
    }
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Ignore storage access errors.
    }
  },
};

export function setRememberSession(remember) {
  try {
    localStorage.setItem(REMEMBER_KEY, remember ? "true" : "false");
  } catch {
    // Ignore storage access errors.
  }
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: authStorage,
        storageKey: "raven-auth-token",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// Attaches bookings made before sign-in to the authenticated account.
// Best-effort: this must never block or fail the sign-in flow.
export async function linkMyBookings() {
  if (!supabase) return;
  try {
    await supabase.rpc("link_my_bookings");
  } catch {
    // Ignore linking failures; the user is still signed in.
  }
}
