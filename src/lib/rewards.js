// Raven status and rewards.
//
// Four tiers, each reached with an additional points gap:
//   Gold 0 → Platinum 65,000 → Diamond 315,000 → Black 815,000
// Guests earn 1,000 points per booked night, 500 points per service usage,
// and lose 100 points per night when they cancel. New guests start at zero
// and receive a 10,000-point starter bonus when their account is created.
// Black is the highest tier.
//
// Points are saved in Supabase for signed-in guests (so they follow the
// account across devices) and cached in localStorage for instant display.

import { supabase } from "./supabase";
import { createNotification, saveNotification } from "./notifications";

export const REWARD_TIERS = [
  { id: "gold", label: "Gold", min: 0 },
  { id: "platinum", label: "Platinum", min: 65000 },
  { id: "diamond", label: "Diamond", min: 315000 },
  { id: "black", label: "Black", min: 815000 },
];

export const BLACK_CARD_COLOR = "#b89c4e";

export const POINTS_PER_BOOKING_NIGHT = 1000;
export const POINTS_PER_SERVICE_USAGE = 500;
export const CANCELLATION_PENALTY_PER_NIGHT = 100;
export const STARTER_POINTS = 10000;

const STORAGE_KEY = "raven:rewards:points";
// New guests start with no points; the starter bonus is applied once their
// reward account is created (see ensureRewardAccount).
const DEFAULT_POINTS = 0;

function storageKey(scope) {
  const clean = String(scope ?? "").trim().toLowerCase();
  return clean ? `${STORAGE_KEY}:${clean}` : STORAGE_KEY;
}

function normalisePoints(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.round(number));
}

function cachePoints(scope, points) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(storageKey(scope), String(points));
  } catch {
    // Private browsing / storage disabled: keep the in-memory result.
  }
}

export function formatPoints(value) {
  return new Intl.NumberFormat("en-US").format(normalisePoints(value));
}

export function loadRewardPoints(scope) {
  if (typeof window === "undefined") return DEFAULT_POINTS;

  try {
    const raw =
      window.localStorage.getItem(storageKey(scope)) ??
      window.localStorage.getItem(STORAGE_KEY);
    if (raw == null) return DEFAULT_POINTS;
    return normalisePoints(raw);
  } catch {
    return DEFAULT_POINTS;
  }
}

export function getRewardState(points) {
  const value = normalisePoints(points);

  let tierIndex = 0;
  REWARD_TIERS.forEach((tier, index) => {
    if (value >= tier.min) tierIndex = index;
  });

  const tier = REWARD_TIERS[tierIndex];
  const nextTier = REWARD_TIERS[tierIndex + 1] ?? null;
  const span = nextTier ? nextTier.min - tier.min : 0;
  const progress = nextTier
    ? Math.min(100, Math.max(0, ((value - tier.min) / span) * 100))
    : 100;
  const remaining = nextTier ? Math.max(0, nextTier.min - value) : 0;

  return {
    points: value,
    tier,
    tierIndex,
    nextTier,
    progress,
    remaining,
    isBlack: tier.id === "black",
  };
}

function buildRewardResult(previousPoints, points) {
  const previousState = getRewardState(previousPoints);
  const state = getRewardState(points);

  return {
    ...state,
    previousPoints,
    previousTier: previousState.tier,
    delta: state.points - previousState.points,
    tierChanged: state.tier.id !== previousState.tier.id,
    tierUp: state.tierIndex > previousState.tierIndex,
    tierDown: state.tierIndex < previousState.tierIndex,
  };
}

// Local-only change used for guests and as an offline fallback.
export function changeRewardPoints(delta, scope) {
  const previousPoints = loadRewardPoints(scope);
  const points = normalisePoints(
    previousPoints + Math.round(Number(delta) || 0)
  );

  cachePoints(scope, points);
  return buildRewardResult(previousPoints, points);
}

