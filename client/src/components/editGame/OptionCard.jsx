// כפתור רדיו בצורת כרטיס (לבחירת סטטוס או סוג משימה)
export default function OptionCard({ title, text, ...props }) {
  return (
    <label className="cursor-pointer rounded-lg border border-slate-200 p-3 transition hover:bg-slate-50 has-checked:border-emerald-700 has-checked:bg-emerald-50 has-checked:ring-1 has-checked:ring-emerald-700 has-focus-visible:ring-2 has-focus-visible:ring-emerald-700">
      <input type="radio" className="sr-only" {...props} />
      <span className="block text-sm font-medium text-slate-900">{title}</span>
      <span className="mt-0.5 block text-xs text-slate-500">{text}</span>
    </label>
  );
}
