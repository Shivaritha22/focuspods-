import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { getSocket } from "../lib/socket";
import type { GroveDef, Seed } from "../types";

export function useGrove(groveId: string | undefined) {
  const [grove, setGrove] = useState<GroveDef | null>(null);
  const [seeds, setSeeds] = useState<Seed[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!groveId) return;
    let mounted = true;
    api
      .grove(groveId)
      .then((res) => {
        if (!mounted) return;
        setGrove(res.grove);
        setSeeds(res.seeds);
      })
      .catch((err) => mounted && setError(err.message));

    const s = getSocket();
    s.emit("grove:join", groveId);

    const upsert = (seed: Seed) => {
      if (seed.groveId !== groveId) return;
      setSeeds((prev) => {
        const idx = prev.findIndex((p) => p.id === seed.id);
        if (idx === -1) return [seed, ...prev];
        const copy = prev.slice();
        copy[idx] = seed;
        return copy;
      });
    };
    const onWilt = (seed: Seed) => {
      if (seed.groveId !== groveId) return;
      setSeeds((prev) => prev.filter((p) => p.id !== seed.id));
    };

    s.on("seed:created", upsert);
    s.on("seed:bloomed", upsert);
    s.on("seed:wilted", onWilt);

    return () => {
      mounted = false;
      s.emit("grove:leave", groveId);
      s.off("seed:created", upsert);
      s.off("seed:bloomed", upsert);
      s.off("seed:wilted", onWilt);
    };
  }, [groveId]);

  return { grove, seeds, error };
}
