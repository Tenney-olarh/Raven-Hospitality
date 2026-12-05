// Notifications stay visible for one week, then they are pruned automatically.
//
// Signed-in guests keep history in Supabase (so it follows the account across
// devices and browsers). localStorage is used as an instant cache and as the
// only store for guests who have not signed in yet. The two are merged when
// the dashboard opens, and anything that only exists locally is uploaded.

import { supabase } from "./supabase";

export const NOTIFICATION_TTL = 7 * 24 * 60 * 60 * 1000;

export function formatNotificationTime(timestamp) {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STORAGE_KEY = "raven-hospitality-notifications";
const TABLE = "notifications";

function byNewest(a, b) {
  return (b.createdAt ?? 0) - (a.createdAt ?? 0);
}

export function getNotificationScope(user) {
  return String(user?.id || user?.email || "")
    .trim()
    .toLowerCase();
}

function storageKey(scope) {
  return scope ? `${STORAGE_KEY}:${scope}` : STORAGE_KEY;
}

function readStored(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    return pruneNotifications(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeStored(key, items) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Storage can be unavailable (private mode, quota); keep them in memory.
  }
}

export function pruneNotifications(items) {
  if (!Array.isArray(items)) return [];

  const now = Date.now();
  const active = items.filter(
    (item) =>
      item &&
      typeof item.createdAt === "number" &&
      now - item.createdAt < NOTIFICATION_TTL
  );

  // Keep the same reference when nothing expired so callers avoid re-renders.
  return active.length === items.length ? items : active;
}

export function loadNotifications(scope = "") {
  if (typeof window === "undefined") return [];

  const key = storageKey(scope);

  if (scope) {
    const scoped = readStored(key);
    if (scoped !== null) return scoped;

    // First load after account sync shipped: move the old global history
    // onto the signed-in account instead of losing it.
    const legacy = readStored(STORAGE_KEY);
    if (legacy !== null) {
      writeStored(key, legacy);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage access errors.
      }
      return legacy;
    }

    return [];
  }

  return readStored(STORAGE_KEY) ?? [];
}

export function saveNotifications(items, scope = "") {
  if (typeof window === "undefined") return;

  const key = storageKey(scope);

  try {
    // Merge with what is already stored instead of replacing it. A dashboard
    // that mounted before a notification was added (another tab, a payment
    // redirect, etc.) would otherwise overwrite and lose the newer history
    // the next time it saves its own state.
    const merged = new Map();

    loadNotifications(scope).forEach((item) => {
      if (item?.id) merged.set(item.id, item);
    });

    (Array.isArray(items) ? items : []).forEach((item) => {
      if (!item?.id) return;
      merged.set(item.id, { ...merged.get(item.id), ...item });
    });

    const next = pruneNotifications([...merged.values()].sort(byNewest));
    writeStored(key, next);
  } catch {
    // Storage can be unavailable (private mode, quota); keep them in memory.
  }
}

export function mergeNotification(items, item) {
  if (!item?.id) return items;

  const exists = items.some((entry) => entry.id === item.id);
  const next = exists
    ? items.map((entry) =>
        entry.id === item.id
          ? { ...entry, ...item, read: Boolean(entry.read || item.read) }
          : entry
      )
    : [item, ...items];

  return pruneNotifications([...next].sort(byNewest));
}

