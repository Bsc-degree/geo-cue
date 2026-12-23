import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { API_BASE } from "../api";
import { ErrorBox, useToast } from "../components/ui";
import FormField from "../components/editGame/FormField";
import OptionCard from "../components/editGame/OptionCard";
import StationCard from "../components/editGame/StationCard";

const GAMES_URL = `${API_BASE}/games`;

// משחק מהשרת -> ערכי הטופס. המיקום מתפצל ל-lat ו-lng, שני שדות נפרדים
function toForm(game) {
  return {
    title: game.title ?? "",
    description: game.description ?? "",
    status: game.status ?? "draft",
    stations: [...(game.stations ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        ...s,
        prompt: s.prompt ?? "",
        hint: s.hint ?? "",
        radiusM: s.radiusM ?? 30,
        lng: s.location?.coordinates?.[0] ?? "",
        lat: s.location?.coordinates?.[1] ?? "",
      })),
  };
}

// ערכי הטופס -> גוף הבקשה ל-PATCH
function toUpdates(form, game) {
  const updates = {
    title: form.title.trim(),
    description: form.description.trim(),
    stations: form.stations.map(({ lat, lng, ...s }, i) => ({
      ...s,
      order: i + 1,
      prompt: s.prompt.trim(),
      hint: s.hint.trim() || null,
      radiusM: Number(s.radiusM),
      // ב-GeoJSON הסדר הוא קו אורך ואז קו רוחב
      location:
        lat === "" || lng === ""
          ? null
          : { type: "Point", coordinates: [Number(lng), Number(lat)] },
    })),
  };
  // סטטוס נשלח רק אם השתנה, כדי לא לדרוס משחק שמנהל הסתיר בזמן העריכה
  if (form.status !== game.status) updates.status = form.status;
  return updates;
}

const errorMessage = (err, fallback) => err.response?.data?.message || fallback;

// דף עריכת משחק: /mygames/:id
export default function EditGamePage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  // game - הגרסה השמורה בשרת, form - מה שמוקלד כרגע.
  // אם הגיע משחק מהרשימה - נשתמש בו מיד; אחרת נתחיל מ-null
  const [game, setGame] = useState(location.state?.game || null);
  const [form, setForm] = useState(() => game && toForm(game));
  const [addedId, setAddedId] = useState(null); // תחנה חדשה מוצגת פתוחה
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (game) return;
    // אין מידע (למשל כניסה ישירה לכתובת): מוצאים את המשחק ברשימה מהשרת
    axios
      .get(`${GAMES_URL}/mygames`, { withCredentials: true })
      .then(({ data }) => {
        const found = data.find((g) => g._id === id);
        if (!found) return setError("Game not found");
        setGame(found);
        setForm(toForm(found));
      })
      .catch((err) => setError(errorMessage(err, "We couldn't load the game")));
  }, [id, game]);

  if (!game) {
    return error ? <ErrorBox>{error}</ErrorBox> : <p>טוען פרטי משחק...</p>;
  }

  const { stations } = form;
  const published = form.status === "published";
  const hidden = game.status === "hidden_by_admin";
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(game));

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });
  const setStations = (next) => setForm({ ...form, stations: next });

  const changeStation = (stationId, changes) =>
    setStations(
      stations.map((s) => (s.stationId === stationId ? { ...s, ...changes } : s)),
    );

  const moveStation = (index, step) => {
    const next = [...stations];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setStations(next);
  };

  const addStation = () => {
    // מזהה חדש תמיד, כדי לא להתנגש בתחנה שנמחקה ושחקנים כבר השלימו
    const stationId = `s${Date.now().toString(36)}`;
    setStations([
      ...stations,
      { stationId, taskType: "location", prompt: "", hint: "", radiusM: 30, lat: "", lng: "" },
    ]);
    setAddedId(stationId);
  };

  const discard = () => {
    setForm(toForm(game));
    setError("");
  };

  // הדפדפן קורא ל-onSubmit רק אחרי שכל השדות תקינים (required, min, max)
  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (published && stations.length === 0) {
      setError("Add at least one station before publishing");
      return;
    }
    setSaving(true);
    try {
      const { data } = await axios.patch(`${GAMES_URL}/${id}`, toUpdates(form, game), {
        withCredentials: true,
      });
      setGame(data);
      setForm(toForm(data));
      // מעדכן גם את המשחק ששמור בניווט, אחרת רענון יציג את הגרסה הישנה
      navigate(location.pathname, { replace: true, state: { game: data } });
      toast("Game saved");
    } catch (err) {
      setError(errorMessage(err, "We couldn't save the game"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} dir="ltr" className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/"
            className="text-sm font-medium text-emerald-700 hover:underline"
          >
            ← My games
          </Link>
          <h1 className="truncate text-2xl font-bold text-slate-900">
            <bdi>{game.title || "Untitled game"}</bdi>
          </h1>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={discard}
            disabled={!dirty || saving}
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={!dirty || saving}
            className="cursor-pointer rounded-md bg-emerald-700 px-6 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </header>

      <ErrorBox>{error}</ErrorBox>

      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Game details</h2>
        <FormField
          label="Title"
          name="title"
          required
          pattern=".*\S.*"
          title="Give your game a title"
          value={form.title}
          onChange={handleChange}
        />
        <FormField
          label="Description"
          name="description"
          multiline
          rows={3}
          placeholder="Tell players what the adventure is about"
          value={form.description}
          onChange={handleChange}
        />
        <fieldset disabled={hidden}>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            Status
          </legend>
          {hidden && (
            <p className="mb-2 text-sm text-red-700">
              An admin has hidden this game, so its status can't be changed.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <OptionCard
              name="status"
              value="draft"
              checked={form.status === "draft"}
              onChange={handleChange}
              title="Draft"
              text="Only you can see it."
            />
            <OptionCard
              name="status"
              value="published"
              checked={published}
              onChange={handleChange}
              title="Published"
              text="Ready to be played."
            />
          </div>
        </fieldset>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-900">
          Stations ({stations.length})
        </h2>
        <p className="mb-3 text-sm text-slate-500">
          Players visit them in this order.
        </p>
        <ol className="space-y-3">
          {stations.map((station, i) => (
            <StationCard
              key={station.stationId}
              station={station}
              number={i + 1}
              isLast={i === stations.length - 1}
              required={published}
              defaultOpen={station.stationId === addedId}
              onChange={(changes) => changeStation(station.stationId, changes)}
              onMove={(step) => moveStation(i, step)}
              onDelete={() =>
                setStations(stations.filter((s) => s.stationId !== station.stationId))
              }
            />
          ))}
        </ol>
        <button
          type="button"
          onClick={addStation}
          className="mt-3 w-full cursor-pointer rounded-xl border-2 border-dashed border-slate-300 py-4 text-sm font-semibold text-emerald-700 transition hover:border-emerald-700 hover:bg-emerald-50"
        >
          + Add station
        </button>
      </section>
    </form>
  );
}
