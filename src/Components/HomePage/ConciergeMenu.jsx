import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FiArrowLeft,
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiCoffee,
  FiHome,
  FiNavigation,
  FiSun,
  FiUsers,
  FiX,
} from "react-icons/fi";
import {
  conciergeRows,
  conciergeTeam,
  reservationPurposes,
} from "./concierge-data";
import { destinationGroups } from "../../data/stays";
import { formatDate } from "../../utils/booking";
import "../../Styles/home/concierge.css";

const rowIcons = {
  users: FiUsers,
  navigation: FiNavigation,
  calendar: FiCalendar,
  coffee: FiCoffee,
  sun: FiSun,
  home: FiHome,
};

function ViewHeader({ onBack, eyebrow, title, subtitle }) {
  return (
    <header className="concierge-view__header">
      {onBack && (
        <button
          type="button"
          className="concierge-back"
          onClick={onBack}
          aria-label="Back"
        >
          <FiArrowLeft aria-hidden="true" />
          <span>Back</span>
        </button>
      )}
      <p className="concierge-view__eyebrow">{eyebrow}</p>
      <h2 id="concierge-title">{title}</h2>
      {subtitle && <p className="concierge-view__subtitle">{subtitle}</p>}
    </header>
  );
}

function Avatar({ person }) {
  const [failed, setFailed] = useState(false);
  const initials = person.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

  return (
    <div className="concierge-avatar">
      <span aria-hidden="true">{initials}</span>
      {!failed && (
        <img
          src={person.image}
          alt={`${person.name}, ${person.role}`}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function TeamView({ onBack, bookedIds = [], onBook }) {
  const trackRef = useRef(null);

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector(".concierge-card");
    const amount = card ? card.getBoundingClientRect().width + 16 : 300;
    track.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  return (
    <>
      <ViewHeader
        onBack={onBack}
        eyebrow="On duty now"
        title="Concierge Team"
        subtitle="Slide through the team and check who is free to help right now."
      />

      <div className="concierge-carousel">
        <button
          type="button"
          className="concierge-carousel__nav concierge-carousel__nav--prev"
          onClick={() => scroll(-1)}
          aria-label="Previous concierge"
        >
          <FiChevronLeft aria-hidden="true" />
        </button>

        <div
          className="concierge-track"
          ref={trackRef}
          tabIndex={0}
          aria-label="Concierge team, scroll horizontally"
        >
          {conciergeTeam.map((person) => {
            const isBooked =
              person.status === "booked" || bookedIds.includes(person.id);

            return (
              <article className="concierge-card" key={person.id}>
                <div className="concierge-card__media">
                  <Avatar person={person} />
                  <span
                    className={`concierge-status concierge-status--${
                      isBooked ? "booked" : "free"
                    }`}
                  >
                    <span
                      className="concierge-status__dot"
                      aria-hidden="true"
                    />
                    {isBooked ? "Booked" : "Free"}
                  </span>
                </div>

                <div className="concierge-card__body">
                  <h3>{person.name}</h3>
                  <p className="concierge-card__role">{person.role}</p>
                  <dl className="concierge-card__meta">
                    <div>
                      <dt>Specialty</dt>
                      <dd>{person.specialty}</dd>
                    </div>
                    <div>
                      <dt>Languages</dt>
                      <dd>{person.languages}</dd>
                    </div>
                    <div>
                      <dt>Reach</dt>
                      <dd>{person.extension}</dd>
                    </div>
                  </dl>

                  {!isBooked && (
                    <button
                      type="button"
                      className="concierge-card__book"
                      onClick={() => onBook?.(person)}
                      aria-label={`Book ${person.name}`}
                    >
                      Book
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <button
          type="button"
          className="concierge-carousel__nav concierge-carousel__nav--next"
          onClick={() => scroll(1)}
          aria-label="Next concierge"
        >
          <FiChevronRight aria-hidden="true" />
        </button>
      </div>

      <p className="concierge-hint">
        Swipe, drag, or use the arrows to slide through the team.
      </p>
    </>
  );
}

function ReservationsView({ hasBooking, onBack, onBookStay, onReserve }) {
  return (
    <>
      <ViewHeader
        onBack={onBack}
        eyebrow="Reservations"
        title="Reservations & Bookings"
        subtitle="Choose what you would like to arrange with us."
      />

      <div className="concierge-options">
        {!hasBooking && (
          <button
            type="button"
            className="concierge-option"
            onClick={onBookStay}
          >
            <span className="concierge-option__icon">
              <FiCalendar aria-hidden="true" />
            </span>
            <span className="concierge-option__text">
              <strong>Book a Stay</strong>
              <small>New here? Start your first Raven stay.</small>
            </span>
            <FiChevronRight aria-hidden="true" />
          </button>
        )}

        <button type="button" className="concierge-option" onClick={onReserve}>
          <span className="concierge-option__icon">
            <FiCoffee aria-hidden="true" />
          </span>
          <span className="concierge-option__text">
            <strong>Reservation</strong>
            <small>Open to current guests and future guests alike.</small>
          </span>
          <FiChevronRight aria-hidden="true" />
        </button>
      </div>

      {hasBooking && (
        <p className="concierge-note">
          You already have a stay with us — use Reservation for dining, spa, or
          any other request during your visit.
        </p>
      )}
    </>
  );
}

function ReservationForm({
  defaultName,
  defaultEmail,
  defaultLocation,
  onBack,
  onDone,
  onReserve,
}) {
  const [form, setForm] = useState({
    name: defaultName || "",
    email: defaultEmail || "",
    purpose: "",
    location: defaultLocation || "",
    date: "",
    time: "",
    guests: "2",
    notes: "",
  });
  const [reference, setReference] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  const update = (field) => (event) =>
    setForm((previous) => ({ ...previous, [field]: event.target.value }));

  const purposeLabel =
    reservationPurposes.find((item) => item.value === form.purpose)?.label ||
    form.purpose;

  const handleSubmit = (event) => {
    event.preventDefault();

    const nextReference = `RSV-${Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()}`;
    const guestsLabel = `${form.guests} guest${
      form.guests === "1" ? "" : "s"
    }`;
    const notes = form.notes.trim();

    let message = `Reservation request (${nextReference}) from ${
      form.name || "a guest"
    }: ${purposeLabel} · ${form.location} · ${formatDate(
      form.date
    )} at ${form.time} · ${guestsLabel}.`;
    if (notes) message += ` Notes: ${notes}`;

    setReference(nextReference);
    onReserve?.({
      reference: nextReference,
      message,
      ...form,
      purposeLabel,
    });
  };

  if (reference) {
    return (
      <>
        <ViewHeader
          eyebrow="Request received"
          title="We'll be in touch"
          subtitle="Our concierge team will confirm your reservation by email shortly."
        />

        <div className="concierge-success">
          <span className="concierge-success__ref">{reference}</span>
          <p>
            {form.name || "Guest"} · {purposeLabel} · {form.location} ·{" "}
            {formatDate(form.date)} at {form.time} · {form.guests} guest
            {form.guests === "1" ? "" : "s"}
          </p>
        </div>

        <button type="button" className="concierge-primary" onClick={onDone}>
          Back to concierge
        </button>
      </>
    );
  }

  return (
    <>
      <ViewHeader
        onBack={onBack}
        eyebrow="Reservation"
        title="Request a reservation"
        subtitle="Open to current guests and future guests. We will confirm availability by email."
      />

      <form className="concierge-form" onSubmit={handleSubmit}>
        <label>
          <span>Full name</span>
          <input
            type="text"
            required
            value={form.name}
            onChange={update("name")}
            placeholder="Your name"
          />
        </label>

        <label>
          <span>Email</span>
          <input
            type="email"
            required
            value={form.email}
            onChange={update("email")}
            placeholder="you@example.com"
          />
        </label>

        <label>
          <span>Purpose of reservation</span>
          <select
            required
            value={form.purpose}
            onChange={update("purpose")}
          >
            <option value="" disabled>
              Select a purpose
            </option>
            {reservationPurposes.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Location</span>
          <select
            required
            value={form.location}
            onChange={update("location")}
          >
            <option value="" disabled>
              Select a location
            </option>
            {defaultLocation &&
              !destinationGroups.some((group) =>
                group.cities.includes(defaultLocation)
              ) && <option value={defaultLocation}>{defaultLocation}</option>}
            {destinationGroups.map((group) => (
              <optgroup key={group.country} label={group.country}>
                {group.cities.map((city) => (
                  <option key={`${group.country}-${city}`} value={city}>
                    {city}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <div className="concierge-form__row">
          <label>
            <span>Date</span>
            <input
              type="date"
              required
              min={today}
              value={form.date}
              onChange={update("date")}
            />
          </label>

          <label>
            <span>Time</span>
            <input
              type="time"
              required
              value={form.time}
              onChange={update("time")}
            />
          </label>
        </div>

        <label>
          <span>Guests</span>
          <select value={form.guests} onChange={update("guests")}>
            {[1, 2, 3, 4, 5, 6].map((count) => (
              <option key={count} value={count}>
                {count} guest{count === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Anything we should know?</span>
          <textarea
            rows="3"
            value={form.notes}
            onChange={update("notes")}
            placeholder="Dining, spa, accessibility, celebrations..."
          />
        </label>

        <button type="submit" className="concierge-primary">
          Send reservation request
        </button>
      </form>
    </>
  );
}

export default function ConciergeMenu({
  open,
  onClose,
  hasBooking = false,
  userName,
  userEmail,
  onBookStay,
  bookedIds = [],
  onBook,
  onReserve,
  defaultLocation,
}) {
  const [view, setView] = useState("menu");
  const dialogRef = useRef(null);

  // Lock background scrolling and support Escape while the dialog is open.
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 60);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  // Start each sub-view from the top.
  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [view]);

  if (!open) return null;

  return createPortal(
    <div
      className="concierge"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="concierge__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="concierge-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="concierge__close"
          onClick={onClose}
          aria-label="Close concierge"
        >
          <FiX aria-hidden="true" />
        </button>

        {view === "menu" && (
          <>
            <ViewHeader
              eyebrow="At your service"
              title="Concierge Desk"
              subtitle="How can we look after you today?"
            />

            <div className="concierge-rows">
              {conciergeRows.map((row) => {
                const Icon = rowIcons[row.icon] ?? FiUsers;
                const disabled = !row.action;

                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`concierge-row${
                      disabled ? " concierge-row--muted" : ""
                    }`}
                    onClick={() => row.action && setView(row.action)}
                    disabled={disabled}
                  >
                    <span className="concierge-row__icon">
                      <Icon aria-hidden="true" />
                    </span>
                    <span className="concierge-row__text">
                      <span className="concierge-row__title">{row.title}</span>
                      <span className="concierge-row__desc">
                        {row.description}
                      </span>
                    </span>
                    {row.badge ? (
                      <span className="concierge-row__badge">{row.badge}</span>
                    ) : (
                      <FiChevronRight
                        className="concierge-row__chevron"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {view === "team" && (
          <TeamView
            onBack={() => setView("menu")}
            bookedIds={bookedIds}
            onBook={onBook}
          />
        )}

        {view === "reservations" && (
          <ReservationsView
            hasBooking={hasBooking}
            onBack={() => setView("menu")}
            onBookStay={onBookStay}
            onReserve={() => setView("reservation-form")}
          />
        )}

        {view === "reservation-form" && (
          <ReservationForm
            defaultName={userName}
            defaultEmail={userEmail}
            defaultLocation={defaultLocation}
            onBack={() => setView("reservations")}
            onDone={() => setView("menu")}
            onReserve={onReserve}
          />
        )}
      </div>
    </div>,
    document.body
  );
}
