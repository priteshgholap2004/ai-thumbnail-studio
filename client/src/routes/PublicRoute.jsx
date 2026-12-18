import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/authStore";
import Loader from "../components/common/Loader";
import { resolvePostAuthDestination } from "../utils/checkoutRedirect";

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  if (loading) {
    return <Loader />;
  }

  if (user) {
    const destination = resolvePostAuthDestination(
      searchParams.get("redirect"),
      location.state?.redirect,
      "/workspace"
    );
    return <Navigate to={destination} replace />;
  }

  return children;
};

export default PublicRoute;
