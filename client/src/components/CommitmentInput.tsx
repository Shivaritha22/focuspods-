import { useState } from "react";

interface Props {
  onSubmit: (commitment: string, durationMin: number) => void | Promise<void>;
  disabled?: boolean;
}

const DURATION_PRESETS = [15, 25, 45, 60, 90];

export function CommitmentInput({ onSubmit, disabled }: Props) {
  const [commitment, setCommitment] = useState("");
  const [duration, setDuration] = useState(25);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commitment.trim() || disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(commitment.trim(), duration);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-bark/80">Plant your seed</span>
        <textarea
          rows={2}
          value={commitment}
          onChange={(e) => setCommitment(e.target.value)}
          placeholder="e.g. study compilers chapter 4 for an hour"
          className="mt-1 w-full rounded-2xl border border-bark/20 bg-white/80 px-4 py-3 text-bark placeholder-bark/40 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-300 resize-none"
          maxLength={200}
          disabled={disabled || submitting}
        />
      </label>

      <div>
        <span className="text-sm font-medium text-bark/80">Session length</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {DURATION_PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDuration(m)}
              className={[
                "rounded-full px-3 py-1.5 text-sm font-medium border transition",
                duration === m
                  ? "bg-bark text-dawn border-bark"
                  : "bg-white/70 text-bark border-bark/20 hover:border-bark/50",
              ].join(" ")}
              disabled={disabled || submitting}
            >
              {m} min
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={disabled || submitting || !commitment.trim()}
        className="w-full rounded-2xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-700/50 text-dawn font-semibold py-3 transition shadow-md"
      >
        {submitting ? "Planting…" : "Plant seed & start focus"}
      </button>
    </form>
  );
}
