import { useEffect, useState } from "react"
import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useAuth } from "../../context/auth-context"
import { supabase } from "../../lib/supabase"
import { AdminLoading } from "../../Components/Admin/AdminState"
import "../../Styles/admin.css"

function RequireAdmin() {
  const { session, loading } = useAuth()
  const location = useLocation()
  const [check, setCheck] = useState({ userId: null, status: "idle" })

  const roleAdmin = session?.user?.app_metadata?.role === "admin"
  const checkedForCurrentUser =
    check.userId && check.userId === session?.user?.id ? check.status : "idle"

  useEffect(() => {
    if (loading || !session || roleAdmin) return undefined
    if (!supabase) return undefined

    let active = true
    const userId = session.user.id

    supabase
      .rpc("is_admin")
      .then(({ data, error }) => {
        if (!active) return
        setCheck({
          userId,
          status: error ? "error" : data ? "allowed" : "denied",
        })
      })
      .catch(() => {
        if (active) setCheck({ userId, status: "error" })
      })

    return () => {
      active = false
    }
  }, [loading, roleAdmin, session])

  if (loading) return <AdminLoading label="Checking your session…" />

  if (!session) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }

  if (roleAdmin || checkedForCurrentUser === "allowed") {
    return <Outlet />
  }

  if (checkedForCurrentUser === "idle") {
    return <AdminLoading label="Checking admin access…" />
  }

  return (
    <div className="admin-denied">
      <div className="admin-denied__panel">
        <p className="admin-eyebrow">Restricted area</p>
        <h1>Admin access required</h1>
        <p>
          This account is signed in but does not have admin permissions. Ask an
          existing admin to add you, or sign in with an admin account.
        </p>
        <div className="admin-denied__actions">
          <a className="admin-btn admin-btn--primary" href="/admin/login">
            Use another account
          </a>
          <a className="admin-btn" href="/home">
            Back to guest dashboard
          </a>
        </div>
        {checkedForCurrentUser === "error" && (
          <p className="admin-denied__hint">
            The admin role check could not reach the database. Make sure the
            admin migration has been applied.
          </p>
        )}
      </div>
    </div>
  )
}

export default RequireAdmin
