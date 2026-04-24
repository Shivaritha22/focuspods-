import { Link, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { GardenCanvas } from "../components/GardenCanvas";
import { CommitmentInput } from "../components/CommitmentInput";
import { useAuth } from "../hooks/useAuth";
import { useGrove } from "../hooks/useGrove";
import { api } from "../lib/api";

export function Grove() {
  const { groveId } = useParams<{ groveId: string }>();
  const { user } = useAuth();
  const { grove, seeds, error } = useGrove(groveId);
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function handleSubmit(commitment: string, durationMin: number) {
    if (!user || !groveId) return;
    setStarting(true);
    setStartError(null);
    try {
      const res = await api.startSession({
        userId: user.id,
        groveId,
        commitment,
        durationSec: durationMin * 60,
      });
      navigate(`/focus/${res.seed.id}`, { state: { seed: res.seed, parsed: res.parsed } });
    } catch (err) {
      setStartError((err as Error).message);
    } finally {
      setStarting(false);
    }
  }

  if (!grove) {
    return (
      <div className="p-8 text-bark/60">
        {error ? <p className="text-rose-700">{error}</p> : "Loading grove…"}
      </div>
    );
  }

  const growing = seeds.filter((s) => s.status === "growing").length;
  const bloomed = seeds.filter((s) => s.status === "bloomed").length;

  return (
    <div className="min-h-screen px-4 sm:px-6 lg:px-10 py-6">
      <Link to="/" className="text-sm text-bark/60 hover:text-bark">
        ← Back to campus map
      </Link>

      <header className="mt-3 mb-6">
        <div className="flex items-center gap-3">
          <span className="text-4xl">{grove.emoji}</span>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl text-bark">{grove.name}</h1>
            <p className="text-bark/65 text-sm">{grove.description}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-4 text-sm text-bark/70">
          <span>🌱 {growing} focusing now</span>
          <span>🌸 {bloomed} bloomed today</span>
        </div>
      </header>

      <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
        <section>
          <h2 className="font-display text-xl text-bark mb-3">Live garden</h2>
          <GardenCanvas seeds={seeds} myUserId={user?.id} />
        </section>
        <section className="rounded-3xl bg-white/85 border border-bark/10 shadow p-5 h-fit sticky top-4">
          <h2 className="font-display text-xl text-bark mb-1">Plant a seed</h2>
          <p className="text-sm text-bark/60 mb-4">
            Tell the grove what you'll do. When you finish, your seed blooms for everyone here.
          </p>
          <CommitmentInput onSubmit={handleSubmit} disabled={starting} />
          {startError && (
            <div className="mt-3 text-sm text-rose-700 bg-rose-50 rounded-xl px-3 py-2">
              {startError}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
