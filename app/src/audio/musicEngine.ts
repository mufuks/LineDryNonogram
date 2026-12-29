import type { MusicMood } from '../types/save';

export type MusicScene = 'rooftop' | 'solve';

export interface MusicBackend {
  start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void;
  setScene(scene: MusicScene): void;
  setMood?(mood: MusicMood): void;
  stop(fadeSec?: number): void;
  dispose(): void;
}

export interface AudioFileMusicTrack {
  rooftopUrl: string;
  solveUrl?: string;
}

export interface AudioFileMusicConfig {
  rooftopUrl: string;
  solveUrl?: string;
  initialMood?: MusicMood;
  tracks?: Partial<Record<MusicMood, AudioFileMusicTrack>>;
  fetchFn?: typeof fetch;
  fallbackBackend?: MusicBackend;
}

interface ChordVoicing {
  readonly root: number;
  readonly pad: readonly number[];
  readonly arp: readonly number[];
  readonly motifPool: readonly number[];
}

// E minor / E Dorian modal harmony (90 BPM), harmonically aligned with Line Dry SFX (D, E, F#, A, B)
const STEP_SEC = 60 / 90 / 2; // 8th-note pulse at 90 BPM (~0.3333s)
const LOOKAHEAD_MS = 90;
const SCHEDULE_AHEAD_SEC = 0.26;
const STEPS_PER_CHORD = 16; // 2 bars per chord (~5.33s), 8 chords = ~42.7s cycle

const CHORD_JOURNEY: readonly ChordVoicing[] = [
  // Section A — sunlit rooftop breeze (Em9 -> Cmaj7(9) -> G6(9) -> Dadd9)
  {
    root: 82.41, // E2
    pad: [164.81, 246.94, 369.99, 392.0], // E3, B3, F#4, G4
    arp: [329.63, 493.88, 369.99, 392.0, 493.88, 587.33, 493.88, 369.99],
    motifPool: [493.88, 587.33, 659.25, 739.99, 783.99, 987.77],
  },
  {
    root: 130.81, // C3
    pad: [130.81, 196.0, 246.94, 329.63], // C3, G3, B3, E4
    arp: [392.0, 493.88, 587.33, 329.63, 493.88, 392.0, 587.33, 659.25],
    motifPool: [493.88, 587.33, 659.25, 783.99, 987.77],
  },
  {
    root: 98.0, // G2
    pad: [196.0, 293.66, 329.63, 440.0], // G3, D4, E4, A4
    arp: [293.66, 392.0, 493.88, 440.0, 392.0, 329.63, 493.88, 440.0],
    motifPool: [440.0, 493.88, 587.33, 659.25, 783.99],
  },
  {
    root: 146.83, // D3
    pad: [146.83, 220.0, 329.63, 369.99], // D3, A3, E4, F#4
    arp: [440.0, 659.25, 369.99, 440.0, 587.33, 659.25, 440.0, 369.99],
    motifPool: [440.0, 587.33, 659.25, 739.99, 880.0],
  },
  // Section B — wistful evening light (Em9 -> Am9 -> Cmaj7 -> Bm7add11)
  {
    root: 82.41, // E2
    pad: [164.81, 246.94, 293.66, 369.99], // E3, B3, D4, F#4
    arp: [329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 369.99, 493.88],
    motifPool: [493.88, 587.33, 659.25, 739.99, 987.77],
  },
  {
    root: 110.0, // A2
    pad: [220.0, 329.63, 493.88, 523.25], // A3, E4, B4, C5
    arp: [329.63, 440.0, 493.88, 523.25, 659.25, 493.88, 440.0, 392.0],
    motifPool: [440.0, 493.88, 523.25, 659.25, 783.99],
  },
  {
    root: 130.81, // C3
    pad: [130.81, 196.0, 246.94, 329.63], // C3, G3, B3, E4
    arp: [392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 329.63, 493.88],
    motifPool: [493.88, 587.33, 659.25, 783.99, 987.77],
  },
  {
    root: 123.47, // B2
    pad: [246.94, 369.99, 440.0, 659.25], // B3, F#4, A4, E5
    arp: [369.99, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 369.99],
    motifPool: [440.0, 493.88, 587.33, 659.25, 739.99],
  },
];

