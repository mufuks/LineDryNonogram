import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CERVOCRAFT_BRAND } from '../brand/cervoCraft';
import {
  computeLaunchIntroAnchors,
  evaluateLaunchIntroFrame,
  LAUNCH_INTRO_DURATION_MS,
} from '../render/launchIntroTimeline';
import { SLOT_SPACING } from '../render/rooftopCarouselPhysics';
import { mountLaunchIntro } from '../ui/launchIntro';

describe('cinematic launch intro timeline (CervoCraft Bumper -> Kilim -> Rooftop -> Antenna Robin)', () => {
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

  it('keeps cream studio backdrop opaque at frame 0 (zero kilim flash) and smoothly crossfades into kilim -> robin -> live rooftop', () => {
    const anchors = computeLaunchIntroAnchors(393, 851);

    // 0. Frame 0: warm cream backdrop is 100% opaque while CervoCraft lockup fades in from 0
    const f0 = evaluateLaunchIntroFrame(0, 393, 851, anchors);
    expect(f0.studioBackdropAlpha).toBe(1);
    expect(f0.studioContentAlpha).toBe(0);
    expect(f0.studioContentScale).toBeCloseTo(0.97, 3);
    expect(f0.cameraZoom).toBeGreaterThanOrEqual(4.0);
    expect(f0.cameraCenterX).toBeCloseTo(anchors.kilimCenterX, 1);
    expect(f0.cameraCenterY).toBeCloseTo(anchors.kilimCenterY, 1);
    expect(f0.robinState).toBe('perched_kilim');
    expect(f0.robinX).toBeCloseTo(anchors.kilimPerchX, 1);
    expect(f0.overlayAlpha).toBe(1);
    expect(f0.done).toBe(false);

    // 1. Studio bumper calm hold (600ms): CervoCraft monogram & title fully visible on opaque cream
    const fStudioHold = evaluateLaunchIntroFrame(600, 393, 851, anchors);
    expect(fStudioHold.studioBackdropAlpha).toBe(1);
    expect(fStudioHold.studioContentAlpha).toBe(1);
    expect(fStudioHold.studioContentScale).toBe(1);
    expect(fStudioHold.cameraZoom).toBeCloseTo(f0.cameraZoom, 3);

    // 2. Crossfade into kilim (1125ms): inner lockup leads fade-out ahead of backdrop dissolve
    const fCrossfade = evaluateLaunchIntroFrame(1125, 393, 851, anchors);
    expect(fCrossfade.studioBackdropAlpha).toBeGreaterThan(0);
    expect(fCrossfade.studioBackdropAlpha).toBeLessThan(1);
    expect(fCrossfade.studioContentAlpha).toBeLessThan(fCrossfade.studioBackdropAlpha);
    expect(fCrossfade.cameraZoom).toBeCloseTo(f0.cameraZoom, 3);

    // 3. Woven kilim hold beat (1550ms): studio bumper gone, camera still holding zoomed texture
    const fKilimHold = evaluateLaunchIntroFrame(1550, 393, 851, anchors);
    expect(fKilimHold.studioBackdropAlpha).toBe(0);
    expect(fKilimHold.studioContentAlpha).toBe(0);
    expect(fKilimHold.cameraZoom).toBeCloseTo(f0.cameraZoom, 3);

    // 4. Mid camera pull-back (2500ms): smoothly zooming out toward exact 1:1 HomeScreen scale
    const fPull = evaluateLaunchIntroFrame(2500, 393, 851, anchors);
    expect(fPull.cameraZoom).toBeLessThan(f0.cameraZoom);
    expect(fPull.cameraZoom).toBeGreaterThan(1.1);
    expect(fPull.robinState).toBe('perched_kilim');

    // 5. Mid flight (3820ms): camera settled at 1.0x, robin soaring in an upward arc toward left antenna
    const fFly = evaluateLaunchIntroFrame(3820, 393, 851, anchors);
    expect(fFly.cameraZoom).toBeCloseTo(1, 3);
    expect(fFly.robinState).toBe('flying');
    expect(fFly.robinX).toBeLessThan(anchors.kilimPerchX);
    expect(fFly.robinX).toBeGreaterThan(anchors.antennaPerchX);
    expect(fFly.robinY).toBeLessThan(Math.min(anchors.kilimPerchY, anchors.antennaPerchY));

    // 6. Landed hold (4650ms): robin perched cleanly on exact antenna crossbar before dissolve
    const fLand = evaluateLaunchIntroFrame(4650, 393, 851, anchors);
    expect(fLand.robinState).toBe('landed');
    expect(fLand.robinX).toBeCloseTo(anchors.antennaPerchX, 1);
    expect(fLand.robinY).toBeCloseTo(anchors.antennaPerchY, 1);
    expect(fLand.overlayAlpha).toBe(1);

    // 7. Completed (~5.35s): overlay fully dissolved into live rooftop
    const fEnd = evaluateLaunchIntroFrame(LAUNCH_INTRO_DURATION_MS, 393, 851, anchors);
    expect(LAUNCH_INTRO_DURATION_MS).toBe(5350);
    expect(fEnd.studioBackdropAlpha).toBe(0);
    expect(fEnd.overlayAlpha).toBe(0);
    expect(fEnd.done).toBe(true);
  });

  it('mounts CervoCraft studio bumper DOM and guarantees non-hanging cleanup on reducedMotion, skip, and rAF failsafe', () => {
    vi.useFakeTimers();

    interface FakeEl {
      className: string;
      innerHTML: string;
      style: Record<string, string>;
      width: number;
      height: number;
      removed: boolean;
      children: FakeEl[];
      listeners: Map<string, () => void>;
      setAttribute: (k: string, v: string) => void;
      appendChild: (child: FakeEl) => FakeEl;
      addEventListener: (ev: string, fn: () => void) => void;
      getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
      getContext: () => null;
      remove: () => void;
    }

    // Minimal fake DOM host (unit suite runs in Node env without jsdom)
    const makeFakeHost = () => {
      const children: FakeEl[] = [];
      const host = {
        appendChild: (el: FakeEl) => {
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
          const el: FakeEl = {
            className: '',
            innerHTML: '',
            style: {},
            width: 0,
            height: 0,
            removed: false,
            children: [],
            listeners: new Map<string, () => void>(),
            setAttribute: () => {},
            appendChild: (child: FakeEl) => {
              el.children.push(child);
              return child;
            },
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

    // 1. reducedMotion mounts ZERO DOM (neither canvas nor studio bumper) and finishes immediately
    const { host: h1, children: c1 } = makeFakeHost();
    let finished1 = 0;
    mountLaunchIntro(h1, { reducedMotion: true, onFinish: () => { finished1 += 1; } });
    expect(c1).toHaveLength(0);
    expect(finished1).toBe(1);

    // 2. Mounts opaque studio bumper layer containing CervoCraft identity + cleans up on rAF failsafe
    const { host: h2, children: c2, winListeners: w2 } = makeFakeHost();
    let finished2 = 0;
    mountLaunchIntro(h2, { reducedMotion: false, onFinish: () => { finished2 += 1; } });
    expect(c2).toHaveLength(1);
    const studioLayer = c2[0]!.children.find((ch) => ch.className === 'launch-intro-studio');
    expect(studioLayer).toBeDefined();
    expect(studioLayer!.children[0]?.innerHTML).toContain(CERVOCRAFT_BRAND.name);
    expect(studioLayer!.children[0]?.innerHTML).toContain('INDIE APPS &amp; GAMES');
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
