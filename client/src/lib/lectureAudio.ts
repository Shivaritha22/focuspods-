// Adaptive lecture playback engine.
//
// Routes a <video> element through Web Audio:
//
//   src -> [speechEQ peak +5dB @ 2.5kHz] -> [DynamicsCompressor]
//       -> [makeupGain (auto-driven by mic ambient RMS)] -> destination
//
// Continuously samples the mic to estimate room ambient loudness. When the
// room gets louder, makeupGain ramps up (clamped) so the lecture cuts through.
// When it's quiet, gain settles back. Speech EQ + DRC together make speech
// consonants more intelligible without nuking dynamic range.

export interface LectureAudioMeters {
  ambientRms: number; // 0..1 (smoothed)
  makeupGainDb: number; // current applied gain in dB
  focusOn: boolean;
}

export interface LectureAudioOptions {
  // Multiplier on smoothed ambient RMS that controls how aggressively we boost.
  // Higher = more compensation per dB of room noise.
  responsiveness?: number;
  // Hard caps on makeup gain (linear).
  minGain?: number;
  maxGain?: number;
  // Speech EQ peak gain in dB while focus is ON.
  speechEqDb?: number;
  // Compressor settings while focus is ON.
  compressorThresholdDb?: number;
  compressorRatio?: number;
}

export class LectureAudioEngine {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private speechEq: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private makeupGain: GainNode | null = null;

  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micBuf: Float32Array<ArrayBuffer> | null = null;

  private rafId: number | null = null;
  private smoothedAmbient = 0;
  private currentMakeup = 1.0;
  private focusOn = true;
  private opts: Required<LectureAudioOptions>;

  private listeners = new Set<(m: LectureAudioMeters) => void>();
  private boundEl: HTMLMediaElement | null = null;

  constructor(opts: LectureAudioOptions = {}) {
    this.opts = {
      responsiveness: opts.responsiveness ?? 4.0,
      minGain: opts.minGain ?? 0.8,
      maxGain: opts.maxGain ?? 2.6,
      speechEqDb: opts.speechEqDb ?? 5,
      compressorThresholdDb: opts.compressorThresholdDb ?? -22,
      compressorRatio: opts.compressorRatio ?? 5,
    };
  }

  async attach(videoEl: HTMLMediaElement) {
    if (this.boundEl === videoEl && this.ctx) return;
    await this.dispose();
    this.boundEl = videoEl;

    const ctx = new AudioContext();
    this.ctx = ctx;
    if (ctx.state === "suspended") await ctx.resume();

    this.source = ctx.createMediaElementSource(videoEl);

    this.speechEq = ctx.createBiquadFilter();
    this.speechEq.type = "peaking";
    this.speechEq.frequency.value = 2500;
    this.speechEq.Q.value = 0.7;
    this.speechEq.gain.value = this.focusOn ? this.opts.speechEqDb : 0;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = this.focusOn ? this.opts.compressorThresholdDb : 0;
    this.compressor.knee.value = 8;
    this.compressor.ratio.value = this.focusOn ? this.opts.compressorRatio : 1;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.25;

    this.makeupGain = ctx.createGain();
    this.makeupGain.gain.value = 1.0;

    this.source.connect(this.speechEq);
    this.speechEq.connect(this.compressor);
    this.compressor.connect(this.makeupGain);
    this.makeupGain.connect(ctx.destination);
  }

