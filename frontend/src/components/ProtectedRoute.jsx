import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function getHomePathForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "technician") return "/technician";
  return "/dashboard";
}

function ProtectedRoute({ allowedRoles, children }) {
  const location = useLocation();
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#526779",
          fontWeight: 600,
        }}
      >
        Loading your portal...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (user.must_change_password) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles?.length && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
}

export default ProtectedRoute;