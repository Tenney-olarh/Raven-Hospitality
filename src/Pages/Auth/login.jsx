import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";
import logo from "../../assets/logo.svg";
import {
  isSupabaseConfigured,
  setRememberSession,
  supabase,
} from "../../lib/supabase";
import { getAuthErrorMessage, isValidEmail } from "../../utils/auth";
import "../../Styles/Login.css";
import "../../Styles/auth-forms.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const from = location.state?.from;
  const redirectTo =
    from && !["/login", "/signup"].includes(from.pathname)
      ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
      : "/home";
  const [form, setForm] = useState({
    email: searchParams.get("email") || "",
    password: "",
    remember: true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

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
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setFormError("");
  };

  const validate = () => {
    const nextErrors = {};

    if (!form.email.trim()) {
      nextErrors.email = "Enter your email address.";
    } else if (!isValidEmail(form.email)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!form.password) {
      nextErrors.password = "Enter your password.";
    }

    setErrors(nextErrors);

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      document.getElementById(`login-${firstInvalidField}`)?.focus();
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
    setRememberSession(form.remember);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      });

      if (error) {
        setFormError(getAuthErrorMessage(error));
        return;
      }

      await supabase.rpc("link_my_bookings").catch(() => {});

      navigate(redirectTo, { replace: true });
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-parent">
      <div className="login-logo">
        <Link to="/">
          <img src={logo} alt="Raven Logo" />
        </Link>
      </div>

      <div className="login-child">
        <header className="login-childa">
          <p className="login-eyebrow">A NEW STANDARD IN HOSPITALITY</p>
          <h1>
            Where Every Stay <br className="login-break" /> Feels Intentional
          </h1>
          <p className="login-intro">
            Raven brings together seamless booking, <br className="login-break" />
            digital check-in, and curated guest experiences
          </p>
        </header>

        <div className="login-form">
          <h2>Welcome Back!</h2>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {!isSupabaseConfigured && (
              <p className="auth-config-note" role="status">
                Supabase is not configured. Add your project URL and anon key
                to <code>.env</code> to enable sign in.
              </p>
            )}

            {formError && (
              <div className="auth-form__alert auth-form__alert--error" role="alert">
                {formError}
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="login-email">Email</label>
              <div className="auth-field__control">
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck="false"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                  required
                />
              </div>
              {errors.email && (
                <p className="auth-field__error" id="login-email-error">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <div className="auth-field__control">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? "login-password-error" : undefined
                  }
                  required
                />
                <button
                  type="button"
                  className="auth-field__toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
                </button>
              </div>
              {errors.password && (
                <p className="auth-field__error" id="login-password-error">
                  {errors.password}
                </p>
              )}
            </div>

            <div className="form-bottom">
              <label htmlFor="remember-me">
                <input
                  type="checkbox"
                  id="remember-me"
                  name="remember"
                  checked={form.remember}
                  onChange={handleChange}
                />
                Remember me
              </label>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p>
            Don't have an account? <Link to="/signup">Sign Up</Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default Login;
