import { formatDate } from "../../api";
import { useApi } from "../../hooks";
import { Badge, Card, EmptyState, ErrorBox, GAME_STATUS, Spinner } from "../ui";

// המשחקים שיצרתי: טיוטות, משחקים שפורסמו והפעלות פעילות
export default function CreatedTab() {
  const { data, error, loading } = useApi("/games/mine");
  if (loading) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;

  const games = data.games ?? [];
  if (games.length === 0) return <EmptyState title="אין לכם משחקים עדיין" />;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {games.map((g) => {
        const status = GAME_STATUS[g.status] ?? { label: g.status, color: "slate" };
        return (
          <Card key={String(g.gameId)}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">{g.title}</p>
                {g.description && <p className="mt-1 text-sm text-slate-500">{g.description}</p>}
              </div>
              <Badge color={status.color}>{status.label}</Badge>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                ["תחנות", g.stationsCount],
                ["הפעלות", g.sessionsCount],
                ["משתתפים", g.participantsCount],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-slate-50 py-2">
                  <dd className="text-lg font-semibold text-slate-900">{value}</dd>
                  <dt className="text-xs text-slate-500">{label}</dt>
                </div>
              ))}
            </dl>
            {g.activeSessions.length > 0 && (
              <div className="mt-4 space-y-1">
                {g.activeSessions.map((s) => (
                  <p key={String(s.sessionId)} className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    הפעלה פעילה · קוד <span className="font-mono font-semibold text-slate-900">{s.joinCode}</span> · מאז {formatDate(s.startedAt)}
                  </p>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
