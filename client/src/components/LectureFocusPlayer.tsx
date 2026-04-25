import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { LectureAudioEngine, type LectureAudioMeters } from "../lib/lectureAudio";
import { api } from "../lib/api";
import type { AudioModeResult } from "../types";

interface Props {
  compact?: boolean;
}

const MODE_LABEL: Record<string, string> = {
  library: "Library / quiet",
  cafe: "Cafe / chatter",
  lecture: "Lecture hall",
  dorm: "Dorm / casual",
  outdoor: "Outdoor / open",
  quiet: "Very quiet",
};

export function LectureFocusPlayer({ compact }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<LectureAudioEngine | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [focusOn, setFocusOn] = useState(true);
  const [micOn, setMicOn] = useState(false);
  const [meters, setMeters] = useState<LectureAudioMeters>({
    ambientRms: 0,
    makeupGainDb: 0,
    focusOn: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [profile, setProfile] = useState<AudioModeResult | null>(null);

  // Lazy create engine on first attach (after user gesture).
  const ensureEngine = useCallback(async () => {
    if (!videoRef.current) return null;
    if (!engineRef.current) {
      engineRef.current = new LectureAudioEngine();
    }
    await engineRef.current.attach(videoRef.current);
    return engineRef.current;
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const off = eng.onMeter((m) => setMeters(m));
    return off;
  }, [videoUrl]);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(f);
    setVideoUrl(url);
    setFileName(f.name);
    setError(null);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("video/") && !f.type.startsWith("audio/")) {
      setError("Please drop a video or audio file.");
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(f);
    setVideoUrl(url);
    setFileName(f.name);
    setError(null);
  }

  async function handlePlay() {
    try {
      await ensureEngine();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleToggleFocus() {
    const next = !focusOn;
    setFocusOn(next);
    const eng = await ensureEngine();
    eng?.setFocusOn(next);
    if (next && !micOn) await handleEnableMic();
  }

  async function handleEnableMic() {
    try {
      const eng = await ensureEngine();
      if (!eng) return;
      await eng.startMic();
      setMicOn(true);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function handleDisableMic() {
    engineRef.current?.stopMic();
    setMicOn(false);
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const eng = await ensureEngine();
      if (!eng) return;
      if (!micOn) await eng.startMic();
      // Sample ~3s of meters.
      const samples: number[] = [];
      const off = eng.onMeter((m) => samples.push(m.ambientRms));
      await new Promise((r) => setTimeout(r, 3000));
      off();
      const avgRms = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 0;
      const peakRms = samples.length ? Math.max(...samples) : 0;
      const features = {
        avgRms: clamp01(avgRms * 4),
        peakRms: clamp01(peakRms * 4),
        dynamicRange: clamp01(peakRms - avgRms),
        lowMid: 0.4,
        highEnergy: 0.3,
        voicedRatio: 0.3,
      };
      const result = await api.classifyAudio(features);
      setProfile(result);
      eng.applyProfile(result.mode);
      setMicOn(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  }

  const ambientPct = useMemo(
    () => Math.min(100, Math.round(meters.ambientRms * 600)),
    [meters.ambientRms],
  );
  const boostPct = useMemo(
    () => Math.min(100, Math.round((meters.makeupGainDb / 8) * 100)),
    [meters.makeupGainDb],
  );

  return (
    <div className="rounded-3xl bg-white/85 backdrop-blur border border-bark/10 shadow p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl text-bark">Lecture focus mode</h3>
          <p className="text-sm text-bark/60">
            Drop a video. We boost speech + auto-raise volume when your room gets noisy, so the
            lecture cuts through.
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleFocus}
          className={[
            "rounded-full px-3 py-1.5 text-xs font-semibold border transition shrink-0",
            focusOn
              ? "bg-emerald-700 text-dawn border-emerald-700"
              : "bg-white text-bark border-bark/30",
          ].join(" ")}
        >
          {focusOn ? "Focus ON" : "Focus OFF"}
        </button>
      </header>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        className="mt-4 rounded-2xl border-2 border-dashed border-bark/15 bg-emerald-50/40 p-3"
      >
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            playsInline
            crossOrigin="anonymous"
            onPlay={handlePlay}
            className="w-full max-h-[280px] rounded-xl bg-black"
          />
        ) : (
          <label className="flex flex-col items-center justify-center text-center py-6 cursor-pointer">
            <span className="text-3xl mb-2">🎥</span>
            <span className="text-sm font-medium text-bark/80">
              Drag a 10s lecture clip here, or click to choose
            </span>
            <span className="text-xs text-bark/50 mt-1">MP4, WebM, MOV — anything &lt;100MB</span>
            <input
              type="file"
              accept="video/*,audio/*"
              className="hidden"
              onChange={onPickFile}
            />
          </label>
        )}
        {fileName && (
          <div className="mt-2 text-xs text-bark/55 flex items-center justify-between">
            <span>{fileName}</span>
            <label className="cursor-pointer underline hover:text-bark">
              swap file
              <input
                type="file"
                accept="video/*,audio/*"
                className="hidden"
                onChange={onPickFile}
              />
            </label>
          </div>
        )}
      </div>

      {!compact && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Meter label="Room noise" pct={ambientPct} hue="rose" />
          <Meter label="Lecture boost" pct={boostPct} hue="emerald" suffix={`${meters.makeupGainDb.toFixed(1)} dB`} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!micOn ? (
          <button
            type="button"
            onClick={handleEnableMic}
            className="rounded-full bg-bark text-dawn px-3 py-1.5 text-sm font-medium"
          >
            🎤 Enable adaptive mic
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDisableMic}
            className="rounded-full bg-white border border-bark/30 text-bark px-3 py-1.5 text-sm"
          >
            stop mic
          </button>
        )}
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing}
          className="rounded-full bg-emerald-700 disabled:bg-emerald-700/60 text-dawn px-3 py-1.5 text-sm font-medium"
        >
          {analyzing ? "Listening 3s…" : "Tune for this room"}
        </button>
      </div>

      {profile && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 rounded-2xl bg-emerald-50 border border-emerald-700/15 px-4 py-3 text-sm"
        >
          <div className="font-medium text-bark">
            {MODE_LABEL[profile.mode] || profile.label} — preset applied
          </div>
          <p className="text-bark/65 text-xs mt-1">{profile.reasoning}</p>
        </motion.div>
      )}

      {error && (
        <div className="mt-3 text-sm text-rose-700 bg-rose-50 rounded-xl px-3 py-2">{error}</div>
      )}

      <p className="text-[11px] text-bark/45 mt-4">
        Tip: use headphones for the cleanest demo. The mic measures your real room — speak or clap
        and watch the boost meter ramp up.
      </p>
    </div>
  );
}

function Meter({
  label,
  pct,
  hue,
  suffix,
}: {
  label: string;
  pct: number;
  hue: "rose" | "emerald";
  suffix?: string;
}) {
  const fillClass = hue === "rose" ? "bg-rose-500" : "bg-emerald-600";
  return (
    <div className="rounded-2xl bg-bark/5 px-3 py-2">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-bark/55">
        <span>{label}</span>
        {suffix && <span className="tabular-nums">{suffix}</span>}
      </div>
      <div className="mt-1 h-2 rounded-full bg-bark/10 overflow-hidden">
        <div
          className={`h-full ${fillClass} transition-[width] duration-100`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
