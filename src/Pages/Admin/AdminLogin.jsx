import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { FiArrowLeft, FiEye, FiEyeOff, FiShield } from "react-icons/fi"
import logo from "../../assets/logo.svg"
import { useAuth } from "../../context/auth-context"
import {
  isSupabaseConfigured,
  setRememberSession,
  supabase,
} from "../../lib/supabase"
import { getAuthErrorMessage, isValidEmail } from "../../utils/auth"
import "../../Styles/admin.css"

function AdminLogin() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || "/admin"

  const [form, setForm] = useState({ email: "", password: "" })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!session) return
    if (session.user?.app_metadata?.role === "admin") {
      navigate(from, { replace: true })
    }
  }, [session, from, navigate])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: "" }))
    setFormError("")
  }

  const validate = () => {
    const next = {}
    if (!form.email.trim()) next.email = "Enter your email address."
    else if (!isValidEmail(form.email)) next.email = "Enter a valid email address."
    if (!form.password) next.password = "Enter your password."
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError("")
    if (!validate()) return

    if (!isSupabaseConfigured || !supabase) {
      setFormError(
        "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
      )
      return
    }

    setLoading(true)
    setRememberSession(true)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      })

      if (error) {
        setFormError(getAuthErrorMessage(error))
        return
      }

      let allowed = data.user?.app_metadata?.role === "admin"

      if (!allowed) {
        const { data: isAdmin, error: roleError } = await supabase.rpc(
          "is_admin"
        )
        if (roleError) {
          setFormError(
            "Could not verify admin access. Make sure the admin migration has been applied."
          )
          await supabase.auth.signOut()
          return
        }
        allowed = Boolean(isAdmin)
      }

      if (!allowed) {
        await supabase.auth.signOut()
        setFormError(
          "This account does not have admin access. Ask an existing admin to add you."
        )
        return
      }

      navigate(from, { replace: true })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="admin-login">
      <section className="admin-login__brand">
        <Link to="/" className="admin-login__logo" aria-label="Raven home">
          <img src={logo} alt="Raven Hospitality" />
        </Link>

        <div className="admin-login__copy">
          <p className="admin-eyebrow">
            <FiShield aria-hidden="true" /> Raven Operations
          </p>
          <h1>Run every stay, service and guest moment from one place.</h1>
          <p>
            A private workspace for the Raven team — bookings, guests, rewards,
            service requests and the stay catalogue.
          </p>
        </div>

        <p className="admin-login__foot">Raven Hospitality · Admin</p>
      </section>

      <section className="admin-login__form-wrap">
        <div className="admin-login__form">
          <Link to="/" className="admin-login__back">
            <FiArrowLeft aria-hidden="true" /> Back to guest site
          </Link>

          <p className="admin-eyebrow">Team access</p>
          <h2>Admin sign in</h2>
          <p className="admin-login__hint">
            Use the email and password for an account with admin permissions.
          </p>

          <form onSubmit={handleSubmit} noValidate>
            {!isSupabaseConfigured && (
              <div className="admin-alert" role="status">
                Supabase is not configured. Add your project URL and anon key to
                <code>.env</code>.
              </div>
            )}

            {formError && (
              <div className="admin-alert admin-alert--error" role="alert">
                {formError}
              </div>
            )}

            <label className="admin-field">
              <span>Email</span>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@raven.com"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
                aria-invalid={Boolean(errors.email)}
                required
              />
              {errors.email && <em>{errors.email}</em>}
            </label>

            <label className="admin-field">
              <span>Password</span>
              <div className="admin-field__password">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  required
                />
                <button
                  type="button"
                  className="admin-icon-btn"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <FiEyeOff aria-hidden="true" />
                  ) : (
                    <FiEye aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && <em>{errors.password}</em>}
            </label>

            <button
              type="submit"
              className="admin-btn admin-btn--primary admin-login__submit"
              disabled={loading}
            >
              {loading ? "Signing in…" : "Sign in to admin"}
            </button>
          </form>

          <p className="admin-login__guest-link">
            Not a team member? <Link to="/login">Guest sign in</Link>
          </p>
        </div>
      </section>
    </main>
  )
}

export default AdminLogin
