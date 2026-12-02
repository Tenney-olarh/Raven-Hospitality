import "./Hero.css"
import { FaHome, FaKey, FaHeadset, FaCrown, FaStar } from "react-icons/fa"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { addDays, buildSearchParams, todayISO } from "../../utils/booking"
import { destinationGroups } from "../../data/stays"

function Hero(){

  const navigate = useNavigate()

  const [form, setForm] = useState({
    destination: "Lagos, Nigeria",
    checkIn: "",
    checkOut: "",
    guests: 2
  })
  const [error, setError] = useState("")

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm(prev => {
      if (name === "checkIn" && value) {
        const checkOutStillValid = prev.checkOut && prev.checkOut > value
        return {
          ...prev,
          checkIn: value,
          checkOut: checkOutStillValid ? prev.checkOut : addDays(value, 1)
        }
      }
      return { ...prev, [name]: value }
    })

    setError("")
  }

  const handleSearch = () => {
    const destination = form.destination.trim()

    if (!destination) {
      setError("Enter a destination to search available stays.")
      return
    }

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
    navigate(
      `/stays?${buildSearchParams({
        destination,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        guests: guestCount
      }).toString()}`
    )
  }

  const formatDate = (date) => {
    if (!date) return "Add Date"
    const d = new Date(date)
    const day = d.getDate()
    const suffix = day === 1 || day === 21 || day === 31 ? "st" :
                   day === 2 || day === 22 ? "nd" :
                   day === 3 || day === 23 ? "rd" : "th"
    const month = d.toLocaleString("en-US", { month: "short" })
    const year = d.getFullYear()
    return `${day}${suffix}, ${month}, ${year}`
  }

  return (
    <section className="hero" id="about">

      <div className="hero-wrapper">

        {/* LEFT */}
        <div className="hero-left">

          <p className="hero-tag">A NEW STANDARD IN HOSPITALITY</p>

          <h1 className="hero-title">
            Where Every <br className="hero-break" />
            Stay Feels Like <br className="hero-break" />
            It Was Made for <br className="hero-break" />
            You.
          </h1>

          <p className="hero-desc">
            Experience the quiet confidence of refined luxury. <br className="hero-break" />
            We blend traditional Nigerian warmth with <br className="hero-break" />
            contemporary editorial precision.
          </p>

          <div className="hero-line"></div>

          {/* BOOKING FORM */}
          <div className="booking-box">

            <div className="booking-fields">

              <div>
                <label htmlFor="destination">DESTINATION</label>
                <select
                  id="destination"
                  name="destination"
                  value={form.destination}
                  onChange={handleChange}
                >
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
              </div>

              <div
                className="date-field"
                onClick={() => document.getElementById("checkIn")?.showPicker?.()}
              >
                <label htmlFor="checkIn">CHECK IN</label>
                <input
                  id="checkIn"
                  type="date"
                  name="checkIn"
                  value={form.checkIn}
                  min={todayISO()}
                  onChange={handleChange}
                />
                <span aria-hidden="true">
                  {form.checkIn ? formatDate(form.checkIn) : "Add Date"}
                </span>
              </div>

              <div
                className="date-field"
                onClick={() => document.getElementById("checkOut")?.showPicker?.()}
              >
                <label htmlFor="checkOut">CHECK OUT</label>
                <input
                  id="checkOut"
                  type="date"
                  name="checkOut"
                  value={form.checkOut}
                  min={form.checkIn || todayISO()}
                  onChange={handleChange}
                />
                <span aria-hidden="true">
                  {form.checkOut ? formatDate(form.checkOut) : "Add Date"}
                </span>
              </div>

              <div>
                <label htmlFor="guests">GUESTS</label>
                <input
                  id="guests"
                  type="number"
                  name="guests"
                  value={form.guests}
                  min="1"
                  onChange={handleChange}
                />
              </div>

            </div>

            {error && (
              <p className="booking-error" role="alert">
                {error}
              </p>
            )}

            <button type="button" className="search-btn" onClick={handleSearch}>
              SEARCH AVAILABLE STAYS
            </button>

          </div>

          <div className="hero-foot">
            <FaStar />
            <span>THE PREMIER CHOICE FOR GLOBAL TRAVELERS</span>
          </div>

        </div>

        {/* RIGHT IMAGE */}
        <div className="hero-right">
          <img
            src="/hero-room.webp"
            alt="Luxury Room"
            width="720"
            height="944"
            fetchPriority="high"
            decoding="async"
          />
        </div>

      </div>

      {/* FEATURES */}
      <div className="hero-features">

        <div className="feature">
          <FaHome />
          <span>10,000+ STAYS</span>
        </div>

        <div className="feature">
          <FaKey />
          <span>INSTANT CHECK-IN</span>
        </div>

        <div className="feature">
          <FaHeadset />
          <span>24/7 CONCIERGE</span>
        </div>

        <div className="feature">
          <FaCrown />
          <span>RAVEN LOYALTY</span>
        </div>

      </div>

    </section>
  )
}

export default Hero