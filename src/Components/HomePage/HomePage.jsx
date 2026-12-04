import "../../Styles/home/home-page.css";
import { homeActions, offerItems } from "./config";
import Navbar from "./NavBar";
import Offer from "./Offers";
import Status from "./Status";
import Hero from "./Hero";
import Footer from "../Footer/Footer";
import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FiHash, FiKey } from "react-icons/fi";
import { fetchUserData } from "../../data/mockAPI";
import { useAuth } from "../../context/auth-context";
import { supabase } from "../../lib/supabase";
import { readDemoBookings, updateDemoBooking } from "../../lib/demo-bookings";
import { formatCurrency, formatDate, todayISO } from "../../utils/booking";
import { getDigitalKey } from "../../utils/digital-key";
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
} from "../../lib/notifications";
import {
  awardBookingPoints,
  awardServicePoints,
  bookingRewardMessage,
  cancellationRewardMessage,
  fetchRewardPoints,
  getRewardState,
  loadRewardPoints,
  penaliseCancellation,
  serviceRewardMessage,
} from "../../lib/rewards";
import SecureReveal, { DigitalKeyCard } from "./SecureReveal";
import ConciergeMenu from "./ConciergeMenu";
import ManageStay from "./ManageStay";

function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reveal, setReveal] = useState(null);
  const notificationScope = getNotificationScope(user);
  const [notifications, setNotifications] = useState(() =>
    loadNotifications(notificationScope)
  );
  const [bookedConcierge, setBookedConcierge] = useState([]);
  const [rewardPoints, setRewardPoints] = useState(() =>
    loadRewardPoints(user?.email)
  );
  const closeReveal = useCallback(() => setReveal(null), []);
  const rewardScope = user?.email?.toLowerCase() || "";
  const rewardVersion = useRef(0);

  const applyReward = useCallback((reward) => {
    rewardVersion.current += 1;
    setRewardPoints(reward.points);
  }, []);

  // Show the notification immediately and sync it to the account in the
  // background. Local-first keeps the dashboard responsive on slow networks.
  const addNotification = useCallback(
    (message, type = "stay", extra = {}) => {
      const item = createNotification({ message, type, ...extra });
      setNotifications((items) => [item, ...items]);
      saveNotification(item, user).catch(() => {
        // It stays cached and is uploaded on the next dashboard load.
      });
      return item;
    },
    [user]
  );

  // Load the local cache immediately, then sync the account balance from
  // Supabase so points follow the guest across devices.
  useEffect(() => {
    let active = true;
    const version = rewardVersion.current;

    setRewardPoints(loadRewardPoints(rewardScope));

    fetchRewardPoints(user)
      .then((result) => {
        if (!active || rewardVersion.current !== version) return;

        setRewardPoints(result.points);

        // A brand-new account receives the starter bonus and a welcome
        // notification; show it in the bell immediately.
        if (result.notification) {
          setNotifications((items) =>
            mergeNotification(items, result.notification)
          );
        }
      })
      .catch(() => {
        // Keep the cached balance when the account cannot be reached.
      });

    return () => {
      active = false;
    };
  }, [user, rewardScope]);

  const markNotificationsRead = useCallback(() => {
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

    setNotifications(loadNotifications(notificationScope));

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
  }, [user, notificationScope]);

  // Keep the local cache in sync and drop anything older than a week.
  useEffect(() => {
    saveNotifications(notifications, notificationScope);
  }, [notifications, notificationScope]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNotifications((items) => pruneNotifications(items));
    }, 60 * 60 * 1000);

    return () => window.clearInterval(timer);
  }, []);

  // Another tab in this browser added history.
  useEffect(
    () =>
      subscribeToNotifications(notificationScope, (items) => {
        setNotifications((current) =>
          items.reduce(
            (merged, item) => mergeNotification(merged, item),
            current
          )
        );
      }),
    [notificationScope]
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

  const handleReservationRequest = useCallback(
    async (reservation) => {
      const reward = await awardServicePoints(user, rewardScope);
      applyReward(reward);

      addNotification(
        `${reservation.message} ${serviceRewardMessage(
          reward,
          "reservation"
        )}`,
        "reservation"
      );
    },
    [addNotification, applyReward, rewardScope, user]
  );

  const handleBookConcierge = useCallback(
    async (person) => {
      if (bookedConcierge.includes(person.id)) return;
      if (notifications.some((item) => item.personId === person.id)) return;

      setBookedConcierge((ids) => [...ids, person.id]);

      const reward = await awardServicePoints(user, rewardScope);
      applyReward(reward);

      addNotification(
        `${person.name} is on their way. ${serviceRewardMessage(
          reward,
          "concierge booking"
        )}`,
        "info",
        { personId: person.id }
      );
    },
    [
      addNotification,
      applyReward,
      bookedConcierge,
      notifications,
      rewardScope,
      user,
    ]
  );

  const pushStayNotification = useCallback(
    (message, type = "stay") => addNotification(message, type),
    [addNotification]
  );

  const applyBookingUpdate = useCallback((confirmationCode, updates) => {
    setBookings((items) =>
      items.map((booking) =>
        booking.confirmation_code === confirmationCode
          ? { ...booking, ...updates }
          : booking
      )
    );
  }, []);

  // Save stay changes locally for demo bookings and to Supabase for real ones.
  const persistBookingUpdate = useCallback(
    async (booking, updates) => {
      const isDemo =
        booking.demo === true || String(booking.id ?? "").startsWith("demo-");

      if (isDemo) {
        const updated = updateDemoBooking(booking.confirmation_code, updates);
        if (!updated) {
          throw new Error(
            "We couldn't find this booking. Please refresh and try again."
          );
        }
        applyBookingUpdate(booking.confirmation_code, updates);
        return updated;
      }

      if (!supabase) {
        throw new Error(
          "We couldn't reach your booking. Please check your connection and try again."
        );
      }

      const { data, error: updateError } = await supabase
        .from("bookings")
        .update(updates)
        .eq("id", booking.id)
        .select("id");

      if (updateError) throw updateError;
      if (!data || data.length === 0) {
        throw new Error(
          "We couldn't update this booking. Please refresh and try again."
        );
      }

      applyBookingUpdate(booking.confirmation_code, updates);
      return { ...booking, ...updates };
    },
    [applyBookingUpdate]
  );

  const handleExtendStay = useCallback(
    async ({ booking, updates, newCheckOut, extraNights, extraTotal }) => {
      await persistBookingUpdate(booking, updates);

      const reward = await awardBookingPoints(extraNights, user, rewardScope);
      applyReward(reward);

      pushStayNotification(
        `Your stay at ${booking.stay_title} was extended by ${extraNights} night${
          extraNights === 1 ? "" : "s"
        }. New checkout: ${formatDate(
          newCheckOut
        )}. Extra charge: ${formatCurrency(extraTotal)}. ${bookingRewardMessage(
          reward,
          extraNights
        )}`,
        "rewards"
      );
    },
    [applyReward, persistBookingUpdate, pushStayNotification, rewardScope, user]
  );

  const handleEarlyDeparture = useCallback(
    async ({ booking, updates, refund, newCheckOut, account }) => {
      await persistBookingUpdate(booking, updates);

      pushStayNotification(
        `Early departure confirmed for ${booking.stay_title}. New checkout: ${formatDate(
          newCheckOut
        )}. A 55% refund of ${formatCurrency(refund)} will be sent to ${
          account.bank
        } account ending ${account.number.slice(-4)} within 5–7 business days.`
      );
    },
    [persistBookingUpdate, pushStayNotification]
  );

  const handleCancelStay = useCallback(
    async ({ booking, updates, nights }) => {
      await persistBookingUpdate(booking, updates);

      const reward = await penaliseCancellation(nights, user, rewardScope);
      applyReward(reward);

      pushStayNotification(
        `Your booking at ${booking.stay_title} has been cancelled. ${cancellationRewardMessage(
          reward,
          nights
        )}`,
        "rewards"
      );

      return reward;
    },
    [applyReward, persistBookingUpdate, pushStayNotification, rewardScope, user]
  );

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [profileData, bookingsResult] = await Promise.all([
          fetchUserData(),
          supabase
            ? supabase
                .from("bookings")
                .select("*")
                .order("check_in", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
        ]);

        if (!active) return;
        setProfile(profileData);
        if (bookingsResult.error) {
          console.warn("Could not load bookings", bookingsResult.error);
        }

        const remoteBookings = bookingsResult.error
          ? []
          : bookingsResult.data ?? [];
        const demoBookings = readDemoBookings();
        const seen = new Set(
          remoteBookings.map((booking) => booking.confirmation_code)
        );
        const merged = [
          ...demoBookings.filter(
            (booking) => !seen.has(booking.confirmation_code)
          ),
          ...remoteBookings,
        ].sort((a, b) =>
          String(b.check_in ?? "").localeCompare(String(a.check_in ?? ""))
        );

        setBookings(merged);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading)
    return (
      <p
        style={{
          display: "flex",
          fontSize: "34px",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
        }}
      >
        Loading....
      </p>
    );
  if (error) return <p>{error}</p>;

  const metaName = user?.user_metadata?.full_name?.trim();
  const fullName = metaName || user?.email || profile.fullName;
  const firstName = metaName
    ? metaName.split(/\s+/)[0]
    : user?.email?.split("@")[0] || profile.firstName;

  // Prefer the next confirmed stay that has not checked out yet, then fall
  // back to the most recent confirmed booking.
  const today = todayISO();
  const confirmedBookings = bookings.filter(
    (booking) => booking.payment_status === "confirmed"
  );
  const activeBooking =
    confirmedBookings.find((booking) => booking.check_out >= today) ??
    confirmedBookings[0] ??
    null;

  const statusBooking = activeBooking
    ? {
        hotelName: `Raven ${activeBooking.stay_city}`,
        roomType: activeBooking.stay_title,
        confirmationID: activeBooking.confirmation_code,
        userCheckinDate: formatDate(activeBooking.check_in),
        userCheckoutDate: formatDate(activeBooking.check_out),
        image: activeBooking.stay_image,
      }
    : {
        hotelName: "RAVENS LONDON CENTRAL",
        roomType: "No stay booked yet",
        confirmationID: "—",
        userCheckinDate: "—",
        userCheckoutDate: "—",
        image: "/room1.webp",
      };

  // Only confirmed stays can be extended, ended early, or cancelled.
  const manageBooking =
    activeBooking && activeBooking.payment_status === "confirmed"
      ? activeBooking
      : null;

  const rewards = getRewardState(rewardPoints);

  const menu = [
    { id: 1, name: "Food", path: "/services/food" },
    { id: 2, name: "Drinks", path: "/services/drinks" },
    { id: 3, name: "Spa", path: "/services/spa" },
    { id: 4, name: "Housekeeping", path: "/services/housekeeping" },
    { id: 5, name: "Activities", path: "/services/activities" },
  ];

  const handleAction = (action) => {
    if (action.id === 1) {
      navigate("/stays");
      return;
    }
    if (action.id === 2) {
      setReveal("digital-key");
      return;
    }
    if (action.id === 3) {
      setReveal("concierge");
    }
  };

  return (
    <div className="dashboard">
      <Navbar
        menu={menu}
        notifications={notifications}
        onMarkRead={markNotificationsRead}
      />
      <main>
        <Hero
          userName={firstName}
          location={activeBooking?.stay_city}
          actions={homeActions}
          onAction={handleAction}
        />
        <Status
          userFullName={fullName}
          pointCount={rewards.points}
          remainingPoints={rewards.remaining}
          tier={rewards.tier.label}
          nextTier={rewards.nextTier?.label ?? "Black"}
          progress={rewards.progress}
          isBlack={rewards.isBlack}
          hotelName={statusBooking.hotelName}
          roomType={statusBooking.roomType}
          confirmationID={statusBooking.confirmationID}
          userCheckinDate={statusBooking.userCheckinDate}
          userCheckoutDate={statusBooking.userCheckoutDate}
          image={statusBooking.image}
          onViewConfirmation={() => setReveal("confirmation")}
          onManageStay={() => setReveal("manage-stay")}
          canManage={Boolean(manageBooking)}
        />
        <Offer offers={offerItems} />
      </main>
      <Footer />

      <ConciergeMenu
        key={reveal === "concierge" ? "concierge-open" : "concierge-closed"}
        open={reveal === "concierge"}
        onClose={closeReveal}
        hasBooking={bookings.length > 0}
        userName={fullName}
        userEmail={user?.email}
        bookedIds={bookedConcierge}
        onBook={handleBookConcierge}
        onReserve={handleReservationRequest}
        defaultLocation={activeBooking?.stay_city}
        onBookStay={() => {
          closeReveal();
          navigate("/stays");
        }}
      />

      <ManageStay
        key={reveal === "manage-stay" ? "manage-stay-open" : "manage-stay-closed"}
        open={reveal === "manage-stay"}
        onClose={closeReveal}
        booking={manageBooking}
        email={user?.email}
        onExtend={handleExtendStay}
        onDepartEarly={handleEarlyDeparture}
        onCancel={handleCancelStay}
      />

      <SecureReveal
        open={reveal === "confirmation"}
        onClose={closeReveal}
        email={user?.email}
        icon={FiHash}
        title="Your confirmation code"
        description="Enter your account password to reveal the confirmation code for your current stay."
        unavailableMessage={
          activeBooking
            ? null
            : "You don't have a confirmed booking yet. Book a stay to receive a confirmation code."
        }
      >
        <div className="confirmation-secret">
          <span className="confirmation-secret__label">Confirmation code</span>
          <strong className="confirmation-secret__value">
            {activeBooking?.confirmation_code}
          </strong>
          <span className="confirmation-secret__note">
            {activeBooking?.stay_title}
          </span>
        </div>
      </SecureReveal>

      <SecureReveal
        open={reveal === "digital-key"}
        onClose={closeReveal}
        email={user?.email}
        icon={FiKey}
        title="Your digital key"
        description="Enter your account password to see your room number and door code."
        unavailableMessage={
          activeBooking
            ? null
            : "Your digital key becomes available once you have a confirmed booking."
        }
      >
        <DigitalKeyCard keyData={getDigitalKey(activeBooking)} />
      </SecureReveal>
    </div>
  );
}
export default HomePage;
