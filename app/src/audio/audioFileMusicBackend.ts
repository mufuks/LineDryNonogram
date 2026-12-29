import type { MusicMood } from '../types/save';
import {
  DelayedTeardown,
  disconnectSafe,
  fadeGainDown,
  isContextClosed,
} from './audioUtils';
import type { MusicBackend, MusicScene } from './musicEngine';

export interface AudioFileMusicTrack {
  rooftopUrl: string;
  solveUrl?: string;
  /** Optional per-track loudness trim multiplier (defaults to 1.0). */
  gainScale?: number;
}

export interface AudioFileMusicConfig {
  rooftopUrl: string;
  solveUrl?: string;
  initialMood?: MusicMood;
  tracks?: Partial<Record<MusicMood, AudioFileMusicTrack>>;
  fetchFn?: typeof fetch;
  fallbackBackend?: MusicBackend;
}

// Studio-mastered acoustic audio tracks keep full air on the rooftop and soften gently while solving
const FILE_SCENE_PARAMS: Record<MusicScene, { cutoffHz: number; gain: number }> = {
  rooftop: { cutoffHz: 18000, gain: 0.42 },
  solve: { cutoffHz: 4600, gain: 0.28 },
};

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
  private readonly teardown = new DelayedTeardown();
  private disposed = false;

  constructor(config: AudioFileMusicConfig) {
    this.config = config;
    this.mood = config.initialMood ?? 'calm';
    this.config.fallbackBackend?.setMood(this.mood);
  }

  private resolveTrack(scene: MusicScene): { url: string; gainScale: number } {
    const moodTrack = this.config.tracks?.[this.mood];
    const rooftop = moodTrack?.rooftopUrl ?? this.config.rooftopUrl;
    const solve = moodTrack?.solveUrl ?? this.config.solveUrl;
    return {
      url: scene === 'solve' && solve ? solve : rooftop,
      gainScale: moodTrack?.gainScale ?? 1,
    };
  }

  private switchTrack(nextUrl: string, fadeSec: number): void {
    if (!this.ctx || !this.destination || this.ctx.state === 'closed') return;
    const ctx = this.ctx;
    const dest = this.destination;
    this.stop(fadeSec);
    this.ctx = ctx;
    this.destination = dest;
    this.loadingUrl = nextUrl;
    const token = ++this.activeToken;
    void this.loadAndPlay(ctx, dest, nextUrl, token);
  }

  setMood(mood: MusicMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.config.fallbackBackend?.setMood(mood);
    if (this.disposed || !this.ctx || !this.destination || this.ctx.state === 'closed') return;
    const { url: nextUrl } = this.resolveTrack(this.scene);
    const currentUrl = this.loadingUrl ?? this.activeUrl;
    if ((this.source || this.loadingUrl || this.usingFallback) && currentUrl !== nextUrl) {
      this.switchTrack(nextUrl, 0.35);
    } else if (this.source && !this.usingFallback) {
      this.applySceneTargets();
    }
  }

  start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void {
    if (this.disposed || ctx.state === 'closed') return;
    const { url } = this.resolveTrack(scene);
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
    const { url: nextUrl } = this.resolveTrack(scene);
    const currentUrl = this.loadingUrl ?? this.activeUrl;
    if ((this.source || this.loadingUrl) && currentUrl !== nextUrl) {
      this.switchTrack(nextUrl, 0.35);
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
      this.teardown.flush();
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
      this.teardown.schedule(Math.ceil(fadeSec * 1000) + 30, cleanup);
    } else {
      this.teardown.flush();
      cleanup();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stop(0);
    this.teardown.flush();
    this.config.fallbackBackend?.dispose();
    this.bufferCache.clear();
  }

  private applySceneTargets(): void {
    if (!this.ctx || !this.sceneFilter || !this.sceneGain || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const target = FILE_SCENE_PARAMS[this.scene];
    const { gainScale } = this.resolveTrack(this.scene);
    this.sceneFilter.frequency.setTargetAtTime(target.cutoffHz, now, 0.28);
    this.sceneGain.gain.setTargetAtTime(target.gain * gainScale, now, 0.28);
  }

  private activateFallback(ctx: AudioContext, destination: AudioNode, token: number): void {
    if (
      !this.config.fallbackBackend ||
      this.disposed ||
      token !== this.activeToken ||
      isContextClosed(ctx)
    ) {
      return;
    }
    this.usingFallback = true;
    this.config.fallbackBackend.setMood(this.mood);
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
      const { gainScale } = this.resolveTrack(this.scene);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(target.cutoffHz, now);
      filter.Q.setValueAtTime(0.65, now);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(target.gain * gainScale, now);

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
      this.activateFallback(ctx, destination, token);
    } finally {
      if (token === this.activeToken) {
        this.loadingUrl = null;
      }
    }
  }
}
