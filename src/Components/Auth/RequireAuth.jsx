import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/auth-context";
import { isSupabaseConfigured } from "../../lib/supabase";
import "./RequireAuth.css";

function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) {
    return (
      <Navigate to="/login" replace state={{ from: location }} />
    );
  }

  if (loading) {
    return (
      <div className="auth-loading" role="status" aria-live="polite">
        <span className="auth-loading__spinner" aria-hidden="true" />
        Checking your session...
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate to="/login" replace state={{ from: location }} />
    );
  }

  return <Outlet />;
}

export default RequireAuth;
