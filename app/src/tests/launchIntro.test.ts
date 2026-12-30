import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeLaunchIntroAnchors,
  evaluateLaunchIntroFrame,
  LAUNCH_INTRO_DURATION_MS,
} from '../render/launchIntroTimeline';
import { SLOT_SPACING } from '../render/rooftopCarouselPhysics';
import { mountLaunchIntro } from '../ui/launchIntro';

describe('cinematic launch intro timeline (Option B: Kilim -> Rooftop -> Antenna Robin)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('ships the extracted woven intro-kilim.webp prop asset on disk', () => {
    const kilimPath = path.resolve(__dirname, '../../public/art/props/intro-kilim.webp');
    expect(fs.existsSync(kilimPath)).toBe(true);
    expect(fs.statSync(kilimPath).size).toBeGreaterThan(10_000);
  });

  it('locks anchors 1:1 to live HomeScreen #rooftop-canvas stage coordinates for zero jump on dissolve', () => {
    const liveStage = { x: 0, y: 56, width: 393, height: 627 };
    const anchors = computeLaunchIntroAnchors(393, 851, liveStage);

    // Must match RooftopScene.draw() exact formulas for Pole #0 at slot -0.82
    expect(anchors.parapetTopY).toBe(56 + Math.round(627 * 0.888));
    expect(anchors.lineBaseY).toBe(56 + Math.round(627 * 0.27));
    expect(anchors.antennaPoleX).toBeCloseTo(393 * 0.5 + -0.82 * SLOT_SPACING, 4);
    expect(anchors.antennaPerchX).toBeLessThan(anchors.kilimCenterX - 50);
    expect(anchors.parapetTopY).toBeGreaterThan(anchors.kilimTopY + anchors.kilimH);
  });

  it('progresses unhurriedly over ~4.35s from kilim close-up -> pull-back -> robin flight arc -> antenna landing -> fade-out', () => {
    const anchors = computeLaunchIntroAnchors(393, 851);

    // 1. Start & early hold: deep close-up on woven kilim center, bird perched on kilim
    const f0 = evaluateLaunchIntroFrame(0, 393, 851, anchors);
    expect(f0.cameraZoom).toBeGreaterThanOrEqual(4.0);
    expect(f0.cameraCenterX).toBeCloseTo(anchors.kilimCenterX, 1);
    expect(f0.cameraCenterY).toBeCloseTo(anchors.kilimCenterY, 1);
    expect(f0.robinState).toBe('perched_kilim');
    expect(f0.robinX).toBeCloseTo(anchors.kilimPerchX, 1);
    expect(f0.overlayAlpha).toBe(1);
    expect(f0.done).toBe(false);

    // Still holding calmly at 600ms so player can appreciate the woven texture
    const fHold = evaluateLaunchIntroFrame(600, 393, 851, anchors);
    expect(fHold.cameraZoom).toBeCloseTo(f0.cameraZoom, 3);

    // 2. Mid camera pull-back (1500ms): smoothly zooming out toward exact 1:1 HomeScreen scale
    const fPull = evaluateLaunchIntroFrame(1500, 393, 851, anchors);
    expect(fPull.cameraZoom).toBeLessThan(f0.cameraZoom);
    expect(fPull.cameraZoom).toBeGreaterThan(1.1);
    expect(fPull.robinState).toBe('perched_kilim');

    // 3. Mid flight (2820ms): camera settled at 1.0x, robin soaring in an upward arc toward left antenna
    const fFly = evaluateLaunchIntroFrame(2820, 393, 851, anchors);
    expect(fFly.cameraZoom).toBeCloseTo(1, 3);
    expect(fFly.robinState).toBe('flying');
    expect(fFly.robinX).toBeLessThan(anchors.kilimPerchX);
    expect(fFly.robinX).toBeGreaterThan(anchors.antennaPerchX);
    expect(fFly.robinY).toBeLessThan(Math.min(anchors.kilimPerchY, anchors.antennaPerchY));

    // 4. Landed hold (3650ms): robin perched cleanly on exact antenna crossbar before dissolve
    const fLand = evaluateLaunchIntroFrame(3650, 393, 851, anchors);
    expect(fLand.robinState).toBe('landed');
    expect(fLand.robinX).toBeCloseTo(anchors.antennaPerchX, 1);
    expect(fLand.robinY).toBeCloseTo(anchors.antennaPerchY, 1);
    expect(fLand.overlayAlpha).toBe(1);

    // 5. Completed: overlay fully dissolved into live rooftop
    const fEnd = evaluateLaunchIntroFrame(LAUNCH_INTRO_DURATION_MS, 393, 851, anchors);
    expect(fEnd.overlayAlpha).toBe(0);
    expect(fEnd.done).toBe(true);
  });

  it('guarantees non-hanging cleanup on reducedMotion, early skip, rAF suspension failsafe, and destroy', () => {
    vi.useFakeTimers();

    // Minimal fake DOM host (unit suite runs in Node env without jsdom)
    const makeFakeHost = () => {
      const children: Array<{ removed: boolean; listeners: Map<string, () => void> }> = [];
      const host = {
        appendChild: (el: { removed: boolean; listeners: Map<string, () => void> }) => {
          children.push(el);
          return el;
        },
        querySelector: () => null,
      } as unknown as HTMLElement;

      const winListeners = new Map<string, Set<EventListener>>();
      vi.stubGlobal('window', {
        devicePixelRatio: 1,
        addEventListener: (ev: string, fn: EventListener) => {
          if (!winListeners.has(ev)) winListeners.set(ev, new Set());
          winListeners.get(ev)!.add(fn);
        },
        removeEventListener: (ev: string, fn: EventListener) => {
          winListeners.get(ev)?.delete(fn);
        },
      });
      vi.stubGlobal('requestAnimationFrame', () => 1);
      vi.stubGlobal('cancelAnimationFrame', () => {});
      vi.stubGlobal('document', {
        createElement: () => {
          const el = {
            className: '',
            style: {} as Record<string, string>,
            width: 0,
            height: 0,
            removed: false,
            listeners: new Map<string, () => void>(),
            setAttribute: () => {},
            appendChild: () => {},
            addEventListener: (ev: string, fn: () => void) => el.listeners.set(ev, fn),
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 393, height: 851 }),
            getContext: () => null,
            remove: () => {
              el.removed = true;
            },
          };
          return el;
        },
      });

      return { host, children, winListeners };
    };

    // 1. reducedMotion mounts ZERO DOM and finishes immediately
    const { host: h1, children: c1 } = makeFakeHost();
    let finished1 = 0;
    mountLaunchIntro(h1, { reducedMotion: true, onFinish: () => { finished1 += 1; } });
    expect(c1).toHaveLength(0);
    expect(finished1).toBe(1);

    // 2. Hard wall-clock failsafe cleans up even if requestAnimationFrame NEVER ticks (suspended WebView)
    const { host: h2, children: c2, winListeners: w2 } = makeFakeHost();
    let finished2 = 0;
    mountLaunchIntro(h2, { reducedMotion: false, onFinish: () => { finished2 += 1; } });
    expect(c2).toHaveLength(1);
    expect(c2[0]!.removed).toBe(false);
    vi.advanceTimersByTime(300 + LAUNCH_INTRO_DURATION_MS + 600);
    expect(c2[0]!.removed).toBe(true);
    expect(finished2).toBe(1);
    expect(w2.get('resize')?.size ?? 0).toBe(0);
    expect(w2.get('keydown')?.size ?? 0).toBe(0);

    // 3. Skip after animation start also cleans up via failsafe even with stalled rAF
    const { host: h3, children: c3 } = makeFakeHost();
    let finished3 = 0;
    let skipped3 = 0;
    const handle3 = mountLaunchIntro(h3, {
      reducedMotion: false,
      onSkipGesture: () => { skipped3 += 1; },
      onFinish: () => { finished3 += 1; },
    });
    vi.advanceTimersByTime(350); // animation started, rAF stalled
    handle3.skip();
    expect(skipped3).toBe(1);
    vi.advanceTimersByTime(300);
    expect(c3[0]!.removed).toBe(true);
    expect(finished3).toBe(1);
  });
});
