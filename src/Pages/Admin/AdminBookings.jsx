import { useCallback, useEffect, useMemo, useState } from "react"
import { FiEdit3, FiSearch } from "react-icons/fi"
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  AdminModal,
  StatusPill,
} from "../../Components/Admin/AdminState"
import {
  formatAdminDate,
  formatAdminMoney,
  initialsOf,
} from "../../lib/admin-format"
import { fetchAdminBookings, updateAdminBooking } from "../../lib/admin"
import { nightsBetween } from "../../utils/booking"
import "../../Styles/admin.css"

const STATUS_OPTIONS = ["pending", "confirmed", "cancelled"]
const REFUND_OPTIONS = ["", "pending", "processing", "paid", "cancelled"]

function AdminBookings() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")

  const load = useCallback(async (spinner = false) => {
    if (spinner) setLoading(true)
    try {
      setBookings(await fetchAdminBookings())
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

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return bookings.filter((booking) => {
      if (statusFilter !== "all" && booking.payment_status !== statusFilter) {
        return false
      }
      if (!query) return true

      const haystack = [
        booking.guest_name,
        booking.guest_email,
        booking.guest_phone,
        booking.confirmation_code,
        booking.stay_title,
        booking.stay_city,
        booking.room_number,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      return haystack.includes(query)
    })
  }, [bookings, search, statusFilter])

  const openBooking = (booking) => {
    setEditing(booking)
    setSaveError("")
    setForm({
      payment_status: booking.payment_status || "pending",
      room_number: booking.room_number || "",
      check_in: booking.check_in || "",
      check_out: booking.check_out || "",
      refund_status: booking.refund_status || "",
      refund_amount: booking.refund_amount ?? "",
    })
  }

  const closeModal = () => {
    setEditing(null)
    setForm(null)
    setSaveError("")
  }

  const updateForm = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setSaveError("")
  }

  const handleSave = async (event) => {
    event.preventDefault()
    if (!editing || !form) return

    if (form.check_in && form.check_out && form.check_out <= form.check_in) {
      setSaveError("Check-out must be after check-in.")
      return
    }

    setSaving(true)
    setSaveError("")

    try {
      const nights = Math.max(
        1,
        nightsBetween(form.check_in || editing.check_in, form.check_out || editing.check_out)
      )
      const pricePerNight = Number(editing.price_per_night) || 0
      const subtotal = pricePerNight * nights
      const taxes = Math.round(subtotal * 0.12)

      const patch = {
        payment_status: form.payment_status,
        room_number: form.room_number.trim() || null,
        check_in: form.check_in || editing.check_in,
        check_out: form.check_out || editing.check_out,
        nights,
        subtotal,
        taxes,
        total: subtotal + taxes,
        refund_status: form.refund_status || null,
        refund_amount:
          form.refund_amount === "" ? null : Number(form.refund_amount) || 0,
      }

      const updated = await updateAdminBooking(editing.id, patch)
      setBookings((list) =>
        list.map((booking) =>
          booking.id === updated.id ? { ...booking, ...updated } : booking
        )
      )
      closeModal()
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <AdminLoading label="Loading bookings…" />
  if (error) return <AdminError error={error} onRetry={() => load(true)} />

  return (
    <div className="admin-page">
      <section className="admin-card">
        <header className="admin-card__head admin-card__head--stack">
          <div>
            <h3>All bookings</h3>
            <p>
              Search reservations, change status, assign rooms and adjust stay
              dates.
            </p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search guest, code, stay or room"
                aria-label="Search bookings"
              />
            </label>
            <select
              className="admin-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status[0].toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </header>

        <p className="admin-result-count">
          {filtered.length} of {bookings.length} booking
          {bookings.length === 1 ? "" : "s"}
        </p>

        {filtered.length === 0 ? (
          <AdminEmpty title="No matching bookings">
            Try a different search or status filter.
          </AdminEmpty>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--bookings">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Stay</th>
                  <th>Dates</th>
                  <th>Room</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <div className="admin-person">
                        <span className="admin-avatar admin-avatar--sm">
                          {initialsOf(booking.guest_name, booking.guest_email)}
                        </span>
                        <div>
                          <strong>{booking.guest_name}</strong>
                          <span>{booking.guest_email}</span>
                          <em>{booking.confirmation_code}</em>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>{booking.stay_title}</strong>
                      <span className="admin-muted">
                        {booking.stay_city}
                        {booking.stay_country ? `, ${booking.stay_country}` : ""}
                      </span>
                    </td>
                    <td>
                      <strong>{formatAdminDate(booking.check_in)}</strong>
                      <span className="admin-muted">
                        to {formatAdminDate(booking.check_out)} ·{" "}
                        {booking.nights} night{booking.nights === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td>{booking.room_number || "—"}</td>
                    <td>
                      {formatAdminMoney(booking.total, booking.currency)}
                    </td>
                    <td>
                      <StatusPill status={booking.payment_status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm"
                        onClick={() => openBooking(booking)}
                      >
                        <FiEdit3 aria-hidden="true" /> Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && form && (
        <AdminModal
          title="Manage booking"
          subtitle={`${editing.guest_name} · ${editing.confirmation_code}`}
          onClose={closeModal}
          footer={
            <>
              <button type="button" className="admin-btn" onClick={closeModal}>
                Cancel
              </button>
              <button
                type="submit"
                form="admin-booking-form"
                className="admin-btn admin-btn--primary"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </>
          }
        >
          <form id="admin-booking-form" onSubmit={handleSave}>
            {saveError && (
              <div className="admin-alert admin-alert--error" role="alert">
                {saveError}
              </div>
            )}

            <div className="admin-summary">
              <div>
                <span>Stay</span>
                <strong>{editing.stay_title}</strong>
              </div>
              <div>
                <span>Guest</span>
                <strong>{editing.guest_name}</strong>
                <small>{editing.guest_email}</small>
              </div>
              <div>
                <span>Contact</span>
                <strong>{editing.guest_phone || "—"}</strong>
              </div>
            </div>

            <div className="admin-form-grid">
              <label className="admin-field">
                <span>Booking status</span>
                <select
                  name="payment_status"
                  value={form.payment_status}
                  onChange={updateForm}
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status[0].toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                <span>Room number</span>
                <input
                  name="room_number"
                  value={form.room_number}
                  onChange={updateForm}
                  placeholder="e.g. 712"
                />
              </label>

              <label className="admin-field">
                <span>Check-in</span>
                <input
                  type="date"
                  name="check_in"
                  value={form.check_in}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field">
                <span>Check-out</span>
                <input
                  type="date"
                  name="check_out"
                  value={form.check_out}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field">
                <span>Refund status</span>
                <select
                  name="refund_status"
                  value={form.refund_status}
                  onChange={updateForm}
                >
                  {REFUND_OPTIONS.map((status) => (
                    <option key={status || "none"} value={status}>
                      {status
                        ? status[0].toUpperCase() + status.slice(1)
                        : "No refund"}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                <span>Refund amount</span>
                <input
                  type="number"
                  min="0"
                  name="refund_amount"
                  value={form.refund_amount}
                  onChange={updateForm}
                  placeholder="0"
                />
              </label>
            </div>

            <p className="admin-form-note">
              Changing the dates recalculates nights and the booking total at{" "}
              {formatAdminMoney(editing.price_per_night, editing.currency)} per
              night plus 12% tax.
            </p>
          </form>
        </AdminModal>
      )}
    </div>
  )
}

export default AdminBookings
