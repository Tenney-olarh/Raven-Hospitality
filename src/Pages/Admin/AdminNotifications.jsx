import { useCallback, useEffect, useMemo, useState } from "react"
import { FiBell, FiSend, FiUsers } from "react-icons/fi"
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
} from "../../Components/Admin/AdminState"
import { formatAdminDateTime } from "../../lib/admin-format"
import {
  fetchAdminGuests,
  fetchAdminNotifications,
  sendAdminBroadcast,
} from "../../lib/admin"
import "../../Styles/admin.css"

const TYPES = [
  { value: "info", label: "Announcement" },
  { value: "rewards", label: "Rewards" },
  { value: "offer", label: "Offer" },
  { value: "alert", label: "Alert" },
]

function groupHistory(rows) {
  const groups = new Map()

  rows.forEach((row) => {
    const key = row.id || row.created_at
    const existing = groups.get(key)

    if (existing) {
      existing.recipients += 1
      if (row.read) existing.read += 1
      return
    }

    groups.set(key, {
      id: key,
      message: row.message,
      type: row.type || "info",
      createdAt: row.created_at,
      recipients: 1,
      read: row.read ? 1 : 0,
    })
  })

  return [...groups.values()].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  )
}

function AdminNotifications() {
  const [guests, setGuests] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [target, setTarget] = useState("all")
  const [userId, setUserId] = useState("")
  const [type, setType] = useState("info")
  const [message, setMessage] = useState("")
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState("")
  const [sent, setSent] = useState(null)

  const load = useCallback(async (spinner = false) => {
    if (spinner) setLoading(true)
    try {
      const [guestList, notifications] = await Promise.all([
        fetchAdminGuests(),
        fetchAdminNotifications(200),
      ])
      setGuests(guestList)
      setHistory(groupHistory(notifications))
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

  const reachableGuests = useMemo(
    () => guests.filter((guest) => guest.user_id),
    [guests]
  )

  const selectedGuest = reachableGuests.find(
    (guest) => guest.user_id === userId
  )

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSendError("")
    setSent(null)

    if (!message.trim()) {
      setSendError("Write a message before sending.")
      return
    }
    if (target === "guest" && !userId) {
      setSendError("Choose a guest to send this to.")
      return
    }

    setSending(true)
    try {
      const count = await sendAdminBroadcast({
        message: message.trim(),
        type,
        userId: target === "guest" ? userId : null,
      })
      setSent({
        count,
        target:
          target === "guest"
            ? selectedGuest?.full_name || selectedGuest?.email || "the guest"
            : "all guests",
      })
      setMessage("")
      await load()
    } catch (err) {
      setSendError(err.message)
    } finally {
      setSending(false)
    }
  }

  if (loading) return <AdminLoading label="Loading notifications…" />
  if (error) return <AdminError error={error} onRetry={() => load(true)} />

  return (
    <div className="admin-page">
      <div className="admin-grid admin-grid--two admin-grid--notifications">
        <section className="admin-card">
          <header className="admin-card__head">
            <div>
              <h3>Compose notification</h3>
              <p>Send a message to every guest or one specific account.</p>
            </div>
          </header>

          <form className="admin-compose" onSubmit={handleSubmit}>
            {sendError && (
              <div className="admin-alert admin-alert--error" role="alert">
                {sendError}
              </div>
            )}

            {sent && (
              <div className="admin-alert admin-alert--success" role="status">
                Sent to {sent.count} account{sent.count === 1 ? "" : "s"} —{" "}
                {sent.target}.
              </div>
            )}

            <div className="admin-segmented" role="group" aria-label="Recipients">
              <button
                type="button"
                className={target === "all" ? "is-active" : ""}
                onClick={() => setTarget("all")}
              >
                <FiUsers aria-hidden="true" /> All guests
              </button>
              <button
                type="button"
                className={target === "guest" ? "is-active" : ""}
                onClick={() => setTarget("guest")}
              >
                <FiBell aria-hidden="true" /> One guest
              </button>
            </div>

            {target === "guest" && (
              <label className="admin-field">
                <span>Guest</span>
                <select
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
                >
                  <option value="">Choose a guest…</option>
                  {reachableGuests.map((guest) => (
                    <option key={guest.user_id} value={guest.user_id}>
                      {guest.full_name || "Guest"} — {guest.email}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="admin-field">
              <span>Type</span>
              <select value={type} onChange={(event) => setType(event.target.value)}>
                {TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field">
              <span>Message</span>
              <textarea
                rows="5"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="e.g. The rooftop pool will be closed for maintenance tomorrow morning."
                maxLength={280}
              />
              <small className="admin-muted">{message.length}/280</small>
            </label>

            <button
              type="submit"
              className="admin-btn admin-btn--primary"
              disabled={sending}
            >
              <FiSend aria-hidden="true" />
              {sending
                ? "Sending…"
                : target === "guest"
                  ? "Send to guest"
                  : "Broadcast to all guests"}
            </button>
          </form>
        </section>

        <section className="admin-card">
          <header className="admin-card__head">
            <div>
              <h3>Recent notifications</h3>
              <p>The latest messages delivered to guest dashboards.</p>
            </div>
            <button
              type="button"
              className="admin-btn admin-btn--sm"
              onClick={() => load(true)}
            >
              Refresh
            </button>
          </header>

          {history.length === 0 ? (
            <AdminEmpty title="No notifications yet">
              Send the first announcement to see it here.
            </AdminEmpty>
          ) : (
            <ul className="admin-notification-list">
              {history.slice(0, 30).map((item) => (
                <li key={item.id}>
                  <span className={`admin-notification-dot admin-notification-dot--${item.type}`}>
                    <FiBell aria-hidden="true" />
                  </span>
                  <div>
                    <p>{item.message}</p>
                    <span className="admin-muted">
                      {formatAdminDateTime(item.createdAt)} ·{" "}
                      {item.recipients} recipient
                      {item.recipients === 1 ? "" : "s"} · {item.read} read
                    </span>
                  </div>
                  <span className="admin-tag">{item.type}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

export default AdminNotifications