// Two complementary minimalist pulse accent shapes (Steve Reich groove feel)
const PULSE_ACCENTS_A = [0.95, 0.42, 0.72, 0.5, 0.86, 0.38, 0.68, 0.54] as const;
const PULSE_ACCENTS_B = [0.85, 0.54, 0.44, 0.82, 0.5, 0.74, 0.4, 0.66] as const;

const SCENE_PARAMS: Record<MusicScene, { cutoffHz: number; gain: number }> = {
  rooftop: { cutoffHz: 2600, gain: 0.24 },
  solve: { cutoffHz: 1450, gain: 0.155 },
};

// Studio-mastered acoustic audio tracks keep full air on the rooftop and soften gently while solving
const FILE_SCENE_PARAMS: Record<MusicScene, { cutoffHz: number; gain: number }> = {
  rooftop: { cutoffHz: 18000, gain: 0.42 },
  solve: { cutoffHz: 4600, gain: 0.28 },
};

function isContextClosed(ctx: AudioContext): boolean {
  return (ctx.state as string) === 'closed';
}

function disconnectSafe(node: AudioNode | null | undefined): void {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    // Ignore already disconnected node
  }
}

function attachCleanup(source: OscillatorNode | AudioBufferSourceNode, nodes: AudioNode[]): void {
  const prev = source.onended;
  source.onended = (ev: Event) => {
    if (typeof prev === 'function') prev.call(source, ev);
    for (const n of nodes) {
      disconnectSafe(n);
    }
  };
}

function fadeGainDown(param: AudioParam, now: number, fadeSec: number): void {
  const holdParam = param as AudioParam & { cancelAndHoldAtTime?: (time: number) => AudioParam };
  const current = Number.isFinite(param.value) ? Math.max(0.0001, param.value) : 0.0001;
  if (typeof holdParam.cancelAndHoldAtTime === 'function') {
    holdParam.cancelAndHoldAtTime(now);
    if (param.value <= 0.0001) {
      param.setValueAtTime(0.0001, now);
    }
  } else {
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.exponentialRampToValueAtTime(0.0001, now + fadeSec);
}

const reverbImpulseCache = new WeakMap<AudioContext, AudioBuffer>();

function getOrBuildWarmReverbImpulse(ctx: AudioContext, durationSec = 2.1): AudioBuffer {
  const cached = reverbImpulseCache.get(ctx);
  if (cached) return cached;
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      // Soft early bloom + warm exponential air decay
      const attack = Math.min(1, i / (sampleRate * 0.035));
      const env = attack * Math.pow(1 - progress, 2.7);
      const white = Math.random() * 2 - 1;
      // Simple one-pole low-pass to keep tail woody and warm (no metallic hiss)
      lp = lp * 0.78 + white * 0.22;
      data[i] = lp * env * 0.55;
    }
  }
  reverbImpulseCache.set(ctx, buffer);
  return buffer;
}

interface SharedMusicBus {
  voiceBus: GainNode;
  delaySend: GainNode | null;
  reverbSend: GainNode | null;
  sceneFilter: BiquadFilterNode;
  sceneGain: GainNode;
  masterGain: GainNode;
  allNodes: AudioNode[];
}

