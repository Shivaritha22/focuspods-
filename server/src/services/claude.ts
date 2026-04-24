import Anthropic from "@anthropic-ai/sdk";

const apiKey = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-5";

let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!apiKey) return null;
  if (!client) client = new Anthropic({ apiKey });
  return client;
}

export interface ParsedCommitment {
  goal: string;
  subject?: string;
  durationMinutes: number;
  encouragement: string;
}

const COMMIT_SYSTEM = `You are FocusPods' study coach. A student types a casual commitment like "study compilers 1hr" or "finish problem set 4 in 90 minutes". Extract a structured study card.

Return STRICT JSON with these keys ONLY:
{
  "goal": "<concise rephrased goal, sentence case, no period, max 60 chars>",
  "subject": "<short subject tag like 'Compilers' or 'Calc III' or null if unclear>",
  "durationMinutes": <integer minutes, infer if missing, default 25>,
  "encouragement": "<one short, warm, sincere sentence (max 90 chars). No emojis.>"
}
No prose, no markdown, no code fences. JSON only.`;

export async function parseCommitment(commitment: string): Promise<ParsedCommitment> {
  const fallback: ParsedCommitment = {
    goal: commitment.trim().slice(0, 60) || "Focus session",
    durationMinutes: 25,
    encouragement: "Plant your seed. One good session is enough.",
  };
  const c = getClient();
  if (!c) return fallback;
  try {
    const resp = await c.messages.create({
      model: MODEL,
      max_tokens: 300,
      system: COMMIT_SYSTEM,
      messages: [{ role: "user", content: `Commitment: "${commitment}"` }],
    });
    const text = resp.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    const json = extractJson(text);
    if (!json) return fallback;
    return {
      goal: typeof json.goal === "string" ? json.goal.slice(0, 80) : fallback.goal,
      subject: typeof json.subject === "string" ? json.subject.slice(0, 40) : undefined,
      durationMinutes:
        typeof json.durationMinutes === "number" && json.durationMinutes > 0
          ? Math.min(180, Math.round(json.durationMinutes))
          : fallback.durationMinutes,
      encouragement:
        typeof json.encouragement === "string"
          ? json.encouragement.slice(0, 120)
          : fallback.encouragement,
    };
  } catch (err) {
    console.warn("[claude] parseCommitment failed, using fallback:", (err as Error).message);
    return fallback;
  }
}

export type AudioMode = "library" | "cafe" | "lecture" | "dorm" | "outdoor" | "quiet";

export interface AudioModeResult {
  mode: AudioMode;
  label: string;
  reasoning: string;
  suggestedSoundscape: "brown_noise" | "rain" | "lofi_cafe" | "forest" | "silence" | "white_noise";
}

const AUDIO_SYSTEM = `You are FocusPods' acoustic environment classifier. You receive a few seconds of audio summarized as compact features (computed in the browser via Web Audio API). Classify the likely study environment so the app can pick a soundscape.

Inputs you'll see:
- avgRms: average loudness 0..1
- peakRms: peak loudness 0..1
- dynamicRange: peakRms - avgRms (0..1)
- lowMid: relative energy in low/mid bands (0..1)
- highEnergy: relative energy in high frequency band (0..1)
- voicedRatio: rough estimate of how much energy looks speech-like (0..1)

Return STRICT JSON only:
{
  "mode": "library" | "cafe" | "lecture" | "dorm" | "outdoor" | "quiet",
  "label": "<short human label like 'Quiet library', 'Busy cafe', 'Lecture hall'>",
  "reasoning": "<one short sentence (max 120 chars), no emojis>",
  "suggestedSoundscape": "brown_noise" | "rain" | "lofi_cafe" | "forest" | "silence" | "white_noise"
}

Heuristics:
- avgRms < 0.05 and voicedRatio < 0.2 -> "quiet" or "library", soundscape "silence" or "brown_noise"
- voicedRatio > 0.4 with steady avgRms -> likely "lecture", soundscape "silence"
- voicedRatio between 0.2 and 0.5 with high lowMid -> "cafe", soundscape "lofi_cafe" or "rain"
- highEnergy > 0.5 and dynamicRange > 0.3 -> "dorm" or "outdoor"
- Pick the soundscape that helps the user focus given the noise.`;

export interface AudioFeatures {
  avgRms: number;
  peakRms: number;
  dynamicRange: number;
  lowMid: number;
  highEnergy: number;
  voicedRatio: number;
}

export async function classifyAudio(features: AudioFeatures): Promise<AudioModeResult> {
  const fallback: AudioModeResult = pickFallback(features);
  const c = getClient();
  if (!c) return fallback;
  try {
    const resp = await c.messages.create({
      model: MODEL,
      max_tokens: 250,
      system: AUDIO_SYSTEM,
      messages: [
        {
          role: "user",
          content: `Features: ${JSON.stringify(features)}`,
        },
      ],
    });
    const text = resp.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    const json = extractJson(text);
    if (!json) return fallback;
    const mode = (json.mode as AudioMode) || fallback.mode;
    return {
      mode,
      label: typeof json.label === "string" ? json.label.slice(0, 40) : fallback.label,
      reasoning:
        typeof json.reasoning === "string" ? json.reasoning.slice(0, 160) : fallback.reasoning,
      suggestedSoundscape: (json.suggestedSoundscape as AudioModeResult["suggestedSoundscape"]) ||
        fallback.suggestedSoundscape,
    };
  } catch (err) {
    console.warn("[claude] classifyAudio failed, using fallback:", (err as Error).message);
    return fallback;
  }
}

function pickFallback(f: AudioFeatures): AudioModeResult {
  if (f.avgRms < 0.04) {
    return {
      mode: "library",
      label: "Quiet space",
      reasoning: "Very low ambient sound detected.",
      suggestedSoundscape: "brown_noise",
    };
  }
  if (f.voicedRatio > 0.45) {
    return {
      mode: "lecture",
      label: "Lecture / speech",
      reasoning: "Speech-like energy dominates the sample.",
      suggestedSoundscape: "silence",
    };
  }
  if (f.lowMid > 0.5 && f.voicedRatio > 0.2) {
    return {
      mode: "cafe",
      label: "Cafe-ish",
      reasoning: "Mid-band hum with light chatter.",
      suggestedSoundscape: "lofi_cafe",
    };
  }
  if (f.highEnergy > 0.5) {
    return {
      mode: "outdoor",
      label: "Bright / outdoor",
      reasoning: "High-frequency energy suggests open space.",
      suggestedSoundscape: "forest",
    };
  }
  return {
    mode: "dorm",
    label: "Dorm-ish",
    reasoning: "General ambient environment.",
    suggestedSoundscape: "white_noise",
  };
}

function extractJson(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  const jsonText = candidate.slice(start, end + 1);
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}

export function isClaudeConfigured(): boolean {
  return Boolean(apiKey);
}