  setFocusOn(on: boolean) {
    this.focusOn = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.speechEq) {
      this.speechEq.gain.cancelScheduledValues(t);
      this.speechEq.gain.linearRampToValueAtTime(on ? this.opts.speechEqDb : 0, t + 0.25);
    }
    if (this.compressor) {
      this.compressor.threshold.cancelScheduledValues(t);
      this.compressor.threshold.linearRampToValueAtTime(
        on ? this.opts.compressorThresholdDb : 0,
        t + 0.25,
      );
      this.compressor.ratio.cancelScheduledValues(t);
      this.compressor.ratio.linearRampToValueAtTime(on ? this.opts.compressorRatio : 1, t + 0.25);
    }
    if (!on && this.makeupGain) {
      this.makeupGain.gain.cancelScheduledValues(t);
      this.makeupGain.gain.linearRampToValueAtTime(1.0, t + 0.25);
      this.currentMakeup = 1.0;
    }
    this.notify();
  }

  applyProfile(profile: "library" | "cafe" | "lecture" | "dorm" | "outdoor" | "quiet") {
    // Tune EQ + responsiveness based on environment hint.
    switch (profile) {
      case "library":
      case "quiet":
        this.opts.speechEqDb = 2;
        this.opts.responsiveness = 1.5;
        this.opts.maxGain = 1.4;
        break;
      case "lecture":
        this.opts.speechEqDb = 0;
        this.opts.responsiveness = 1.0;
        this.opts.maxGain = 1.2;
        break;
      case "cafe":
        this.opts.speechEqDb = 5;
        this.opts.responsiveness = 4.5;
        this.opts.maxGain = 2.4;
        break;
      case "dorm":
        this.opts.speechEqDb = 4;
        this.opts.responsiveness = 3.0;
        this.opts.maxGain = 2.0;
        break;
      case "outdoor":
        this.opts.speechEqDb = 6;
        this.opts.responsiveness = 5.0;
        this.opts.maxGain = 2.6;
        break;
    }
    if (this.focusOn && this.ctx && this.speechEq) {
      const t = this.ctx.currentTime;
      this.speechEq.gain.cancelScheduledValues(t);
      this.speechEq.gain.linearRampToValueAtTime(this.opts.speechEqDb, t + 0.4);
    }
  }

  async startMic() {
    if (this.micStream || !this.ctx) return;
    try {
      // Important: noiseSuppression OFF so we measure the actual room.
      // echoCancellation ON so the lecture coming out of speakers doesn't
      // create a runaway feedback boost loop.
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      throw new Error(
        "Microphone access denied — adaptive boost can't measure your room without it.",
      );
    }
    const ctx = this.ctx;
    this.micSource = ctx.createMediaStreamSource(this.micStream);
    this.micAnalyser = ctx.createAnalyser();
    this.micAnalyser.fftSize = 1024;
    // Explicitly allocate a non-shared ArrayBuffer so TS narrows to Float32Array<ArrayBuffer>.
    this.micBuf = new Float32Array(new ArrayBuffer(this.micAnalyser.fftSize * 4));
    // Connect mic to a muted gain so it's processed but not output.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    this.micSource.connect(this.micAnalyser);
    this.micAnalyser.connect(mute);
    mute.connect(ctx.destination);

    this.startLoop();
  }

  stopMic() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.micSource?.disconnect();
    this.micAnalyser?.disconnect();
    this.micSource = null;
    this.micAnalyser = null;
    this.micBuf = null;
    this.smoothedAmbient = 0;
    if (this.makeupGain && this.ctx) {
      const t = this.ctx.currentTime;
      this.makeupGain.gain.cancelScheduledValues(t);
      this.makeupGain.gain.linearRampToValueAtTime(1.0, t + 0.3);
      this.currentMakeup = 1.0;
    }
    this.notify();
  }

  private startLoop() {
    const tick = () => {
      if (!this.micAnalyser || !this.micBuf || !this.ctx) return;
      this.micAnalyser.getFloatTimeDomainData(this.micBuf);
      let sumSq = 0;
      for (let i = 0; i < this.micBuf.length; i++) {
        const v = this.micBuf[i];
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / this.micBuf.length);
      // Smooth via 1-pole filter: alpha small for slow response.
      const alpha = 0.08;
      this.smoothedAmbient = this.smoothedAmbient + alpha * (rms - this.smoothedAmbient);

      if (this.focusOn && this.makeupGain) {
        const target = clamp(
          1.0 + this.smoothedAmbient * this.opts.responsiveness,
          this.opts.minGain,
          this.opts.maxGain,
        );
        // Gentle ramp toward target each frame.
        this.currentMakeup = this.currentMakeup + 0.05 * (target - this.currentMakeup);
        const t = this.ctx.currentTime;
        this.makeupGain.gain.cancelScheduledValues(t);
        this.makeupGain.gain.setTargetAtTime(this.currentMakeup, t, 0.08);
      }

      this.notify();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private notify() {
    const m: LectureAudioMeters = {
      ambientRms: this.smoothedAmbient,
      makeupGainDb: 20 * Math.log10(Math.max(0.001, this.currentMakeup)),
      focusOn: this.focusOn,
    };
    for (const l of this.listeners) l(m);
  }

  onMeter(cb: (m: LectureAudioMeters) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  async dispose() {
    this.stopMic();
    if (this.source) this.source.disconnect();
    if (this.speechEq) this.speechEq.disconnect();
    if (this.compressor) this.compressor.disconnect();
    if (this.makeupGain) this.makeupGain.disconnect();
    if (this.ctx) await this.ctx.close().catch(() => {});
    this.source = null;
    this.speechEq = null;
    this.compressor = null;
    this.makeupGain = null;
    this.ctx = null;
    this.boundEl = null;
  }
}

function clamp(n: number, min: number, max: number) {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}
