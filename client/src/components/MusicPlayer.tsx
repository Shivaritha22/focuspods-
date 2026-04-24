import { useEffect, useState } from "react";
import {
  SOUNDSCAPES,
  getSoundscapePlayer,
  type SoundscapeId,
} from "../lib/soundscape";

interface Props {
  active: SoundscapeId | null;
  onChange: (id: SoundscapeId | null) => void;
}

export function MusicPlayer({ active, onChange }: Props) {
  const [volume, setVolume] = useState(0.4);
  const player = getSoundscapePlayer();

  useEffect(() => {
    player.setVolume(volume);
  }, [volume, player]);

  useEffect(() => {
    if (active) player.play(active);
    else player.stop();
    return () => {
      // do not stop on unmount; let player persist across pages
    };
  }, [active, player]);

  return (
    <div className="rounded-3xl bg-white/80 backdrop-blur border border-bark/10 shadow p-5">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="font-display text-lg text-bark">Forest music</h3>
          <p className="text-xs text-bark/60">Calm soundscapes generated live in your browser.</p>
        </div>
        {active && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-xs text-bark/60 hover:text-bark underline"
          >
            stop
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {SOUNDSCAPES.map((s) => {
          const isActive = active === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange(s.id)}
              className={[
                "text-left rounded-2xl px-3 py-2 border transition",
                isActive
                  ? "bg-emerald-700 text-dawn border-emerald-700 shadow"
                  : "bg-white/70 border-bark/15 text-bark hover:border-bark/40",
              ].join(" ")}
            >
              <div className="font-medium text-sm">{s.label}</div>
              <div className={["text-[11px]", isActive ? "text-dawn/80" : "text-bark/55"].join(" ")}>
                {s.hint}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <label className="flex items-center gap-3 text-xs text-bark/65">
          Volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="flex-1 accent-emerald-700"
          />
          <span className="tabular-nums w-8 text-right">{Math.round(volume * 100)}</span>
        </label>
      </div>
    </div>
  );
}
