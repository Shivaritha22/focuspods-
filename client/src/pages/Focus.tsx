import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { SessionTimer } from "../components/SessionTimer";
import { AudioModeCard } from "../components/AudioModeCard";
import { MusicPlayer } from "../components/MusicPlayer";
import { LectureFocusPlayer } from "../components/LectureFocusPlayer";
import { api } from "../lib/api";
import type { ParsedCommitment, Seed } from "../types";
import { useAudioEnv } from "../hooks/useAudioEnv";
import {
  type SoundscapeId,
  getSoundscapePlayer,
} from "../lib/soundscape";

interface RouteState {
  seed?: Seed;
  parsed?: ParsedCommitment;
}

export function Focus() {
  const { seedId } = useParams<{ seedId: string }>();
  const location = useLocation();
  const initial = (location.state || {}) as RouteState;
  const navigate = useNavigate();

  const [seed, setSeed] = useState<Seed | null>(initial.seed ?? null);
  const [parsed] = useState<ParsedCommitment | null>(initial.parsed ?? null);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    initial.seed ? Math.max(0, Math.round((initial.seed.endsAt - Date.now()) / 1000)) : 0,
  );
  const [error, setError] = useState<string | null>(null);
  const [bloomCelebrate, setBloomCelebrate] = useState(false);

  const [activeSoundscape, setActiveSoundscape] = useState<SoundscapeId | null>(null);
  const audioEnv = useAudioEnv();

  const tickRef = useRef<number | null>(null);

  // Fetch seed if not in route state.
  useEffect(() => {
    if (seed || !seedId) return;
    let mounted = true;
    fetch(`/api/sessions/${encodeURIComponent(seedId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!mounted) return;
        if (data?.seed) {
          setSeed(data.seed);
          setRemainingSec(Math.max(0, Math.round((data.seed.endsAt - Date.now()) / 1000)));
        } else {
          setError("Session not found.");
        }
      })
      .catch((err) => mounted && setError(err.message));
    return () => {
      mounted = false;
    };
  }, [seed, seedId]);

  // Tick countdown.
  useEffect(() => {
    if (!seed || seed.status !== "growing") return;
    if (tickRef.current) window.clearInterval(tickRef.current);
    tickRef.current = window.setInterval(() => {
      if (!seed) return;
      const r = Math.max(0, Math.round((seed.endsAt - Date.now()) / 1000));
      setRemainingSec(r);
    }, 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, [seed]);

  // Stop soundscape when leaving page.
  useEffect(() => {
    return () => {
      getSoundscapePlayer().stop();
    };
  }, []);

  async function handleComplete() {
    if (!seed) return;
    try {
      const res = await api.completeSession(seed.id);
      setSeed(res.seed);
      setBloomCelebrate(true);
      setTimeout(() => setBloomCelebrate(false), 4000);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleAbandon() {
    if (!seed) return;
    try {
      await api.abandonSession(seed.id);
      navigate(`/grove/${seed.groveId}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleSampleAudio() {
    try {
      await audioEnv.sample();
    } catch {
      /* error already in state */
    }
  }

  function applySuggested() {
    const id = audioEnv.state.result?.suggestedSoundscape;
    if (!id) return;
    setActiveSoundscape(id);
  }

  if (error || !seed) {
    return (
      <div className="p-8 text-bark/65">
        <Link to="/" className="text-sm text-bark/60 hover:text-bark">
          ← Back to campus map
        </Link>
        <p className="mt-4">{error || "Loading session…"}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 sm:px-6 lg:px-10 py-6 relative">
      {bloomCelebrate && <BloomBurst />}

      <Link
        to={`/grove/${seed.groveId}`}
        className="text-sm text-bark/60 hover:text-bark"
      >
        ← Back to grove
      </Link>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-6 mt-3">
        <div>
          <SessionTimer
            seed={seed}
            parsed={parsed}
            remainingSec={remainingSec}
            onComplete={handleComplete}
            onAbandon={handleAbandon}
          />

          {seed.status === "bloomed" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 rounded-3xl bg-emerald-50 border border-emerald-700/15 p-5 text-center"
            >
              <div className="text-3xl mb-1">🌸</div>
              <h3 className="font-display text-xl text-bark">Your seed bloomed.</h3>
              <p className="text-sm text-bark/65 mt-1">
                Your flower is now in the {seed.groveId} garden for everyone there to see.
              </p>
              <Link
                to={`/grove/${seed.groveId}`}
                className="inline-block mt-3 text-emerald-700 font-medium underline"
              >
                See it in the garden →
              </Link>
            </motion.div>
          )}
        </div>

        <div className="space-y-4">
          <LectureFocusPlayer compact />
          <AudioModeCard
            status={audioEnv.state.status}
            result={audioEnv.state.result}
            error={audioEnv.state.error}
            onSample={handleSampleAudio}
            onApply={audioEnv.state.result ? applySuggested : undefined}
          />
          <MusicPlayer active={activeSoundscape} onChange={setActiveSoundscape} />
        </div>
      </div>
    </div>
  );
}

function BloomBurst() {
  const petals = Array.from({ length: 18 });
  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      {petals.map((_, i) => {
        const angle = (i / petals.length) * Math.PI * 2;
        const distance = 280 + Math.random() * 200;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 0], x, y, scale: 1.2 }}
            transition={{ duration: 2.6, ease: "easeOut" }}
            className="absolute left-1/2 top-1/2 text-3xl"
            style={{ transform: "translate(-50%,-50%)" }}
          >
            🌸
          </motion.div>
        );
      })}
    </div>
  );
}
