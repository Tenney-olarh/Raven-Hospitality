// Notifications stay visible for one week, then they are pruned automatically.
export const NOTIFICATION_TTL = 7 * 24 * 60 * 60 * 1000;

const STORAGE_KEY = "raven-hospitality-notifications";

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

export function loadNotifications() {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return pruneNotifications(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveNotifications(items) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage can be unavailable (private mode, quota); keep them in memory.
  }
}

// Add a notification from anywhere (payments, services, rewards) so it is
// waiting in the bell when the guest next opens the dashboard.
export function pushNotification({ message, type = "info", id }) {
  const item = {
    id:
      id ??
      `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    message,
    createdAt: Date.now(),
    read: false,
    type,
  };

  saveNotifications([item, ...loadNotifications()]);
  return item;
}
