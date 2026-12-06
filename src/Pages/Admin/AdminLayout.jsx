import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  FiBell,
  FiCalendar,
  FiClipboard,
  FiExternalLink,
  FiGrid,
  FiHome,
  FiLogOut,
  FiMenu,
  FiUsers,
  FiX,
} from "react-icons/fi"
import { useState } from "react"
import logo from "../../assets/logo.svg"
import { useAuth } from "../../context/auth-context"
import { initialsOf } from "../../lib/admin-format"
import "../../Styles/admin.css"

const NAV_ITEMS = [
  { to: "/admin", label: "Overview", icon: FiGrid, end: true },
  { to: "/admin/bookings", label: "Bookings", icon: FiCalendar },
  { to: "/admin/guests", label: "Guests & rewards", icon: FiUsers },
  { to: "/admin/requests", label: "Service requests", icon: FiClipboard },
  { to: "/admin/stays", label: "Stays", icon: FiHome },
  { to: "/admin/notifications", label: "Notifications", icon: FiBell },
]

function AdminLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  const activeItem =
    NAV_ITEMS.find((item) =>
      item.end ? pathname === item.to : pathname.startsWith(item.to)
    ) ?? NAV_ITEMS[0]

  const email = user?.email || "Admin"
  const name = user?.user_metadata?.full_name?.trim() || email
  const initials = initialsOf(name, email)

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

  const handleSignOut = async () => {
    await signOut()
    navigate("/admin/login", { replace: true })
  }

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="admin-sidebar__top">
          <Link
            to="/admin"
            className="admin-sidebar__brand"
            aria-label="Raven admin home"
            onClick={() => setMenuOpen(false)}
          >
            <img src={logo} alt="Raven Hospitality" />
            <span>Operations</span>
          </Link>
          <button
            type="button"
            className="admin-icon-btn admin-sidebar__close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <FiX aria-hidden="true" />
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `admin-nav__link${isActive ? " is-active" : ""}`
              }
              onClick={() => setMenuOpen(false)}
            >
              <item.icon aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar__foot">
          <a
            className="admin-sidebar__guest-link"
            href="/home"
            target="_blank"
            rel="noreferrer"
          >
            <FiExternalLink aria-hidden="true" /> View guest site
          </a>

          <div className="admin-sidebar__user">
            <span className="admin-avatar" aria-hidden="true">
              {initials}
            </span>
            <div>
              <strong>{name}</strong>
              <span>{email}</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-sidebar__signout"
            onClick={handleSignOut}
          >
            <FiLogOut aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="admin-sidebar__scrim"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button
              type="button"
              className="admin-icon-btn admin-topbar__menu"
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
            >
              <FiMenu aria-hidden="true" />
            </button>
            <div>
              <p className="admin-eyebrow">Raven admin</p>
              <h1>{activeItem.label}</h1>
            </div>
          </div>
          <div className="admin-topbar__right">
            <span className="admin-topbar__date">{today}</span>
            <a className="admin-btn" href="/home" target="_blank" rel="noreferrer">
              <FiExternalLink aria-hidden="true" /> Guest site
            </a>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
