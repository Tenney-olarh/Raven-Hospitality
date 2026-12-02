import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";
import logo from "../../assets/logo.svg";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { getAppUrl } from "../../lib/site-url";
import { getAuthErrorMessage, isValidEmail } from "../../utils/auth";
import {
  getPasswordScore,
  passwordStrengthLabels,
} from "../../utils/password";
import "../../Styles/Signup.css";
import "../../Styles/auth-forms.css";

function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const from = location.state?.from;
  const redirectTo =
    from && !["/login", "/signup"].includes(from.pathname)
      ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
      : "/home";
  const [form, setForm] = useState({
    name: "",
    email: searchParams.get("email") || "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successEmail, setSuccessEmail] = useState("");
  const [resendStatus, setResendStatus] = useState("");
  const [resendLoading, setResendLoading] = useState(false);

  const passwordScore = getPasswordScore(form.password);

  useEffect(() => {
    if (!supabase) return undefined;

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) {
        navigate(redirectTo, { replace: true });
      }
    });

    return () => {
      active = false;
    };
  }, [navigate, redirectTo]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setFormError("");
  };

  const validate = () => {
    const nextErrors = {};

    if (form.name.trim().length < 2) {
      nextErrors.name = "Enter your full name.";
    }

    if (!form.email.trim()) {
      nextErrors.email = "Enter your email address.";
    } else if (!isValidEmail(form.email)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (form.password.length < 8) {
      nextErrors.password = "Use at least 8 characters.";
    }

    if (!form.confirmPassword) {
      nextErrors.confirmPassword = "Confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      document.getElementById(`signup-${firstInvalidField}`)?.focus();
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
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          data: { full_name: form.name.trim() },
          emailRedirectTo: getAppUrl("/login"),
        },
      });

      if (error) {
        setFormError(getAuthErrorMessage(error));
        return;
      }

      if (data.session) {
        await supabase.rpc("link_my_bookings").catch(() => {});
        navigate(redirectTo, { replace: true });
        return;
      }

      setSuccessEmail(form.email.trim());
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!supabase || !successEmail) return;

    setResendLoading(true);
    setResendStatus("");

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: successEmail,
        options: { emailRedirectTo: getAppUrl("/login") },
      });

      setResendStatus(
        error
          ? getAuthErrorMessage(error)
          : "Confirmation email sent again. Check your inbox."
      );
    } catch (error) {
      setResendStatus(getAuthErrorMessage(error));
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="signup-parent">
      <div className="signup-logo">
        <Link to="/">
          <img src={logo} alt="Raven Logo" />
        </Link>
      </div>

      <div className="signup-child">
        <div className="signup-text">
          <h6>JOIN THE EXPERIENCE</h6>
          <h1>Create Your Account</h1>
          <p>Start your journey with seamless hospitality</p>
        </div>

        <div className="signup-form">
          <h2>Sign Up</h2>

          {successEmail ? (
            <div className="auth-success" role="status">
              <span className="auth-success__icon" aria-hidden="true">
                ✓
              </span>
              <h2>Check your inbox</h2>
              <p className="auth-success__text">
                We sent a confirmation link to <strong>{successEmail}</strong>.
                Click the link to activate your account, then sign in.
              </p>
              <Link to="/login" className="auth-submit">
                Back to sign in
              </Link>
              <p className="auth-success__resend">
                Didn't get the email?{" "}
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoading}
                >
                  {resendLoading ? "Sending..." : "Resend it"}
                </button>
              </p>
              {resendStatus && (
                <p className="auth-field__hint" role="status">
                  {resendStatus}
                </p>
              )}
            </div>
          ) : (
            <>
              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {!isSupabaseConfigured && (
                  <p className="auth-config-note" role="status">
                    Supabase is not configured. Add your project URL and anon
                    key to <code>.env</code> to enable sign up.
                  </p>
                )}

                {formError && (
                  <div
                    className="auth-form__alert auth-form__alert--error"
                    role="alert"
                  >
                    {formError}
                  </div>
                )}

                <div className="auth-field">
                  <label htmlFor="signup-name">Full name</label>
                  <div className="auth-field__control">
                    <input
                      id="signup-name"
                      name="name"
                      type="text"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="Your full name"
                      autoComplete="name"
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={
                        errors.name ? "signup-name-error" : undefined
                      }
                      required
                    />
                  </div>
                  {errors.name && (
                    <p className="auth-field__error" id="signup-name-error">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="signup-email">Email</label>
                  <div className="auth-field__control">
                    <input
                      id="signup-email"
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck="false"
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={
                        errors.email ? "signup-email-error" : undefined
                      }
                      required
                    />
                  </div>
                  {errors.email && (
                    <p className="auth-field__error" id="signup-email-error">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="signup-password">Password</label>
                  <div className="auth-field__control">
                    <input
                      id="signup-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Create a password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={
                        errors.password ? "signup-password-error" : undefined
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
                    <p className="auth-field__error" id="signup-password-error">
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
                  <label htmlFor="signup-confirmPassword">
                    Confirm password
                  </label>
                  <div className="auth-field__control">
                    <input
                      id="signup-confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={form.confirmPassword}
                      onChange={handleChange}
                      placeholder="Repeat your password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      aria-describedby={
                        errors.confirmPassword
                          ? "signup-confirmPassword-error"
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
                      id="signup-confirmPassword-error"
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
                  {loading ? "Creating Account..." : "Create Account"}
                </button>
              </form>

              <p>
                Already have an account? <Link to="/login">Sign In</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Signup;