function createSharedMusicBus(
  ctx: AudioContext,
  destination: AudioNode,
  scene: MusicScene,
  fadeInSec: number,
): SharedMusicBus {
  const now = ctx.currentTime;
  const allNodes: AudioNode[] = [];

  const voiceBus = ctx.createGain();
  voiceBus.gain.setValueAtTime(1, now);
  allNodes.push(voiceBus);

  const sceneFilter = ctx.createBiquadFilter();
  sceneFilter.type = 'lowpass';
  sceneFilter.frequency.setValueAtTime(SCENE_PARAMS[scene].cutoffHz, now);
  sceneFilter.Q.setValueAtTime(0.65, now);
  allNodes.push(sceneFilter);

  const sceneGain = ctx.createGain();
  sceneGain.gain.setValueAtTime(SCENE_PARAMS[scene].gain, now);
  allNodes.push(sceneGain);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  if (fadeInSec > 0) {
    masterGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
  } else {
    masterGain.gain.setValueAtTime(1.0, now);
  }
  allNodes.push(masterGain);

  // Dry chain
  voiceBus.connect(sceneFilter);
  sceneFilter.connect(sceneGain);
  sceneGain.connect(masterGain);
  masterGain.connect(destination);

  // Optional dotted-eighth echo (0.500s at 90 BPM)
  let delaySend: GainNode | null = null;
  if (typeof ctx.createDelay === 'function') {
    try {
      const send = ctx.createGain();
      send.gain.setValueAtTime(1, now);

      const delay = ctx.createDelay(1.5);
      delay.delayTime.setValueAtTime(STEP_SEC * 1.5, now); // dotted 8th = 0.50s

      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(1650, now);
      delayFilter.Q.setValueAtTime(0.5, now);

      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.28, now);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.26, now);

      send.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(wet);
      wet.connect(sceneFilter);

      delaySend = send;
      allNodes.push(send, delay, delayFilter, feedback, wet);
    } catch {
      delaySend = null;
    }
  }

  // Optional warm convolution reverb
  let reverbSend: GainNode | null = null;
  if (typeof ctx.createConvolver === 'function') {
    try {
      const send = ctx.createGain();
      send.gain.setValueAtTime(1, now);

      const convolver = ctx.createConvolver();
      convolver.normalize = true;
      convolver.buffer = getOrBuildWarmReverbImpulse(ctx, 2.1);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.3, now);

      send.connect(convolver);
      convolver.connect(wet);
      wet.connect(sceneFilter);

      reverbSend = send;
      allNodes.push(send, convolver, wet);
    } catch {
      reverbSend = null;
    }
  }

  return { voiceBus, delaySend, reverbSend, sceneFilter, sceneGain, masterGain, allNodes };
}

export class GenerativeMusicBackend implements MusicBackend {
  private ctx: AudioContext | null = null;
  private bus: SharedMusicBus | null = null;
  private scene: MusicScene = 'rooftop';
  private running = false;
  private disposed = false;
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private teardownTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingTeardown: (() => void) | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private motifSeed = 3;

  start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void {
    if (this.disposed || ctx.state === 'closed') return;
    if (this.running && this.ctx === ctx && this.bus) {
      if (this.scene !== scene) {
        this.scene = scene;
        this.applySceneTargets();
      }
      return;
    }

    this.scene = scene;
    this.teardownImmediate();
    // Snap to start of current chord so resuming immediately opens with warm pad + grounding root
    this.stepIndex = Math.floor(this.stepIndex / STEPS_PER_CHORD) * STEPS_PER_CHORD;
    this.ctx = ctx;
    this.running = true;
    this.bus = createSharedMusicBus(ctx, destination, scene, 1.4);
    this.nextStepTime = ctx.currentTime + 0.06;

    // Schedule initial lookahead window immediately so music starts smoothly without delay
    this.scheduleWindow();
    this.schedulerTimer = setInterval(() => {
      this.scheduleWindow();
    }, LOOKAHEAD_MS);
  }

  setScene(scene: MusicScene): void {
    if (this.scene === scene) return;
    this.scene = scene;
    if (!this.running) return;
    this.applySceneTargets();
  }