// Sync history across tabs in the same browser.
export function subscribeToNotifications(scope, onChange) {
  if (typeof window === "undefined") return () => {};

  const key = storageKey(scope);

  const handleStorage = (event) => {
    if (event.key === key || event.key === null) {
      onChange(loadNotifications(scope));
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export function createNotification({
  message,
  type = "info",
  id,
  read = false,
  createdAt = Date.now(),
  ...rest
}) {
  return {
    id:
      id ??
      `${type}-${createdAt}-${Math.random().toString(36).slice(2, 8)}`,
    message,
    createdAt,
    read,
    type,
    ...rest,
  };
}

function toRow(item, userId) {
  return {
    user_id: userId,
    id: item.id,
    message: item.message,
    type: item.type ?? "info",
    read: Boolean(item.read),
    created_at: new Date(item.createdAt).toISOString(),
  };
}

function fromRow(row) {
  return {
    id: row.id,
    message: row.message,
    type: row.type ?? "info",
    read: Boolean(row.read),
    createdAt: row.created_at ? Date.parse(row.created_at) : Date.now(),
  };
}

// Save one notification locally, then to the account. Local-first means the
// UI updates immediately even when the network is slow or offline.
export async function saveNotification(item, user) {
  saveNotifications([item], getNotificationScope(user));

  if (!supabase || !user?.id) return item;

  try {
    const { error } = await supabase
      .from(TABLE)
      .upsert(toRow(item, user.id), { onConflict: "user_id,id" });
    if (error) throw error;
  } catch (err) {
    // It stays in the local cache and is uploaded on the next dashboard load.
    console.warn("Could not sync notification", err);
  }

  return item;
}

// Add a notification from anywhere (payments, services, rewards) so it is
// waiting in the bell on every device the guest signs in to.
export async function pushNotification(input, user) {
  const item = createNotification(input);
  await saveNotification(item, user);
  return item;
}

// Load history from the account, merge it with the local cache, and upload
// anything that only exists locally (first sign-in, offline actions).
export async function fetchNotifications(user) {
  const scope = getNotificationScope(user);
  const local = loadNotifications(scope);

  if (!supabase || !user?.id) return local;

  try {
    // Keep the same one-week retention in the cloud table.
    const cutoff = new Date(Date.now() - NOTIFICATION_TTL).toISOString();
    supabase
      .from(TABLE)
      .delete()
      .eq("user_id", user.id)
      .lt("created_at", cutoff)
      .then(
        () => {},
        () => {}
      );

    const { data, error } = await supabase
      .from(TABLE)
      .select("id, message, type, read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const remote = (data ?? []).map(fromRow);
    const remoteById = new Map(remote.map((item) => [item.id, item]));
    const merged = new Map(remoteById);

    local.forEach((item) => {
      const match = remoteById.get(item.id);
      if (match) {
        // Never un-read something that was already read on another device.
        merged.set(item.id, { ...match, read: match.read || item.read });
      } else {
        merged.set(item.id, item);
      }
    });

    const next = pruneNotifications([...merged.values()].sort(byNewest));

    const missing = next.filter((item) => !remoteById.has(item.id));
    if (missing.length) {
      const { error: uploadError } = await supabase
        .from(TABLE)
        .upsert(missing.map((item) => toRow(item, user.id)), {
          onConflict: "user_id,id",
        });
      if (uploadError) {
        console.warn("Could not sync local notifications", uploadError);
      }
    }

    saveNotifications(next, scope);
    return next;
  } catch (err) {
    console.warn("Could not load notification history", err);
    return local;
  }
}

export async function markAllNotificationsRead(user) {
  if (!supabase || !user?.id) return;

  try {
    const { error } = await supabase
      .from(TABLE)
      .update({ read: true })
      .eq("user_id", user.id)
      .eq("read", false);
    if (error) throw error;
  } catch (err) {
    console.warn("Could not mark notifications read", err);
  }
}

// Live cross-device updates while the dashboard is open.
export function subscribeToRemoteNotifications(user, handlers = {}) {
  if (!supabase || !user?.id) return () => {};

  const { onUpsert, onDelete } = handlers;

  const channel = supabase
    .channel(`notifications:${user.id}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: TABLE,
        filter: `user_id=eq.${user.id}`,
      },
      (payload) => {
        if (payload.new) onUpsert?.(fromRow(payload.new));
      }
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: TABLE,
        filter: `user_id=eq.${user.id}`,
      },
      (payload) => {
        if (payload.new) onUpsert?.(fromRow(payload.new));
      }
    )
    .on(
      "postgres_changes",
      {
        event: "DELETE",
        schema: "public",
        table: TABLE,
        filter: `user_id=eq.${user.id}`,
      },
      (payload) => {
        if (payload.old?.id) onDelete?.(payload.old.id);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
