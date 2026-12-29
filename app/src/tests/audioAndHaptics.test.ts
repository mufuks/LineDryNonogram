import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  AudioFileMusicBackend,
  GenerativeMusicBackend,
  type MusicBackend,
} from '../audio/musicEngine';
import { ProceduralAudioEngine } from '../audio/proceduralAudio';
import { createHapticsService } from '../platform/haptics';

interface FakeAudioContextOptions {
  includeOptionalNodes?: boolean;
  decodeAudioData?: () => Promise<AudioBuffer>;
}

function createFakeAudioContext(options: FakeAudioContextOptions = {}) {
  const includeOptional = options.includeOptionalNodes ?? true;
  let state: AudioContextState = 'suspended';
  let currentTime = 1.0;
  const createdOscillators: Array<{ type: string; started: boolean; stopped: boolean }> = [];
  const createdBuffers: Array<{ started: boolean; stopped: boolean; loop: boolean }> = [];
  const filterTargets: number[] = [];
  const gainTargets: number[] = [];

  const makeParam = (collector?: number[]) => {
    const param = {
      value: 0,
      setValueAtTime: vi.fn((val: number) => {
        param.value = val;
        collector?.push(val);
      }),
      linearRampToValueAtTime: vi.fn((val: number) => {
        collector?.push(val);
      }),
      exponentialRampToValueAtTime: vi.fn((val: number) => {
        collector?.push(val);
      }),
      setTargetAtTime: vi.fn((val: number) => {
        collector?.push(val);
      }),
      cancelScheduledValues: vi.fn(),
    };
    return param;
  };

  const makeNode = () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx: Record<string, unknown> = {
    get state() {
      return state;
    },
    get currentTime() {
      return currentTime;
    },
    set currentTime(t: number) {
      currentTime = t;
    },
    sampleRate: 44100,
    destination: makeNode(),
    resume: vi.fn(async () => {
      state = 'running';
    }),
    suspend: vi.fn(async () => {
      state = 'suspended';
    }),
    close: vi.fn(async () => {
      state = 'closed';
    }),
    createGain: vi.fn(() => ({
      ...makeNode(),
      gain: makeParam(gainTargets),
    })),
    createOscillator: vi.fn(() => {
      const rec = { type: 'sine', started: false, stopped: false };
      createdOscillators.push(rec);
      return {
        ...makeNode(),
        get type() {
          return rec.type;
        },
        set type(v: string) {
          rec.type = v;
        },
        frequency: makeParam(),
        detune: makeParam(),
        start: vi.fn(() => {
          rec.started = true;
        }),
        stop: vi.fn(() => {
          rec.stopped = true;
        }),
      };
    }),
    createBiquadFilter: vi.fn(() => ({
      ...makeNode(),
      type: 'lowpass',
      frequency: makeParam(filterTargets),
      Q: makeParam(),
    })),
    createBuffer: vi.fn((channels: number, len: number) => {
      const channelData = Array.from({ length: channels }, () => new Float32Array(len));
      return {
        numberOfChannels: channels,
        length: len,
        getChannelData: (ch: number) => channelData[ch] ?? new Float32Array(len),
      };
    }),
    createBufferSource: vi.fn(() => {
      const rec = { started: false, stopped: false, loop: false };
      createdBuffers.push(rec);
      return {
        ...makeNode(),
        buffer: null as unknown,
        get loop() {
          return rec.loop;
        },
        set loop(v: boolean) {
          rec.loop = v;
        },
        start: vi.fn(() => {
          rec.started = true;
        }),
        stop: vi.fn(() => {
          rec.stopped = true;
        }),
      };
    }),
    decodeAudioData: vi.fn(
      options.decodeAudioData ??
        (async () => ({
          numberOfChannels: 2,
          length: 44100,
          getChannelData: () => new Float32Array(44100),
        }) as unknown as AudioBuffer),
    ),
  };

  if (includeOptional) {
    ctx.createConvolver = vi.fn(() => ({
      ...makeNode(),
      buffer: null as unknown,
      normalize: true,
    }));
    ctx.createDelay = vi.fn(() => ({
      ...makeNode(),
      delayTime: makeParam(),
    }));
    ctx.createStereoPanner = vi.fn(() => ({
      ...makeNode(),
      pan: makeParam(),
    }));
  }

  return {
    ctx: ctx as unknown as AudioContext,
    advanceTime: (sec: number) => {
      currentTime += sec;
    },
    createdOscillators,
    createdBuffers,
    filterTargets,
    gainTargets,
    spies: {
      resume: ctx.resume as ReturnType<typeof vi.fn>,
      suspend: ctx.suspend as ReturnType<typeof vi.fn>,
      close: ctx.close as ReturnType<typeof vi.fn>,
    },
  };
}