  stop(fadeSec = 0.45): void {
    if (fadeSec <= 0) {
      this.flushPendingTeardown();
    }
    if (!this.running && !this.bus) return;
    this.running = false;
    this.clearScheduler();

    const bus = this.bus;
    const ctx = this.ctx;
    this.bus = null;
    this.ctx = null;

    if (!bus) return;

    if (ctx && ctx.state !== 'closed' && fadeSec > 0) {
      const now = ctx.currentTime;
      fadeGainDown(bus.masterGain.gain, now, fadeSec);
      this.flushPendingTeardown();
      const cleanup = () => {
        for (const n of bus.allNodes) disconnectSafe(n);
      };
      this.pendingTeardown = cleanup;
      this.teardownTimer = setTimeout(() => {
        this.teardownTimer = null;
        this.pendingTeardown = null;
        cleanup();
      }, Math.ceil(fadeSec * 1000) + 40);
    } else {
      for (const n of bus.allNodes) disconnectSafe(n);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.teardownImmediate();
  }

  private flushPendingTeardown(): void {
    if (this.teardownTimer !== null) {
      clearTimeout(this.teardownTimer);
      this.teardownTimer = null;
    }
    if (this.pendingTeardown) {
      const fn = this.pendingTeardown;
      this.pendingTeardown = null;
      fn();
    }
  }

  private clearScheduler(): void {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private teardownImmediate(): void {
    this.running = false;
    this.clearScheduler();
    this.flushPendingTeardown();
    if (this.bus) {
      for (const n of this.bus.allNodes) disconnectSafe(n);
      this.bus = null;
    }
    this.ctx = null;
  }

  private applySceneTargets(): void {
    if (!this.ctx || !this.bus || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const target = SCENE_PARAMS[this.scene];
    this.bus.sceneFilter.frequency.setTargetAtTime(target.cutoffHz, now, 0.28);
    this.bus.sceneGain.gain.setTargetAtTime(target.gain, now, 0.28);
  }

  private scheduleWindow(): void {
    if (!this.running || !this.ctx || !this.bus) return;
    if (this.ctx.state === 'closed') {
      this.teardownImmediate();
      return;
    }
    const now = this.ctx.currentTime;

    // Guard against tab-sleep / GC stalls so overdue notes never burst as a flam
    if (this.nextStepTime < now - 0.12) {
      this.nextStepTime = now + 0.04;
    }

    const horizon = now + SCHEDULE_AHEAD_SEC;
    let safety = 0;
    while (this.nextStepTime < horizon && safety < 16) {
      const stepTime = Math.max(now + 0.004, this.nextStepTime);
      this.scheduleStep(this.stepIndex, stepTime);
      this.nextStepTime += STEP_SEC;
      this.stepIndex += 1;
      safety += 1;
    }
  }

  private nextDeterministicUnit(): number {
    // Lightweight deterministic LCG (0..1) for organic variation without abrupt chaos
    this.motifSeed = (this.motifSeed * 1664525 + 1013904223) >>> 0;
    return this.motifSeed / 0xffffffff;
  }

  private routeToBus(
    ctx: AudioContext,
    sourceOut: AudioNode,
    opts: { pan?: number; delay?: number; reverb?: number },
  ): AudioNode[] {
    if (!this.bus) return [];
    const created: AudioNode[] = [];
    let feed: AudioNode = sourceOut;

    if (opts.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      try {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(opts.pan, ctx.currentTime);
        sourceOut.connect(panner);
        feed = panner;
        created.push(panner);
      } catch {
        // Fallback to unpanned mono routing
      }
    }

    feed.connect(this.bus.voiceBus);

    if (opts.delay && this.bus.delaySend) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(opts.delay, ctx.currentTime);
      feed.connect(sendGain);
      sendGain.connect(this.bus.delaySend);
      created.push(sendGain);
    }

    if (opts.reverb && this.bus.reverbSend) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(opts.reverb, ctx.currentTime);
      feed.connect(sendGain);
      sendGain.connect(this.bus.reverbSend);
      created.push(sendGain);
    }

    return created;
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.bus) return;
    const chordIdx = Math.floor(step / STEPS_PER_CHORD) % CHORD_JOURNEY.length;
    const stepInChord = step % STEPS_PER_CHORD;
    const stepInBar = step % 8;
    const barIndex = Math.floor(step / 8);
    const chord = CHORD_JOURNEY[chordIdx]!;

    // Layer 1 + Layer 4: Breathing pad & grounding root at the start of every 2-bar chord
    if (stepInChord === 0) {
      this.scheduleBreathingPad(this.ctx, chord, time);
      this.scheduleGroundingRoot(this.ctx, chord.root, time);
    }

    // Layer 2: Steve Reich minimalist 8th-note pulse
    const accentPattern = barIndex % 4 < 2 ? PULSE_ACCENTS_A : PULSE_ACCENTS_B;
    const accent = accentPattern[stepInBar] ?? 0.6;
    const skipPulse =
      this.scene === 'solve' && (stepInBar === 1 || stepInBar === 5) && this.nextDeterministicUnit() < 0.45;
    if (!skipPulse) {
      const arpFreq = chord.arp[step % chord.arp.length]!;
      const humanize = (this.nextDeterministicUnit() - 0.5) * 0.008;
      this.schedulePulsePluck(
        this.ctx,
        arpFreq,
        Math.max(this.ctx.currentTime + 0.002, time + humanize),
        accent,
        step,
      );
    }

    // Layer 3: Sparse, wistful felt-piano / celesta motif (leaves generous breathing bars)
    const motifChance = this.scene === 'rooftop' ? 0.34 : 0.2;
    const isMotifSlot = stepInBar === 0 || stepInBar === 3 || stepInBar === 6;
    const isBreathingBar = barIndex % 4 === 3;
    if (!isBreathingBar && isMotifSlot && this.nextDeterministicUnit() < motifChance) {
      const pick = Math.floor(this.nextDeterministicUnit() * chord.motifPool.length);
      const motifFreq = chord.motifPool[pick]!;
      this.scheduleDelicateMotif(this.ctx, motifFreq, time + 0.005);
    }
  }

