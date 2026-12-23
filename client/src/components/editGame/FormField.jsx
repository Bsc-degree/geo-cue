// שדה טופס עם תווית. multiline הופך אותו ל-textarea
export default function FormField({ label, multiline, ...props }) {
  const Input = multiline ? "textarea" : "input";
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <Input
        dir="auto"
        {...props}
        className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/10"
      />
    </label>
  );
}
