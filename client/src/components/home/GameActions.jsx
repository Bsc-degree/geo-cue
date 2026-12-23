// שני הכרטיסים בראש דף הבית: יצירת משחק והצטרפות למשחק לפי קוד.
// עיצוב בלבד - הלחיצות עדיין לא ממומשות.

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </svg>
  );
}

function ActionCard({ icon, title, text, children }) {
  return (
    <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          {icon}
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{text}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export default function GameActions() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <ActionCard icon={<PlusIcon />} title="Create a game" text="Build a route with riddles and stations.">
        <div>
          <button
            type="button"
            className="cursor-pointer rounded-md bg-emerald-700 px-6 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            + Create game
          </button>
        </div>
      </ActionCard>

      <ActionCard icon={<SearchIcon />} title="Join a game" text="Enter a code shared by a game creator.">
        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Enter game code"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm placeholder-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10"
          />
          <button
            type="button"
            className="w-36 cursor-pointer rounded-md border border-emerald-700 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
          >
            Join
          </button>
        </div>
      </ActionCard>
    </div>
  );
}
