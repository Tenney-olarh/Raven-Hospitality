// Shared notification state for the dashboard and the service pages.
//
// Signed-in guests keep history in Supabase (so it follows the account across
// devices and browsers) and localStorage is used as an instant/offline cache.
// Both layouts use this hook so the bell behaves identically everywhere.

import { useCallback, useEffect, useState } from "react";
import {
  createNotification,
  fetchNotifications,
  getNotificationScope,
  loadNotifications,
  markAllNotificationsRead,
  mergeNotification,
  pruneNotifications,
  saveNotification,
  saveNotifications,
  subscribeToNotifications,
  subscribeToRemoteNotifications,
} from "../lib/notifications";

export function useNotifications(user) {
  const scope = getNotificationScope(user);
  const [notifications, setNotifications] = useState(() =>
    loadNotifications(scope)
  );

  // Merge one notification that came from somewhere else (a reward bonus,
  // realtime, another tab, ...).
  const mergeIncoming = useCallback((item) => {
    if (!item) return;
    setNotifications((items) => mergeNotification(items, item));
  }, []);

  // Show the notification immediately and sync it to the account in the
  // background. Local-first keeps the UI responsive on slow networks.
  const addNotification = useCallback(
    (message, type = "info", extra = {}) => {
      const item = createNotification({ message, type, ...extra });
      setNotifications((items) => mergeNotification(items, item));
      saveNotification(item, user).catch(() => {
        // It stays cached and is uploaded on the next dashboard load.
      });
      return item;
    },
    [user]
  );

  const markAllRead = useCallback(() => {
    setNotifications((items) =>
      items.some((item) => !item.read)
        ? items.map((item) => (item.read ? item : { ...item, read: true }))
        : items
    );
    markAllNotificationsRead(user).catch(() => {});
  }, [user]);

  // Show the local cache immediately, then merge the account history so
  // notifications follow the guest across devices and browsers.
  useEffect(() => {
    let active = true;

    fetchNotifications(user)
      .then((items) => {
        if (!active) return;
        setNotifications((current) =>
          current.reduce(
            (merged, item) => mergeNotification(merged, item),
            items
          )
        );
      })
      .catch(() => {
        // Keep the cached history when the account cannot be reached.
      });

    return () => {
      active = false;
    };
  }, [user, scope]);

  // Keep the local cache in sync and drop anything older than a week.
  useEffect(() => {
    saveNotifications(notifications, scope);
  }, [notifications, scope]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNotifications((items) => pruneNotifications(items));
    }, 60 * 60 * 1000);

    return () => window.clearInterval(timer);
  }, []);

  // Another tab in this browser added history.
  useEffect(
    () =>
      subscribeToNotifications(scope, (items) => {
        setNotifications((current) =>
          items.reduce(
            (merged, item) => mergeNotification(merged, item),
            current
          )
        );
      }),
    [scope]
  );

  // Another device or browser added or read a notification.
  useEffect(
    () =>
      subscribeToRemoteNotifications(user, {
        onUpsert: (item) =>
          setNotifications((items) => mergeNotification(items, item)),
        onDelete: (id) =>
          setNotifications((items) =>
            items.filter((entry) => entry.id !== id)
          ),
      }),
    [user]
  );

  // Realtime can be unavailable; also refresh when the tab regains focus so
  // history changed on another device is picked up.
  useEffect(() => {
    if (!user?.id) return undefined;

    const refresh = () => {
      if (document.visibilityState !== "visible") return;

      fetchNotifications(user)
        .then((items) => {
          setNotifications((current) =>
            current.reduce(
              (merged, item) => mergeNotification(merged, item),
              items
            )
          );
        })
        .catch(() => {
          // Keep what is already on screen.
        });
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user]);

  return { notifications, addNotification, markAllRead, mergeIncoming };
}
