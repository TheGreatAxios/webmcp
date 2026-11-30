import { noteToFrequency } from "./notes.ts";
import type { RackState } from "./presets.ts";

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const TOTAL_STEPS = 16;

/**
 * Zero-dependency Web Audio API 4-track synthesizer & 16-step lookahead sequencer.
 * Tracks:
 *  - KICK: pitch-envelope sine + subtle click transient
 *  - SNARE: bandpass-filtered noise burst + pitched triangle body
 *  - HAT: high-passed metallic noise tick
 *  - BASS: selectable oscillator -> resonant lowpass BiquadFilter + stereo feedback delay
 */
export class SynthRackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private delayLeft: DelayNode | null = null;
  private delayRight: DelayNode | null = null;
  private delayWet: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private state: RackState;
  private playing = false;
  private currentStep = 0;
  private nextNoteTime = 0;
  private schedulerId: number | null = null;
  private uiTimers = new Set<number>();
  private onStepChange?: (step: number) => void;

  constructor(initialState: RackState, onStepChange?: (step: number) => void) {
    this.state = initialState;
    this.onStepChange = onStepChange;
  }

  public get isPlaying(): boolean {
    return this.playing;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public updateState(next: RackState): void {
    this.state = next;
    if (this.ctx && this.delayWet && this.delayLeft && this.delayRight) {
      const now = this.ctx.currentTime;
      const stepDur = 60 / this.state.bpm / 4;
      this.delayWet.gain.setTargetAtTime(this.state.synth.delayMix, now, 0.03);
      // Dotted-eighth & quarter-ish subtle stereo offset
      this.delayLeft.delayTime.setTargetAtTime(stepDur * 3, now, 0.05);
      this.delayRight.delayTime.setTargetAtTime(stepDur * 2, now, 0.05);
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.85;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.82;

    masterGain.connect(compressor);
    compressor.connect(analyser);
    analyser.connect(ctx.destination);

    // Subtle stereo delay send for the bass synth
    const delayLeft = ctx.createDelay(1.5);
    const delayRight = ctx.createDelay(1.5);
    const stepDur = 60 / this.state.bpm / 4;
    delayLeft.delayTime.value = stepDur * 3;
    delayRight.delayTime.value = stepDur * 2;

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = "lowpass";
    delayFilter.frequency.value = 2200;

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.34;

    const delayWet = ctx.createGain();
    delayWet.gain.value = this.state.synth.delayMix;

    const merger = ctx.createChannelMerger(2);
    delayLeft.connect(merger, 0, 0);
    delayRight.connect(merger, 0, 1);

    delayLeft.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayRight);
    delayRight.connect(delayLeft);

    merger.connect(delayWet);
    delayWet.connect(masterGain);

    this.masterGain = masterGain;
    this.analyser = analyser;
    this.delayLeft = delayLeft;
    this.delayRight = delayRight;
    this.delayWet = delayWet;
    this.noiseBuffer = this.createNoiseBuffer(ctx);

    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public async start(): Promise<void> {
    if (this.playing) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Headless browsers without user gesture may stay suspended; keep transport state consistent.
      }
    }

    this.playing = true;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.scheduler();
    this.schedulerId = window.setInterval(() => this.scheduler(), LOOKAHEAD_MS);
  }

  public stop(): void {
    this.playing = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    for (const id of this.uiTimers) {
      window.clearTimeout(id);
    }
    this.uiTimers.clear();
    this.onStepChange?.(-1);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.masterGain = null;
    this.delayLeft = null;
    this.delayRight = null;
    this.delayWet = null;
  }

  private scheduler(): void {
    if (!this.ctx || !this.playing) return;

    while (this.nextNoteTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const step = this.currentStep;
      const time = this.nextNoteTime;
      this.scheduleStep(step, time);
      this.advanceStep();
    }
  }

  private advanceStep(): void {
    const baseStepDur = 60 / this.state.bpm / 4;
    const swingRatio = (this.state.swing / 100) * 0.5; // up to 25% of a step pair
    const isEvenStep = this.currentStep % 2 === 0;
    const duration = isEvenStep
      ? baseStepDur * (1 + swingRatio)
      : baseStepDur * (1 - swingRatio);

    this.nextNoteTime += duration;
    this.currentStep = (this.currentStep + 1) % TOTAL_STEPS;
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx) return;
    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    const timerId = window.setTimeout(() => {
      this.uiTimers.delete(timerId);
      if (this.playing) {
        this.onStepChange?.(step);
      }
    }, delayMs);
    this.uiTimers.add(timerId);

    if (this.state.steps.kick[step]) {
      this.triggerKick(time);
    }
    if (this.state.steps.snare[step]) {
      this.triggerSnare(time);
    }
    if (this.state.steps.hat[step]) {
      this.triggerHat(time);
    }
    const bassNote = this.state.steps.bass[step];
    if (bassNote) {
      this.triggerBass(time, bassNote);
    }
  }

  private triggerKick(time: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.085);
    osc.frequency.exponentialRampToValueAtTime(34, time + 0.28);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.95, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.34);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 0.36);
  }

  private triggerSnare(time: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    // Filtered noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.value = 0.9;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.48, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    noise.start(time);
    noise.stop(time + 0.17);

    // Snare body tone
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(115, time + 0.07);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.36, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    osc.connect(bodyGain);
    bodyGain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 0.12);
  }

  private triggerHat(time: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(7600, time);

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(10400, time);
    bandpass.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.048);

    noise.connect(highpass);
    highpass.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.masterGain);

    noise.start(time);
    noise.stop(time + 0.055);
  }

  private triggerBass(time: number, note: string): void {
    if (!this.ctx || !this.masterGain) return;

    const { waveform, cutoff, resonance } = this.state.synth;
    const freq = noteToFrequency(note);
    const stepDur = 60 / this.state.bpm / 4;
    const noteLen = Math.max(0.11, Math.min(stepDur * 1.45, 0.36));

    const osc = this.ctx.createOscillator();
    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.setValueAtTime(resonance, time);

    const peakCutoff = Math.min(12000, cutoff * 2.4 + 260);
    filter.frequency.setValueAtTime(peakCutoff, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff), time + noteLen * 0.78);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.42, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + noteLen);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    if (this.delayLeft) {
      gain.connect(this.delayLeft);
    }

    osc.start(time);
    osc.stop(time + noteLen + 0.02);
  }
}
