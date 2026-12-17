import { useState } from "react";
import { formatDate } from "../../api";
import { useApi } from "../../hooks";
import { Badge, Card, EmptyState, ErrorBox, Spinner, inputClass } from "../ui";

const ACTIONS = {
  "user.block": "חסימת משתמש",
  "user.unblock": "שחרור משתמש",
  "user.role": "שינוי תפקיד",
  "game.hide": "הסתרת משחק",
  "game.restore": "שחזור משחק",
  "game.reports_dismiss": "סגירת דיווחים",
  "session.emergency_stop": "עצירת חירום",
};

// יומן פעולות: קריאה בלבד
export default function AuditSection() {
  const [action, setAction] = useState("");
  const { data, error, loading } = useApi(`/admin/audit?action=${encodeURIComponent(action)}`);

  return (
    <Card>
      <div className="mb-4">
        <select className={`${inputClass} sm:w-56`} value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">כל הפעולות</option>
          <option value="user">משתמשים</option>
          <option value="game">משחקים</option>
          <option value="session">הפעלות</option>
        </select>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox>{error}</ErrorBox>
      ) : data.entries.length === 0 ? (
        <EmptyState title="היומן ריק" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2 font-medium">זמן</th>
                <th className="py-2 font-medium">מנהל</th>
                <th className="py-2 font-medium">פעולה</th>
                <th className="py-2 font-medium">יעד</th>
                <th className="py-2 font-medium">פרטים</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.entries.map((e) => (
                <tr key={e._id}>
                  <td className="py-2.5 text-xs text-slate-500">{formatDate(e.createdAt)}</td>
                  <td className="py-2.5 text-slate-800">{e.actorName ?? String(e.actorId)}</td>
                  <td className="py-2.5">
                    <Badge>{ACTIONS[e.action] ?? e.action}</Badge>
                  </td>
                  <td className="py-2.5 font-mono text-xs text-slate-500">
                    {e.targetType}:{String(e.targetId).slice(-6)}
                  </td>
                  <td className="py-2.5 text-xs text-slate-500">
                    {e.details?.role && `תפקיד: ${e.details.role === "admin" ? "מנהל" : "משתמש"}`}
                    {e.details?.stoppedSessions > 0 && `נעצרו ${e.details.stoppedSessions} הפעלות`}
                    {e.details?.count != null && `${e.details.count} דיווחים`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
