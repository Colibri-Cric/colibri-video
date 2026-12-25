/* spending against a monthly limit; turns orange from 80 % */
export function Meter({ label, used, cap, text, of }: { label: string; used: number; cap: number; text: string; of: string }) {
  const p = cap ? Math.min(100, used / cap * 100) : 100;
  return <div className="card p-5"><p className="font-medium">{label}</p><p className="mb-2.5 mt-1 tabular-nums"><span className="text-2xl font-semibold tracking-tight">{text}</span> <span className="text-soft">{of}</span></p><div className="h-2 overflow-hidden rounded-full bg-press" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)} aria-valuetext={`${text} ${of}`}><div className="h-full rounded-full" style={{ width: `${p}%`, background: p >= 100 ? "var(--color-bad)" : p >= 80 ? "var(--color-amber)" : "var(--color-blue)" }} /></div></div>;
}
