import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";
import logo from "../../assets/logo.svg";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { getAuthErrorMessage } from "../../utils/auth";
import {
  getPasswordScore,
  passwordStrengthLabels,
} from "../../utils/password";
import "../../Styles/Login.css";
import "../../Styles/auth-forms.css";

function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [form, setForm] = useState({
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const passwordScore = getPasswordScore(form.password);

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return undefined;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.session));
      setReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setHasSession(Boolean(session));
        setReady(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setFormError("");
  };

  const validate = () => {
    const nextErrors = {};

    if (form.password.length < 8) {
      nextErrors.password = "Use at least 8 characters.";
    }

    if (!form.confirmPassword) {
      nextErrors.confirmPassword = "Confirm your new password.";
    } else if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      document.getElementById(`reset-${firstInvalidField}`)?.focus();
    }

    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!validate()) return;

    if (!isSupabaseConfigured || !supabase) {
      setFormError(
        "Authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file."
      );
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: form.password,
      });

      if (error) {
        setFormError(getAuthErrorMessage(error));
        return;
      }

      setSuccess(true);
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  let heading = "Set a New Password";
  let intro = "Choose a strong password you haven't used before.";

  if (success) {
    heading = "Password Updated";
    intro = "You're all set. Your new password is ready to use.";
  } else if (ready && !hasSession) {
    heading = "Reset Link Expired";
    intro = "Request a fresh link to continue.";
  }

  return (
    <main className="login-parent">
      <div className="login-logo">
        <Link to="/">
          <img src={logo} alt="Raven Logo" />
        </Link>
      </div>

      <div className="login-child">
        <header className="login-childa">
          <p className="login-eyebrow">ACCOUNT RECOVERY</p>
          <h1>{heading}</h1>
          <p className="login-intro">{intro}</p>
        </header>

        <div className="login-form">
          {!isSupabaseConfigured && (
            <p className="auth-config-note" role="status">
              Supabase is not configured. Add your project URL and anon key to{" "}
              <code>.env</code> to enable password recovery.
            </p>
          )}

          {!ready ? (
            <p className="auth-form__intro" role="status">
              Checking your reset link...
            </p>
          ) : !hasSession ? (
            <div className="auth-success" role="alert">
              <span className="auth-success__icon" aria-hidden="true">
                !
              </span>
              <h2>Link expired</h2>
              <p className="auth-success__text">
                This reset link is invalid or has expired. Request a new link to
                continue.
              </p>
              <Link to="/forgot-password" className="auth-submit">
                Request a new link
              </Link>
            </div>
          ) : success ? (
            <div className="auth-success" role="status">
              <span className="auth-success__icon" aria-hidden="true">
                ✓
              </span>
              <h2>Password updated</h2>
              <p className="auth-success__text">
                Your password has been changed and you are signed in.
              </p>
              <Link to="/home" className="auth-submit">
                Continue to your account
              </Link>
            </div>
          ) : (
            <>
              <h2>Choose a New Password</h2>

              {formError && (
                <div
                  className="auth-form__alert auth-form__alert--error"
                  role="alert"
                >
                  {formError}
                </div>
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                  <label htmlFor="reset-password">New password</label>
                  <div className="auth-field__control">
                    <input
                      id="reset-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Create a new password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={
                        errors.password ? "reset-password-error" : undefined
                      }
                      required
                    />
                    <button
                      type="button"
                      className="auth-field__toggle"
                      onClick={() =>
                        setShowPassword((visible) => !visible)
                      }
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
                  {errors.password && (
                    <p className="auth-field__error" id="reset-password-error">
                      {errors.password}
                    </p>
                  )}
                  {form.password ? (
                    <div
                      className="auth-strength"
                      data-score={passwordScore}
                      aria-live="polite"
                    >
                      <div className="auth-strength__track">
                        <span className="auth-strength__fill" />
                      </div>
                      <div className="auth-strength__meta">
                        <span>Password strength</span>
                        <strong>{passwordStrengthLabels[passwordScore]}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="auth-field__hint">
                      Use at least 8 characters.
                    </p>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="reset-confirmPassword">
                    Confirm new password
                  </label>
                  <div className="auth-field__control">
                    <input
                      id="reset-confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={form.confirmPassword}
                      onChange={handleChange}
                      placeholder="Repeat your new password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      aria-describedby={
                        errors.confirmPassword
                          ? "reset-confirmPassword-error"
                          : undefined
                      }
                      required
                    />
                    <button
                      type="button"
                      className="auth-field__toggle"
                      onClick={() =>
                        setShowConfirmPassword((visible) => !visible)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide password"
                          : "Show password"
                      }
                      aria-pressed={showConfirmPassword}
                    >
                      {showConfirmPassword ? (
                        <FiEyeOff aria-hidden="true" />
                      ) : (
                        <FiEye aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p
                      className="auth-field__error"
                      id="reset-confirmPassword-error"
                    >
                      {errors.confirmPassword}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="auth-submit"
                  disabled={loading}
                >
                  {loading ? "Updating..." : "Update Password"}
                </button>
              </form>

              <p>
                <Link to="/login">Back to sign in</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default ResetPassword;
