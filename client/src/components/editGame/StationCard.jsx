import FormField from "./FormField";
import OptionCard from "./OptionCard";

const TASK_TYPES = [
  { id: "location", title: "📍 Location", text: "Players complete it by arriving." },
  { id: "text", title: "✏️ Text answer", text: "Players write an answer." },
  { id: "photo", title: "📷 Photo", text: "Players upload a photo." },
];

const smallButton =
  "cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40";

// תחנה אחת במסלול. הערכים נשמרים ב-EditGamePage, וכל שינוי עולה דרך onChange.
// הפתיחה והסגירה נעשות על ידי הדפדפן (details/summary).
export default function StationCard({
  station,
  number,
  isLast,
  required, // משחק שפורסם חייב תחנות מלאות, טיוטה לא
  defaultOpen,
  onChange,
  onMove,
  onDelete,
}) {
  const field = (name) => ({
    value: station[name],
    onChange: (e) => onChange({ [name]: e.target.value }),
  });
  const task = TASK_TYPES.find((t) => t.id === station.taskType);

  return (
    <li>
      <details
        open={defaultOpen}
        // שדה לא תקין בתחנה סגורה: פותחים אותה כדי שהדפדפן יוכל להציג את השגיאה
        onInvalidCapture={(e) => {
          e.currentTarget.open = true;
        }}
        className="group rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white">
            {number}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-slate-900">
              <bdi>{station.prompt || "New station"}</bdi>
            </span>
            <span className="block text-xs text-slate-500">{task?.title}</span>
          </span>
          <span aria-hidden="true" className="px-2 text-slate-400 transition group-open:rotate-180">
            ▾
          </span>
        </summary>

        <div className="space-y-5 border-t border-slate-100 p-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">Task type</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {TASK_TYPES.map((t) => (
                <OptionCard
                  key={t.id}
                  name={`taskType-${station.stationId}`}
                  value={t.id}
                  checked={station.taskType === t.id}
                  onChange={() => onChange({ taskType: t.id })}
                  title={t.title}
                  text={t.text}
                />
              ))}
            </div>
          </fieldset>

          <FormField
            label="Riddle or instructions"
            multiline
            rows={3}
            placeholder="What should players find or do?"
            required={required}
            {...field("prompt")}
          />
          <FormField
            label="Hint (optional)"
            placeholder="A little help for players who get stuck"
            {...field("hint")}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label="Latitude"
              type="number"
              step="any"
              min="-90"
              max="90"
              dir="ltr"
              required={required || station.lng !== ""}
              {...field("lat")}
            />
            <FormField
              label="Longitude"
              type="number"
              step="any"
              min="-180"
              max="180"
              dir="ltr"
              required={required || station.lat !== ""}
              {...field("lng")}
            />
            <FormField
              label="Radius (meters)"
              type="number"
              step="any"
              min="1"
              dir="ltr"
              required
              {...field("radiusM")}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
            <button type="button" disabled={number === 1} onClick={() => onMove(-1)} className={smallButton}>
              ↑ Move up
            </button>
            <button type="button" disabled={isLast} onClick={() => onMove(1)} className={smallButton}>
              ↓ Move down
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="ml-auto cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              Delete station
            </button>
          </div>
        </div>
      </details>
    </li>
  );
}
