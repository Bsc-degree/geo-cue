import { useState } from "react";
import { api, formatDate } from "../../api";
import { useApi } from "../../hooks";
import { Button, Card, ConfirmDialog, EmptyState, ErrorBox, Spinner, useToast } from "../ui";

// הפעלות פעילות ועצירת חירום
export default function SessionsSection() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi("/admin/sessions");
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const stop = async () => {
    setBusy(true);
    try {
      const res = await api(`/admin/sessions/${target.sessionId}/stop`, { method: "POST" });
      toast(res.message);
      setTarget(null);
      reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card actions={<Button size="sm" variant="secondary" onClick={reload}>רענון</Button>} title="הפעלות פעילות">
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox>{error}</ErrorBox>
      ) : data.sessions.length === 0 ? (
        <EmptyState title="אין הפעלות פעילות כרגע" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2 font-medium">משחק</th>
                <th className="py-2 font-medium">יוצר</th>
                <th className="py-2 font-medium">קוד</th>
                <th className="py-2 font-medium">משתתפים</th>
                <th className="py-2 font-medium">התחלה</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sessions.map((s) => (
                <tr key={String(s.sessionId)}>
                  <td className="py-3 font-medium text-slate-900">{s.gameTitle}</td>
                  <td className="py-3 text-slate-600">{s.ownerName}</td>
                  <td className="py-3 font-mono text-slate-900">{s.joinCode}</td>
                  <td className="py-3 text-slate-600">{s.participantsCount}</td>
                  <td className="py-3 text-xs text-slate-500">{formatDate(s.startedAt)}</td>
                  <td className="py-3">
                    <Button size="sm" variant="danger" onClick={() => setTarget(s)}>
                      עצירת חירום
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(target)}
        title={`לעצור את ההפעלה של "${target?.gameTitle}"?`}
        text={`${target?.participantsCount ?? 0} משתתפים לא יוכלו להמשיך לשחק. הפעולה נרשמת ביומן.`}
        confirmLabel="עצירה"
        danger
        busy={busy}
        onConfirm={stop}
        onCancel={() => setTarget(null)}
      />
    </Card>
  );
}
