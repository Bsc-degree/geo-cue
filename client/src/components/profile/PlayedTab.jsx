import { useState } from "react";
import { formatDate } from "../../api";
import { useApi } from "../../hooks";
import { Badge, Card, EmptyState, ErrorBox, Spinner, SUBMISSION_STATUS } from "../ui";

// המשחקים ששיחקתי: היסטוריה, תחנות שהשלמתי, זמנים והגשות
export default function PlayedTab() {
  const { data, error, loading } = useApi("/user/me/history");
  const [openId, setOpenId] = useState(null);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;

  const history = data.history ?? [];
  if (history.length === 0) {
    return (
      <EmptyState
        title="עוד לא שיחקתם באף משחק"
        text="קבלו קוד הצטרפות מיוצר של משחק והצטרפו כמשתמשים מחוברים, כדי שהמשחק יישמר כאן"
      />
    );
  }

  return (
    <div className="space-y-3">
      {history.map((h) => {
        const pid = String(h.participantId);
        const finished = h.totalStations > 0 && h.completedCount >= h.totalStations;
        const pct = h.totalStations ? Math.round((h.completedCount / h.totalStations) * 100) : 0;
        return (
          <Card key={pid}>
            <button
              type="button"
              onClick={() => setOpenId(openId === pid ? null : pid)}
              className="flex w-full flex-wrap items-center justify-between gap-4 text-right cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-900">{h.gameTitle}</p>
                  {finished ? (
                    <Badge color="green">הושלם</Badge>
                  ) : h.sessionStatus === "active" ? (
                    <Badge color="blue">בתהליך</Badge>
                  ) : (
                    <Badge>הסתיים</Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  בכינוי "{h.nickname}" · הצטרפות {formatDate(h.joinedAt)} · {h.submissionsCount} הגשות
                </p>
              </div>
              <div className="w-48">
                <div className="mb-1 flex justify-between text-xs text-slate-600">
                  <span>תחנות</span>
                  <span>{h.completedCount}/{h.totalStations}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            </button>
            {openId === pid && <HistoryDetails participantId={pid} />}
          </Card>
        );
      })}
    </div>
  );
}

function HistoryDetails({ participantId }) {
  const { data, error, loading } = useApi(`/user/me/history/${participantId}`);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;

  const subsByStation = {};
  for (const s of data.submissions) (subsByStation[s.stationId] ??= []).push(s);

  return (
    <ol className="mt-5 space-y-2 border-t border-slate-100 pt-4">
      {data.stations.map((st) => (
        <li key={st.stationId} className="rounded-lg bg-slate-50 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-800">
              {st.order}. {st.prompt}
            </p>
            {st.completedAt ? (
              <span className="text-xs text-emerald-700">✓ הושלמה {formatDate(st.completedAt)}</span>
            ) : (
              <span className="text-xs text-slate-400">לא הושלמה</span>
            )}
          </div>
          {subsByStation[st.stationId]?.length > 0 && (
            <ul className="mt-2 space-y-1">
              {subsByStation[st.stationId].map((s) => {
                const status = SUBMISSION_STATUS[s.verification?.status] ?? { label: s.verification?.status, color: "slate" };
                return (
                  <li key={s._id} className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <Badge color={status.color}>{status.label}</Badge>
                    <span>{formatDate(s.submittedAt)}</span>
                    {s.answerText && <span>· "{s.answerText}"</span>}
                    {s.distanceM != null && <span>· {s.distanceM} מ' מהתחנה</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
