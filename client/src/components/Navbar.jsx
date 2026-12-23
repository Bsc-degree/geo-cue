import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
  }`;

// הסרגל העליון של האתר. מוצג בכל הדפים דרך Layout,
// והתוכן שלו משתנה לפי המשתמש: אורח, משתמש מחובר או מנהל.
export default function Navbar() {
  const { user, loading, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link to="/" className="text-lg font-bold text-slate-900">
            🗺️ Geo-Cue
          </Link>
          <nav className="flex gap-1">
            <NavLink to="/" end className={linkClass}>
              דף הבית
            </NavLink>
            {user && (
              <NavLink to="/me" className={linkClass}>
                האזור האישי
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                ניהול
              </NavLink>
            )}
          </nav>
        </div>

        {user && (
          <div className="flex items-center gap-3">
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium text-slate-900">{user.username}</p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
              {user.username?.charAt(0).toUpperCase() || "?"}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
            >
              התנתקות
            </button>
          </div>
        )}

        {/* בזמן טעינה לא מציגים "התחברות", כדי שלא יהבהב למשתמש מחובר */}
        {!user && !loading && (
          <NavLink to="/login" className={linkClass}>
            התחברות
          </NavLink>
        )}
      </div>
    </header>
  );
}