async function ensureRewardAccount(user) {
  if (!supabase || !user?.id) return null;

  try {
    const { data, error } = await supabase
      .from("reward_accounts")
      .select("points")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;
    if (data) return { points: normalisePoints(data.points), created: false };

    // First time this account is seen: seed it with the starter bonus plus
    // any points earned locally before the account existed (e.g. a booking
    // made as a guest), so nothing earned is lost.
    const seed = normalisePoints(
      STARTER_POINTS + loadRewardPoints(user.email ?? user.id)
    );
    const { data: created, error: insertError } = await supabase
      .from("reward_accounts")
      .insert({ user_id: user.id, points: seed })
      .select("points")
      .single();

    if (insertError) {
      // Surface the real reason instead of silently showing a 0 balance.
      // Most commonly this is a missing RLS insert policy or grant.
      console.warn("Could not create reward account", insertError);
    }

    if (!insertError && created) {
      const points = normalisePoints(created.points);
      const notification = createNotification({
        id: `starter-${user.id}`,
        message: `Welcome to Raven Rewards! Your ${formatPoints(
          STARTER_POINTS
        )} starter points have been added.`,
        type: "rewards",
      });

      // Keep the welcome message even if the guest leaves the dashboard
      // straight away; it is also stored in the account.
      saveNotification(notification, user).catch(() => {});

      return { points, created: true, notification };
    }

    // Another request may have created the row first.
    const retry = await supabase
      .from("reward_accounts")
      .select("points")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!retry.error && retry.data) {
      return { points: normalisePoints(retry.data.points), created: false };
    }
    return null;
  } catch (err) {
    console.warn("Could not load reward account", err);
    return null;
  }
}

export async function fetchRewardPoints(user) {
  const scope = user?.email ?? "";
  const local = loadRewardPoints(scope);

  if (!user?.id) return { points: local, created: false };

  const remote = await ensureRewardAccount(user);
  if (remote == null) return { points: local, created: false };

  cachePoints(scope, remote.points);
  return remote;
}

export async function changeRewardPointsForUser(delta, user, scope) {
  const amount = Math.round(Number(delta) || 0);
  const fallbackScope = user?.email ?? scope ?? "";

  if (user?.id) {
    const ensured = await ensureRewardAccount(user);

    if (ensured != null) {
      try {
        const { data, error } = await supabase.rpc("adjust_reward_points", {
          delta: amount,
        });
        if (error) throw error;

        const row = Array.isArray(data) ? data[0] : data;
        if (row && row.points != null) {
          const points = normalisePoints(row.points);
          const previous = normalisePoints(
            row.previous_points ?? ensured.points
          );
          cachePoints(fallbackScope, points);
          return buildRewardResult(previous, points);
        }
      } catch (err) {
        console.warn("Could not save reward points to Supabase", err);
      }
    }
  }

  return changeRewardPoints(amount, fallbackScope);
}

export async function awardBookingPoints(nights, user, scope) {
  return changeRewardPointsForUser(
    POINTS_PER_BOOKING_NIGHT * Math.max(0, nights),
    user,
    scope
  );
}

export async function awardServicePoints(user, scope) {
  return changeRewardPointsForUser(POINTS_PER_SERVICE_USAGE, user, scope);
}

export async function penaliseCancellation(nights, user, scope) {
  return changeRewardPointsForUser(
    -CANCELLATION_PENALTY_PER_NIGHT * Math.max(0, nights),
    user,
    scope
  );
}

export function tierChangeNote(result) {
  if (!result?.tierChanged) return "";
  return result.tierUp
    ? ` You've reached ${result.tier.label} tier.`
    : ` Your tier is now ${result.tier.label}.`;
}

export function bookingRewardMessage(result, nights) {
  const earned = Math.max(0, result.delta);
  const label = `${nights} night${nights === 1 ? "" : "s"}`;
  return `You earned ${formatPoints(earned)} points for booking ${label}.${tierChangeNote(
    result
  )}`;
}

export function serviceRewardMessage(result, label = "service") {
  const earned = Math.max(0, result.delta);
  return `You earned ${formatPoints(
    earned
  )} points for your ${label}.${tierChangeNote(result)}`;
}

export function cancellationRewardMessage(result, nights) {
  const lost = Math.abs(Math.min(0, result.delta));
  const label = `${nights} night${nights === 1 ? "" : "s"}`;
  return `Cancelling your ${label} booking deducted ${formatPoints(
    lost
  )} points.${tierChangeNote(result)}`;
}
