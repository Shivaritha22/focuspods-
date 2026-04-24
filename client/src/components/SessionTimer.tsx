import { motion } from "framer-motion";
import type { Seed, ParsedCommitment } from "../types";

interface Props {
  seed: Seed;
  parsed: ParsedCommitment | null;
  remainingSec: number;
  onComplete: () => void;
  onAbandon: () => void;
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SessionTimer({ seed, parsed, remainingSec, onComplete, onAbandon }: Props) {
  const total = seed.durationSec;
  const progress = Math.max(0, Math.min(1, 1 - remainingSec / total));
  const done = remainingSec === 0 && seed.status === "growing";
  const bloomed = seed.status === "bloomed";

  return (
    <div className="rounded-3xl bg-white/80 backdrop-blur border border-bark/10 shadow-lg p-6 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <h2 className="font-display text-2xl text-bark">
          {bloomed ? "Bloomed 🌸" : done ? "Ready to bloom" : "In focus"}
        </h2>
        {parsed?.subject && (
          <span className="mt-1 inline-block bg-emerald-100 text-emerald-800 text-xs font-medium px-2.5 py-1 rounded-full">
            {parsed.subject}
          </span>
        )}
        <p className="mt-2 text-bark/80 max-w-md">{parsed?.goal || seed.commitment}</p>
        {parsed?.encouragement && !bloomed && (
          <p className="mt-1 text-sm text-bark/55 italic">"{parsed.encouragement}"</p>
        )}

        <div className="relative mt-6 h-44 w-44">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="#e7d6b1"
              strokeWidth="6"
            />
            <motion.circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="#3d5a3a"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={Math.PI * 2 * 45}
              animate={{ strokeDashoffset: Math.PI * 2 * 45 * (1 - progress) }}
              transition={{ duration: 1, ease: "linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {bloomed ? (
              <span className="text-5xl">🌸</span>
            ) : (
              <span className="font-display text-5xl text-bark tabular-nums">
                {fmt(remainingSec)}
              </span>
            )}
            <span className="text-xs uppercase tracking-widest text-bark/55 mt-1">
              {bloomed ? "complete" : done ? "tap bloom" : "remaining"}
            </span>
          </div>
        </div>

        <div className="mt-6 flex gap-3 flex-wrap justify-center">
          {!bloomed && (
            <button
              type="button"
              onClick={onComplete}
              disabled={!done}
              className="rounded-2xl bg-emerald-700 disabled:bg-emerald-700/40 hover:bg-emerald-800 text-dawn font-semibold px-6 py-3 transition shadow"
            >
              {done ? "🌸 Bloom my seed" : "Bloom (when timer ends)"}
            </button>
          )}
          {!bloomed && (
            <button
              type="button"
              onClick={onAbandon}
              className="rounded-2xl border border-bark/20 text-bark/70 hover:text-bark hover:border-bark/50 font-medium px-5 py-3 transition"
            >
              Abandon
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
