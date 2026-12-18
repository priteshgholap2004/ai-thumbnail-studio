import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/authStore";
import Loader from "../components/common/Loader";
import { sanitizeInternalRedirect } from "../utils/checkoutRedirect";

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loader />;
  }

  if (!user) {
    const safeTarget = sanitizeInternalRedirect(
      `${location.pathname}${location.search}`
    );
    const loginUrl = safeTarget
      ? `/login?redirect=${encodeURIComponent(safeTarget)}`
      : "/login";
    return <Navigate to={loginUrl} replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/workspace" replace />;
  }

  return children;
};

export default AdminRoute;