  private scheduleBreathingPad(ctx: AudioContext, chord: ChordVoicing, time: number): void {
    const duration = STEPS_PER_CHORD * STEP_SEC + 1.3;
    const perVoicePeak = 0.055 / Math.max(1, chord.pad.length * 0.55);

    chord.pad.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq, time);
      oscA.detune?.setValueAtTime(-4.5, time);
      oscB.detune?.setValueAtTime(4.5, time);

      const mixB = ctx.createGain();
      mixB.gain.setValueAtTime(0.32, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(760, time);
      filter.frequency.linearRampToValueAtTime(1180, time + duration * 0.45);
      filter.frequency.linearRampToValueAtTime(680, time + duration);
      filter.Q.setValueAtTime(0.6, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(perVoicePeak, time + 1.6);
      gain.gain.linearRampToValueAtTime(perVoicePeak * 0.85, time + duration - 1.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      oscA.connect(filter);
      oscB.connect(mixB);
      mixB.connect(filter);
      filter.connect(gain);

      const pan = ((idx / Math.max(1, chord.pad.length - 1)) * 2 - 1) * 0.35;
      const busNodes = this.routeToBus(ctx, gain, { pan, reverb: 0.65 });
      const owned: AudioNode[] = [oscA, oscB, mixB, filter, gain, ...busNodes];
      attachCleanup(oscA, owned);

      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + duration + 0.05);
      oscB.stop(time + duration + 0.05);
    });
  }

  private scheduleGroundingRoot(ctx: AudioContext, freq: number, time: number): void {
    const duration = STEPS_PER_CHORD * STEP_SEC + 0.5;
    const osc = ctx.createOscillator();
    const hp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    // High-pass at 60 Hz so mobile speakers stay warm without mud or rumble
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(60, time);
    hp.Q.setValueAtTime(0.7, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.09, time + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(hp);
    hp.connect(gain);

    const busNodes = this.routeToBus(ctx, gain, { reverb: 0.18 });
    attachCleanup(osc, [osc, hp, gain, ...busNodes]);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private schedulePulsePluck(
    ctx: AudioContext,
    freq: number,
    time: number,
    accent: number,
    step: number,
  ): void {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtoneGain.gain.setValueAtTime(0.18 * accent, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400 + accent * 900, time);
    filter.frequency.exponentialRampToValueAtTime(620, time + 0.34);
    filter.Q.setValueAtTime(0.7, time);

    const peak = 0.072 * accent;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.44);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);

    const pan = Math.sin(step * 0.55) * 0.28;
    const busNodes = this.routeToBus(ctx, gain, { pan, delay: 0.52, reverb: 0.35 });
    attachCleanup(osc, [osc, overtone, overtoneGain, filter, gain, ...busNodes]);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + 0.48);
    overtone.stop(time + 0.22);
  }

  private scheduleDelicateMotif(ctx: AudioContext, freq: number, time: number): void {
    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const shimmerGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2, time);
    shimmerGain.gain.setValueAtTime(0.12, time);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0005, time + 0.55);

    const peak = this.scene === 'rooftop' ? 0.068 : 0.044;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.85);

    osc.connect(gain);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(gain);

    const pan = (this.nextDeterministicUnit() * 2 - 1) * 0.36;
    const busNodes = this.routeToBus(ctx, gain, { pan, delay: 0.62, reverb: 0.72 });
    attachCleanup(osc, [osc, shimmer, shimmerGain, gain, ...busNodes]);

    osc.start(time);
    shimmer.start(time);
    osc.stop(time + 1.9);
    shimmer.stop(time + 0.6);
  }
}

