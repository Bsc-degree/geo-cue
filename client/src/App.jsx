import "./App.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./components/ui";
import {
  AdminRoute,
  GuestOnlyRoute,
  ProtectedRoute,
} from "./components/RouteGuards";
import Layout from "./components/Layout";
import AuthForm from "./components/AuthForm";
import ProfilePage from "./pages/ProfilePage";
import AdminPage from "./pages/AdminPage";
import HomePage from "./pages/HomePage";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* התחברות / הרשמה. מי שכבר מחובר עובר ל-/me */}
            <Route path="/" element={<HomePage />} />
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<AuthForm />} />
            </Route>

            {/* כל משתמש מחובר */}
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/me" element={<ProfilePage />} />

                {/* מנהלים בלבד */}
                <Route element={<AdminRoute />}>
                  <Route path="/admin" element={<AdminPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/me" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
