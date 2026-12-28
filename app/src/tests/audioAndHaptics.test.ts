import { describe, it, expect, vi } from 'vitest';
import { ProceduralAudioEngine } from '../audio/proceduralAudio';
import { createHapticsService } from '../platform/haptics';

function createFakeAudioContext() {
  let state: AudioContextState = 'suspended';
  const createdOscillators: Array<{ type: string; started: boolean; stopped: boolean }> = [];
  const createdBuffers: Array<{ started: boolean }> = [];
  const gainTargets: number[] = [];

  const makeParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn((val: number) => {
      gainTargets.push(val);
    }),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn((val: number) => {
      gainTargets.push(val);
    }),
    cancelScheduledValues: vi.fn(),
  });

  const makeNode = () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx = {
    get state() {
      return state;
    },
    currentTime: 1.0,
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
      gain: makeParam(),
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
      frequency: makeParam(),
      Q: makeParam(),
    })),
    createBuffer: vi.fn((_ch: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
    })),
    createBufferSource: vi.fn(() => {
      const rec = { started: false };
      createdBuffers.push(rec);
      return {
        ...makeNode(),
        buffer: null as unknown,
        loop: false,
        start: vi.fn(() => {
          rec.started = true;
        }),
        stop: vi.fn(),
      };
    }),
  };

  return {
    ctx: ctx as unknown as AudioContext,
    createdOscillators,
    createdBuffers,
    gainTargets,
    spies: { resume: ctx.resume, suspend: ctx.suspend, close: ctx.close },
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
      engine.syncSettings({ soundEnabled: false, breezeEnabled: false });
      engine.dispose();
    }).not.toThrow();
  });

  it('unlocks lazily, respects soundEnabled/breezeEnabled, and suspends on background pause', () => {
    const fake = createFakeAudioContext();
    const factory = vi.fn(() => fake.ctx);

    const engine = new ProceduralAudioEngine({
      soundEnabled: true,
      breezeEnabled: false,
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

    // Turning sound off suppresses new sound nodes
    const oscCountBefore = fake.createdOscillators.length;
    engine.syncSettings({ soundEnabled: false, breezeEnabled: false });
    engine.playFill();
    engine.playSoftReject();
    expect(fake.createdOscillators.length).toBe(oscCountBefore);

    // Re-enabling sound + breeze and pausing suspends context cleanly
    engine.syncSettings({ soundEnabled: true, breezeEnabled: true });
    engine.setPaused(true);
    expect(fake.spies.suspend).toHaveBeenCalledTimes(2);

    engine.setPaused(false);
    expect(fake.spies.resume).toHaveBeenCalledTimes(3);

    engine.dispose();
    expect(fake.spies.close).toHaveBeenCalledTimes(1);
  });

  it('does not create AudioContext while muted and stops breeze when disabled (Review I6)', () => {
    const fake = createFakeAudioContext();
    const factory = vi.fn(() => fake.ctx);

    const mutedEngine = new ProceduralAudioEngine({
      soundEnabled: false,
      breezeEnabled: true,
      createContext: factory,
    });

    // Unlocking while muted must not wake mobile audio hardware
    mutedEngine.unlock();
    expect(factory).not.toHaveBeenCalled();

    // Enabling sound later + unlocking creates context and starts breeze
    mutedEngine.syncSettings({ soundEnabled: true, breezeEnabled: true });
    mutedEngine.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(fake.createdBuffers.length).toBe(1);

    // Turning sound off suspends context
    mutedEngine.syncSettings({ soundEnabled: false, breezeEnabled: true });
    expect(fake.spies.suspend).toHaveBeenCalledTimes(1);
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
