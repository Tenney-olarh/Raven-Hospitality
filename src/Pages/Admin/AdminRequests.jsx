import { useCallback, useEffect, useMemo, useState } from "react"
import { FiSearch } from "react-icons/fi"
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  StatusPill,
} from "../../Components/Admin/AdminState"
import { formatAdminDateTime, initialsOf } from "../../lib/admin-format"
import { fetchAdminRequests, updateAdminRequest } from "../../lib/admin"
import "../../Styles/admin.css"

const STATUSES = ["new", "in_progress", "completed", "cancelled"]
const CATEGORIES = ["food", "drinks", "spa", "housekeeping", "activities"]

function pretty(value) {
  if (!value) return "—"
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function AdminRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [actionError, setActionError] = useState("")
  const [updatingId, setUpdatingId] = useState(null)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("open")
  const [categoryFilter, setCategoryFilter] = useState("all")

  const load = useCallback(async (spinner = false) => {
    if (spinner) setLoading(true)
    try {
      setRequests(await fetchAdminRequests())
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

    return requests.filter((request) => {
      if (categoryFilter !== "all" && request.category !== categoryFilter) {
        return false
      }
      if (statusFilter === "open") {
        if (request.status !== "new" && request.status !== "in_progress") {
          return false
        }
      } else if (statusFilter !== "all" && request.status !== statusFilter) {
        return false
      }
      if (!query) return true

      return [
        request.guest_name,
        request.guest_email,
        request.room_number,
        request.item,
        request.details,
        request.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    })
  }, [requests, search, statusFilter, categoryFilter])

  const handleStatus = async (request, status) => {
    if (status === request.status) return
    setUpdatingId(request.id)
    setActionError("")
    try {
      const updated = await updateAdminRequest(request.id, { status })
      setRequests((list) =>
        list.map((entry) =>
          entry.id === updated.id ? { ...entry, ...updated } : entry
        )
      )
    } catch (err) {
      setActionError(err.message)
    } finally {
      setUpdatingId(null)
    }
  }

  if (loading) return <AdminLoading label="Loading service requests…" />
  if (error) return <AdminError error={error} onRetry={() => load(true)} />

  const openCount = requests.filter(
    (request) => request.status === "new" || request.status === "in_progress"
  ).length

  return (
    <div className="admin-page">
      <section className="admin-card">
        <header className="admin-card__head admin-card__head--stack">
          <div>
            <h3>Service queue</h3>
            <p>
              {openCount} open request{openCount === 1 ? "" : "s"} across food,
              drinks, spa, housekeeping and activities.
            </p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search guest, room or item"
                aria-label="Search service requests"
              />
            </label>
            <select
              className="admin-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter requests by status"
            >
              <option value="open">Open queue</option>
              <option value="all">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {pretty(status)}
                </option>
              ))}
            </select>
            <select
              className="admin-select"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter requests by category"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {pretty(category)}
                </option>
              ))}
            </select>
          </div>
        </header>

        {actionError && (
          <div className="admin-alert admin-alert--error" role="alert">
            {actionError}
          </div>
        )}

        {filtered.length === 0 ? (
          <AdminEmpty title="Nothing in this queue">
            New guest requests will appear here as soon as they are placed.
          </AdminEmpty>
        ) : (
          <div className="admin-request-cards">
            {filtered.map((request) => (
              <article className="admin-request-card" key={request.id}>
                <div className="admin-request-card__top">
                  <div className="admin-person">
                    <span className="admin-avatar admin-avatar--sm">
                      {initialsOf(request.guest_name, request.guest_email)}
                    </span>
                    <div>
                      <strong>{request.guest_name || "Guest"}</strong>
                      <span>{request.guest_email || "No email"}</span>
                      <em>
                        {request.room_number
                          ? `Room ${request.room_number}`
                          : "Room not assigned"}
                      </em>
                    </div>
                  </div>
                  <StatusPill status={request.status} />
                </div>

                <div className="admin-request-card__body">
                  <span className="admin-tag">{pretty(request.category)}</span>
                  <h4>{request.item || pretty(request.category)}</h4>
                  {request.details && <p>{request.details}</p>}
                  <div className="admin-request-card__meta">
                    <span>{formatAdminDateTime(request.created_at)}</span>
                    <span>{request.points_awarded || 0} points awarded</span>
                  </div>
                </div>

                <div className="admin-request-card__foot">
                  <label className="admin-field admin-field--inline">
                    <span>Status</span>
                    <select
                      value={request.status}
                      onChange={(event) =>
                        handleStatus(request, event.target.value)
                      }
                      disabled={updatingId === request.id}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {pretty(status)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="admin-request-card__actions">
                    {request.status === "new" && (
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm"
                        onClick={() => handleStatus(request, "in_progress")}
                        disabled={updatingId === request.id}
                      >
                        Start
                      </button>
                    )}
                    {request.status !== "completed" &&
                      request.status !== "cancelled" && (
                        <button
                          type="button"
                          className="admin-btn admin-btn--sm admin-btn--primary"
                          onClick={() => handleStatus(request, "completed")}
                          disabled={updatingId === request.id}
                        >
                          Complete
                        </button>
                      )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminRequests
