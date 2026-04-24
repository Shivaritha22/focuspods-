import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { getSocket } from "../lib/socket";
import type { GroveSummary } from "../types";

export function useGroves() {
  const [groves, setGroves] = useState<GroveSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    api
      .groves()
      .then((res) => mounted && setGroves(res.groves))
      .catch((err) => mounted && setError(err.message));

    const s = getSocket();
    const refresh = () => {
      api
        .groves()
        .then((res) => mounted && setGroves(res.groves))
        .catch(() => {});
    };
    s.on("groves:update", refresh);
    s.on("seed:created", refresh);
    s.on("seed:bloomed", refresh);
    s.on("seed:wilted", refresh);

    return () => {
      mounted = false;
      s.off("groves:update", refresh);
      s.off("seed:created", refresh);
      s.off("seed:bloomed", refresh);
      s.off("seed:wilted", refresh);
    };
  }, []);

  return { groves, error };
}
