import { Link, useLocation } from "react-router-dom";
import Navbar from "../Components/Landing/Navbar";
import Footer from "../Components/Footer/Footer";
import { useAuth } from "../context/auth-context";
import { formatCurrency, formatDate, pluralize } from "../utils/booking";
import { formatPoints } from "../lib/rewards";
import "../Styles/booking-confirmation.css";

function BookingConfirmation() {
  const location = useLocation();
  const { user } = useAuth();
  const booking = location.state?.booking;
  const emailResult = location.state?.email;
  const rewards = location.state?.rewards;
  const isDemo = Boolean(location.state?.demo || booking?.demo);

  if (!booking) {
    return (
      <div className="booking-confirmation-page">
        <Navbar />
        <main className="booking-confirmation">
          <div className="booking-confirmation__card booking-confirmation__card--empty">
            <h1>Booking confirmation</h1>
            <p>We couldn't find booking details for this page. If you just completed a payment, check your email for the confirmation.</p>
            <Link to="/stays" className="booking-confirmation__primary">Browse stays</Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const registerUrl = `/signup?email=${encodeURIComponent(booking.guest_email)}&booking=${encodeURIComponent(booking.confirmation_code)}`;
  const isSameUser = user?.email?.toLowerCase() === String(booking.guest_email).toLowerCase();

  return (
    <div className="booking-confirmation-page">
      <Navbar />
      <main className="booking-confirmation">
        <div className="booking-confirmation__card">
          <div className="booking-confirmation__hero">
            <p className="booking-confirmation__eyebrow">Payment successful</p>
            <h1>Your booking is confirmed</h1>
            <p className="booking-confirmation__lede">
              Confirmation code <strong>{booking.confirmation_code}</strong>
            </p>
            {rewards && (
              <p className="booking-confirmation__rewards">
                You earned <strong>{formatPoints(rewards.delta)} points</strong>{" "}
                — {formatPoints(rewards.points)} total.
                {rewards.tierUp
                  ? ` Welcome to ${rewards.tier.label} tier.`
                  : ""}
              </p>
            )}
            {isDemo ? (
              <p className="booking-confirmation__email-status booking-confirmation__email-status--warn">
                Demo booking saved in this browser. Deploy the{" "}
                <strong>create-booking</strong> Edge Function to store bookings in
                Supabase.
              </p>
            ) : emailResult?.sent ? (
              <p className="booking-confirmation__email-status">A confirmation email was sent to <strong>{booking.guest_email}</strong>.</p>
            ) : (
              <p className="booking-confirmation__email-status booking-confirmation__email-status--warn">
                Your booking was saved, but the confirmation email could not be sent right now. Please save your confirmation code.
              </p>
            )}
          </div>

          <div className="booking-confirmation__content">
            <div className="booking-confirmation__stay">
              <img src={booking.stay_image} alt="" className="booking-confirmation__image" />
              <div>
                <p className="booking-confirmation__location">{booking.stay_city}, {booking.stay_country}</p>
                <h2>{booking.stay_title}</h2>
                <dl className="booking-confirmation__details">
                  <div><dt>Guest</dt><dd>{booking.guest_name}</dd></div>
                  <div><dt>Email</dt><dd>{booking.guest_email}</dd></div>
                  <div><dt>Phone</dt><dd>{booking.guest_phone}</dd></div>
                  <div><dt>Check-in</dt><dd>{formatDate(booking.check_in)}</dd></div>
                  <div><dt>Check-out</dt><dd>{formatDate(booking.check_out)}</dd></div>
                  <div><dt>Stay</dt><dd>{pluralize(booking.nights, "night")}, {pluralize(booking.guests, "guest")}</dd></div>
                  <div><dt>Total paid</dt><dd>{formatCurrency(booking.total)}</dd></div>
                </dl>
              </div>
            </div>

            <div className="booking-confirmation__next">
              {isSameUser ? (
                <>
                  <h3>This booking is linked to your account</h3>
                  <p>You can view and manage it from your dashboard.</p>
                  <Link to="/home" className="booking-confirmation__primary">Go to My Stays</Link>
                </>
              ) : (
                <>
                  <h3>Create an account to manage this stay</h3>
                  <p>
                    Register with <strong>{booking.guest_email}</strong> and we'll link this booking to your account so you can track your room details from your dashboard.
                  </p>
                  <div className="booking-confirmation__actions">
                    <Link to={registerUrl} className="booking-confirmation__primary">Create account</Link>
                    <Link to={`/login?email=${encodeURIComponent(booking.guest_email)}`} className="booking-confirmation__secondary">I already have an account</Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default BookingConfirmation;
