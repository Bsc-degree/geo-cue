import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Spinner } from "./ui";

// ההגנה כאן היא רק לנוחות המשתמש. ההגנה האמיתית היא בשרת
// (requireAuth / requireAdmin), שמחזיר 401/403 לכל מי שלא מורשה.

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner full />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function AdminRoute() {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <Spinner full />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/me" replace />;
  return <Outlet />;
}

// דף ההתחברות: מי שכבר מחובר עובר ישר לאזור האישי
export function GuestOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner full />;
  if (user) return <Navigate to="/me" replace />;
  return <Outlet />;
}
