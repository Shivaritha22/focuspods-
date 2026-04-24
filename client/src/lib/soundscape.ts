// Procedural soundscape engine — no audio files required.
// Generates pleasant ambient loops for focus using the Web Audio API.

export type SoundscapeId =
  | "brown_noise"
  | "rain"
  | "lofi_cafe"
  | "forest"
  | "silence"
  | "white_noise";

export interface SoundscapeMeta {
  id: SoundscapeId;
  label: string;
  hint: string;
}

export const SOUNDSCAPES: SoundscapeMeta[] = [
  { id: "brown_noise", label: "Brown noise", hint: "Warm, deep, focus-friendly hush" },
  { id: "rain", label: "Soft rain", hint: "Gentle rain on a window" },
  { id: "lofi_cafe", label: "Cafe hum", hint: "Warm chatter & dish clinks" },
  { id: "forest", label: "Forest", hint: "Distant wind through leaves" },
  { id: "white_noise", label: "White noise", hint: "Even masking sound" },
  { id: "silence", label: "Silence", hint: "No sound, just focus" },
];

export class SoundscapePlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: { stop: () => void }[] = [];
  private current: SoundscapeId | null = null;
  private targetVolume = 0.4;

  async play(id: SoundscapeId) {
    this.stop();
    if (id === "silence") {
      this.current = id;
      return;
    }
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") await this.ctx.resume();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.fadeTo(this.targetVolume, 0.6);

    switch (id) {
      case "brown_noise":
        this.startBrownNoise();
        break;
      case "white_noise":
        this.startWhiteNoise();
        break;
      case "rain":
        this.startRain();
        break;
      case "lofi_cafe":
        this.startCafe();
        break;
      case "forest":
        this.startForest();
        break;
    }
    this.current = id;
  }

  setVolume(v: number) {
    this.targetVolume = Math.min(1, Math.max(0, v));
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(this.targetVolume, this.ctx.currentTime + 0.2);
    }
  }

  stop() {
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.linearRampToValueAtTime(0, now + 0.4);
    }
    setTimeout(() => {
      for (const n of this.nodes) {
        try {
          n.stop();
        } catch {
          /* ignore */
        }
      }
      this.nodes = [];
      this.master?.disconnect();
      this.master = null;
    }, 450);
    this.current = null;
  }

  getCurrent(): SoundscapeId | null {
    return this.current;
  }

  private fadeTo(target: number, seconds: number) {
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.linearRampToValueAtTime(target, now + seconds);
  }

  private createNoiseBuffer(seconds = 2): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private startNoiseSource(buf: AudioBuffer): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  private startBrownNoise() {
    const ctx = this.ctx!;
    const src = this.startNoiseSource(this.createNoiseBuffer(3));
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 600;
    const gain = ctx.createGain();
    gain.gain.value = 1.4;
    src.connect(lp).connect(gain).connect(this.master!);
    src.start();
    this.nodes.push({ stop: () => src.stop() });
  }

  private startWhiteNoise() {
    const ctx = this.ctx!;
    const src = this.startNoiseSource(this.createNoiseBuffer(3));
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 6000;
    src.connect(lp).connect(this.master!);
    src.start();
    this.nodes.push({ stop: () => src.stop() });
  }

  private startRain() {
    const ctx = this.ctx!;
    // Pink-ish noise base
    const src = this.startNoiseSource(this.createNoiseBuffer(4));
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 800;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3500;
    const baseGain = ctx.createGain();
    baseGain.gain.value = 0.6;
    src.connect(hp).connect(lp).connect(baseGain).connect(this.master!);
    src.start();
    this.nodes.push({ stop: () => src.stop() });

    // Random "drop" ticks
    let alive = true;
    const scheduleDrop = () => {
      if (!alive || !this.ctx || !this.master) return;
      const t = ctx.currentTime;
      const burstSrc = this.startNoiseSource(this.createNoiseBuffer(0.15));
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1500 + Math.random() * 2000;
      bp.Q.value = 1.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06 + Math.random() * 0.05, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.18);
      burstSrc.connect(bp).connect(g).connect(this.master!);
      burstSrc.start(t);
      burstSrc.stop(t + 0.2);
      const next = 80 + Math.random() * 240;
      setTimeout(scheduleDrop, next);
    };
    scheduleDrop();
    this.nodes.push({
      stop: () => {
        alive = false;
      },
    });
  }

  private startCafe() {
    const ctx = this.ctx!;
    // Low murmur (rumble) + filtered noise to suggest chatter.
    const rumbleSrc = this.startNoiseSource(this.createNoiseBuffer(3));
    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = "lowpass";
    rumbleLp.frequency.value = 350;
    const rumbleG = ctx.createGain();
    rumbleG.gain.value = 0.7;
    rumbleSrc.connect(rumbleLp).connect(rumbleG).connect(this.master!);
    rumbleSrc.start();
    this.nodes.push({ stop: () => rumbleSrc.stop() });

    const chatterSrc = this.startNoiseSource(this.createNoiseBuffer(3));
    const chatterBp = ctx.createBiquadFilter();
    chatterBp.type = "bandpass";
    chatterBp.frequency.value = 1200;
    chatterBp.Q.value = 0.8;
    const chatterG = ctx.createGain();
    chatterG.gain.value = 0.35;
    chatterSrc.connect(chatterBp).connect(chatterG).connect(this.master!);
    chatterSrc.start();
    this.nodes.push({ stop: () => chatterSrc.stop() });

    // Gentle LFO on chatter gain to feel alive.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.2;
    lfoGain.gain.value = 0.15;
    lfo.connect(lfoGain).connect(chatterG.gain);
    lfo.start();
    this.nodes.push({ stop: () => lfo.stop() });

    // Rare clink.
    let alive = true;
    const scheduleClink = () => {
      if (!alive || !this.ctx || !this.master) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 1800 + Math.random() * 800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3);
      osc.connect(g).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.35);
      const next = 4000 + Math.random() * 6000;
      setTimeout(scheduleClink, next);
    };
    scheduleClink();
    this.nodes.push({
      stop: () => {
        alive = false;
      },
    });
  }

  private startForest() {
    const ctx = this.ctx!;
    const src = this.startNoiseSource(this.createNoiseBuffer(4));
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1200;
    const g = ctx.createGain();
    g.gain.value = 0.45;
    src.connect(lp).connect(g).connect(this.master!);
    src.start();
    this.nodes.push({ stop: () => src.stop() });

    // Wind LFO via filter sweep
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 600;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();
    this.nodes.push({ stop: () => lfo.stop() });

    // Occasional bird-like chirps.
    let alive = true;
    const scheduleChirp = () => {
      if (!alive || !this.ctx || !this.master) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const startF = 2200 + Math.random() * 1400;
      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.exponentialRampToValueAtTime(startF * 1.4, t + 0.12);
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(0.04, t + 0.02);
      gn.gain.exponentialRampToValueAtTime(0.0005, t + 0.18);
      osc.connect(gn).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.2);
      const next = 6000 + Math.random() * 12000;
      setTimeout(scheduleChirp, next);
    };
    scheduleChirp();
    this.nodes.push({
      stop: () => {
        alive = false;
      },
    });
  }
}

let singleton: SoundscapePlayer | null = null;
export function getSoundscapePlayer(): SoundscapePlayer {
  if (!singleton) singleton = new SoundscapePlayer();
  return singleton;
}
