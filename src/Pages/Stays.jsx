import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  FaArrowRight,
  FaBed,
  FaCheck,
  FaExpandArrowsAlt,
  FaMapMarkerAlt,
  FaStar,
  FaUserFriends,
} from "react-icons/fa"
import Navbar from "../Components/Landing/Navbar"
import Footer from "../Components/Footer/Footer"
import BookingSteps from "../Components/BookingSteps"
import { stays as fallbackStays } from "../data/stays"
import {
  destinationGroupsFor,
  fetchPublicStays,
  searchStayList,
} from "../lib/stays"
import {
  addDays,
  buildSearchParams,
  formatCurrency,
  formatDate,
  nightsBetween,
  pluralize,
  todayISO,
} from "../utils/booking"
import "./Stays.css"

const defaultCheckIn = todayISO()
const defaultCheckOut = addDays(defaultCheckIn, 2)

function Stays() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const destination = searchParams.get("destination")?.trim() ?? ""
  const checkIn = searchParams.get("checkIn") || defaultCheckIn
  const checkOut = searchParams.get("checkOut") || defaultCheckOut
  const guests = Math.max(1, Number(searchParams.get("guests")) || 2)
  const nights = nightsBetween(checkIn, checkOut)

  const [form, setForm] = useState({
    destination,
    checkIn,
    checkOut,
    guests: String(guests),
  })
  const [allStays, setAllStays] = useState(fallbackStays)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true

    fetchPublicStays().then((list) => {
      if (active) setAllStays(list)
    })

    return () => {
      active = false
    }
  }, [])

  const destinationGroups = useMemo(
    () => destinationGroupsFor(allStays),
    [allStays]
  )
  const matchingStays = searchStayList(allStays, { destination, guests })
  const availableStays = allStays.filter((stay) => stay.maxGuests >= guests)
  const displayStays = matchingStays.length ? matchingStays : availableStays
  const noExactMatch = Boolean(destination) && matchingStays.length === 0

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((prev) => {
      if (name === "checkIn" && value) {
        const nextDay = addDays(value, 1)
        const checkOutStillValid = prev.checkOut && prev.checkOut > value

        return {
          ...prev,
          checkIn: value,
          checkOut: checkOutStillValid ? prev.checkOut : nextDay,
        }
      }

      return { ...prev, [name]: value }
    })
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!form.checkIn || !form.checkOut) {
      setError("Choose your check-in and check-out dates to continue.")
      return
    }

    if (form.checkOut <= form.checkIn) {
      setError("Check-out must be after check-in.")
      return
    }

    const guestCount = Number(form.guests)

    if (!Number.isFinite(guestCount) || guestCount < 1) {
      setError("Add at least one guest.")
      return
    }

    setError("")
    setSearchParams(
      buildSearchParams({
        destination: form.destination,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        guests: guestCount,
      })
    )
  }

  const bookStay = (stay) => {
    const params = buildSearchParams({ checkIn, checkOut, guests })
    params.set("stay", stay.id)
    navigate(`/booking/details?${params.toString()}`)
  }

  const showAllStays = () => {
    setForm((prev) => ({ ...prev, destination: "" }))
    setError("")
    setSearchParams(buildSearchParams({ checkIn, checkOut, guests }))
  }

  return (
    <div className="stay-results-page">
      <Navbar />

      <main className="stay-results">
        <div className="stay-results__inner">
          <BookingSteps current={2} />

          <section className="stay-search-panel" aria-labelledby="stay-search-title">
            <div className="stay-search-panel__intro">
              <p className="stay-results__eyebrow">Find your next stay</p>
              <h1 id="stay-search-title">Book a stay that fits the trip.</h1>
            </div>

            <form className="stay-search-form" onSubmit={handleSubmit} noValidate>
              <div className="stay-search-form__fields">
                <label className="stay-field stay-field--destination">
                  <span>Destination</span>
                  <select
                    name="destination"
                    value={form.destination}
                    onChange={handleChange}
                  >
                    <option value="">All destinations</option>
                    {form.destination &&
                      !destinationGroups.some((group) =>
                        group.cities.some(
                          (city) => `${city}, ${group.country}` === form.destination
                        )
                      ) && (
                        <option value={form.destination}>{form.destination}</option>
                      )}
                    {destinationGroups.map((group) => (
                      <optgroup key={group.country} label={group.country}>
                        {group.cities.map((city) => {
                          const value = `${city}, ${group.country}`
                          return (
                            <option key={value} value={value}>
                              {city}
                            </option>
                          )
                        })}
                      </optgroup>
                    ))}
                  </select>
                </label>

                <label className="stay-field">
                  <span>Check in</span>
                  <input
                    type="date"
                    name="checkIn"
                    value={form.checkIn}
                    min={todayISO()}
                    onChange={handleChange}
                  />
                </label>

                <label className="stay-field">
                  <span>Check out</span>
                  <input
                    type="date"
                    name="checkOut"
                    value={form.checkOut}
                    min={form.checkIn || todayISO()}
                    onChange={handleChange}
                  />
                </label>

                <label className="stay-field">
                  <span>Guests</span>
                  <input
                    type="number"
                    name="guests"
                    value={form.guests}
                    min="1"
                    onChange={handleChange}
                  />
                </label>
              </div>

              <button type="submit" className="stay-search-form__submit">
                Update search
              </button>
            </form>

            {error && (
              <p className="stay-search-panel__error" role="alert">
                {error}
              </p>
            )}
          </section>

          <section className="stay-results__list" aria-labelledby="stay-results-title">
            <header className="stay-results__header">
              <div>
                <p className="stay-results__eyebrow">Step 2 of 4</p>
                <h2 id="stay-results-title">
                  {destination ? `Stays in ${destination}` : "Available stays"}
                </h2>
                <p className="stay-results__meta">
                  {formatDate(checkIn)} – {formatDate(checkOut)} ·{" "}
                  {pluralize(nights, "night")} · {pluralize(guests, "guest")}
                </p>
              </div>
              <Link to="/" className="stay-results__back">
                ← Back to home
              </Link>
            </header>

            {noExactMatch && displayStays.length > 0 && (
              <div className="stay-results__notice" role="status">
                <strong>No exact matches for “{destination}”.</strong> Here are
                other stays available for {pluralize(guests, "guest")}.
              </div>
            )}

            {displayStays.length > 0 ? (
              <div className="stay-results__grid">
                {displayStays.map((stay) => (
                  <article className="room-card" key={stay.id}>
                    <div className="room-card__media">
                      <img
                        src={stay.image}
                        alt={`${stay.title} in ${stay.city}`}
                        width="640"
                        height="420"
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="room-card__tag">{stay.tag}</span>
                      <span
                        className="room-card__rating"
                        aria-label={`Rated ${stay.rating} out of 5`}
                      >
                        <FaStar aria-hidden="true" /> {stay.rating}
                      </span>
                    </div>

                    <div className="room-card__content">
                      <div className="room-card__title-row">
                        <h3>{stay.title}</h3>
                        <span className="room-card__reviews">
                          {stay.reviews} reviews
                        </span>
                      </div>

                      <p className="room-card__location">
                        <FaMapMarkerAlt aria-hidden="true" />
                        {stay.city}, {stay.country}
                      </p>

                      <p className="room-card__description">{stay.description}</p>

                      <ul className="room-card__amenities">
                        {stay.amenities.slice(0, 3).map((amenity) => (
                          <li key={amenity}>
                            <FaCheck aria-hidden="true" />
                            {amenity}
                          </li>
                        ))}
                      </ul>

                      <div className="room-card__specs">
                        <span>
                          <FaUserFriends aria-hidden="true" />
                          {pluralize(stay.maxGuests, "guest")}
                        </span>
                        <span>
                          <FaBed aria-hidden="true" />
                          {stay.beds}
                        </span>
                        <span>
                          <FaExpandArrowsAlt aria-hidden="true" />
                          {stay.size}
                        </span>
                      </div>

                      <div className="room-card__footer">
                        <div className="room-card__price">
                          <p>
                            <strong>{formatCurrency(stay.price)}</strong>{" "}
                            <span>/ night</span>
                          </p>
                          <p className="room-card__total">
                            {formatCurrency(stay.price * nights)} total for{" "}
                            {pluralize(nights, "night")}
                          </p>
                        </div>

                        <button
                          type="button"
                          className="room-card__cta"
                          onClick={() => bookStay(stay)}
                        >
                          Book this stay
                          <FaArrowRight aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="stay-results__empty">
                <h3>No stays can host {pluralize(guests, "guest")} yet.</h3>
                <p>
                  Adjust your guest count or dates, then search again to see
                  what is available.
                </p>
                <button type="button" onClick={showAllStays}>
                  Reset search
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Stays
