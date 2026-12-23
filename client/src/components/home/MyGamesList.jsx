// רשימת "המשחקים שלי" בדף הבית.
// עיצוב בלבד - כרגע מוצגים נתוני דוגמה, ובהמשך יגיעו מהשרת דרך ה-prop games.
import axios from "axios";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const STATUS_STYLES = {
  draft: { label: "Draft", className: "bg-slate-100 text-slate-500" },
  published: {
    label: "Published",
    className: "bg-emerald-50 text-emerald-700",
  },
  hidden_by_admin: { label: "Hidden", className: "bg-red-50 text-red-700" },
};

function PinIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 21s-6-5.5-6-11a6 6 0 1 1 12 0c0 5.5-6 11-6 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function GameRow({ game }) {
  const status = STATUS_STYLES[game.status] || STATUS_STYLES.draft;

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
        <PinIcon />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-slate-900">{game.title}</p>
        <p className="text-sm text-slate-500">
          {game.stations?.length ?? 0} stations
        </p>
      </div>

      <span
        className={`w-24 rounded-full px-3 py-1 text-center text-xs font-semibold ${status.className}`}
      >
        {status.label}
      </span>

      <Link
        to={`/mygames/${game._id}`}
        state={{ game }}
        className="ml-6 cursor-pointer rounded-md border border-emerald-700 bg-white px-5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
      >
        Edit game
      </Link>
    </li>
  );
}

export default function MyGamesList() {
  const [games, setGames] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchGames = async () => {
      try {
        setLoading(true);
        const response = await axios.get(
          "http://localhost:5050/api/games/mygames",
          {
            withCredentials: true,
          },
        );
        setGames(response.data); // ב-axios המידע תמיד נמצא בתוך .data
      } catch (err) {
        console.error("שגיאה בטעינת המשחקים:", err);
        setError("לא הצלחנו לטעון את המשחקים");
      } finally {
        setLoading(false);
      }
    };

    fetchGames(); // קריאה לפונקציה שהגדרנו
  }, []);
  if (loading) return <p>טוען...</p>;
  if (error) return <p className="text-sm text-red-700">{error}</p>;

  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold text-slate-900">My games</h2>
      <div className="rounded-xl border border-slate-200 bg-white px-4 shadow-sm">
        {games.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            You haven't created any games yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {games.map((game) => (
              <GameRow key={game._id} game={game} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
