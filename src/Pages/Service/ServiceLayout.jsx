import { Link, NavLink, Outlet, useNavigate } from "react-router-dom"
import { useEffect, useMemo, useRef, useState } from "react"
import "./ServiceLayout.css"
import "../../Styles/home/nav.css"
import logo from "../../assets/logo.svg"
import {
  FaUtensils,
  FaCocktail,
  FaSpa,
  FaBroom,
  FaSwimmer,
  FaChevronLeft,
  FaChevronRight,
} from "react-icons/fa"
import { FiBell } from "react-icons/fi"
import Footer from "../../Components/Footer/Footer"
import { useAuth } from "../../context/auth-context"
import { supabase } from "../../lib/supabase"
import { readDemoBookings } from "../../lib/demo-bookings"
import { getDigitalKey } from "../../utils/digital-key"
import { todayISO } from "../../utils/booking"
import { useNotifications } from "../../hooks/useNotifications"
import { formatNotificationTime } from "../../lib/notifications"
import Tooltip from "../../Components/Tooltip/Tooltip"

const SERVICES = [
  {
    id: "food",
    name: "Food",
    path: "/services/food",
    Icon: FaUtensils,
    keywords: "eat restaurant dining breakfast lunch dinner menu",
  },
  {
    id: "drinks",
    name: "Drinks",
    path: "/services/drinks",
    Icon: FaCocktail,
    keywords: "bar wine cocktails beverages juice",
  },
  {
    id: "spa",
    name: "Spa",
    path: "/services/spa",
    Icon: FaSpa,
    keywords: "massage wellness treatment relax",
  },
  {
    id: "housekeeping",
    name: "Housekeeping",
    path: "/services/housekeeping",
    Icon: FaBroom,
    keywords: "clean towels tidy room service laundry",
  },
  {
    id: "activities",
    name: "Activities",
    path: "/services/activities",
    Icon: FaSwimmer,
    keywords: "pool gym tours events things to do",
  },
]

function ServiceLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { notifications, markAllRead } = useNotifications(user)
  const [bookings, setBookings] = useState([])
  const [isOpen, setIsopen] = useState(
    () => !window.matchMedia("(max-width: 768px)").matches
  )
  const [search, setSearch] = useState("")
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const searchRef = useRef(null)
  const notificationRef = useRef(null)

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

  // Close the search suggestions and notification panel on outside click.
  useEffect(() => {
    if (!isSearchOpen && !isNotificationsOpen) return undefined

    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchOpen(false)
      }
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setIsNotificationsOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false)
        setIsNotificationsOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isSearchOpen, isNotificationsOpen])

  const metaName = user?.user_metadata?.full_name?.trim()
  const fullName = metaName || user?.email?.split("@")[0] || "Guest"
  const firstName = fullName.split(/\s+/)[0]
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase() || "G"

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

  const query = search.trim().toLowerCase()
  const results = useMemo(() => {
    if (!query) return []
    return SERVICES.filter(
      (service) =>
        service.name.toLowerCase().includes(query) ||
        service.keywords.includes(query)
    )
  }, [query])

  const unreadCount = notifications.filter((item) => !item.read).length

  const goToService = (path) => {
    setSearch("")
    setIsSearchOpen(false)
    navigate(path)
  }

  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter" && results.length > 0) {
      event.preventDefault()
      goToService(results[0].path)
    }
  }

  return (
   <div className="service-layout">
     <div className="dashboards">

      {/* SIDEBAR */}
      <div
        id="service-sidebar"
        className={`sidebar ${isOpen ? "open" : "closed"}`}
      >
        {/* Logo doubles as the sidebar toggle: full logo when expanded, the
            symbol when collapsed. Hovering reveals the collapse/expand icon. */}
        <Tooltip label={isOpen ? "Collapse sidebar" : "Expand sidebar"}>
          <button
            type="button"
            className="sidebar__logo"
            onClick={() => setIsopen((prev) => !prev)}
            aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={isOpen}
            aria-controls="service-sidebar"
          >
            <img className="sidebar__logo-img" src={logo} alt="Raven" />
            <span className="sidebar__logo-action" aria-hidden="true">
              {isOpen ? <FaChevronLeft /> : <FaChevronRight />}
            </span>
          </button>
        </Tooltip>

        <ul>
          {SERVICES.map((service) => (
            <li key={service.id}>
              <Tooltip
                key={isOpen ? "open" : "closed"}
                label={service.name}
                placement="right"
                disabled={isOpen}
                block
              >
                <NavLink to={service.path} aria-label={service.name}>
                  <service.Icon />
                  <span className="sidebar__label">{service.name}</span>
                </NavLink>
              </Tooltip>
            </li>
          ))}
        </ul>

        {/* Room details sit at the bottom of the sidebar. When the sidebar is
            collapsed only a compact room-number badge is shown. */}
        <Tooltip
          key={isOpen ? "room-open" : "room-closed"}
          label={`${fullName} · ${
            roomNumber ? `Room ${roomNumber}` : "No room assigned"
          } · ${roomType}`}
          placement="right"
          disabled={isOpen}
          block
          className="sidebar__room-trigger"
        >
          <div className="room-info">
            <h2>Welcome {firstName}</h2>
            <h6>{roomNumber ? `Room ${roomNumber}` : "No room assigned"}</h6>
            <p>{roomType}</p>
            <span className="room-info__badge" aria-hidden="true">
              {roomNumber || "—"}
            </span>
          </div>
        </Tooltip>
      </div>

      {/* MAIN */}
      <div className="main">

        {/* NAVBAR */}
        <div className="servnavbar">
         <div className="servnav-centre" ref={searchRef}>
           <div className="servnav-search">
             <input
               type="search"
               placeholder="Search services..."
               aria-label="Search services"
               value={search}
               onChange={(event) => {
                 setSearch(event.target.value)
                 setIsSearchOpen(true)
               }}
               onFocus={() => setIsSearchOpen(true)}
               onKeyDown={handleSearchKeyDown}
             />

             {isSearchOpen && query && (
               <ul className="servnav-search-results" role="listbox">
                 {results.length === 0 ? (
                   <li className="servnav-search-empty">
                     No services found
                   </li>
                 ) : (
                   results.map((service) => (
                     <li
                       key={service.id}
                       role="option"
                       aria-selected="false"
                     >
                       <button
                         type="button"
                         onClick={() => goToService(service.path)}
                       >
                         <service.Icon /> {service.name}
                       </button>
                     </li>
                   ))
                 )}
               </ul>
             )}
           </div>
         </div>
          <div className="servnav-icons">
             {/* Notifications */}
             <div className="nav__notification-wrap" ref={notificationRef}>
               <button
                 type="button"
                 className="nav__notification"
                 aria-label={
                   unreadCount > 0
                     ? `Notifications, ${unreadCount} unread`
                     : "Notifications"
                 }
                 aria-haspopup="menu"
                 aria-expanded={isNotificationsOpen}
                 onClick={() =>
                   setIsNotificationsOpen((open) => !open)
                 }
               >
                 <FiBell />
                 {unreadCount > 0 && (
                   <span
                     className="nav__notification-dot"
                     aria-hidden="true"
                   />
                 )}
               </button>

               {isNotificationsOpen && (
                 <div className="nav__notifications" role="menu">
                   <div className="nav__notifications-head">
                     <p>Notifications</p>
                     <div className="nav__notifications-head-actions">
                       {unreadCount > 0 && (
                         <button
                           type="button"
                           className="nav__notifications-mark"
                           onClick={markAllRead}
                         >
                           Mark all read
                         </button>
                       )}
                       {notifications.length > 0 && (
                         <span className="nav__notifications-count">
                           {notifications.length}
                         </span>
                       )}
                     </div>
                   </div>

                   {notifications.length === 0 ? (
                     <p className="nav__notifications-empty">
                       No notifications yet.
                     </p>
                   ) : (
                     <>
                       <ul className="nav__notifications-list">
                         {notifications.map((item) => (
                           <li
                             key={item.id}
                             className={item.read ? undefined : "is-unread"}
                           >
                             <span
                               className="nav__notifications-icon"
                               aria-hidden="true"
                             >
                               <FiBell />
                             </span>
                             <div>
                               <p>{item.message}</p>
                               <span>
                                 {formatNotificationTime(item.createdAt)}
                               </span>
                             </div>
                           </li>
                         ))}
                       </ul>
                       <p className="nav__notifications-foot">
                         Synced to your account · cleared after 7 days.
                       </p>
                     </>
                   )}
                 </div>
               )}
             </div>

             {/* Account */}
             <Tooltip label={fullName} placement="bottom">
               <Link
                 to="/home"
                 className="nav__avatar-button"
                 aria-label={`Go to dashboard for ${fullName}`}
               >
                 <span
                   className="nav__avatar nav__avatar--initials"
                   aria-hidden="true"
                 >
                   {initials}
                 </span>
               </Link>
             </Tooltip>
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
