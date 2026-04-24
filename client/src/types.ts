export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: number;
}

export type SeedStatus = "growing" | "bloomed" | "wilted";

export interface Seed {
  id: string;
  groveId: string;
  userId: string;
  userName: string;
  commitment: string;
  parsedGoal?: string;
  parsedSubject?: string;
  durationSec: number;
  startedAt: number;
  endsAt: number;
  completedAt?: number;
  status: SeedStatus;
}

export interface GroveDef {
  id: string;
  name: string;
  shortName: string;
  description: string;
  emoji: string;
  coords: [number, number];
  hue: string;
}

export interface GroveSummary extends GroveDef {
  growing: number;
  bloomed: number;
  recentBloom?: number;
}

export interface ParsedCommitment {
  goal: string;
  subject?: string;
  durationMinutes: number;
  encouragement: string;
}

export type AudioMode = "library" | "cafe" | "lecture" | "dorm" | "outdoor" | "quiet";

export interface AudioModeResult {
  mode: AudioMode;
  label: string;
  reasoning: string;
  suggestedSoundscape:
    | "brown_noise"
    | "rain"
    | "lofi_cafe"
    | "forest"
    | "silence"
    | "white_noise";
}

export interface AudioFeatures {
  avgRms: number;
  peakRms: number;
  dynamicRange: number;
  lowMid: number;
  highEnergy: number;
  voicedRatio: number;
}
