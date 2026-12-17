import { useApi } from "../../hooks";
import { ErrorBox, Spinner } from "../ui";

export default function OverviewSection() {
  const { data, error, loading } = useApi("/admin/stats");
  if (loading) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;

  const cards = [
    { label: "משתמשים רשומים", value: data.usersCount, sub: `${data.blockedUsers} חסומים` },
    { label: "משחקים שפורסמו", value: data.publishedGames, sub: `${data.hiddenGames} הוסתרו` },
    { label: "הפעלות פעילות", value: data.activeSessions },
    {
      label: "שיעור השלמה",
      value: data.completionRate == null ? "—" : `${data.completionRate}%`,
      sub: `מתוך ${data.participantsCount} משתתפים`,
    },
    { label: "הגשות שממתינות לבדיקה", value: data.pendingReview, warn: data.pendingReview > 0 },
    { label: "דיווחים פתוחים", value: data.openReports, warn: data.openReports > 0 },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      {cards.map((c) => (
        <div
          key={c.label}
          className={`rounded-2xl border bg-white p-5 shadow-sm ${c.warn ? "border-amber-300" : "border-slate-200"}`}
        >
          <p className="text-sm text-slate-500">{c.label}</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{c.value}</p>
          {c.sub && <p className="mt-1 text-xs text-slate-400">{c.sub}</p>}
        </div>
      ))}
    </div>
  );
}
