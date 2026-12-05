import {Link,NavLink,Outlet} from "react-router-dom"
import {useEffect,useState} from "react"
import "./ServiceLayout.css"
import logo from "../../assets/logo.svg"
import { FaBell,FaUserCircle,FaUtensils, FaCocktail, FaSpa, FaBroom, FaSwimmer, FaBars } from "react-icons/fa"
import Footer from "../../Components/Footer/Footer"
import { useAuth } from "../../context/auth-context"
import { supabase } from "../../lib/supabase"
import { readDemoBookings } from "../../lib/demo-bookings"
import { getDigitalKey } from "../../utils/digital-key"
import { todayISO } from "../../utils/booking"

function ServiceLayout() {
  const { user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [isOpen, setIsopen] = useState(
    () => !window.matchMedia("(max-width: 768px)").matches
  )

  // Load the guest's stays so the sidebar can show the active room. This
  // merges demo bookings (no backend) with the account's bookings, matching
  // the dashboard.
  useEffect(() => {
    let active = true

    async function load() {
      const demoBookings = readDemoBookings()
      let remoteBookings = []

      if (supabase) {
        const { data, error } = await supabase
          .from("bookings")
          .select("*")
          .order("check_in", { ascending: false })

        if (error) {
          console.warn("Could not load bookings", error)
        } else {
          remoteBookings = data ?? []
        }
      }

      if (!active) return

      const seen = new Set(
        remoteBookings.map((booking) => booking.confirmation_code)
      )
      setBookings([
        ...demoBookings.filter(
          (booking) => !seen.has(booking.confirmation_code)
        ),
        ...remoteBookings,
      ])
    }

    load()

    return () => {
      active = false
    }
  }, [user])

  const metaName = user?.user_metadata?.full_name?.trim()
  const firstName = metaName
    ? metaName.split(/\s+/)[0]
    : user?.email?.split("@")[0] || "Guest"

  // Prefer the next confirmed stay that has not checked out yet, then fall
  // back to the most recent confirmed booking.
  const today = todayISO()
  const confirmedBookings = bookings.filter(
    (booking) => booking.payment_status === "confirmed"
  )
  const activeBooking =
    confirmedBookings.find((booking) => booking.check_out >= today) ??
    confirmedBookings[0] ??
    null

  const roomNumber = activeBooking
    ? getDigitalKey(activeBooking)?.roomNumber
    : null
  const roomType = activeBooking?.stay_title || "No stay booked yet"

  return (
   <div className="service-layout">
     <div className="dashboards">

      {/* SIDEBAR */}
      <div className={`sidebar ${isOpen ? "open" : "closed"}`}>
        <div className="room-info">
          <h2>Welcome {firstName}</h2>
        <h6>{roomNumber ? `Room ${roomNumber}` : "No room assigned"}</h6>
       <p>{roomType}</p>
       </div>

       <ul>
        <li>
          <NavLink to="/services/food">
            <FaUtensils /> Food
         </NavLink>
        </li>

         <li>
          <NavLink to="/services/drinks">
           <FaCocktail /> Drinks
          </NavLink>
       </li>

       <li>
          <NavLink to="/services/spa">
           <FaSpa /> Spa
          </NavLink>
       </li>

       <li>
         <NavLink to="/services/housekeeping">
           <FaBroom /> Housekeeping
         </NavLink>
       </li>

       <li>
         <NavLink to="/services/activities">
           <FaSwimmer /> Activities
          </NavLink>
        </li>
        </ul>
      </div>

      {/* MAIN */}
      <div className="main">

        {/* NAVBAR */}
        <div className="servnavbar">
          <button
            className="servnav-toggle"
            onClick={() => setIsopen((prev) => !prev)}
            aria-label="Toggle sidebar"
            aria-expanded={isOpen}
          >
            <FaBars />
          </button>
           <div className="servnav-logo">
             <Link to="/"> <img src={logo} alt="Raven Logo" /></Link> 
            </div>
         <div className="servnav-centre">
           <input type="text" placeholder="Search..." />
         </div>
          <div className="servnav-icons">
             <FaBell />
              <FaUserCircle />
          </div>
        </div>

        {/* DYNAMIC CONTENT */}
        <div className="content">
          <Outlet />
        </div>
      
      </div>
    

    </div>
    <Footer/>
   </div>
     
  )
}

export default ServiceLayout