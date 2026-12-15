import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";


export default function ProtectedRoute({ roles, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search, fromState: location.state }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="state">
        <h1>No access</h1>
        <p>This page is for {roles.join(" or ")} accounts. You are signed in as a {user.role}.</p>
        <Link className="btn" to="/">Go home</Link>
      </div>
    );
  }
  return children;
}