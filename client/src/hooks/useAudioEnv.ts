import { useCallback, useState } from "react";
import { api } from "../lib/api";
import type { AudioFeatures, AudioModeResult } from "../types";

interface AudioEnvState {
  status: "idle" | "sampling" | "analyzing" | "done" | "error";
  features: AudioFeatures | null;
  result: AudioModeResult | null;
  error: string | null;
}

const SAMPLE_DURATION_MS = 4000;

export function useAudioEnv() {
  const [state, setState] = useState<AudioEnvState>({
    status: "idle",
    features: null,
    result: null,
    error: null,
  });

  const sample = useCallback(async () => {
    setState({ status: "sampling", features: null, result: null, error: null });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const features = await captureFeatures(stream, SAMPLE_DURATION_MS);
      stream.getTracks().forEach((t) => t.stop());

      setState({ status: "analyzing", features, result: null, error: null });
      const result = await api.classifyAudio(features);
      setState({ status: "done", features, result, error: null });
      return { features, result };
    } catch (err) {
      const message = (err as Error).message || "Microphone unavailable";
      setState({ status: "error", features: null, result: null, error: message });
      throw err;
    }
  }, []);

  const reset = useCallback(() => {
    setState({ status: "idle", features: null, result: null, error: null });
  }, []);

  return { state, sample, reset };
}

async function captureFeatures(stream: MediaStream, durationMs: number): Promise<AudioFeatures> {
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);

  const time = new Float32Array(analyser.fftSize);
  const freq = new Float32Array(analyser.frequencyBinCount);

  const rmsSamples: number[] = [];
  const peakSamples: number[] = [];
  const lowMidSamples: number[] = [];
  const highSamples: number[] = [];
  const voicedSamples: number[] = [];

  const start = performance.now();
  const sampleRate = ctx.sampleRate;
  const binHz = sampleRate / analyser.fftSize;

  await new Promise<void>((resolve) => {
    function tick() {
      analyser.getFloatTimeDomainData(time);
      analyser.getFloatFrequencyData(freq); // dB

      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < time.length; i++) {
        const v = time[i];
        sumSq += v * v;
        const av = Math.abs(v);
        if (av > peak) peak = av;
      }
      const rms = Math.sqrt(sumSq / time.length);
      rmsSamples.push(rms);
      peakSamples.push(peak);

      // Convert dB freq into linear magnitudes (clamped) and bucket.
      let totalEnergy = 0;
      let lowMidEnergy = 0;
      let highEnergy = 0;
      let voicedEnergy = 0;
      for (let i = 0; i < freq.length; i++) {
        const db = freq[i];
        if (db <= -120) continue;
        const lin = Math.pow(10, db / 20);
        totalEnergy += lin;
        const hz = i * binHz;
        if (hz >= 80 && hz <= 1500) lowMidEnergy += lin;
        if (hz >= 4000) highEnergy += lin;
        if (hz >= 200 && hz <= 3500) voicedEnergy += lin; // speech band
      }
      if (totalEnergy > 0) {
        lowMidSamples.push(lowMidEnergy / totalEnergy);
        highSamples.push(highEnergy / totalEnergy);
        voicedSamples.push(voicedEnergy / totalEnergy);
      }

      if (performance.now() - start < durationMs) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(tick);
  });

  await ctx.close();

  const avg = (a: number[]) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0);
  const max = (a: number[]) => (a.length ? Math.max(...a) : 0);

  const avgRms = clamp01(avg(rmsSamples) * 4); // amplify so values are usefully spread
  const peakRms = clamp01(max(peakSamples));
  const dynamicRange = clamp01(peakRms - avgRms);
  const lowMid = clamp01(avg(lowMidSamples));
  const highEnergy = clamp01(avg(highSamples));
  const voicedRatio = clamp01(avg(voicedSamples));

  return { avgRms, peakRms, dynamicRange, lowMid, highEnergy, voicedRatio };
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