export class AudioFileMusicBackend implements MusicBackend {
  private readonly config: AudioFileMusicConfig;
  private readonly bufferCache = new Map<string, AudioBuffer>();
  private ctx: AudioContext | null = null;
  private destination: AudioNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private sceneFilter: BiquadFilterNode | null = null;
  private sceneGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private activeUrl: string | null = null;
  private loadingUrl: string | null = null;
  private usingFallback = false;
  private scene: MusicScene = 'rooftop';
  private mood: MusicMood;
  private activeToken = 0;
  private teardownTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingTeardown: (() => void) | null = null;
  private disposed = false;

  constructor(config: AudioFileMusicConfig) {
    this.config = config;
    this.mood = config.initialMood ?? 'calm';
  }

  private resolveUrl(scene: MusicScene): string {
    const moodTrack = this.config.tracks?.[this.mood];
    const rooftop = moodTrack?.rooftopUrl ?? this.config.rooftopUrl;
    const solve = moodTrack?.solveUrl ?? this.config.solveUrl;
    return scene === 'solve' && solve ? solve : rooftop;
  }

  setMood(mood: MusicMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    if (this.disposed || !this.ctx || !this.destination || this.ctx.state === 'closed') return;
    const nextUrl = this.resolveUrl(this.scene);
    const currentUrl = this.loadingUrl ?? this.activeUrl;
    if ((this.source || this.loadingUrl || this.usingFallback) && currentUrl !== nextUrl) {
      const ctx = this.ctx;
      const dest = this.destination;
      this.stop(0.35);
      this.ctx = ctx;
      this.destination = dest;
      this.loadingUrl = nextUrl;
      const token = ++this.activeToken;
      void this.loadAndPlay(ctx, dest, nextUrl, token);
    }
  }

  start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void {
    if (this.disposed || ctx.state === 'closed') return;
    const url = this.resolveUrl(scene);
    const sameContext = this.ctx === ctx;
    const alreadyActiveOrLoading =
      sameContext &&
      ((this.source !== null && this.activeUrl === url) ||
        this.loadingUrl === url ||
        this.usingFallback);

    if (alreadyActiveOrLoading) {
      if (this.scene !== scene) {
        this.scene = scene;
        if (this.usingFallback) {
          this.config.fallbackBackend?.setScene(scene);
        } else {
          this.applySceneTargets();
        }
      }
      return;
    }

    this.scene = scene;
    this.stop(0);
    this.ctx = ctx;
    this.destination = destination;
    this.loadingUrl = url;
    const token = ++this.activeToken;
    void this.loadAndPlay(ctx, destination, url, token);
  }

  setScene(scene: MusicScene): void {
    if (this.scene === scene) return;
    this.scene = scene;
    if (this.usingFallback) {
      this.config.fallbackBackend?.setScene(scene);
      return;
    }
    if (!this.ctx || !this.destination || this.ctx.state === 'closed') return;
    const nextUrl = this.resolveUrl(scene);
    const currentUrl = this.loadingUrl ?? this.activeUrl;
    if ((this.source || this.loadingUrl) && currentUrl !== nextUrl) {
      const ctx = this.ctx;
      const dest = this.destination;
      // Smoothly fade out previous track and start target scene track
      this.stop(0.35);
      this.ctx = ctx;
      this.destination = dest;
      this.loadingUrl = nextUrl;
      const token = ++this.activeToken;
      void this.loadAndPlay(ctx, dest, nextUrl, token);
      return;
    }
    this.applySceneTargets();
  }

