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

//this will later be modified to directly pull from the API

const hotelName = "RAVENS LONDON CENTRAL";
const roomType = "Luxury King Suite";
const userCheckinDate = "Oct 24, 2024";
const userCheckoutDate = "Oct 27, 2024";

/////////////////////////////////////////////

function HomePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

useEffect(() => {
  fetchUserData()
    .then((data) => setProfile(data))
    .catch((err) => setError(err.message))
    .finally(() => setLoading(false));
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

  const menu =[
    {id:1,name:"Food", path:"/services/food"},
    {id:2,name:"Drinks", path:"/services/drinks"},
    {id:3,name:"Spa", path:"/services/spa"},
    {id:4,name:"Housekeeping", path:"/services/housekeeping"},
    {id:5,name:"Activities", path:"/services/activities"},
  ]
  return (
    <div className="dashboard">
      <Navbar menu={menu  } />
      <main>
        <Hero userName={firstName} actions={homeActions} />
        <Status
          userFullName={fullName}
          pointCount={profile.point}
          remainingPoints={profile.remainingPoint}
          tier={profile.tier}
          nextTier={profile.nextTier}
          hotelName={hotelName}
          roomType={roomType}
          confirmationID={profile.confirmationID}
          userCheckinDate={userCheckinDate}
          userCheckoutDate={userCheckoutDate}
        />
        <Offer offers={offerItems} />
      </main>
      <Footer />
    </div>
  );
}
export default HomePage;
