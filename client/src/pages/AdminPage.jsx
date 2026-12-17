import { useSearchParams } from "react-router-dom";
import OverviewSection from "../components/admin/OverviewSection";
import UsersSection from "../components/admin/UsersSection";
import ContentSection from "../components/admin/ContentSection";
import SessionsSection from "../components/admin/SessionsSection";
import AuditSection from "../components/admin/AuditSection";

const SECTIONS = [
  { id: "overview", label: "סקירה כללית", icon: "📊", Component: OverviewSection },
  { id: "users", label: "משתמשים", icon: "👥", Component: UsersSection },
  { id: "content", label: "ניהול תוכן", icon: "🚩", Component: ContentSection },
  { id: "sessions", label: "הפעלות", icon: "⏱️", Component: SessionsSection },
  { id: "audit", label: "יומן פעולות", icon: "📜", Component: AuditSection },
];

// דף מנהלים (רמה 3 בלבד). AdminRoute מסתיר אותו בממשק,
// והשרת (requireAdmin) חוסם כל בקשה של מי שאינו מנהל.
export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const active = SECTIONS.find((s) => s.id === params.get("section")) ?? SECTIONS[0];
  const { Component } = active;

  return (
    <div className="flex flex-col gap-6 md:flex-row">
      <aside className="md:w-52 md:shrink-0">
        <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 md:flex-col">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setParams({ section: s.id })}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-right text-sm font-medium transition cursor-pointer ${
                active.id === s.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{s.icon}</span>
              {s.label}
            </button>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1 space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">{active.label}</h1>
        <Component />
      </div>
    </div>
  );
}
