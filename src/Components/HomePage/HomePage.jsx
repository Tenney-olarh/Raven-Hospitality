import "../../Styles/home/home-page.css";
import { homeActions, offerItems } from "./config";
import Navbar from "./NavBar";
import Offer from "./Offers";
import Status from "./Status";
import Hero from "./Hero";
import Footer from "../Footer/Footer";
import { useState, useEffect } from "react";
import { fetchUserData } from "../../data/mockAPI";
import { useAuth } from "../../context/auth-context";
import { supabase } from "../../lib/supabase";
import { formatDate } from "../../utils/booking";

function HomePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
          setBookings([]);
        } else {
          setBookings(bookingsResult.data ?? []);
        }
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

  const upcomingBooking = bookings.find((b) => b.payment_status === "confirmed") ?? bookings[0];
  const statusBooking = upcomingBooking
    ? {
        hotelName: `Raven ${upcomingBooking.stay_city}`,
        roomType: upcomingBooking.stay_title,
        confirmationID: upcomingBooking.confirmation_code,
        userCheckinDate: formatDate(upcomingBooking.check_in),
        userCheckoutDate: formatDate(upcomingBooking.check_out),
        image: upcomingBooking.stay_image,
      }
    : {
        hotelName: "RAVENS LONDON CENTRAL",
        roomType: "No stay booked yet",
        confirmationID: "—",
        userCheckinDate: "—",
        userCheckoutDate: "—",
        image: "/room1.webp",
      };

  const menu = [
    { id: 1, name: "Food", path: "/services/food" },
    { id: 2, name: "Drinks", path: "/services/drinks" },
    { id: 3, name: "Spa", path: "/services/spa" },
    { id: 4, name: "Housekeeping", path: "/services/housekeeping" },
    { id: 5, name: "Activities", path: "/services/activities" },
  ];

  return (
    <div className="dashboard">
      <Navbar menu={menu} />
      <main>
        <Hero userName={firstName} actions={homeActions} />
        <Status
          userFullName={fullName}
          pointCount={profile.point}
          remainingPoints={profile.remainingPoint}
          tier={profile.tier}
          nextTier={profile.nextTier}
          hotelName={statusBooking.hotelName}
          roomType={statusBooking.roomType}
          confirmationID={statusBooking.confirmationID}
          userCheckinDate={statusBooking.userCheckinDate}
          userCheckoutDate={statusBooking.userCheckoutDate}
          image={statusBooking.image}
        />
        <Offer offers={offerItems} />
      </main>
      <Footer />
    </div>
  );
}
export default HomePage;
