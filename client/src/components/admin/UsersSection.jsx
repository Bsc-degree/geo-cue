import { useEffect, useState } from "react";
import { api, formatDate } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks";
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorBox, Spinner, inputClass, useToast } from "../ui";

export default function UsersSection() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState(null); // { title, text, danger, run }
  const [busy, setBusy] = useState(false);

  // מחכים רגע אחרי ההקלדה לפני שפונים לשרת
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const query = new URLSearchParams({ q, role, status }).toString();
  const { data, error, loading, reload } = useApi(`/admin/users?${query}`);

  const askBlock = (u) => {
    const blocking = u.status !== "blocked";
    setConfirm({
      title: blocking ? `לחסום את ${u.username}?` : `להסיר את החסימה של ${u.username}?`,
      text: blocking
        ? "המשתמש לא יוכל להתחבר, וההפעלות הפעילות של המשחקים שלו ייעצרו."
        : "המשתמש יוכל להתחבר שוב.",
      danger: blocking,
      confirmLabel: blocking ? "חסימה" : "הסרת חסימה",
      run: () =>
        api(`/admin/users/${u.userId}/status`, {
          method: "PATCH",
          body: { status: blocking ? "blocked" : "active" },
        }),
    });
  };

  const askRole = (u) => {
    const toAdmin = u.role !== "admin";
    setConfirm({
      title: toAdmin ? `להפוך את ${u.username} למנהל?` : `להסיר את הרשאות המנהל של ${u.username}?`,
      text: toAdmin ? "מנהל יכול לחסום משתמשים, להסתיר משחקים ולעצור הפעלות." : undefined,
      danger: !toAdmin,
      confirmLabel: toAdmin ? "הפוך למנהל" : "הסרת הרשאות",
      run: () =>
        api(`/admin/users/${u.userId}/role`, {
          method: "PATCH",
          body: { role: toAdmin ? "admin" : "user" },
        }),
    });
  };

  const runConfirm = async () => {
    setBusy(true);
    try {
      const res = await confirm.run();
      toast(res.message ?? "עודכן");
      setConfirm(null);
      reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const selectClass = `${inputClass} sm:w-40`;

  return (
    <Card>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input
          className={inputClass}
          placeholder="חיפוש לפי שם או אימייל"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className={selectClass} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">כל התפקידים</option>
          <option value="user">משתמש</option>
          <option value="admin">מנהל</option>
        </select>
        <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">כל הסטטוסים</option>
          <option value="active">פעיל</option>
          <option value="blocked">חסום</option>
        </select>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox>{error}</ErrorBox>
      ) : data.users.length === 0 ? (
        <EmptyState title="לא נמצאו משתמשים" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2 font-medium">שם</th>
                <th className="py-2 font-medium">אימייל</th>
                <th className="py-2 font-medium">תפקיד</th>
                <th className="py-2 font-medium">סטטוס</th>
                <th className="py-2 font-medium">משחקים</th>
                <th className="py-2 font-medium">הצטרפות</th>
                <th className="py-2 font-medium">פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.users.map((u) => {
                const isMe = String(u.userId) === me.userId;
                return (
                  <tr key={String(u.userId)}>
                    <td className="py-3 font-medium text-slate-900">
                      {u.username} {isMe && <span className="text-xs text-slate-400">(את/ה)</span>}
                    </td>
                    <td className="py-3 text-slate-600" dir="ltr" style={{ textAlign: "right" }}>
                      {u.email}
                    </td>
                    <td className="py-3">
                      <Badge color={u.role === "admin" ? "violet" : "slate"}>
                        {u.role === "admin" ? "מנהל" : "משתמש"}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <Badge color={u.status === "blocked" ? "red" : "green"}>
                        {u.status === "blocked" ? "חסום" : "פעיל"}
                      </Badge>
                    </td>
                    <td className="py-3 text-slate-600">{u.gamesCount}</td>
                    <td className="py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                    <td className="py-3">
                      {!isMe && (
                        <div className="flex gap-1">
                          <Button size="sm" variant={u.status === "blocked" ? "secondary" : "danger"} onClick={() => askBlock(u)}>
                            {u.status === "blocked" ? "שחרור" : "חסימה"}
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => askRole(u)}>
                            {u.role === "admin" ? "הסר מנהל" : "הפוך למנהל"}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        text={confirm?.text}
        danger={confirm?.danger}
        confirmLabel={confirm?.confirmLabel}
        busy={busy}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      />
    </Card>
  );
}
