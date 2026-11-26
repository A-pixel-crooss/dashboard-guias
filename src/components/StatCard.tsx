type Tone = "neutral" | "good" | "warn" | "bad";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "border-zinc-200 dark:border-zinc-800",
  good: "border-emerald-200 dark:border-emerald-900",
  warn: "border-amber-200 dark:border-amber-900",
  bad: "border-rose-200 dark:border-rose-900",
};

const TONE_VALUE_CLASSES: Record<Tone, string> = {
  neutral: "text-zinc-900 dark:text-zinc-50",
  good: "text-emerald-700 dark:text-emerald-400",
  warn: "text-amber-700 dark:text-amber-400",
  bad: "text-rose-700 dark:text-rose-400",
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
    <div
      className={`rounded-xl border bg-white dark:bg-zinc-900 p-4 shadow-sm ${TONE_CLASSES[tone]}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-semibold ${TONE_VALUE_CLASSES[tone]}`}>{value}</p>
      {sublabel && (
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{sublabel}</p>
      )}
    </div>
  );
}
