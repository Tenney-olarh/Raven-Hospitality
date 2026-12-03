import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiEye, FiEyeOff, FiLock, FiX } from "react-icons/fi";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { getAuthErrorMessage } from "../../utils/auth";
import { formatDate } from "../../utils/booking";
import { formatDigitalKey } from "../../utils/digital-key";
import "../../Styles/home/secure-reveal.css";

// Wraps any secret value and disables copying, cutting, dragging and the
// context menu. Combined with the CSS in secure-reveal.css this keeps the
// code from being selected/copied out of the dashboard.
export function NonCopyable({ children, className = "" }) {
  const block = (event) => event.preventDefault();

  return (
    <div
      className={`secure-reveal__secret ${className}`.trim()}
      onCopy={block}
      onCut={block}
      onContextMenu={block}
      onDragStart={block}
      role="group"
      aria-label="Protected code — copying is disabled"
    >
      {children}
    </div>
  );
}

export function DigitalKeyCard({ keyData }) {
  if (!keyData) {
    return (
      <p className="secure-reveal__unavailable">
        Your digital key will appear here once your stay is confirmed.
      </p>
    );
  }

  return (
    <div className="digital-key">
      <div className="digital-key__head">
        <span className="digital-key__hotel">{keyData.hotelName}</span>
        <span className="digital-key__room-type">{keyData.roomType}</span>
      </div>

      <div className="digital-key__row">
        <div className="digital-key__cell">
          <span className="digital-key__label">Room</span>
          <strong className="digital-key__room">{keyData.roomNumber}</strong>
        </div>

        <div className="digital-key__cell digital-key__cell--code">
          <span className="digital-key__label">Door code</span>
          <strong className="digital-key__code">
            {formatDigitalKey(keyData.code)}
          </strong>
        </div>
      </div>

      <div className="digital-key__validity">
        <span>Valid</span>
        <strong>
          {formatDate(keyData.checkIn)} – {formatDate(keyData.checkOut)}
        </strong>
      </div>

      <p className="digital-key__note">
        Hold your phone near the door reader and enter this code to unlock your
        room.
      </p>
    </div>
  );
}

export default function SecureReveal({
  open,
  onClose,
  email,
  title,
  description,
  icon,
  unavailableMessage,
  children,
}) {
  const Icon = icon ?? FiLock;
  const [step, setStep] = useState("verify");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  // Reset to the password step every time the modal opens.
  useEffect(() => {
    if (!open) return undefined;

    setStep("verify");
    setPassword("");
    setShowPassword(false);
    setError("");
    setLoading(false);

    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Close on Escape and lock background scrolling while the modal is open.
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const unavailable = Boolean(unavailableMessage);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    if (!password) {
      setError("Enter your account password.");
      inputRef.current?.focus();
      return;
    }

    if (!isSupabaseConfigured || !supabase || !email) {
      setError("We couldn't verify your account. Please sign in again.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Re-authenticate against Supabase. This genuinely verifies the
      // password server-side before anything is revealed.
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError(getAuthErrorMessage(authError));
        return;
      }

      setPassword("");
      setStep("reveal");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="secure-reveal"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="secure-reveal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="secure-reveal-title"
        aria-describedby="secure-reveal-description"
      >
        <button
          type="button"
          className="secure-reveal__close"
          onClick={onClose}
          aria-label="Close"
        >
          <FiX aria-hidden="true" />
        </button>

        <header className="secure-reveal__header">
          <span className="secure-reveal__icon" aria-hidden="true">
            <Icon />
          </span>
          <p className="secure-reveal__eyebrow">
            {!unavailable && step === "reveal" ? "Unlocked" : "Protected access"}
          </p>
          <h2 id="secure-reveal-title">{title}</h2>
          <p id="secure-reveal-description">
            {!unavailable && step === "reveal"
              ? "Your details are revealed below. Close this window to hide them again."
              : description}
          </p>
        </header>

        {unavailable ? (
          <div className="secure-reveal__body">
            <p className="secure-reveal__unavailable">{unavailableMessage}</p>
            <button
              type="button"
              className="secure-reveal__primary"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        ) : step === "verify" ? (
          <form className="secure-reveal__body" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="secure-reveal__alert" role="alert">
                {error}
              </div>
            )}

            <label className="secure-reveal__field" htmlFor="reveal-password">
              <span>Account password</span>
              <div className="secure-reveal__control">
                <input
                  ref={inputRef}
                  id="reveal-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(error)}
                  required
                />
                <button
                  type="button"
                  className="secure-reveal__toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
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
              className="secure-reveal__primary"
              disabled={loading}
            >
              {loading ? "Verifying..." : "Unlock"}
            </button>

            <p className="secure-reveal__fineprint">
              <FiLock aria-hidden="true" /> Only your Raven account password can
              unlock this.
            </p>
          </form>
        ) : (
          <div className="secure-reveal__body">
            <NonCopyable className="secure-reveal__result">{children}</NonCopyable>

            <p className="secure-reveal__fineprint secure-reveal__fineprint--center">
              <FiLock aria-hidden="true" /> Copying is disabled for your security.
            </p>

            <button
              type="button"
              className="secure-reveal__primary"
              onClick={onClose}
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
