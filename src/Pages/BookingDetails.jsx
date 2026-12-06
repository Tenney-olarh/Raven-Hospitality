import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../Components/Landing/Navbar";
import Footer from "../Components/Footer/Footer";
import BookingSteps from "../Components/BookingSteps";
import { getStayById } from "../data/stays";
import { fetchStayById } from "../lib/stays";
import {
  addDays,
  buildSearchParams,
  formatCurrency,
  formatDate,
  nightsBetween,
  pluralize,
  todayISO,
} from "../utils/booking";
import { isValidEmail } from "../utils/auth";
import { useAuth } from "../context/auth-context";
import "../Styles/booking-details.css";

function BookingDetails() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const stayId = searchParams.get("stay");
  const [stay, setStay] = useState(() => getStayById(stayId));
  const checkIn = searchParams.get("checkIn") || todayISO();
  const checkOut = searchParams.get("checkOut") || addDays(checkIn, 2);
  const nights = nightsBetween(checkIn, checkOut);
  const guests = Math.max(1, Number(searchParams.get("guests")) || 2);

  const [form, setForm] = useState({
    fullName: searchParams.get("fullName") || "",
    email: searchParams.get("email") || "",
    phone: searchParams.get("phone") || "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;

    fetchStayById(stayId).then((liveStay) => {
      if (active && liveStay) setStay(liveStay);
    });

    return () => {
      active = false;
    };
  }, [stayId]);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      setForm((current) => ({
        fullName: current.fullName || user.user_metadata?.full_name || "",
        email: current.email || user.email || "",
        phone: current.phone || user.user_metadata?.phone || "",
      }));
    });
  }, [user]);

  if (!stay) {
    return (
      <div className="booking-details-page">
        <Navbar />
        <main className="booking-details">
          <div className="booking-details__inner booking-details__inner--empty">
            <h1>Choose a stay first</h1>
            <p>We couldn't find the stay for this booking.</p>
            <Link to="/stays" className="booking-details__primary">Browse stays</Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const subtotal = stay.price * nights;
  const taxes = Math.round(subtotal * 0.12);
  const total = subtotal + taxes;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  };

  const validate = () => {
    const next = {};
    if (form.fullName.trim().length < 2) next.fullName = "Enter the guest's full name.";
    if (!form.email.trim()) next.email = "Enter an email address.";
    else if (!isValidEmail(form.email)) next.email = "Enter a valid email address.";
    const phoneDigits = form.phone.replace(/\D/g, "");
    if (phoneDigits.length < 7) next.phone = "Enter a valid phone number.";
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) document.getElementById(`guest-${first}`)?.focus();
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!validate()) return;

    const params = buildSearchParams({ checkIn, checkOut, guests });
    params.set("stay", stay.id);
    params.set("fullName", form.fullName.trim());
    params.set("email", form.email.trim().toLowerCase());
    params.set("phone", form.phone.trim());
    navigate(`/payment?${params.toString()}`);
  };

  const backParams = buildSearchParams({ checkIn, checkOut, guests });

  return (
    <div className="booking-details-page">
      <Navbar />
      <main className="booking-details">
        <div className="booking-details__inner">
          <BookingSteps current={3} />

          <div className="booking-details__layout">
            <section className="booking-details__form-card">
              <p className="booking-details__eyebrow">Step 3 of 4</p>
              <h1>Guest details</h1>
              <p className="booking-details__intro">
                Tell us who this reservation is for. We'll send the booking confirmation and room details to this email.
              </p>

              <form className="booking-details__form" onSubmit={handleSubmit} noValidate>
                <div className="booking-field">
                  <label htmlFor="guest-fullName">Full name</label>
                  <input
                    id="guest-fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? "guest-fullName-error" : undefined}
                    placeholder="Guest full name"
                  />
                  {errors.fullName && <p className="booking-field__error" id="guest-fullName-error">{errors.fullName}</p>}
                </div>

                <div className="booking-field">
                  <label htmlFor="guest-email">Email address</label>
                  <input
                    id="guest-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={form.email}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "guest-email-error" : undefined}
                    placeholder="you@example.com"
                  />
                  {errors.email && <p className="booking-field__error" id="guest-email-error">{errors.email}</p>}
                </div>

                <div className="booking-field">
                  <label htmlFor="guest-phone">Phone number</label>
                  <input
                    id="guest-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? "guest-phone-error" : undefined}
                    placeholder="+234 800 000 0000"
                  />
                  {errors.phone && <p className="booking-field__error" id="guest-phone-error">{errors.phone}</p>}
                </div>

                <div className="booking-details__actions">
                  <Link to={`/stays?${backParams.toString()}`} className="booking-details__secondary">
                    Back to stays
                  </Link>
                  <button type="submit" className="booking-details__primary">
                    Continue to payment
                  </button>
                </div>
              </form>
            </section>

            <aside className="booking-details__summary" aria-label="Booking summary">
              <img src={stay.image} alt="" className="booking-details__summary-image" />
              <div className="booking-details__summary-body">
                <p className="booking-details__summary-hotel">{stay.city}, {stay.country}</p>
                <h2>{stay.title}</h2>
                <dl className="booking-details__summary-list">
                  <div><dt>Dates</dt><dd>{formatDate(checkIn)} – {formatDate(checkOut)}</dd></div>
                  <div><dt>Duration</dt><dd>{pluralize(nights, "night")}</dd></div>
                  <div><dt>Guests</dt><dd>{pluralize(guests, "guest")}</dd></div>
                </dl>
                <div className="booking-details__pricing">
                  <div><span>{formatCurrency(stay.price)} × {pluralize(nights, "night")}</span><span>{formatCurrency(subtotal)}</span></div>
                  <div><span>Taxes &amp; fees</span><span>{formatCurrency(taxes)}</span></div>
                  <div className="booking-details__total"><span>Total</span><span>{formatCurrency(total)}</span></div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default BookingDetails;
