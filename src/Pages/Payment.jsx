import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { AppleLogo, GoogleLogo } from "../Components/BrandIcons.jsx";
import BookingSteps from "../Components/BookingSteps.jsx";
import Footer from "../Components/Footer/Footer.jsx";
import { getStayById } from "../data/stays.js";
import {
  addDays,
  buildSearchParams,
  formatCurrency,
  formatDate,
  nightsBetween,
  pluralize,
  todayISO,
} from "../utils/booking.js";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";
import { getAppUrl } from "../lib/site-url.js";
import {
  createDemoBooking,
  isBookingServiceUnavailable,
  saveDemoBooking,
} from "../lib/demo-bookings.js";
import {
  awardBookingPoints,
  bookingRewardMessage,
} from "../lib/rewards.js";
import { pushNotification } from "../lib/notifications.js";
import { useAuth } from "../context/auth-context.js";
import "../Styles/payment.css";
import logo from "../assets/logo.svg";

const paymentMethods = [
  { id: "card", label: "Credit / Debit Card" },
  { id: "apple", label: "Apple Pay", icon: AppleLogo },
  { id: "google", label: "Google Pay", icon: GoogleLogo },
];

const isValidExpiry = (value) => {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
  if (!match) return false;
  const now = new Date();
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  return (
    year > now.getFullYear() ||
    (year === now.getFullYear() && month >= now.getMonth() + 1)
  );
};

