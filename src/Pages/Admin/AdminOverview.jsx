import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import {
  FiArrowRight,
  FiCalendar,
  FiClipboard,
  FiDollarSign,
  FiUsers,
} from "react-icons/fi"
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  StatusPill,
} from "../../Components/Admin/AdminState"
import {
  formatAdminDate,
  formatAdminMoney,
  initialsOf,
} from "../../lib/admin-format"
import {
  fetchAdminBookings,
  fetchAdminGuests,
  fetchAdminRequests,
} from "../../lib/admin"
import { todayISO } from "../../utils/booking"
import "../../Styles/admin.css"

function AdminOverview() {
  const [data, setData] = useState({ bookings: [], guests: [], requests: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async (spinner = false) => {
    if (spinner) setLoading(true)
    try {
      const [bookings, guests, requests] = await Promise.all([
        fetchAdminBookings(),
        fetchAdminGuests(),
        fetchAdminRequests(),
      ])
      setData({ bookings, guests, requests })
      setError("")
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <AdminLoading label="Loading overview…" />
  if (error) return <AdminError error={error} onRetry={() => load(true)} />

  const { bookings, guests, requests } = data
  const today = todayISO()
  const confirmed = bookings.filter(
    (booking) => booking.payment_status === "confirmed"
  )
  const revenue = confirmed.reduce(
    (sum, booking) => sum + (Number(booking.total) || 0),
    0
  )
  const upcoming = confirmed.filter(
    (booking) => booking.check_in && booking.check_in >= today
  )
  const inHouse = confirmed.filter(
    (booking) =>
      booking.check_in && booking.check_in <= today && booking.check_out >= today
  )
  const openRequests = requests.filter(
    (request) => request.status === "new" || request.status === "in_progress"
  )
  const pointsIssued = guests.reduce(
    (sum, guest) => sum + (Number(guest.points) || 0),
    0
  )

  const recentBookings = [...bookings]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 6)
  const recentRequests = requests.slice(0, 5)

  return (
    <div className="admin-page">
      <section className="admin-hero">
        <div>
          <p className="admin-eyebrow">Live operations</p>
          <h2>Everything happening across Raven today.</h2>
          <p>
            {inHouse.length} guest{inHouse.length === 1 ? "" : "s"} in house ·{" "}
            {upcoming.length} upcoming arrival{upcoming.length === 1 ? "" : "s"} ·{" "}
            {openRequests.length} open request
            {openRequests.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="admin-hero__actions">
          <Link className="admin-btn admin-btn--primary" to="/admin/bookings">
            Manage bookings <FiArrowRight aria-hidden="true" />
          </Link>
          <Link className="admin-btn" to="/admin/requests">
            Service queue
          </Link>
        </div>
      </section>

      <section className="admin-stats">
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiCalendar aria-hidden="true" />
          </span>
          <p>Total bookings</p>
          <strong>{bookings.length}</strong>
          <small>{upcoming.length} upcoming</small>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiDollarSign aria-hidden="true" />
          </span>
          <p>Confirmed revenue</p>
          <strong>{formatAdminMoney(revenue)}</strong>
          <small>{confirmed.length} confirmed stays</small>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiUsers aria-hidden="true" />
          </span>
          <p>Guests</p>
          <strong>{guests.length}</strong>
          <small>{pointsIssued.toLocaleString("en-US")} reward points</small>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiClipboard aria-hidden="true" />
          </span>
          <p>Open requests</p>
          <strong>{openRequests.length}</strong>
          <small>{inHouse.length} in house now</small>
        </article>
      </section>

      <div className="admin-grid admin-grid--two">
        <section className="admin-card">
          <header className="admin-card__head">
            <div>
              <h3>Recent bookings</h3>
              <p>Newest reservations across every stay.</p>
            </div>
            <Link className="admin-link" to="/admin/bookings">
              View all
            </Link>
          </header>

          {recentBookings.length === 0 ? (
            <AdminEmpty title="No bookings yet">
              Reservations will appear here as guests book.
            </AdminEmpty>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Stay</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBookings.map((booking) => (
                    <tr key={booking.id}>
                      <td>
                        <div className="admin-person">
                          <span className="admin-avatar admin-avatar--sm">
                            {initialsOf(booking.guest_name, booking.guest_email)}
                          </span>
                          <div>
                            <strong>{booking.guest_name}</strong>
                            <span>{booking.guest_email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{booking.stay_title}</strong>
                        <span className="admin-muted">
                          {booking.stay_city} · {formatAdminDate(booking.check_in)}
                        </span>
                      </td>
                      <td>
                        <StatusPill status={booking.payment_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card">
          <header className="admin-card__head">
            <div>
              <h3>Service queue</h3>
              <p>Latest guest requests from the service pages.</p>
            </div>
            <Link className="admin-link" to="/admin/requests">
              Open queue
            </Link>
          </header>

          {recentRequests.length === 0 ? (
            <AdminEmpty title="No requests yet">
              Food, spa, housekeeping and activity requests will show up here.
            </AdminEmpty>
          ) : (
            <ul className="admin-request-list">
              {recentRequests.map((request) => (
                <li key={request.id}>
                  <div>
                    <strong>{request.item || request.category}</strong>
                    <span>
                      {request.guest_name || request.guest_email || "Guest"}
                      {request.room_number
                        ? ` · Room ${request.room_number}`
                        : ""}
                    </span>
                  </div>
                  <StatusPill status={request.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

export default AdminOverview
