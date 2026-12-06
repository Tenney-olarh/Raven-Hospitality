import { useCallback, useEffect, useMemo, useState } from "react"
import { FiAward, FiSearch } from "react-icons/fi"
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  AdminModal,
} from "../../Components/Admin/AdminState"
import {
  formatAdminDate,
  formatAdminMoney,
  initialsOf,
} from "../../lib/admin-format"
import { adjustGuestPoints, fetchAdminGuests } from "../../lib/admin"
import "../../Styles/admin.css"

function AdminGuests() {
  const [guests, setGuests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState(null)
  const [delta, setDelta] = useState("500")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")

  const load = useCallback(async (spinner = false) => {
    if (spinner) setLoading(true)
    try {
      setGuests(await fetchAdminGuests())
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
    if (!query) return guests

    return guests.filter((guest) =>
      [guest.full_name, guest.email, guest.phone]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    )
  }, [guests, search])

  const totalPoints = guests.reduce(
    (sum, guest) => sum + (Number(guest.points) || 0),
    0
  )

  const openGuest = (guest) => {
    setEditing(guest)
    setDelta("500")
    setSaveError("")
  }

  const closeModal = () => {
    setEditing(null)
    setSaveError("")
  }

  const applyDelta = async (event) => {
    event.preventDefault()
    if (!editing?.user_id) return
    const amount = Number(delta)
    if (!Number.isFinite(amount) || amount === 0) {
      setSaveError("Enter a non-zero point change.")
      return
    }

    setSaving(true)
    setSaveError("")
    try {
      const points = await adjustGuestPoints(editing.user_id, amount)
      setGuests((list) =>
        list.map((guest) =>
          guest.user_id === editing.user_id ? { ...guest, points } : guest
        )
      )
      closeModal()
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <AdminLoading label="Loading guests…" />
  if (error) return <AdminError error={error} onRetry={() => load(true)} />

  return (
    <div className="admin-page">
      <section className="admin-stats admin-stats--compact">
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiAward aria-hidden="true" />
          </span>
          <p>Guests with stays</p>
          <strong>{guests.length}</strong>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiAward aria-hidden="true" />
          </span>
          <p>Reward points issued</p>
          <strong>{totalPoints.toLocaleString("en-US")}</strong>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__icon">
            <FiAward aria-hidden="true" />
          </span>
          <p>Accounts linked</p>
          <strong>{guests.filter((guest) => guest.user_id).length}</strong>
        </article>
      </section>

      <section className="admin-card">
        <header className="admin-card__head admin-card__head--stack">
          <div>
            <h3>Guest directory</h3>
            <p>
              Every guest who has booked, with stay history, spend and live
              reward balance.
            </p>
          </div>
          <label className="admin-search">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email or phone"
              aria-label="Search guests"
            />
          </label>
        </header>

        {filtered.length === 0 ? (
          <AdminEmpty title="No guests found">
            Guests appear here after their first booking.
          </AdminEmpty>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Stays</th>
                  <th>Total spend</th>
                  <th>Last stay</th>
                  <th>Points</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((guest) => (
                  <tr key={guest.email}>
                    <td>
                      <div className="admin-person">
                        <span className="admin-avatar admin-avatar--sm">
                          {initialsOf(guest.full_name, guest.email)}
                        </span>
                        <div>
                          <strong>{guest.full_name || "Guest"}</strong>
                          <span>{guest.email}</span>
                          <em>{guest.phone || "No phone"}</em>
                        </div>
                      </div>
                    </td>
                    <td>{guest.bookings_count}</td>
                    <td>{formatAdminMoney(guest.total_spend)}</td>
                    <td>{formatAdminDate(guest.last_stay)}</td>
                    <td>
                      <span className="admin-points">
                        {(Number(guest.points) || 0).toLocaleString("en-US")}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm"
                        onClick={() => openGuest(guest)}
                        disabled={!guest.user_id}
                        title={
                          guest.user_id
                            ? "Adjust reward points"
                            : "This guest has no account yet"
                        }
                      >
                        Adjust points
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <AdminModal
          title="Adjust reward points"
          subtitle={`${editing.full_name || editing.email} · current ${Number(
            editing.points || 0
          ).toLocaleString("en-US")} points`}
          onClose={closeModal}
          footer={
            <>
              <button type="button" className="admin-btn" onClick={closeModal}>
                Cancel
              </button>
              <button
                type="submit"
                form="admin-points-form"
                className="admin-btn admin-btn--primary"
                disabled={saving || !editing.user_id}
              >
                {saving ? "Applying…" : "Apply change"}
              </button>
            </>
          }
        >
          {!editing.user_id ? (
            <p className="admin-form-note">
              This guest has not created an account yet, so there is no reward
              balance to adjust.
            </p>
          ) : (
            <form id="admin-points-form" onSubmit={applyDelta}>
              {saveError && (
                <div className="admin-alert admin-alert--error" role="alert">
                  {saveError}
                </div>
              )}

              <label className="admin-field">
                <span>Point change</span>
                <input
                  type="number"
                  value={delta}
                  onChange={(event) => setDelta(event.target.value)}
                  placeholder="e.g. 500 or -500"
                />
              </label>

              <div className="admin-quick-points">
                {[500, 1000, 5000, -500].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    className="admin-chip"
                    onClick={() => setDelta(String(amount))}
                  >
                    {amount > 0 ? `+${amount}` : amount}
                  </button>
                ))}
              </div>

              <p className="admin-form-note">
                Balances can never go below zero. The guest sees the new total
                on their next dashboard load.
              </p>
            </form>
          )}
        </AdminModal>
      )}
    </div>
  )
}

export default AdminGuests
