import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const EMPTY_FORM = {
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const inputClass =
  "block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition";

// דף התחברות / הרשמה. אחרי הצלחה עוברים לאזור האישי (/me),
// או לדף שהמשתמש ניסה להגיע אליו לפני שהתחבר.
export default function AuthForm() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState(EMPTY_FORM);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  const switchMode = (loginMode) => {
    setIsLogin(loginMode);
    setError("");
    setFormData(EMPTY_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (formData.password.length < 6) {
      setError("הסיסמה חייבת להכיל לפחות 6 תווים");
      return;
    }
    if (!isLogin && formData.password !== formData.confirmPassword) {
      setError("הסיסמאות לא תואמות");
      return;
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        await login(formData.email, formData.password);
      } else {
        await register(formData.username, formData.email, formData.password);
      }
      const from = location.state?.from?.pathname;
      navigate(from && from !== "/login" ? from : "/me", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="h-10 w-10 rounded-xl bg-slate-900 flex items-center justify-center shadow-sm text-xl">
            🗺️
          </div>
        </div>
        <h2 className="mt-5 text-center text-2xl font-semibold tracking-tight text-slate-900">
          {isLogin ? "התחברות לחשבון" : "יצירת חשבון"}
        </h2>
        <p className="mt-1.5 text-center text-sm text-slate-500">
          {isLogin
            ? "ברוכים השבים! הזינו את הפרטים שלכם."
            : "זה לוקח פחות מדקה."}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-[420px]">
        <div className="bg-white py-8 px-6 sm:px-9 shadow-sm border border-slate-200/80 rounded-2xl">
          {error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  שם תצוגה
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={formData.username}
                  onChange={handleChange}
                  placeholder="ישראל ישראלי"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                אימייל
              </label>
              <input
                id="email"
                name="email"
                type="email"
                dir="ltr"
                autoComplete="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="name@example.com"
                className={`${inputClass} text-right`}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                סיסמה
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className={`${inputClass} pe-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 end-0 flex items-center pe-3 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? "הסתר" : "הצג"}
                </button>
              </div>
            </div>

            {!isLogin && (
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  אימות סיסמה
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {isLoading ? "רגע..." : isLogin ? "התחברות" : "יצירת חשבון"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          {isLogin ? "אין לכם חשבון?" : "כבר יש לכם חשבון?"}{" "}
          <button
            type="button"
            onClick={() => switchMode(!isLogin)}
            className="font-semibold text-slate-900 hover:underline cursor-pointer"
          >
            {isLogin ? "להרשמה" : "להתחברות"}
          </button>
        </p>
      </div>
    </div>
  );
}