export default function Payment() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const stay = getStayById(searchParams.get("stay"));
  const checkIn = searchParams.get("checkIn") || todayISO();
  const checkOut = searchParams.get("checkOut") || addDays(checkIn, 2);
  const nights = nightsBetween(checkIn, checkOut);
  const guestCount = Math.max(1, Number(searchParams.get("guests")) || 2);
  const guestName = searchParams.get("fullName")?.trim() || "";
  const guestEmail = searchParams.get("email")?.trim() || "";
  const guestPhone = searchParams.get("phone")?.trim() || "";
  const hasGuestDetails = guestName && guestEmail && guestPhone;

  const [method, setMethod] = useState("card");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const roomSubtotal = (stay?.price ?? 0) * nights;
  const taxes = Math.round(roomSubtotal * 0.12);
  const total = roomSubtotal + taxes;
  const isCard = method === "card";

  const canSubmit = useMemo(() => {
    if (!isCard) return true;
    const digits = cardNumber.replace(/\D/g, "");
    return Boolean(
      cardName.trim() &&
        digits.length >= 15 &&
        digits.length <= 16 &&
        isValidExpiry(expiry) &&
        /^\d{3,4}$/.test(cvv)
    );
  }, [isCard, cardName, cardNumber, expiry, cvv]);

  if (!stay) {
    return (
      <div className="app">
        <main className="payment-page" style={{ padding: "80px 20px", textAlign: "center" }}>
          <h1>Choose a stay first</h1>
          <p><Link to="/stays">Browse stays</Link></p>
        </main>
      </div>
    );
  }

  if (!hasGuestDetails) {
    const params = buildSearchParams({ checkIn, checkOut, guests: guestCount });
    params.set("stay", stay.id);
    return (
      <div className="app">
        <main className="payment-page" style={{ padding: "80px 20px", textAlign: "center" }}>
          <h1>Guest details required</h1>
          <p style={{ margin: "12px 0 24px", color: "#5f5a52" }}>
            We need guest information before payment so we can send the booking confirmation.
          </p>
          <Link to={`/booking/details?${params.toString()}`} className="cta" style={{ display: "inline-block", textDecoration: "none" }}>
            Add guest details
          </Link>
        </main>
      </div>
    );
  }

  const backToDetails = buildSearchParams({ checkIn, checkOut, guests: guestCount });
  backToDetails.set("stay", stay.id);
  backToDetails.set("fullName", guestName);
  backToDetails.set("email", guestEmail);
  backToDetails.set("phone", guestPhone);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit || submitting) return;

    if (!isSupabaseConfigured || !supabase) {
      setSubmitError("Booking service is not configured. Please try again later.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");

    try {
      const { data, error } = await supabase.functions.invoke("create-booking", {
        body: {
          guestName,
          guestEmail,
          guestPhone,
          stayId: stay.id,
          checkIn,
          checkOut,
          guests: guestCount,
          paymentMethod: method,
          appUrl: getAppUrl(),
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const rewards = await awardBookingPoints(nights, user, guestEmail);
      await pushNotification(
        {
          message: bookingRewardMessage(rewards, nights),
          type: "rewards",
        },
        user
      );

      navigate("/booking/confirmation", {
        replace: true,
        state: { booking: data.booking, email: data.email, rewards },
      });
    } catch (err) {
      console.error("Booking failed", err);

      // If the Edge Function has not been deployed yet, finish the demo
      // locally so the confirmation page and dashboard still work.
      if (isBookingServiceUnavailable(err)) {
        const demoBooking = saveDemoBooking(
          createDemoBooking({
            stay,
            guestName,
            guestEmail,
            guestPhone,
            checkIn,
            checkOut,
            guests: guestCount,
            nights,
            paymentMethod: method,
            subtotal: roomSubtotal,
            taxes,
            total,
          })
        );

        const rewards = await awardBookingPoints(nights, user, guestEmail);
        await pushNotification(
          {
            message: bookingRewardMessage(rewards, nights),
            type: "rewards",
          },
          user
        );

        navigate("/booking/confirmation", {
          replace: true,
          state: {
            booking: demoBooking,
            email: { sent: false, reason: "demo" },
            demo: true,
            rewards,
          },
        });
        return;
      }

      setSubmitError(
        err?.message || "We couldn't complete your booking. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const avatarLabel = user?.user_metadata?.full_name?.trim() || user?.email || "Guest";

  const fillTestCard = () => {
    setMethod("card");
    setCardName(guestName || "Test Guest");
    setCardNumber("4242 4242 4242 4242");
    setExpiry("12/34");
    setCvv("123");
    setSubmitError("");
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="payment-brand">
          <Link to="/" aria-label="Raven Hospitality home">
            <img className="brand__logo" src={logo} alt="Raven Hospitality" />
          </Link>
        </div>

        <nav className="payment-nav" aria-label="Main navigation">
          <Link to="/stays" className="payment-nav-link">Stays</Link>
          <Link to="/services/food" className="payment-nav-link">Experiences</Link>
          <Link to={user ? "/home" : "/login"} className="payment-nav-link">{user ? "My Stays" : "Sign in"}</Link>
        </nav>

        <div className="payment-profile">
          <div className="payment-avatar" aria-label={avatarLabel} title={avatarLabel}>
            {avatarLabel.charAt(0).toUpperCase()}
          </div>
        </div>
      </header>

      <main className="payment-page">
        <BookingSteps current={4} />

        <section className="checkout">
          <div className="checkout__form">
            <h1 className="checkout__title">Secure Checkout</h1>
            <p className="checkout__subtitle">
              Review guest details and confirm payment for your stay in {stay.city}.
            </p>

            <div className="confirmation" style={{ background: "rgba(184,156,78,0.08)", borderColor: "rgba(184,156,78,0.25)", color: "#1c1a17" }}>
              <strong>Guest:</strong> {guestName} · {guestEmail} · {guestPhone}
              <div style={{ marginTop: 8 }}>
                <Link to={`/booking/details?${backToDetails.toString()}`} style={{ color: "#8a6d2b", fontWeight: 600 }}>Edit guest details</Link>
              </div>
            </div>

            {submitError && (
              <div className="confirmation" role="alert" style={{ background: "rgba(196,91,74,0.08)", borderColor: "rgba(196,91,74,0.3)", color: "#8f2f22" }}>
                <strong>Booking could not be completed.</strong> {submitError}
              </div>
            )}

            <div className="demo-payment">
              <p>
                <strong>Demo checkout.</strong> No real payment is taken — card
                details are simulated.
              </p>
              <button
                type="button"
                className="demo-payment__button"
                onClick={fillTestCard}
              >
                Fill test card
              </button>
            </div>

            <fieldset className="payment-methods" aria-label="Payment method">
              <legend className="sr-only">Payment method</legend>
              {paymentMethods.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`payment-method${method === item.id ? " active" : ""}`}
                    aria-pressed={method === item.id}
                    onClick={() => { setMethod(item.id); setSubmitError(""); }}
                  >
                    {Icon && <Icon className="payment-method__icon" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </fieldset>

            <form className="payment-form" onSubmit={handleSubmit} noValidate>
              {isCard ? (
                <>
                  <label className="field">
                    <span className="field__label">Cardholder name</span>
                    <input
                      className="field__input"
                      name="cc-name"
                      autoComplete="cc-name"
                      placeholder="e.g. Julian Raven"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                  </label>

                  <label className="field">
                    <span className="field__label">Card number</span>
                    <div className="field__row">
                      <input
                        className="field__input"
                        name="cc-number"
                        autoComplete="cc-number"
                        placeholder="0000 0000 0000 0000"
                        inputMode="numeric"
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
                          setCardNumber(digits.replace(/(.{4})/g, "$1 ").trim());
                        }}
                      />
                      <span className="field__icon" aria-hidden="true">💳</span>
                    </div>
                  </label>

                  <div className="field-grid">
                    <label className="field">
                      <span className="field__label">Expiry date</span>
                      <input
                        className="field__input"
                        name="cc-exp"
                        autoComplete="cc-exp"
                        placeholder="MM / YY"
                        inputMode="numeric"
                        maxLength={5}
                        value={expiry}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                        }}
                      />
                    </label>

                    <label className="field">
                      <span className="field__label">CVV</span>
                      <input
                        className="field__input"
                        name="cc-csc"
                        autoComplete="cc-csc"
                        type="password"
                        placeholder="000"
                        inputMode="numeric"
                        maxLength={4}
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, ""))}
                      />
                    </label>
                  </div>

                  <label className="checkbox">
                    <input type="checkbox" name="save-card" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)} />
                    <span>Save card for future stays</span>
                  </label>
                </>
              ) : (
                <div className="wallet-note">
                  <span aria-hidden="true">↗</span>
                  <p>
                    You’ll be asked to approve this payment with{" "}
                    <strong>{method === "apple" ? "Apple Pay" : "Google Pay"}</strong> after you continue.
                  </p>
                </div>
              )}

              <button type="submit" disabled={!canSubmit || submitting} className="cta">
                {submitting
                  ? "Confirming booking..."
                  : isCard
                    ? `Pay ${formatCurrency(total)}`
                    : `Continue with ${method === "apple" ? "Apple Pay" : "Google Pay"}`}
              </button>

              {isCard && !canSubmit && !submitting && (
                <p className="form-hint">Enter a valid card name, number, future expiry date and CVV to continue.</p>
              )}

              <p className="disclaimer">
                By continuing you agree to Raven’s <a href="#">Terms of Service</a> and <a href="#">Privacy Policy</a>.
              </p>
            </form>
          </div>

          <aside className="checkout__summary">
            <div className="summary-card">
              <div className="summary-card__media" aria-hidden="true">
                <div
                  className="summary-card__image"
                  style={{
                    backgroundImage: `linear-gradient(120deg, rgba(184, 156, 78, 0.18), rgba(43, 42, 40, 0.24)), url("${stay.image}")`,
                  }}
                />
              </div>

              <div className="summary-card__content">
                <div className="summary-card__topline">
                  <span className="summary-card__badge">Raven {stay.city}</span>
                  <Link className="summary-card__change" to={`/booking/details?${backToDetails.toString()}`}>
                    Edit details
                  </Link>
                </div>
                <h2 className="summary-card__title">{stay.title}</h2>
                <dl className="summary-card__details">
                  <div className="detail"><dt>Dates</dt><dd>{formatDate(checkIn)} – {formatDate(checkOut)}</dd></div>
                  <div className="detail"><dt>Duration</dt><dd>{pluralize(nights, "night")}</dd></div>
                  <div className="detail"><dt>Guests</dt><dd>{pluralize(guestCount, "guest")}</dd></div>
                </dl>

                <div className="summary-card__pricing">
                  <div className="pricing-row"><span>Room subtotal</span><span>{formatCurrency(roomSubtotal)}</span></div>
                  <div className="pricing-row"><span>Taxes &amp; fees</span><span>{formatCurrency(taxes)}</span></div>
                  <div className="pricing-row total"><span>Total</span><span>{formatCurrency(total)}</span></div>
                </div>

                <div className="summary-card__benefits">
                  <span className="benefit-chip"><span aria-hidden="true">🔒</span> Secure SSL encryption</span>
                  <span className="benefit-chip"><span aria-hidden="true">⚡</span> Confirmation email after payment</span>
                </div>
              </div>
            </div>
          </aside>
        </section>
      </main>

      <Footer />
    </div>
  );
}
