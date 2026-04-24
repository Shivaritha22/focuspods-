import { motion } from "framer-motion";
import type { AudioModeResult } from "../types";

interface Props {
  status: "idle" | "sampling" | "analyzing" | "done" | "error";
  result: AudioModeResult | null;
  error: string | null;
  onSample: () => void;
  onApply?: () => void;
}

const MODE_EMOJI: Record<string, string> = {
  library: "📚",
  cafe: "☕",
  lecture: "🎙️",
  dorm: "🛋️",
  outdoor: "🌳",
  quiet: "🤫",
};

export function AudioModeCard({ status, result, error, onSample, onApply }: Props) {
  return (
    <div className="rounded-3xl bg-white/80 backdrop-blur border border-bark/10 shadow p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg text-bark">Adaptive audio</h3>
          <p className="text-xs text-bark/60">
            Sample your environment — Claude picks a soundscape that helps.
          </p>
        </div>
        <button
          type="button"
          onClick={onSample}
          disabled={status === "sampling" || status === "analyzing"}
          className="rounded-full bg-bark text-dawn px-3 py-1.5 text-sm font-medium hover:bg-bark/85 transition disabled:opacity-60"
        >
          {status === "sampling"
            ? "Listening…"
            : status === "analyzing"
              ? "Thinking…"
              : "Sample 4s"}
        </button>
      </div>

      {error && (
        <div className="mt-3 text-sm text-rose-700 bg-rose-50 rounded-xl px-3 py-2">{error}</div>
      )}

      {result && status === "done" && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 rounded-2xl bg-emerald-50 border border-emerald-700/15 px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <span className="text-2xl">{MODE_EMOJI[result.mode] || "🎧"}</span>
            <span className="font-semibold text-bark">{result.label}</span>
          </div>
          <p className="text-sm text-bark/70 mt-1">{result.reasoning}</p>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs uppercase tracking-wide text-bark/50">
              Suggested: {result.suggestedSoundscape.replace(/_/g, " ")}
            </span>
            {onApply && (
              <button
                type="button"
                onClick={onApply}
                className="text-sm text-emerald-700 font-medium underline"
              >
                Apply →
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
