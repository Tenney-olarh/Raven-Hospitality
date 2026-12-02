import { useState } from "react";
import { Link } from "react-router-dom";
import logo from "../../assets/logo.svg";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { getAppUrl } from "../../lib/site-url";
import { getAuthErrorMessage, isValidEmail } from "../../utils/auth";
import "../../Styles/Login.css";
import "../../Styles/auth-forms.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setEmail(event.target.value);
    setError("");
    setFormError("");
  };

  const validate = () => {
    if (!email.trim()) {
      setError("Enter your email address.");
      document.getElementById("forgot-email")?.focus();
      return false;
    }

    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      document.getElementById("forgot-email")?.focus();
      return false;
    }

    return true;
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
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: getAppUrl("/reset-password"),
        }
      );

      if (resetError) {
        setFormError(getAuthErrorMessage(resetError));
        return;
      }

      setSent(true);
    } catch (resetError) {
      setFormError(getAuthErrorMessage(resetError));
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
          <p className="login-eyebrow">ACCOUNT RECOVERY</p>
          <h1>Reset Your Password</h1>
          <p className="login-intro">
            Enter your email and we'll send you a secure reset link.
          </p>
        </header>

        <div className="login-form">
          {sent ? (
            <div className="auth-success" role="status">
              <span className="auth-success__icon" aria-hidden="true">
                ✓
              </span>
              <h2>Check your email</h2>
              <p className="auth-success__text">
                If an account exists for <strong>{email.trim()}</strong>, a
                password reset link is on its way.
              </p>
              <Link to="/login" className="auth-submit">
                Back to sign in
              </Link>
            </div>
          ) : (
            <>
              <h2>Forgot Password?</h2>
              <p className="auth-form__intro">
                We'll email you a link to choose a new password.
              </p>

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {!isSupabaseConfigured && (
                  <p className="auth-config-note" role="status">
                    Supabase is not configured. Add your project URL and anon
                    key to <code>.env</code> to enable password recovery.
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
                  <label htmlFor="forgot-email">Email</label>
                  <div className="auth-field__control">
                    <input
                      id="forgot-email"
                      name="email"
                      type="email"
                      value={email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck="false"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? "forgot-email-error" : undefined}
                      required
                    />
                  </div>
                  {error && (
                    <p className="auth-field__error" id="forgot-email-error">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="auth-submit"
                  disabled={loading}
                >
                  {loading ? "Sending..." : "Send Reset Link"}
                </button>
              </form>

              <p>
                Remembered your password? <Link to="/login">Sign In</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default ForgotPassword;
