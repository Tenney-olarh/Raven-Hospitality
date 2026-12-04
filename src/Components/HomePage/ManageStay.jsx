import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiCalendar,
  FiEye,
  FiEyeOff,
  FiLock,
  FiLogOut,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { getAuthErrorMessage } from "../../utils/auth";
import {
  CANCELLATION_PENALTY_PER_NIGHT,
  formatPoints,
} from "../../lib/rewards";
import {
  addDays,
  formatCurrency,
  formatDate,
  parseDate,
  todayISO,
} from "../../utils/booking";
import "../../Styles/home/concierge.css";
import "../../Styles/home/manage-stay.css";

const DAY_MS = 24 * 60 * 60 * 1000;

function nightsBetweenDates(start, end) {
  const from = parseDate(start);
  const to = parseDate(end);
  if (!from || !to || to <= from) return 0;
  return Math.max(0, Math.round((to - from) / DAY_MS));
}

function Header({ onBack, eyebrow, title, subtitle }) {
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
      <h2 id="manage-stay-title">{title}</h2>
      {subtitle && <p className="concierge-view__subtitle">{subtitle}</p>}
    </header>
  );
}

export default function ManageStay({
  open,
  onClose,
  booking,
  email,
  onExtend,
  onDepartEarly,
  onCancel,
}) {
  const [view, setView] = useState("menu");
  const [newCheckOut, setNewCheckOut] = useState(
    booking ? addDays(booking.check_out, 1) : ""
  );
  const [departureDate, setDepartureDate] = useState("");
  const [refundAccount, setRefundAccount] = useState({
    name: booking?.guest_name || "",
    bank: "",
    number: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [cancelAgreed, setCancelAgreed] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const dialogRef = useRef(null);
  const passwordRef = useRef(null);

  const earliestDeparture = booking
    ? todayISO() > booking.check_in
      ? todayISO()
      : booking.check_in
    : "";
  const latestDeparture = booking ? addDays(booking.check_out, -1) : "";
  const departureAvailable = Boolean(
    booking && earliestDeparture && earliestDeparture <= latestDeparture
  );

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

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [view]);

  useEffect(() => {
    if (view !== "password") return undefined;

    const timer = window.setTimeout(() => passwordRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [view]);

  if (!open) return null;

  const pricePerNight = Number(booking?.price_per_night) || 0;

  const remainingNights =
    booking && departureDate
      ? nightsBetweenDates(departureDate, booking.check_out)
      : 0;
  const unusedRoom = pricePerNight * remainingNights;
  const unusedTaxes = Math.round(unusedRoom * 0.12);
  const unusedTotal = unusedRoom + unusedTaxes;
  const refund = Math.round(unusedTotal * 0.55);

  const cancelNights = booking
    ? Math.max(
        1,
        Number(booking.nights) ||
          nightsBetweenDates(booking.check_in, booking.check_out)
      )
    : 0;
  const cancelPenalty = cancelNights * CANCELLATION_PENALTY_PER_NIGHT;
  const cancelAvailable = Boolean(booking && booking.check_out >= todayISO());

  const extraNights =
    booking && newCheckOut
      ? nightsBetweenDates(booking.check_out, newCheckOut)
      : 0;
  const extraRoom = pricePerNight * extraNights;
  const extraTaxes = Math.round(extraRoom * 0.12);
  const extraTotal = extraRoom + extraTaxes;

  const accountNumber = refundAccount.number.replace(/\D/g, "");
  const last4 = accountNumber.slice(-4);

  const resetError = () => setError("");

  const handleExtend = async (event) => {
    event.preventDefault();
    if (loading) return;

    if (!booking || extraNights < 1) {
      setError("Choose a checkout date after your current checkout.");
      return;
    }

    setLoading(true);
    setError("");

    const updates = {
      check_out: newCheckOut,
      nights: Number(booking.nights || 0) + extraNights,
      subtotal: Number(booking.subtotal || 0) + extraRoom,
      taxes: Number(booking.taxes || 0) + extraTaxes,
      total: Number(booking.total || 0) + extraTotal,
    };

    try {
      await onExtend?.({
        booking,
        updates,
        newCheckOut,
        extraNights,
        extraTotal,
      });
      setResult({ type: "extend", newCheckOut, extraNights, extraTotal });
      setView("success");
    } catch (err) {
      setError(
        err?.message || "We couldn't extend your stay. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDepartureContinue = (event) => {
    event.preventDefault();

    if (!departureAvailable) {
      setError("Early departure is no longer available for this booking.");
      return;
    }
    if (remainingNights < 1) {
      setError("Choose a departure date before your scheduled checkout.");
      return;
    }
    if (!refundAccount.name.trim() || !refundAccount.bank.trim()) {
      setError("Enter the refund account holder name and bank.");
      return;
    }
    if (accountNumber.length < 6) {
      setError("Enter a valid refund account number.");
      return;
    }
    if (!agreed) {
      setError("Please confirm that you understand the 55% refund policy.");
      return;
    }

    setError("");
    setView("confirm");
  };

  const handleConfirmDeparture = async (event) => {
    event.preventDefault();
    if (loading) return;

    if (!password) {
      setError("Enter your account password.");
      passwordRef.current?.focus();
      return;
    }

    if (!isSupabaseConfigured || !supabase || !email) {
      setError("We couldn't verify your account. Please sign in again.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError(getAuthErrorMessage(authError));
        return;
      }

      const updates = {
        check_out: departureDate,
        nights: Math.max(
          1,
          nightsBetweenDates(booking.check_in, departureDate)
        ),
        early_departure: true,
        refund_amount: refund,
        refund_status: "pending",
        refund_account_name: refundAccount.name.trim(),
        refund_bank: refundAccount.bank.trim(),
        refund_account_number: accountNumber,
      };

      const account = {
        name: refundAccount.name.trim(),
        bank: refundAccount.bank.trim(),
        number: accountNumber,
      };

      await onDepartEarly?.({
        booking,
        updates,
        refund,
        newCheckOut: departureDate,
        account,
      });

      setPassword("");
      setResult({
        type: "departure",
        refund,
        newCheckOut: departureDate,
        account,
      });
      setView("success");
    } catch (err) {
      setError(
        err?.message ||
          "We couldn't process your early departure. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async () => {
    if (loading) return;

    if (!cancelAgreed) {
      setError("Please confirm that you want to cancel this booking.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const updates = { payment_status: "cancelled" };
      const reward = await onCancel?.({
        booking,
        updates,
        nights: cancelNights,
      });

      setResult({
        type: "cancel",
        nights: cancelNights,
        points: reward?.points ?? 0,
        deducted: Math.abs(Math.min(0, reward?.delta ?? 0)),
      });
      setView("success");
    } catch (err) {
      setError(
        err?.message || "We couldn't cancel this booking. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="concierge manage-stay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="concierge__dialog manage-stay__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-stay-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="concierge__close"
          onClick={onClose}
          aria-label="Close manage stay"
        >
          <FiX aria-hidden="true" />
        </button>

        {!booking && !result && (
          <>
            <Header
              eyebrow="Your stay"
              title="Manage my stay"
              subtitle="You don't have a confirmed booking yet."
            />
            <button type="button" className="concierge-primary" onClick={onClose}>
              Close
            </button>
          </>
        )}

        {booking && view === "menu" && (
          <>
            <Header
              eyebrow="Your stay"
              title="Manage my stay"
              subtitle={`${booking.stay_title} · Raven ${booking.stay_city} · ${formatDate(
                booking.check_in
              )} – ${formatDate(booking.check_out)}`}
            />

            <div className="concierge-options">
              <button
                type="button"
                className="concierge-option"
                onClick={() => {
                  resetError();
                  setView("extend");
                }}
              >
                <span className="concierge-option__icon">
                  <FiCalendar aria-hidden="true" />
                </span>
                <span className="concierge-option__text">
                  <strong>Extend room stay</strong>
                  <small>
                    Add more nights and check out after{" "}
                    {formatDate(booking.check_out)}.
                  </small>
                </span>
              </button>

              <button
                type="button"
                className="concierge-option"
                onClick={() => {
                  resetError();
                  setView("departure");
                }}
              >
                <span className="concierge-option__icon">
                  <FiLogOut aria-hidden="true" />
                </span>
                <span className="concierge-option__text">
                  <strong>Early departure</strong>
                  <small>
                    Check out before {formatDate(booking.check_out)}. 55% of the
                    unused stay is refunded.
                  </small>
                </span>
              </button>

              <button
                type="button"
                className="concierge-option"
                onClick={() => {
                  resetError();
                  setCancelAgreed(false);
                  setView("cancel");
                }}
              >
                <span className="concierge-option__icon">
                  <FiXCircle aria-hidden="true" />
                </span>
                <span className="concierge-option__text">
                  <strong>Cancel booking</strong>
                  <small>
                    Cancel this stay. {formatPoints(cancelPenalty)} points will
                    be deducted ({cancelNights} ×{" "}
                    {formatPoints(CANCELLATION_PENALTY_PER_NIGHT)} per night).
                  </small>
                </span>
              </button>
            </div>

            <p className="concierge-note">
              Changes apply to booking {booking.confirmation_code}.
            </p>
          </>
        )}

        {booking && view === "extend" && (
          <>
            <Header
              onBack={() => {
                resetError();
                setView("menu");
              }}
              eyebrow="Extend your stay"
              title="Add more nights"
              subtitle={`Your current checkout is ${formatDate(
                booking.check_out
              )}.`}
            />

            <form className="concierge-form" onSubmit={handleExtend}>
              <label>
                <span>New checkout date</span>
                <input
                  type="date"
                  required
                  min={addDays(booking.check_out, 1)}
                  value={newCheckOut}
                  onChange={(event) => setNewCheckOut(event.target.value)}
                />
              </label>

              <div className="manage-stay__summary">
                <div className="manage-stay__row">
                  <span>Extra nights</span>
                  <strong>
                    {extraNights} night{extraNights === 1 ? "" : "s"}
                  </strong>
                </div>
                <div className="manage-stay__row">
                  <span>
                    Room ({formatCurrency(pricePerNight)} × {extraNights})
                  </span>
                  <strong>{formatCurrency(extraRoom)}</strong>
                </div>
                <div className="manage-stay__row">
                  <span>Taxes &amp; fees</span>
                  <strong>{formatCurrency(extraTaxes)}</strong>
                </div>
                <div className="manage-stay__row manage-stay__row--total">
                  <span>Extra charge</span>
                  <strong>{formatCurrency(extraTotal)}</strong>
                </div>
              </div>

              {error && (
                <div className="manage-stay__error" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="concierge-primary"
                disabled={loading || extraNights < 1}
              >
                {loading ? "Extending..." : "Confirm extension"}
              </button>

              <button
                type="button"
                className="manage-stay__text-button"
                onClick={() => {
                  resetError();
                  setView("menu");
                }}
              >
                Cancel
              </button>
            </form>
          </>
        )}

        {booking && view === "departure" && (
          <>
            <Header
              onBack={() => {
                resetError();
                setView("menu");
              }}
              eyebrow="Early departure"
              title="Check out early"
              subtitle={`Your scheduled checkout is ${formatDate(
                booking.check_out
              )}.`}
            />

            {!departureAvailable ? (
              <>
                <div className="manage-stay__warning">
                  <FiAlertTriangle aria-hidden="true" />
                  <span>
                    Early departure is no longer available for this booking.
                  </span>
                </div>
                <button
                  type="button"
                  className="concierge-primary"
                  onClick={() => setView("menu")}
                >
                  Back
                </button>
              </>
            ) : (
              <form
                className="concierge-form"
                onSubmit={handleDepartureContinue}
              >
                <label>
                  <span>New departure date</span>
                  <input
                    type="date"
                    required
                    min={earliestDeparture}
                    max={latestDeparture}
                    value={departureDate}
                    onChange={(event) => setDepartureDate(event.target.value)}
                  />
                </label>

                <div className="manage-stay__summary">
                  <div className="manage-stay__row">
                    <span>Unused nights</span>
                    <strong>{remainingNights}</strong>
                  </div>
                  <div className="manage-stay__row">
                    <span>Unused stay value</span>
                    <strong>{formatCurrency(unusedTotal)}</strong>
                  </div>
                  <div className="manage-stay__row manage-stay__row--total">
                    <span>Your refund (55%)</span>
                    <strong>{formatCurrency(refund)}</strong>
                  </div>
                </div>

                <div className="manage-stay__warning">
                  <FiAlertTriangle aria-hidden="true" />
                  <span>
                    Only 55% of the unused stay is refunded. The remaining 45%
                    is retained as an early departure fee.
                  </span>
                </div>

                <p className="manage-stay__section-title">Refund account</p>

                <label>
                  <span>Account holder</span>
                  <input
                    type="text"
                    required
                    value={refundAccount.name}
                    onChange={(event) =>
                      setRefundAccount((previous) => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Name on the account"
                  />
                </label>

                <label>
                  <span>Bank name</span>
                  <input
                    type="text"
                    required
                    value={refundAccount.bank}
                    onChange={(event) =>
                      setRefundAccount((previous) => ({
                        ...previous,
                        bank: event.target.value,
                      }))
                    }
                    placeholder="e.g. GTBank"
                  />
                </label>

                <label>
                  <span>Account number</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={refundAccount.number}
                    onChange={(event) =>
                      setRefundAccount((previous) => ({
                        ...previous,
                        number: event.target.value.replace(/\D/g, ""),
                      }))
                    }
                    placeholder="0123456789"
                  />
                </label>

                <label className="manage-stay__check">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(event) => setAgreed(event.target.checked)}
                  />
                  <span>
                    I confirm I really want to depart early and understand that
                    only 55% of the unused stay will be refunded.
                  </span>
                </label>

                {error && (
                  <div className="manage-stay__error" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="concierge-primary">
                  Review departure
                </button>

                <button
                  type="button"
                  className="manage-stay__text-button"
                  onClick={() => {
                    resetError();
                    setView("menu");
                  }}
                >
                  Keep my stay
                </button>
              </form>
            )}
          </>
        )}

        {booking && view === "cancel" && (
          <>
            <Header
              onBack={() => {
                resetError();
                setView("menu");
              }}
              eyebrow="Cancel booking"
              title="Cancel this stay?"
              subtitle={`${booking.stay_title} · ${formatDate(
                booking.check_in
              )} – ${formatDate(booking.check_out)}`}
            />

            {!cancelAvailable ? (
              <>
                <div className="manage-stay__warning">
                  <FiAlertTriangle aria-hidden="true" />
                  <span>
                    This booking can no longer be cancelled because the stay has
                    ended.
                  </span>
                </div>
                <button
                  type="button"
                  className="concierge-primary"
                  onClick={() => setView("menu")}
                >
                  Back
                </button>
              </>
            ) : (
              <>
                <div className="manage-stay__summary">
                  <div className="manage-stay__row">
                    <span>Nights booked</span>
                    <strong>{cancelNights}</strong>
                  </div>
                  <div className="manage-stay__row">
                    <span>Penalty rate</span>
                    <strong>
                      −{formatPoints(CANCELLATION_PENALTY_PER_NIGHT)} / night
                    </strong>
                  </div>
                  <div className="manage-stay__row manage-stay__row--total">
                    <span>Points deducted</span>
                    <strong>−{formatPoints(cancelPenalty)}</strong>
                  </div>
                </div>

                <div className="manage-stay__warning">
                  <FiAlertTriangle aria-hidden="true" />
                  <span>
                    Cancelling removes {formatPoints(cancelPenalty)} points from
                    your rewards balance and may lower your tier.
                  </span>
                </div>

                <label className="manage-stay__check">
                  <input
                    type="checkbox"
                    checked={cancelAgreed}
                    onChange={(event) => {
                      setCancelAgreed(event.target.checked);
                      setError("");
                    }}
                  />
                  <span>
                    I understand this booking will be cancelled and{" "}
                    {formatPoints(cancelPenalty)} points will be deducted.
                  </span>
                </label>

                {error && (
                  <div className="manage-stay__error" role="alert">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  className="concierge-primary manage-stay__danger"
                  onClick={handleCancelBooking}
                  disabled={loading || !cancelAgreed}
                >
                  {loading ? "Cancelling..." : "Cancel my booking"}
                </button>

                <button
                  type="button"
                  className="manage-stay__text-button"
                  onClick={() => {
                    resetError();
                    setView("menu");
                  }}
                >
                  Keep my stay
                </button>
              </>
            )}
          </>
        )}

        {booking && view === "confirm" && (
          <>
            <Header
              onBack={() => {
                resetError();
                setView("departure");
              }}
              eyebrow="Please confirm"
              title="Depart early?"
              subtitle="Once confirmed, this change cannot be undone."
            />

            <div className="manage-stay__summary">
              <div className="manage-stay__row">
                <span>New departure</span>
                <strong>{formatDate(departureDate)}</strong>
              </div>
              <div className="manage-stay__row">
                <span>Unused nights</span>
                <strong>{remainingNights}</strong>
              </div>
              <div className="manage-stay__row">
                <span>Refund (55%)</span>
                <strong>{formatCurrency(refund)}</strong>
              </div>
              <div className="manage-stay__row">
                <span>Refund to</span>
                <strong>
                  {refundAccount.bank} •••• {last4}
                </strong>
              </div>
            </div>

            <div className="manage-stay__warning">
              <FiAlertTriangle aria-hidden="true" />
              <span>
                Are you sure you really want to depart early?{" "}
                {formatCurrency(unusedTotal - refund)} (45% of the unused stay)
                will be retained as an early departure fee.
              </span>
            </div>

            <button
              type="button"
              className="concierge-primary"
              onClick={() => {
                resetError();
                setView("password");
              }}
            >
              Yes, I want to depart early
            </button>

            <button
              type="button"
              className="manage-stay__text-button"
              onClick={() => {
                resetError();
                setView("menu");
              }}
            >
              No, keep my stay
            </button>
          </>
        )}

        {booking && view === "password" && (
          <>
            <Header
              onBack={() => {
                resetError();
                setView("confirm");
              }}
              eyebrow="Security check"
              title="Confirm early departure"
              subtitle="Enter your account password to authorise this request."
            />

            <form className="concierge-form" onSubmit={handleConfirmDeparture}>
              <div className="manage-stay__summary">
                <div className="manage-stay__row">
                  <span>New departure</span>
                  <strong>{formatDate(departureDate)}</strong>
                </div>
                <div className="manage-stay__row">
                  <span>Refund (55%)</span>
                  <strong>{formatCurrency(refund)}</strong>
                </div>
                <div className="manage-stay__row">
                  <span>Refund to</span>
                  <strong>
                    {refundAccount.bank} •••• {last4}
                  </strong>
                </div>
              </div>

              <div className="manage-stay__warning manage-stay__warning--lock">
                <FiLock aria-hidden="true" />
                <span>
                  Your password is required before an early departure can be
                  processed.
                </span>
              </div>

              {error && (
                <div className="manage-stay__error" role="alert">
                  {error}
                </div>
              )}

              <label>
                <span>Account password</span>
                <div className="manage-stay__password">
                  <input
                    ref={passwordRef}
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError("");
                    }}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <FiEyeOff aria-hidden="true" />
                    ) : (
                      <FiEye aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                className="concierge-primary"
                disabled={loading}
              >
                {loading ? "Confirming..." : "Confirm early departure"}
              </button>

              <button
                type="button"
                className="manage-stay__text-button"
                onClick={() => {
                  resetError();
                  setView("confirm");
                }}
              >
                Back
              </button>
            </form>
          </>
        )}

        {view === "success" && result && (
          <>
            <Header
              eyebrow="Confirmed"
              title={
                result.type === "extend"
                  ? "Stay extended"
                  : result.type === "departure"
                  ? "Early departure confirmed"
                  : "Booking cancelled"
              }
              subtitle={
                result.type === "extend"
                  ? "Your new checkout date has been saved."
                  : result.type === "departure"
                  ? "Your refund request has been recorded."
                  : "Your stay has been cancelled."
              }
            />

            <div className="manage-stay__summary">
              {result.type === "extend" ? (
                <>
                  <div className="manage-stay__row">
                    <span>New checkout</span>
                    <strong>{formatDate(result.newCheckOut)}</strong>
                  </div>
                  <div className="manage-stay__row">
                    <span>Extra nights</span>
                    <strong>{result.extraNights}</strong>
                  </div>
                  <div className="manage-stay__row manage-stay__row--total">
                    <span>Extra charge</span>
                    <strong>{formatCurrency(result.extraTotal)}</strong>
                  </div>
                </>
              ) : result.type === "departure" ? (
                <>
                  <div className="manage-stay__row">
                    <span>New departure</span>
                    <strong>{formatDate(result.newCheckOut)}</strong>
                  </div>
                  <div className="manage-stay__row">
                    <span>Refund (55%)</span>
                    <strong>{formatCurrency(result.refund)}</strong>
                  </div>
                  <div className="manage-stay__row">
                    <span>Refund to</span>
                    <strong>
                      {result.account.bank} ••••{" "}
                      {result.account.number.slice(-4)}
                    </strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="manage-stay__row">
                    <span>Nights cancelled</span>
                    <strong>{result.nights}</strong>
                  </div>
                  <div className="manage-stay__row">
                    <span>Points deducted</span>
                    <strong>−{formatPoints(result.deducted)}</strong>
                  </div>
                  <div className="manage-stay__row manage-stay__row--total">
                    <span>Rewards balance</span>
                    <strong>{formatPoints(result.points)}</strong>
                  </div>
                </>
              )}
            </div>

            <p className="manage-stay__note">
              {result.type === "extend"
                ? "The extra charge will be applied to your stay."
                : result.type === "departure"
                ? "Your refund is being processed and should arrive within 5–7 business days."
                : "The points deduction is already reflected in your rewards balance."}
            </p>

            <button type="button" className="concierge-primary" onClick={onClose}>
              Done
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
