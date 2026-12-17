import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatDate } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  Badge,
  Button,
  Card,
  ErrorBox,
  Field,
  inputClass,
  useToast,
} from "../ui";

export default function ProfileTab() {
  const { user } = useAuth();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <DetailsCard />
      <ConsentsCard />
      <PasswordCard />
      <DeleteAccountCard />
    </div>
  );
}

function DetailsCard() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [username, setUsername] = useState(user.username ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api("/user/me", { method: "PATCH", body: { username } });
      await refresh();
      toast("הפרטים נשמרו");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="פרטים אישיים">
      <form onSubmit={save} className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <Field label="שם תצוגה">
          <input
            className={inputClass}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field label="אימייל" hint="אי אפשר לשנות את האימייל">
          <input
            className={`${inputClass} text-right`}
            dir="ltr"
            value={user.email}
            disabled
          />
        </Field>
        <div className="flex flex-wrap gap-2 text-xs text-slate-500">
          <span>תפקיד:</span>
          <Badge color={user.role === "admin" ? "violet" : "slate"}>
            {user.role === "admin" ? "מנהל" : "משתמש"}
          </Badge>
          <span className="ms-2">הצטרפות: {formatDate(user.createdAt)}</span>
        </div>
        <Button
          type="submit"
          disabled={saving || username.trim() === user.username}
        >
          {saving ? "שומר..." : "שמירה"}
        </Button>
      </form>
    </Card>
  );
}

function ConsentsCard() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  const toggle = async (key) => {
    setBusy(key);
    try {
      await api("/user/me", {
        method: "PATCH",
        body: { consents: { [key]: !user.consents?.[key] } },
      });
      await refresh();
      toast("ההסכמה עודכנה");
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(null);
    }
  };

  const items = [
    {
      key: "location",
      title: "שימוש במיקום",
      text: "נדרש כדי לאמת שהגעתם לתחנה",
    },
    {
      key: "photos",
      title: "העלאת תמונות",
      text: "נדרש למשימות צילום. יוצר המשחק יראה את התמונות",
    },
  ];

  return (
    <Card title="הסכמות ופרטיות">
      <ul className="divide-y divide-slate-100">
        {items.map((item) => {
          const on = Boolean(user.consents?.[item.key]);
          return (
            <li
              key={item.key}
              className="flex items-center justify-between gap-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-800">
                  {item.title}
                </p>
                <p className="text-xs text-slate-500">{item.text}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={item.title}
                disabled={busy === item.key}
                onClick={() => toggle(item.key)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer disabled:opacity-50 ${on ? "bg-emerald-500" : "bg-slate-300"}`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "start-[22px]" : "start-0.5"}`}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function PasswordCard() {
  const toast = useToast();
  const empty = { currentPassword: "", newPassword: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (form.newPassword !== form.confirm)
      return setError("הסיסמאות החדשות לא תואמות");
    setSaving(true);
    try {
      await api("/user/me/password", {
        method: "PATCH",
        body: {
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        },
      });
      setForm(empty);
      toast("הסיסמה עודכנה");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="שינוי סיסמה">
      <form onSubmit={save} className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <Field label="סיסמה נוכחית">
          <input
            type="password"
            name="currentPassword"
            autoComplete="current-password"
            required
            className={inputClass}
            value={form.currentPassword}
            onChange={set}
          />
        </Field>
        <Field label="סיסמה חדשה" hint="לפחות 6 תווים">
          <input
            type="password"
            name="newPassword"
            autoComplete="new-password"
            required
            minLength={6}
            className={inputClass}
            value={form.newPassword}
            onChange={set}
          />
        </Field>
        <Field label="אימות סיסמה חדשה">
          <input
            type="password"
            name="confirm"
            autoComplete="new-password"
            required
            className={inputClass}
            value={form.confirm}
            onChange={set}
          />
        </Field>
        <Button type="submit" disabled={saving}>
          {saving ? "מעדכן..." : "עדכון סיסמה"}
        </Button>
      </form>
    </Card>
  );
}

function DeleteAccountCard() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/user/me", { method: "DELETE", body: { password } });
      setUser(null);
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Card title="מחיקת החשבון" className="border-red-200">
      <p className="text-sm text-slate-600">
        מחיקה סופית של החשבון, ההיסטוריה, ההגשות והמשחקים שיצרתם. אי אפשר לבטל
        את הפעולה.
      </p>
      {!open ? (
        <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
          מחיקת החשבון
        </Button>
      ) : (
        <form onSubmit={remove} className="mt-4 space-y-3">
          <ErrorBox>{error}</ErrorBox>
          <Field label="הקלידו את הסיסמה לאישור">
            <input
              type="password"
              autoComplete="current-password"
              required
              className={inputClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={busy || !password}>
              {busy ? "מוחק..." : "מחיקה לצמיתות"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setOpen(false);
                setPassword("");
                setError("");
              }}
            >
              ביטול
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
