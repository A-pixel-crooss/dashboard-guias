type Tone = "neutral" | "good" | "warn" | "bad" | "hero";

const TONE_VALUE_CLASSES: Record<Tone, string> = {
  neutral: "text-[var(--ink)]",
  good: "text-[var(--good)]",
  warn: "text-[var(--warn)]",
  bad: "text-[var(--bad)]",
  hero: "text-[var(--accent)]",
};

export function StatCard({
  label,
  value,
  sublabel,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sublabel?: string;
  tone?: Tone;
}) {
  return (
    <div className="kpi-card">
      <p className="label-xs">{label}</p>
      <p className={`kpi-value mt-1 ${TONE_VALUE_CLASSES[tone]}`}>{value}</p>
      {sublabel && <p className="mt-1 text-xs text-[var(--muted)]">{sublabel}</p>}
    </div>
  );
}
