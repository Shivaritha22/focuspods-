import type {
  AudioFeatures,
  AudioModeResult,
  GroveDef,
  GroveSummary,
  ParsedCommitment,
  Seed,
  User,
} from "../types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed: ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => request<{ ok: boolean; claudeConfigured: boolean }>("/api/health"),

  login: (email: string, displayName: string) =>
    request<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, displayName }),
    }),

  groves: () => request<{ groves: GroveSummary[] }>("/api/groves"),

  grove: (id: string) =>
    request<{ grove: GroveDef; seeds: Seed[] }>(`/api/groves/${encodeURIComponent(id)}`),

  startSession: (input: {
    userId: string;
    groveId: string;
    commitment: string;
    durationSec?: number;
  }) =>
    request<{ seed: Seed; parsed: ParsedCommitment }>("/api/sessions/start", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  completeSession: (id: string) =>
    request<{ seed: Seed }>(`/api/sessions/${encodeURIComponent(id)}/complete`, {
      method: "POST",
    }),

  abandonSession: (id: string) =>
    request<{ seed: Seed }>(`/api/sessions/${encodeURIComponent(id)}/abandon`, {
      method: "POST",
    }),

  classifyAudio: (features: AudioFeatures) =>
    request<AudioModeResult>("/api/claude/audio", {
      method: "POST",
      body: JSON.stringify(features),
    }),

  parseCommitment: (commitment: string) =>
    request<ParsedCommitment>("/api/claude/commitment", {
      method: "POST",
      body: JSON.stringify({ commitment }),
    }),
};
