import { useCallback, useEffect, useMemo, useState } from "react"
import { FiEdit3, FiPlus, FiSearch, FiTrash2 } from "react-icons/fi"
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
  AdminModal,
} from "../../Components/Admin/AdminState"
import { formatAdminMoney } from "../../lib/admin-format"
import {
  EMPTY_STAY,
  deleteAdminStay,
  fetchAdminStays,
  saveAdminStay,
  stayRowToForm,
} from "../../lib/admin"
import "../../Styles/admin.css"

function splitList(value) {
  return value
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function AdminStays() {
  const [stays, setStays] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [activeFilter, setActiveFilter] = useState("all")
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(null)
  const [amenitiesText, setAmenitiesText] = useState("")
  const [keywordsText, setKeywordsText] = useState("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [saveError, setSaveError] = useState("")
  const [actionError, setActionError] = useState("")

  const load = useCallback(async (spinner = false) => {
    if (spinner) setLoading(true)
    try {
      setStays(await fetchAdminStays())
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

    return stays.filter((stay) => {
      if (activeFilter === "active" && !stay.active) return false
      if (activeFilter === "hidden" && stay.active) return false
      if (!query) return true

      return [stay.title, stay.city, stay.country, stay.tag, stay.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    })
  }, [stays, search, activeFilter])

  const openNew = () => {
    setEditing({ ...EMPTY_STAY })
    setForm({ ...EMPTY_STAY })
    setAmenitiesText("")
    setKeywordsText("")
    setSaveError("")
  }

  const openStay = (stay) => {
    const next = stayRowToForm(stay)
    setEditing(stay)
    setForm(next)
    setAmenitiesText((next.amenities ?? []).join(", "))
    setKeywordsText((next.keywords ?? []).join(", "))
    setSaveError("")
  }

  const closeModal = () => {
    setEditing(null)
    setForm(null)
    setSaveError("")
  }

  const updateForm = (event) => {
    const { name, value, type, checked } = event.target
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }))
    setSaveError("")
  }

  const handleSave = async (event) => {
    event.preventDefault()
    if (!form) return

    if (!form.id.trim()) {
      setSaveError("A stay ID is required.")
      return
    }
    if (!form.title.trim()) {
      setSaveError("A stay title is required.")
      return
    }
    if (!form.city.trim() || !form.country.trim()) {
      setSaveError("City and country are required.")
      return
    }

    setSaving(true)
    setSaveError("")

    try {
      const saved = await saveAdminStay({
        ...form,
        amenities: splitList(amenitiesText),
        keywords: splitList(keywordsText),
      })

      setStays((list) => {
        const exists = list.some((stay) => stay.id === saved.id)
        return exists
          ? list.map((stay) => (stay.id === saved.id ? saved : stay))
          : [...list, saved]
      })
      closeModal()
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (stay) => {
    setActionError("")
    try {
      const saved = await saveAdminStay({ ...stayRowToForm(stay), active: !stay.active })
      setStays((list) =>
        list.map((entry) => (entry.id === saved.id ? saved : entry))
      )
    } catch (err) {
      setActionError(err.message)
    }
  }

  const handleDelete = async (stay) => {
    if (!window.confirm(`Delete “${stay.title}”? This cannot be undone.`)) {
      return
    }

    setDeletingId(stay.id)
    setActionError("")
    try {
      await deleteAdminStay(stay.id)
      setStays((list) => list.filter((entry) => entry.id !== stay.id))
    } catch (err) {
      setActionError(err.message)
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) return <AdminLoading label="Loading stay catalogue…" />
  if (error) return <AdminError error={error} onRetry={() => load(true)} />

  return (
    <div className="admin-page">
      <section className="admin-card">
        <header className="admin-card__head admin-card__head--stack">
          <div>
            <h3>Stay catalogue</h3>
            <p>
              Add, edit, hide or remove the stays guests see on the booking site.
            </p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, city or tag"
                aria-label="Search stays"
              />
            </label>
            <select
              className="admin-select"
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value)}
              aria-label="Filter stays by visibility"
            >
              <option value="all">All stays</option>
              <option value="active">Live</option>
              <option value="hidden">Hidden</option>
            </select>
            <button
              type="button"
              className="admin-btn admin-btn--primary"
              onClick={openNew}
            >
              <FiPlus aria-hidden="true" /> New stay
            </button>
          </div>
        </header>

        {actionError && (
          <div className="admin-alert admin-alert--error" role="alert">
            {actionError}
          </div>
        )}

        {filtered.length === 0 ? (
          <AdminEmpty title="No stays found">
            Add your first stay or adjust the filters above.
          </AdminEmpty>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--stays">
              <thead>
                <tr>
                  <th>Stay</th>
                  <th>Location</th>
                  <th>Price</th>
                  <th>Guests</th>
                  <th>Visibility</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((stay) => (
                  <tr key={stay.id}>
                    <td>
                      <div className="admin-stay-cell">
                        {stay.image ? (
                          <img src={stay.image} alt="" loading="lazy" />
                        ) : (
                          <span className="admin-stay-cell__placeholder" />
                        )}
                        <div>
                          <strong>{stay.title}</strong>
                          <span className="admin-muted">{stay.tag || stay.id}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      {stay.city}
                      <span className="admin-muted">{stay.country}</span>
                    </td>
                    <td>
                      {formatAdminMoney(stay.price)}
                      <span className="admin-muted">per night</span>
                    </td>
                    <td>{stay.max_guests}</td>
                    <td>
                      <button
                        type="button"
                        className={`admin-toggle ${stay.active ? "is-on" : ""}`}
                        onClick={() => toggleActive(stay)}
                        aria-pressed={stay.active}
                        aria-label={
                          stay.active
                            ? `Hide ${stay.title}`
                            : `Publish ${stay.title}`
                        }
                      >
                        <span aria-hidden="true" />
                        {stay.active ? "Live" : "Hidden"}
                      </button>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--sm"
                          onClick={() => openStay(stay)}
                        >
                          <FiEdit3 aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--sm admin-btn--danger"
                          onClick={() => handleDelete(stay)}
                          disabled={deletingId === stay.id}
                          aria-label={`Delete ${stay.title}`}
                        >
                          <FiTrash2 aria-hidden="true" />
                        </button>
                      </div>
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
          title={stays.some((stay) => stay.id === editing.id) ? "Edit stay" : "New stay"}
          subtitle="Changes go live on the guest site immediately."
          onClose={closeModal}
          footer={
            <>
              <button type="button" className="admin-btn" onClick={closeModal}>
                Cancel
              </button>
              <button
                type="submit"
                form="admin-stay-form"
                className="admin-btn admin-btn--primary"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save stay"}
              </button>
            </>
          }
        >
          <form id="admin-stay-form" onSubmit={handleSave}>
            {saveError && (
              <div className="admin-alert admin-alert--error" role="alert">
                {saveError}
              </div>
            )}

            <div className="admin-form-grid">
              <label className="admin-field">
                <span>Stay ID</span>
                <input
                  name="id"
                  value={form.id}
                  onChange={updateForm}
                  placeholder="eko-royal-suite"
                  disabled={stays.some((stay) => stay.id === editing.id)}
                />
              </label>

              <label className="admin-field">
                <span>Title</span>
                <input
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder="The Eko Royal Suite"
                />
              </label>

              <label className="admin-field">
                <span>City</span>
                <input
                  name="city"
                  value={form.city}
                  onChange={updateForm}
                  placeholder="Lagos"
                />
              </label>

              <label className="admin-field">
                <span>Country</span>
                <input
                  name="country"
                  value={form.country}
                  onChange={updateForm}
                  placeholder="Nigeria"
                />
              </label>

              <label className="admin-field">
                <span>Price per night (USD)</span>
                <input
                  type="number"
                  min="0"
                  name="price"
                  value={form.price}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field">
                <span>Max guests</span>
                <input
                  type="number"
                  min="1"
                  name="max_guests"
                  value={form.max_guests}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field">
                <span>Beds</span>
                <input
                  name="beds"
                  value={form.beds ?? ""}
                  onChange={updateForm}
                  placeholder="1 king bed"
                />
              </label>

              <label className="admin-field">
                <span>Size</span>
                <input
                  name="size"
                  value={form.size ?? ""}
                  onChange={updateForm}
                  placeholder="68 m²"
                />
              </label>

              <label className="admin-field">
                <span>Rating</span>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  name="rating"
                  value={form.rating}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field">
                <span>Reviews</span>
                <input
                  type="number"
                  min="0"
                  name="reviews"
                  value={form.reviews}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field">
                <span>Tag</span>
                <input
                  name="tag"
                  value={form.tag ?? ""}
                  onChange={updateForm}
                  placeholder="Ocean view"
                />
              </label>

              <label className="admin-field">
                <span>Sort order</span>
                <input
                  type="number"
                  name="sort_order"
                  value={form.sort_order}
                  onChange={updateForm}
                />
              </label>

              <label className="admin-field admin-field--wide">
                <span>Image path or URL</span>
                <input
                  name="image"
                  value={form.image ?? ""}
                  onChange={updateForm}
                  placeholder="/stay-royal.webp"
                />
              </label>

              <label className="admin-field admin-field--wide">
                <span>Description</span>
                <textarea
                  name="description"
                  rows="3"
                  value={form.description ?? ""}
                  onChange={updateForm}
                  placeholder="What makes this stay special?"
                />
              </label>

              <label className="admin-field admin-field--wide">
                <span>Amenities</span>
                <input
                  value={amenitiesText}
                  onChange={(event) => setAmenitiesText(event.target.value)}
                  placeholder="Ocean view, Private balcony, Free Wi-Fi"
                />
              </label>

              <label className="admin-field admin-field--wide">
                <span>Search keywords</span>
                <input
                  value={keywordsText}
                  onChange={(event) => setKeywordsText(event.target.value)}
                  placeholder="victoria island, lekki, lagos"
                />
              </label>
            </div>

            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="active"
                checked={Boolean(form.active)}
                onChange={updateForm}
              />
              <span>Visible on the guest booking site</span>
            </label>
          </form>
        </AdminModal>
      )}
    </div>
  )
}

export default AdminStays