describe('procedural audio and haptics', () => {
  it('safely no-ops when AudioContext is unavailable in headless environments', () => {
    const engine = new ProceduralAudioEngine({
      soundEnabled: true,
      breezeEnabled: true,
      createContext: () => null,
    });

    expect(() => {
      engine.unlock();
      engine.playFill();
      engine.playCross();
      engine.playErase();
      engine.playSoftReject();
      engine.playLineComplete();
      engine.playRinseWave();
      engine.playStoryDiscover();
      engine.playPieceHang();
      engine.setPaused(true);
      engine.setPaused(false);
      engine.setScene('solve');
      engine.syncSettings({ soundEnabled: false, breezeEnabled: false, musicEnabled: false });
      engine.dispose();
    }).not.toThrow();
  });

  it('unlocks lazily, respects soundEnabled/breezeEnabled, and suspends on background pause', () => {
    const fake = createFakeAudioContext();
    const factory = vi.fn(() => fake.ctx);

    const engine = new ProceduralAudioEngine({
      soundEnabled: true,
      breezeEnabled: false,
      musicEnabled: false,
      createContext: factory,
    });

    // Context is NOT created before first gesture unlock
    expect(factory).not.toHaveBeenCalled();

    engine.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(fake.spies.resume).toHaveBeenCalled();

    // Playing sounds generates oscillators/noise when enabled
    engine.playFill();
    engine.playCross();
    engine.playRinseWave();
    expect(fake.createdOscillators.length).toBeGreaterThan(0);
    expect(fake.createdBuffers.length).toBeGreaterThan(0);

    // Turning sound off (with music also off) suppresses new sound nodes and suspends context
    const oscCountBefore = fake.createdOscillators.length;
    engine.syncSettings({ soundEnabled: false, breezeEnabled: false, musicEnabled: false });
    engine.playFill();
    engine.playSoftReject();
    expect(fake.createdOscillators.length).toBe(oscCountBefore);

    // Re-enabling sound + breeze and pausing suspends context cleanly
    engine.syncSettings({ soundEnabled: true, breezeEnabled: true, musicEnabled: false });
    engine.setPaused(true);
    expect(fake.spies.suspend).toHaveBeenCalledTimes(2);

    engine.setPaused(false);
    expect(fake.spies.resume).toHaveBeenCalledTimes(3);

    engine.dispose();
    expect(fake.spies.close).toHaveBeenCalledTimes(1);
  });

  it('does not create AudioContext while both sound and music are muted and stops breeze when disabled (Review I6)', () => {
    const fake = createFakeAudioContext();
    const factory = vi.fn(() => fake.ctx);

    const mutedEngine = new ProceduralAudioEngine({
      soundEnabled: false,
      breezeEnabled: true,
      musicEnabled: false,
      createContext: factory,
    });

    // Unlocking while fully muted must not wake mobile audio hardware
    mutedEngine.unlock();
    expect(factory).not.toHaveBeenCalled();

    // Enabling sound later + unlocking creates context and starts breeze
    mutedEngine.syncSettings({ soundEnabled: true, breezeEnabled: true, musicEnabled: false });
    mutedEngine.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(fake.createdBuffers.length).toBe(1);

    // Turning sound off suspends context
    mutedEngine.syncSettings({ soundEnabled: false, breezeEnabled: true, musicEnabled: false });
    expect(fake.spies.suspend).toHaveBeenCalledTimes(1);
  });

  it('runs music independently of SFX, forwards scene transitions, and pauses music during background/ads', () => {
    const fake = createFakeAudioContext();
    const factory = vi.fn(() => fake.ctx);
    const spyBackend: MusicBackend = {
      start: vi.fn(),
      setScene: vi.fn(),
      setMood: vi.fn(),
      stop: vi.fn(),
      dispose: vi.fn(),
    };

    // Music ON, SFX OFF -> unlock wakes AudioContext and starts music without starting breeze/SFX
    const engine = new ProceduralAudioEngine({
      soundEnabled: false,
      breezeEnabled: true,
      musicEnabled: true,
      createContext: factory,
      musicBackend: spyBackend,
    });

    // Setting scene before first unlock is remembered and applied when music starts
    engine.setScene('solve');
    engine.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(spyBackend.start).toHaveBeenCalledWith(fake.ctx, fake.ctx.destination, 'solve');
    expect(fake.createdBuffers.length).toBe(0); // breeze stays off while soundEnabled=false

    // SFX remain silent while soundEnabled=false
    engine.playFill();
    expect(fake.createdOscillators.length).toBe(0);

    // Scene transition forwards to backend
    engine.setScene('rooftop');
    expect(spyBackend.setScene).toHaveBeenCalledWith('rooftop');

    // Pausing (app background or rewarded ad) stops music and suspends context; unpausing restores
    engine.setPaused(true);
    expect(spyBackend.stop).toHaveBeenCalledTimes(1);
    expect(fake.spies.suspend).toHaveBeenCalledTimes(1);

    engine.setPaused(false);
    expect(spyBackend.start).toHaveBeenCalledTimes(2);
    expect(fake.spies.resume).toHaveBeenCalledTimes(2);

    // Turning music off while SFX also off stops music and suspends context
    engine.syncSettings({ soundEnabled: false, breezeEnabled: true, musicEnabled: false });
    expect(spyBackend.stop).toHaveBeenCalledTimes(2);
    expect(fake.spies.suspend).toHaveBeenCalledTimes(2);

    engine.dispose();
    expect(spyBackend.dispose).toHaveBeenCalledTimes(1);
  });

  it('gates web haptics on enabled flag and safely no-ops without vibration API', () => {
    const vibrateMock = vi.fn(() => true);
    const service = createHapticsService(true, {
      isNative: false,
      vibrate: vibrateMock,
    });

    service.tapLight();
    service.softReject();
    service.lineComplete();
    service.success();
    expect(vibrateMock).toHaveBeenCalledTimes(4);

    service.setEnabled(false);
    service.tapLight();
    service.success();
    expect(vibrateMock).toHaveBeenCalledTimes(4);

    // No vibrate API present -> safe no-op
    const headless = createHapticsService(true, { isNative: false, vibrate: undefined });
    expect(() => {
      headless.tapLight();
      headless.success();
    }).not.toThrow();
  });
});

describe('hybrid thematic music backends', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('GenerativeMusicBackend schedules layered notes, avoids duplicate starts, adapts to scene, and stops cleanly', () => {
    vi.useFakeTimers();
    const fake = createFakeAudioContext({ includeOptionalNodes: true });
    const backend: MusicBackend = new GenerativeMusicBackend();

    backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    const afterFirstTick = fake.createdOscillators.length;
    expect(afterFirstTick).toBeGreaterThan(0);

    // Duplicate start() must be a no-op (no stacked buses or duplicate intervals)
    backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    expect(fake.createdOscillators.length).toBe(afterFirstTick);

    // Advance musical time -> more pulse/pad/motif steps schedule cleanly
    fake.advanceTime(1.5);
    vi.advanceTimersByTime(1500);
    const afterAdvance = fake.createdOscillators.length;
    expect(afterAdvance).toBeGreaterThan(afterFirstTick);

    // Smooth scene shift lowers filter cutoff for 'solve' and restores it for 'rooftop'
    const filtersBeforeSolve = fake.filterTargets.length;
    backend.setScene('solve');
    expect(fake.filterTargets.length).toBeGreaterThan(filtersBeforeSolve);
    const solveCutoff = fake.filterTargets[fake.filterTargets.length - 1]!;
    backend.setScene('rooftop');
    const rooftopCutoff = fake.filterTargets[fake.filterTargets.length - 1]!;
    expect(rooftopCutoff).toBeGreaterThan(solveCutoff);

    // Mood shift brightens cutoff smoothly (LSP parity with AudioFileMusicBackend)
    backend.setMood('lively');
    const livelyCutoff = fake.filterTargets[fake.filterTargets.length - 1]!;
    expect(livelyCutoff).toBeGreaterThan(rooftopCutoff);

    // stop() halts scheduler immediately -> advancing timers schedules zero further oscillators
    backend.stop(0.1);
    const countAtStop = fake.createdOscillators.length;
    fake.advanceTime(3.0);
    vi.advanceTimersByTime(3000);
    expect(fake.createdOscillators.length).toBe(countAtStop);

    backend.dispose();
  });

  it('GenerativeMusicBackend degrades gracefully when optional convolver/delay/panner nodes are absent', () => {
    vi.useFakeTimers();
    const fake = createFakeAudioContext({ includeOptionalNodes: false });
    const backend = new GenerativeMusicBackend();

    expect(() => {
      backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
      fake.advanceTime(1.0);
      vi.advanceTimersByTime(1000);
      backend.setScene('solve');
      backend.stop();
      backend.dispose();
    }).not.toThrow();

    expect(fake.createdOscillators.length).toBeGreaterThan(0);
  });

  it('AudioFileMusicBackend loops decoded audio, handles stop-during-fetch race, and swallows fetch failures', async () => {
    const fake = createFakeAudioContext();
    const okFetch = vi.fn(
      async () =>
        ({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(16),
        }) as unknown as Response,
    );

    const fileBackend = new AudioFileMusicBackend({
      rooftopUrl: './audio/rooftop.ogg',
      fetchFn: okFetch as unknown as typeof fetch,
    });
    fileBackend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    await vi.waitFor(() => {
      expect(fake.createdBuffers.length).toBe(1);
    });
    expect(fake.createdBuffers[0]?.started).toBe(true);
    expect(fake.createdBuffers[0]?.loop).toBe(true);

    const filtersBefore = fake.filterTargets.length;
    fileBackend.setScene('solve');
    expect(fake.filterTargets.length).toBeGreaterThan(filtersBefore);

    fileBackend.stop(0);
    expect(fake.createdBuffers[0]?.stopped).toBe(true);

    // Race guard: stop() before async fetch settles must NOT start stale source
    let resolveFetch!: (val: Response) => void;
    const pendingFetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const racingBackend = new AudioFileMusicBackend({
      rooftopUrl: './audio/rooftop.ogg',
      fetchFn: pendingFetch as unknown as typeof fetch,
    });
    const buffersBeforeRace = fake.createdBuffers.length;
    racingBackend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    racingBackend.stop(0);
    resolveFetch({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16),
    } as unknown as Response);
    await Promise.resolve();
    await Promise.resolve();
    expect(fake.createdBuffers.length).toBe(buffersBeforeRace);

    // Failed fetch degrades silently without throwing or unhandled rejection
    const failingFetch = vi.fn(async () => {
      throw new Error('offline');
    });
    const fallbackSpy: MusicBackend = {
      start: vi.fn(),
      setScene: vi.fn(),
      setMood: vi.fn(),
      stop: vi.fn(),
      dispose: vi.fn(),
    };
    const resilientBackend = new AudioFileMusicBackend({
      rooftopUrl: './audio/missing.ogg',
      fetchFn: failingFetch as unknown as typeof fetch,
      fallbackBackend: fallbackSpy,
    });
    expect(() => {
      resilientBackend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    }).not.toThrow();
    await vi.waitFor(() => {
      expect(fallbackSpy.start).toHaveBeenCalledWith(fake.ctx, fake.ctx.destination, 'rooftop');
    });
    resilientBackend.setScene('solve');
    expect(fallbackSpy.setScene).toHaveBeenCalledWith('solve');
    resilientBackend.stop(0.2);
    expect(fallbackSpy.stop).toHaveBeenCalledWith(0.2);
    resilientBackend.dispose();
    expect(fallbackSpy.dispose).toHaveBeenCalledTimes(1);

    // Rooftop acoustic track keeps bright studio clarity (>= 12 kHz) and softens cleanly on solve
    expect(fake.filterTargets.some((hz) => hz >= 12000)).toBe(true);

    fileBackend.dispose();
    racingBackend.dispose();
  });

  it('AudioFileMusicBackend deduplicates in-flight start() (C1), switches solveUrl on setScene (I3), flushes pending fade on restart (I1), and avoids caching after dispose (I6)', async () => {
    vi.useFakeTimers();
    const fake = createFakeAudioContext();

    // C1: repeated start() during pending fetch must NOT cancel/refetch
    let resolveRooftop!: (val: Response) => void;
    const fetchSpy = vi.fn((url: string) => {
      if (url.includes('rooftop')) {
        return new Promise<Response>((resolve) => {
          resolveRooftop = resolve;
        });
      }
      return Promise.resolve({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(16),
      } as unknown as Response);
    });

    const backend = new AudioFileMusicBackend({
      rooftopUrl: './audio/rooftop.ogg',
      solveUrl: './audio/solve.ogg',
      fetchFn: fetchSpy as unknown as typeof fetch,
    });

    backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveRooftop({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16),
    } as unknown as Response);
    await vi.waitFor(() => {
      expect(fake.createdBuffers.length).toBe(1);
    });
    expect(fake.createdBuffers[0]?.started).toBe(true);

    // I3: setScene('solve') with solveUrl configured loads and switches to solve track
    backend.setScene('solve');
    await vi.waitFor(() => {
      expect(fake.createdBuffers.length).toBe(2);
    });
    expect(fetchSpy).toHaveBeenCalledWith('./audio/solve.ogg');

    // I1: stop(0.35) followed immediately by start() flushes previous fading source before starting new one
    const prevBuf = fake.createdBuffers[1]!;
    backend.stop(0.35);
    expect(prevBuf.stopped).toBe(false);
    backend.start(fake.ctx, fake.ctx.destination, 'solve');
    expect(prevBuf.stopped).toBe(true);

    // I6: dispose() mid-decode must not throw or leave running sources
    let resolveDecode!: (buf: AudioBuffer) => void;
    const slowDecodeFake = createFakeAudioContext({
      decodeAudioData: () =>
        new Promise<AudioBuffer>((resolve) => {
          resolveDecode = resolve;
        }),
    });
    const disposeBackend = new AudioFileMusicBackend({
      rooftopUrl: './audio/rooftop.ogg',
      fetchFn: vi.fn(
        async () =>
          ({
            ok: true,
            arrayBuffer: async () => new ArrayBuffer(16),
          }) as unknown as Response,
      ) as unknown as typeof fetch,
    });
    disposeBackend.start(slowDecodeFake.ctx, slowDecodeFake.ctx.destination, 'rooftop');
    await vi.waitFor(() => {
      expect(resolveDecode).toBeDefined();
    });
    disposeBackend.dispose();
    resolveDecode({
      numberOfChannels: 2,
      length: 100,
      getChannelData: () => new Float32Array(100),
    } as unknown as AudioBuffer);
    await Promise.resolve();
    expect(slowDecodeFake.createdBuffers.length).toBe(0);

    backend.dispose();
  });

  it('GenerativeMusicBackend avoids gain=1 pop on stop(fadeSec) when gain is 0 (I2), flushes fade on stop(0) (I1), and guards closed context (I7)', () => {
    vi.useFakeTimers();
    const fake = createFakeAudioContext();
    const backend = new GenerativeMusicBackend();

    // Start then immediately stop(0.2) while gain.value is near 0 (0.0001)
    backend.start(fake.ctx, fake.ctx.destination, 'rooftop');
    const gainCountBeforeStop = fake.gainTargets.length;
    backend.stop(0.2);
    const stopTargets = fake.gainTargets.slice(gainCountBeforeStop);
    // Must NEVER spike to 1.0 when fading out from near-zero gain!
    expect(stopTargets).not.toContain(1);
    expect(stopTargets.every((g) => g <= 0.001)).toBe(true);

    // I1: stop(0) immediately after stop(0.2) flushes the pending teardown timer synchronously
    backend.stop(0);
    expect(vi.getTimerCount()).toBe(0);

    // I7: closed context is safely ignored without creating timers or oscillators
    const closedFake = createFakeAudioContext();
    void closedFake.ctx.close();
    const closedBackend = new GenerativeMusicBackend();
    closedBackend.start(closedFake.ctx, closedFake.ctx.destination, 'rooftop');
    expect(closedFake.createdOscillators.length).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    backend.dispose();
    closedBackend.dispose();
  });

  it('ProceduralAudioEngine suspends cleanly even if pause/mute arrives while resume is pending (I7)', () => {
    const fake = createFakeAudioContext();
    // Simulate resume() that stays pending while state is still 'suspended'
    fake.spies.resume.mockImplementation(() => new Promise(() => {}));
    const engine = new ProceduralAudioEngine({
      soundEnabled: true,
      breezeEnabled: false,
      musicEnabled: true,
      createContext: () => fake.ctx,
    });

    engine.unlock();
    // state is still 'suspended' (pending resume); pausing must still call suspend()
    engine.setPaused(true);
    expect(fake.spies.suspend).toHaveBeenCalledTimes(1);
    engine.dispose();
  });

  it('tracks independent pause reasons (ad vs lifecycle) and recovers from rapid suspend/resume (QA-10)', async () => {
    let resolveSuspend!: () => Promise<void>;
    const fake = createFakeAudioContext();
    const spyBackend: MusicBackend = {
      start: vi.fn(),
      setScene: vi.fn(),
      setMood: vi.fn(),
      stop: vi.fn(),
      dispose: vi.fn(),
    };
    const engine = new ProceduralAudioEngine({
      soundEnabled: true,
      breezeEnabled: false,
      musicEnabled: true,
      createContext: () => fake.ctx,
      musicBackend: spyBackend,
    });

    engine.unlock();
    expect(spyBackend.start).toHaveBeenCalledTimes(1);

    // Pause for Ad, then app backgrounds ('lifecycle'): clearing 'ad' while backgrounded MUST NOT resume
    engine.setPaused(true, 'ad');
    engine.setPaused(true, 'lifecycle');
    expect(spyBackend.stop).toHaveBeenCalledTimes(1);

    engine.setPaused(false, 'ad');
    expect(spyBackend.start).toHaveBeenCalledTimes(1); // still paused by lifecycle!
    const oscBefore = fake.createdOscillators.length;
    engine.playLineComplete();
    expect(fake.createdOscillators.length).toBe(oscBefore); // SFX still blocked while backgrounded

    // Returning to foreground clears 'lifecycle' and restores music + SFX
    engine.setPaused(false, 'lifecycle');
    expect(spyBackend.start).toHaveBeenCalledTimes(2);
    engine.playLineComplete();
    expect(fake.createdOscillators.length).toBeGreaterThan(oscBefore);

    // Rapid suspend() that settles AFTER setPaused(false, 'ad') must still resume cleanly once settled
    fake.spies.suspend.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSuspend = async () => {
            // Simulate context finally transitioning to suspended after unpause already ran
            await fake.ctx.suspend();
            resolve();
          };
        }),
    );
    const resumeCountBefore = fake.spies.resume.mock.calls.length;
    engine.setPaused(true, 'ad');
    engine.setPaused(false, 'ad');
    await resolveSuspend();
    await new Promise((r) => setTimeout(r, 0));
    expect(fake.spies.resume.mock.calls.length).toBeGreaterThan(resumeCountBefore);

    engine.dispose();
  });

  it('switches cleanly between Calm and Lively audio tracks via setMood / syncSettings', async () => {
    const fake = createFakeAudioContext();
    const fetchSpy = vi.fn(
      async () =>
        ({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(16),
        }) as unknown as Response,
    );
    const backend = new AudioFileMusicBackend({
      rooftopUrl: './audio/Terrace_at_Noon.mp3',
      initialMood: 'calm',
      tracks: {
        calm: { rooftopUrl: './audio/Terrace_at_Noon.mp3' },
        lively: { rooftopUrl: './audio/Paper_Planes_at_Dawn.mp3' },
      },
      fetchFn: fetchSpy as unknown as typeof fetch,
    });
    const engine = new ProceduralAudioEngine({
      soundEnabled: false,
      breezeEnabled: false,
      musicEnabled: true,
      musicMood: 'calm',
      createContext: () => fake.ctx,
      musicBackend: backend,
    });

    engine.unlock();
    await vi.waitFor(() => {
      expect(fake.createdBuffers.length).toBe(1);
    });
    expect(fetchSpy).toHaveBeenCalledWith('./audio/Terrace_at_Noon.mp3');

    engine.syncSettings({
      soundEnabled: false,
      breezeEnabled: false,
      musicEnabled: true,
      musicMood: 'lively',
    });
    await vi.waitFor(() => {
      expect(fake.createdBuffers.length).toBe(2);
    });
    expect(fetchSpy).toHaveBeenCalledWith('./audio/Paper_Planes_at_Dawn.mp3');

    engine.dispose();
  });
});