  stop(fadeSec = 0.35): void {
    this.activeToken += 1;
    this.loadingUrl = null;
    if (this.usingFallback) {
      this.usingFallback = false;
      this.config.fallbackBackend?.stop(fadeSec);
    }
    if (fadeSec <= 0) {
      this.flushPendingTeardown();
    }

    const src = this.source;
    const filter = this.sceneFilter;
    const sGain = this.sceneGain;
    const mGain = this.masterGain;
    const ctx = this.ctx;

    this.source = null;
    this.sceneFilter = null;
    this.sceneGain = null;
    this.masterGain = null;
    this.activeUrl = null;
    this.ctx = null;
    this.destination = null;

    if (!src) return;

    const cleanup = () => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
      disconnectSafe(src);
      disconnectSafe(filter);
      disconnectSafe(sGain);
      disconnectSafe(mGain);
    };

    if (ctx && mGain && ctx.state !== 'closed' && fadeSec > 0) {
      const now = ctx.currentTime;
      fadeGainDown(mGain.gain, now, fadeSec);
      this.flushPendingTeardown();
      this.pendingTeardown = cleanup;
      this.teardownTimer = setTimeout(() => {
        this.teardownTimer = null;
        this.pendingTeardown = null;
        cleanup();
      }, Math.ceil(fadeSec * 1000) + 30);
    } else {
      this.flushPendingTeardown();
      cleanup();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stop(0);
    this.flushPendingTeardown();
    this.config.fallbackBackend?.dispose();
    this.bufferCache.clear();
  }

  private flushPendingTeardown(): void {
    if (this.teardownTimer !== null) {
      clearTimeout(this.teardownTimer);
      this.teardownTimer = null;
    }
    if (this.pendingTeardown) {
      const fn = this.pendingTeardown;
      this.pendingTeardown = null;
      fn();
    }
  }

  private applySceneTargets(): void {
    if (!this.ctx || !this.sceneFilter || !this.sceneGain || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const target = FILE_SCENE_PARAMS[this.scene];
    this.sceneFilter.frequency.setTargetAtTime(target.cutoffHz, now, 0.28);
    this.sceneGain.gain.setTargetAtTime(target.gain, now, 0.28);
  }

  private activateFallback(ctx: AudioContext, destination: AudioNode, token: number): void {
    if (!this.config.fallbackBackend || this.disposed || token !== this.activeToken || isContextClosed(ctx)) {
      return;
    }
    this.usingFallback = true;
    this.config.fallbackBackend.start(ctx, destination, this.scene);
  }

  private async loadAndPlay(
    ctx: AudioContext,
    destination: AudioNode,
    url: string,
    token: number,
  ): Promise<void> {
    try {
      let buffer = this.bufferCache.get(url);
      if (!buffer) {
        const fetchImpl =
          this.config.fetchFn ??
          (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null);
        if (!fetchImpl) {
          this.activateFallback(ctx, destination, token);
          return;
        }
        const response = await fetchImpl(url);
        if (this.disposed || token !== this.activeToken || isContextClosed(ctx)) return;
        if (!response.ok) {
          this.activateFallback(ctx, destination, token);
          return;
        }
        const raw = await response.arrayBuffer();
        if (this.disposed || token !== this.activeToken || isContextClosed(ctx)) return;
        buffer = await ctx.decodeAudioData(raw);
        if (this.disposed || token !== this.activeToken || isContextClosed(ctx)) return;
        this.bufferCache.set(url, buffer);
      }

      if (this.disposed || token !== this.activeToken || isContextClosed(ctx)) return;

      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const target = FILE_SCENE_PARAMS[this.scene];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(target.cutoffHz, now);
      filter.Q.setValueAtTime(0.65, now);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(target.gain, now);

      const mGain = ctx.createGain();
      mGain.gain.setValueAtTime(0.0001, now);
      mGain.gain.linearRampToValueAtTime(1.0, now + 1.2);

      src.connect(filter);
      filter.connect(sGain);
      sGain.connect(mGain);
      mGain.connect(destination);
      src.start(now);

      this.source = src;
      this.sceneFilter = filter;
      this.sceneGain = sGain;
      this.masterGain = mGain;
      this.activeUrl = url;
    } catch {
      // Drop-in audio file failures degrade cleanly to fallback or silence without disrupting gameplay
      this.activateFallback(ctx, destination, token);
    } finally {
      if (token === this.activeToken) {
        this.loadingUrl = null;
      }
    }
  }
}
