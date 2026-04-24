import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import type { ParsedCommitment, Seed } from "../types";

export interface SessionState {
  seed: Seed | null;
  parsed: ParsedCommitment | null;
  remainingSec: number;
  starting: boolean;
  error: string | null;
}

export function useSession() {
  const [state, setState] = useState<SessionState>({
    seed: null,
    parsed: null,
    remainingSec: 0,
    starting: false,
    error: null,
  });
  const tickRef = useRef<number | null>(null);

  const start = useCallback(
    async (input: {
      userId: string;
      groveId: string;
      commitment: string;
      durationSec?: number;
    }) => {
      setState((s) => ({ ...s, starting: true, error: null }));
      try {
        const res = await api.startSession(input);
        const remaining = Math.max(0, Math.round((res.seed.endsAt - Date.now()) / 1000));
        setState({
          seed: res.seed,
          parsed: res.parsed,
          remainingSec: remaining,
          starting: false,
          error: null,
        });
        return res;
      } catch (err) {
        setState((s) => ({ ...s, starting: false, error: (err as Error).message }));
        throw err;
      }
    },
    [],
  );

  const complete = useCallback(async () => {
    if (!state.seed) return;
    const res = await api.completeSession(state.seed.id);
    setState((s) => ({ ...s, seed: res.seed, remainingSec: 0 }));
    return res.seed;
  }, [state.seed]);

  const abandon = useCallback(async () => {
    if (!state.seed) return;
    const res = await api.abandonSession(state.seed.id);
    setState({
      seed: null,
      parsed: null,
      remainingSec: 0,
      starting: false,
      error: null,
    });
    return res.seed;
  }, [state.seed]);

  const reset = useCallback(() => {
    setState({ seed: null, parsed: null, remainingSec: 0, starting: false, error: null });
  }, []);

  useEffect(() => {
    if (!state.seed || state.seed.status !== "growing") {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    if (tickRef.current) window.clearInterval(tickRef.current);
    tickRef.current = window.setInterval(() => {
      setState((s) => {
        if (!s.seed) return s;
        const remaining = Math.max(0, Math.round((s.seed.endsAt - Date.now()) / 1000));
        return { ...s, remainingSec: remaining };
      });
    }, 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, [state.seed]);

  return { state, start, complete, abandon, reset };
}
