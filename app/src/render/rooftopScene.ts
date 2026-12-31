import {
  computeSeasonSummary,
  computeUnlockedPieceIds,
  getPieceAccessState,
  getSecretAccessState,
  type PieceAccessState,
} from '../engine/progression';
import type { ManifestData, ManifestPieceEntry, PaletteData, PieceData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import { lerpHex } from './colorUtils';
import { computeTileQuadrantRect } from './monochromeSprite';
import {
  buildRooftopLayout,
  DEFAULT_ROOFTOP_THEME,
  POLE_CATALOG,
  resolvePolePlacement,
  RooftopAssetStore,
  type PolePlacement,
  type RooftopThemeConfig,
} from './rooftopAssets';
import { RooftopCarouselPhysics, SLOT_SPACING } from './rooftopCarouselPhysics';

const CLOUD_LAYERS = [
  { baseX: 0.22, yRatio: 0.44, scale: 1.05, speed: 3.2, alpha: 0.32 },
  { baseX: 0.82, yRatio: 0.28, scale: 0.9, speed: 2.3, alpha: 0.28 },
  { baseX: 0.52, yRatio: 0.72, scale: 0.76, speed: 4.1, alpha: 0.21 },
] as const;

const CLOUD_PUFFS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-58, 8, 52, 18],
  [-20, -6, 56, 26],
  [24, -3, 52, 23],
  [62, 8, 44, 16],
  [6, 12, 74, 14],
];

const SUNLIT_MOTES = [
  { fx: 0.16, fy: 0.14, r: 1.5, vx: 5.5, phase: 0.4 },
  { fx: 0.28, fy: 0.24, r: 1.2, vx: 4.2, phase: 1.9 },
  { fx: 0.46, fy: 0.12, r: 1.7, vx: 6.1, phase: 3.1 },
  { fx: 0.61, fy: 0.22, r: 1.15, vx: 3.8, phase: 4.6 },
  { fx: 0.87, fy: 0.19, r: 1.45, vx: 5.0, phase: 2.3 },
  { fx: 0.22, fy: 0.58, r: 1.35, vx: 4.6, phase: 5.2 },
  { fx: 0.81, fy: 0.62, r: 1.25, vx: 3.9, phase: 1.1 },
] as const;

const DISTANT_SWALLOWS = [
  { baseX: 0.14, yRatio: 0.115, scale: 1.0, speed: 12.2, phase: 0.3, alpha: 0.42 },
  { baseX: 0.21, yRatio: 0.15, scale: 0.78, speed: 11.1, phase: 1.9, alpha: 0.33 },
  { baseX: 0.72, yRatio: 0.088, scale: 0.88, speed: 13.8, phase: 3.7, alpha: 0.36 },
] as const;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export interface SecretHitRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RooftopSceneCallbacks {
  onFocusChange?: (pieceId: string) => void;
  onPieceTap?: (pieceId: string) => void;
  onSecretTap?: (secretId: string) => void;
  onSecretLayout?: (rects: ReadonlyMap<string, SecretHitRect>) => void;
}

export class RooftopScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly interactionHost: HTMLElement;
  private readonly orderedEntries: ManifestPieceEntry[];
  private readonly secretEntries: ManifestPieceEntry[];
  private readonly manifest: ManifestData;
  private readonly theme: RooftopThemeConfig;
  private readonly callbacks: RooftopSceneCallbacks;
  private readonly physics: RooftopCarouselPhysics;
  private readonly assets: RooftopAssetStore;
  private readonly pieceSlots: number[];
  private readonly poleSlots: number[];
  private readonly dedicatedBayIndices: ReadonlySet<number>;

  private save: SaveStateV1 | null = null;
  private unlockedIds: ReadonlySet<string> = new Set();
  private isSeasonComplete = false;
  private getLoadedPiece: (id: string) => PieceData | undefined = () => undefined;
  private focusedPieceId: string;
  private preferPixelArt = false;

  private lastFrameMs = 0;
  private dragging = false;
  private activePointerId: number | null = null;
  private pointerCaptured = false;
  private startedOnSecretButton = false;
  private suppressSecretClickUntil = 0;
  private dragStartX = 0;
  private dragStartScrollX = 0;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerTime = 0;
  private wheelSnapTimer: ReturnType<typeof setTimeout> | null = null;

  private width = 393;
  private height = 420;
  private rafId: number | null = null;
  private running = false;
  private reducedMotion = false;
  private readonly slotRects = new Map<string, { x: number; y: number; w: number; h: number }>();
  private readonly secretRects = new Map<string, SecretHitRect>();
  private lastSecretLayoutKey = '';
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    manifest: ManifestData,
    palette: PaletteData,
    callbacks: RooftopSceneCallbacks = {},
    theme: RooftopThemeConfig = DEFAULT_ROOFTOP_THEME,
  ) {
    this.canvas = canvas;
    this.interactionHost = canvas.parentElement ?? canvas;
    this.manifest = manifest;
    this.theme = theme;
    this.callbacks = callbacks;
    this.orderedEntries = [...manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);
    this.secretEntries = [...(manifest.secrets ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
    this.focusedPieceId = this.orderedEntries[0]?.id ?? '';
    const layout = buildRooftopLayout(this.orderedEntries, theme);
    this.pieceSlots = layout.pieceSlots;
    this.poleSlots = layout.poleSlots;
    this.dedicatedBayIndices = layout.dedicatedBayIndices;
    this.physics = new RooftopCarouselPhysics(this.pieceSlots);

    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.assets = new RooftopAssetStore(theme, palette, this.secretEntries, () =>
      this.requestDraw(),
    );
    this.bindEvents();
    this.measure();
  }

  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.width = rect.width;
      this.height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(this.width * dpr);
      const targetH = Math.round(this.height * dpr);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
      this.lastSecretLayoutKey = '';
      this.requestDraw();
    }
  }

  shouldSuppressSecretClick(): boolean {
    return performance.now() < this.suppressSecretClickUntil;
  }

  setPreferPixelArt(preferPixel: boolean): void {
    if (this.preferPixelArt === preferPixel) return;
    this.preferPixelArt = preferPixel;
    this.requestDraw();
  }

  private clearWheelSnapTimer(): void {
    if (this.wheelSnapTimer !== null) {
      clearTimeout(this.wheelSnapTimer);
      this.wheelSnapTimer = null;
    }
  }

  private notifyFocusIndex(idx: number): void {
    const entry = this.orderedEntries[idx];
    if (entry && entry.id !== this.focusedPieceId) {
      this.focusedPieceId = entry.id;
      this.callbacks.onFocusChange?.(entry.id);
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    if (this.dragging) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const isSecretBtn =
      e.target instanceof Element && Boolean(e.target.closest('.rooftop-secret-hit'));
    if (e.target !== this.canvas && !isSecretBtn) return;

    this.clearWheelSnapTimer();
    this.dragging = true;
    this.activePointerId = e.pointerId;
    this.startedOnSecretButton = isSecretBtn;
    this.pointerCaptured = false;
    this.dragMoved = false;
    this.physics.beginDrag();
    this.dragStartX = e.clientX;
    this.dragStartScrollX = this.physics.getScrollX();
    this.lastPointerX = e.clientX;
    this.lastPointerTime = performance.now();
    if (!isSecretBtn) {
      try {
        this.interactionHost.setPointerCapture(e.pointerId);
        this.pointerCaptured = true;
      } catch {
        // Ignore synthetic events without active pointer id
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    const dx = e.clientX - this.dragStartX;
    if (Math.abs(dx) > 6) {
      this.dragMoved = true;
      if (!this.pointerCaptured) {
        try {
          this.interactionHost.setPointerCapture(e.pointerId);
          this.pointerCaptured = true;
        } catch {
          // Ignore synthetic events without active pointer id
        }
      }
    }
    const now = performance.now();
    const dt = Math.max(4, now - this.lastPointerTime);
    const instantV = ((this.lastPointerX - e.clientX) / dt) * 16;
    this.lastPointerX = e.clientX;
    this.lastPointerTime = now;

    const centeredIdx = this.physics.applyDragPosition(this.dragStartScrollX - dx, instantV);
    this.notifyFocusIndex(centeredIdx);
    this.requestDraw();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    const wasOnSecretBtn = this.startedOnSecretButton;
    const wasCaptured = this.pointerCaptured;
    this.dragging = false;
    this.activePointerId = null;
    this.startedOnSecretButton = false;
    this.pointerCaptured = false;
    if (wasCaptured) {
      try {
        this.interactionHost.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (!this.dragMoved) {
      if (wasOnSecretBtn) return;
      const secretHitId = this.hitTestSecret(e.clientX, e.clientY);
      if (secretHitId) {
        this.callbacks.onSecretTap?.(secretHitId);
        return;
      }
      const hitId = this.hitTest(e.clientX, e.clientY);
      if (hitId) {
        if (hitId === this.focusedPieceId) {
          this.callbacks.onPieceTap?.(hitId);
        } else {
          this.scrollToPiece(hitId, false);
          this.focusedPieceId = hitId;
          this.callbacks.onFocusChange?.(hitId);
        }
        return;
      }
    } else if (wasOnSecretBtn) {
      this.suppressSecretClickUntil = performance.now() + 250;
    }

    const pauseMs = performance.now() - this.lastPointerTime;
    const nextIdx = this.physics.endDragAndSnap(pauseMs);
    this.notifyFocusIndex(nextIdx);
    this.requestDraw();
  };

  private onPointerCancel = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    this.cancelActiveDrag(e.pointerId);
  };

  private readonly onWindowBlur = () => {
    if (this.dragging) {
      this.cancelActiveDrag(this.activePointerId);
    }
  };

  private cancelActiveDrag(pointerId: number | null): void {
    const wasCaptured = this.pointerCaptured;
    this.dragging = false;
    this.activePointerId = null;
    this.startedOnSecretButton = false;
    this.pointerCaptured = false;
    if (pointerId !== null && wasCaptured) {
      try {
        this.interactionHost.releasePointerCapture(pointerId);
      } catch {
        // Ignore
      }
    }
    this.physics.snapToNearest();
    this.requestDraw();
  }

  private onWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;
    e.preventDefault();
    const centeredIdx = this.physics.applyWheelDelta(delta * 0.7);
    this.notifyFocusIndex(centeredIdx);
    this.requestDraw();
    this.clearWheelSnapTimer();
    this.wheelSnapTimer = setTimeout(() => {
      this.wheelSnapTimer = null;
      if (this.dragging || this.physics.getHoldDir() !== 0) return;
      this.physics.snapToNearest();
      this.requestDraw();
    }, 140);
  };

  private bindEvents(): void {
    this.interactionHost.addEventListener('pointerdown', this.onPointerDown);
    this.interactionHost.addEventListener('pointermove', this.onPointerMove);
    this.interactionHost.addEventListener('pointerup', this.onPointerUp);
    this.interactionHost.addEventListener('pointercancel', this.onPointerCancel);
    this.interactionHost.addEventListener('lostpointercapture', this.onPointerCancel);
    window.addEventListener('blur', this.onWindowBlur);
    this.interactionHost.addEventListener('wheel', this.onWheel, { passive: false });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.measure());
      this.resizeObserver.observe(this.canvas);
    }
  }

  updateState(
    save: SaveStateV1,
    getLoadedPiece: (id: string) => PieceData | undefined,
    focusedPieceId: string,
  ): void {
    this.save = save;
    this.unlockedIds = computeUnlockedPieceIds(this.manifest, save);
    this.isSeasonComplete = computeSeasonSummary(this.manifest, save).isSeasonComplete;
    this.getLoadedPiece = getLoadedPiece;
    this.focusedPieceId = focusedPieceId;
    this.requestDraw();
  }

  scrollToPiece(pieceId: string, instant: boolean = false): void {
    const idx = this.orderedEntries.findIndex((p) => p.id === pieceId);
    if (idx < 0) return;
    this.clearWheelSnapTimer();
    this.physics.scrollToIndex(idx, instant);
    this.requestDraw();
  }

  scrollToSlotX(slotX: number, instant: boolean = false): void {
    this.clearWheelSnapTimer();
    const centeredIdx = this.physics.scrollToSlotX(slotX, instant);
    this.notifyFocusIndex(centeredIdx);
    this.requestDraw();
  }

  stepPiece(delta: -1 | 1): void {
    this.clearWheelSnapTimer();
    const nextIdx = this.physics.stepIndex(delta);
    this.notifyFocusIndex(nextIdx);
    this.requestDraw();
  }

  setHoldScrollDir(dir: -1 | 0 | 1): void {
    const { changed, snappedIndex } = this.physics.setHoldDir(dir);
    if (!changed) return;
    this.clearWheelSnapTimer();
    if (dir !== 0) {
      this.lastFrameMs = 0;
    } else if (snappedIndex !== null) {
      this.notifyFocusIndex(snappedIndex);
    }
    this.requestDraw();
  }

  getCenteredPieceId(): string {
    return this.orderedEntries[this.physics.getCenteredIndex()]?.id ?? this.focusedPieceId;
  }

  hitTestSecret(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const [secretId, box] of this.secretRects.entries()) {
      if (x >= box.x - 12 && x <= box.x + box.w + 12 && y >= box.y - 12 && y <= box.y + box.h + 10) {
        return secretId;
      }
    }
    return null;
  }

  hitTest(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const contains = (box: { x: number; y: number; w: number; h: number }) =>
      x >= box.x - 14 && x <= box.x + box.w + 14 && y >= box.y - 22 && y <= box.y + box.h + 18;
    const focusedBox = this.slotRects.get(this.focusedPieceId);
    if (focusedBox && contains(focusedBox)) {
      return this.focusedPieceId;
    }
    for (const [pieceId, box] of this.slotRects.entries()) {
      if (pieceId !== this.focusedPieceId && contains(box)) {
        return pieceId;
      }
    }
    return null;
  }

  private requestDraw(): void {
    if (!this.running || this.rafId !== null) return;
    this.rafId = requestAnimationFrame(this.frameLoop);
  }

  private readonly frameLoop = (now: number) => {
    this.rafId = null;
    if (!this.running) return;
    const dtSec =
      this.lastFrameMs > 0 ? Math.min(0.05, Math.max(0.004, (now - this.lastFrameMs) / 1000)) : 0.016;
    this.lastFrameMs = now;
    const { moved, centeredIndex } = this.physics.step(dtSec, this.dragging);
    if (moved) {
      this.notifyFocusIndex(centeredIndex);
    }
    this.draw(now);
    if (!this.reducedMotion || this.physics.isActive(this.dragging)) {
      this.rafId = requestAnimationFrame(this.frameLoop);
    }
  };

  start(): void {
    if (this.running) return;
    this.running = true;
    this.measure();
    this.requestDraw();
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy(): void {
    this.stop();
    this.clearWheelSnapTimer();
    this.interactionHost.removeEventListener('pointerdown', this.onPointerDown);
    this.interactionHost.removeEventListener('pointermove', this.onPointerMove);
    this.interactionHost.removeEventListener('pointerup', this.onPointerUp);
    this.interactionHost.removeEventListener('pointercancel', this.onPointerCancel);
    this.interactionHost.removeEventListener('lostpointercapture', this.onPointerCancel);
    window.removeEventListener('blur', this.onWindowBlur);
    this.interactionHost.removeEventListener('wheel', this.onWheel);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.assets.destroy();
  }

  private draw(nowMs: number): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    const dpr = this.canvas.width / Math.max(1, this.width);
    ctx.save();
    ctx.scale(dpr, dpr);

    const w = this.width;
    const h = this.height;
    const scrollX = this.physics.getScrollX();
    const progressU = this.physics.getProgressU();
    const tSec = nowMs / 1000;

    this.drawBackdrop(ctx, w, h, progressU);
    this.drawWatercolorClouds(ctx, w, h, progressU, tSec);
    this.drawDistantSwallows(ctx, w, h, progressU, tSec);

    const parapetTopY = Math.round(h * 0.888);
    const wallClampY = Math.round(h * 0.936);
    const lineBaseY = Math.round(h * 0.27);
    const centerScreenX = w * 0.5;

    for (let pIdx = 0; pIdx < this.poleSlots.length; pIdx++) {
      const postX = centerScreenX + this.poleSlots[pIdx]! * SLOT_SPACING - scrollX;
      if (postX < -130 || postX > w + 130) continue;
      const placement = resolvePolePlacement(pIdx, this.poleSlots.length, this.theme);
      this.drawRooftopPole(ctx, postX, lineBaseY, parapetTopY, wallClampY, h, placement, tSec);
    }

    this.drawClotheslineWire(ctx, w, centerScreenX, lineBaseY, scrollX, tSec);
    this.drawHangingPieces(ctx, w, h, centerScreenX, lineBaseY, scrollX, tSec);
    this.drawBalconySecrets(ctx, w, parapetTopY, centerScreenX, scrollX, tSec);
    this.drawSunlitMotes(ctx, w, h, tSec);

    ctx.restore();
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    progressU: number,
  ): void {
    const panorama = this.assets.panorama;
    if (panorama && panorama.naturalWidth > 0) {
      const drawH = h;
      const drawW = Math.max(w, Math.round(drawH * (panorama.naturalWidth / panorama.naturalHeight)));
      const panTravel = Math.max(0, drawW - w);
      const drawX = -Math.round(progressU * panTravel);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(panorama, drawX, 0, drawW, drawH);

      // Subtle warm golden-hour -> gentle dusk glaze across the rooftop journey
      if (progressU > 0.25) {
        const duskAlpha = ((progressU - 0.25) / 0.75) * 0.16;
        const [topRgb, midRgb, botRgb] = this.theme.duskGlazeRgb;
        const glaze = ctx.createLinearGradient(0, 0, 0, h);
        glaze.addColorStop(0, `rgba(${topRgb}, ${(duskAlpha * 0.85).toFixed(3)})`);
        glaze.addColorStop(0.55, `rgba(${midRgb}, ${(duskAlpha * 0.55).toFixed(3)})`);
        glaze.addColorStop(1, `rgba(${botRgb}, ${(duskAlpha * 0.45).toFixed(3)})`);
        ctx.fillStyle = glaze;
        ctx.fillRect(0, 0, w, h);
      }
      return;
    }

    const [s0, s1] = this.theme.fallbackSkyStart;
    const [e0, e1] = this.theme.fallbackSkyEnd;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, lerpHex(s0, s1, progressU));
    skyGrad.addColorStop(1, lerpHex(e0, e1, progressU));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);
  }

  private drawClotheslineWire(
    ctx: CanvasRenderingContext2D,
    w: number,
    centerScreenX: number,
    lineBaseY: number,
    scrollX: number,
    tSec: number,
  ): void {
    const firstWireX = centerScreenX + this.poleSlots[0]! * SLOT_SPACING - scrollX;
    const lastWireX =
      centerScreenX + this.poleSlots[this.poleSlots.length - 1]! * SLOT_SPACING - scrollX;
    const drawStartX = Math.max(-24, firstWireX);
    const drawEndX = Math.min(w + 24, lastWireX);
    const wireSamples = 48;

    ctx.strokeStyle = 'rgba(58, 45, 40, 0.22)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= wireSamples; i++) {
      const wx = lerp(drawStartX, drawEndX, i / wireSamples);
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY, scrollX, tSec) + 1.5;
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4c4640';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= wireSamples; i++) {
      const wx = lerp(drawStartX, drawEndX, i / wireSamples);
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY, scrollX, tSec);
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
  }

  private drawHangingPieces(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    centerScreenX: number,
    lineBaseY: number,
    scrollX: number,
    tSec: number,
  ): void {
    this.slotRects.clear();

    for (let i = 0; i < this.orderedEntries.length; i++) {
      const entry = this.orderedEntries[i]!;
      const screenX = centerScreenX + (this.pieceSlots[i] ?? i) * SLOT_SPACING - scrollX;
      if (screenX < -220 || screenX > w + 220) continue;

      const access: PieceAccessState = this.save
        ? getPieceAccessState(this.manifest, this.save, entry.id, this.unlockedIds)
        : i === 0
          ? 'active'
          : 'locked';
      const isFocused = entry.id === this.focusedPieceId;
      const isDedicatedBay = this.dedicatedBayIndices.has(i);
      const wireY = this.getWireYAtScreenX(screenX, centerScreenX, lineBaseY, scrollX, tSec);

      const isMemory = entry.kind === 'memory';
      const aspect = entry.dimensions.width / entry.dimensions.height;
      let pieceW: number;
      let pieceH: number;
      if (isMemory) {
        if (aspect < 0.9) {
          // Tall rectangular memory (e.g. 10x15)
          pieceH = 92;
          pieceW = Math.round(pieceH * aspect);
        } else if (aspect > 1.1) {
          // Wide rectangular memory (e.g. 15x10)
          pieceW = 94;
          pieceH = Math.round(pieceW / aspect);
        } else {
          // Square memory (72px for 10x10; 86px for 15x15 finale)
          const sq = entry.dimensions.width >= 15 ? 86 : 72;
          pieceW = sq;
          pieceH = sq;
        }
      } else if (isDedicatedBay) {
        // Grand Finale panoramic tapestry hung huge in its own two-pole gallery span
        const bayTargetW = Math.min(256, Math.round(w * 0.65));
        const bayMaxH = Math.min(186, Math.max(138, h - lineBaseY - 90));
        if (bayTargetW / aspect > bayMaxH) {
          pieceH = bayMaxH;
          pieceW = Math.round(pieceH * aspect);
        } else {
          pieceW = bayTargetW;
          pieceH = Math.round(pieceW / aspect);
        }
      } else {
        const rawH = Math.min(184, Math.max(128, h - lineBaseY - 96));
        const maxGiantW = 154;
        if (rawH * aspect > maxGiantW) {
          pieceW = maxGiantW;
          pieceH = Math.round(pieceW / aspect);
        } else {
          pieceH = rawH;
          pieceW = Math.round(pieceH * aspect);
        }
      }
      const scaleBoost = isFocused ? 1.06 : 0.93;
      const drawW = Math.round(pieceW * scaleBoost);
      const drawH = Math.round(pieceH * scaleBoost);

      this.slotRects.set(entry.id, {
        x: screenX - drawW / 2,
        y: wireY,
        w: drawW,
        h: drawH,
      });

      ctx.save();
      ctx.translate(screenX, wireY);

      if (access === 'locked') {
        const gust = this.reducedMotion ? 0 : 0.55 + 0.45 * Math.sin(tSec * 0.62 - i * 0.68);
        const bundleAngle = this.reducedMotion
          ? 0
          : (isFocused ? 0.014 : 0.022) * gust * Math.sin(tSec * 1.35 - i * 0.72) + 0.012 * gust;
        ctx.save();
        ctx.rotate(bundleAngle);
        this.drawLockedBundle(ctx, drawW, drawH, entry.orderIndex, isMemory, isFocused);
        ctx.restore();
      } else if (isMemory && access !== 'completed') {
        const clothCanvas = this.assets.getUnsolvedMemoryCanvas(isFocused, aspect);
        this.drawFlutteringCloth(ctx, clothCanvas, drawW, drawH, i, tSec, true, false, false);
      } else {
        const completedArtCanvas =
          access === 'completed' && !this.preferPixelArt
            ? this.assets.getCompletedArtCanvas(entry)
            : null;
        if (completedArtCanvas) {
          this.drawFlutteringCloth(
            ctx,
            completedArtCanvas,
            drawW,
            drawH,
            i,
            tSec,
            isMemory,
            isFocused,
            false,
          );
        } else {
          const mini = this.assets.getSlotMiniCanvas(
            entry,
            access,
            this.getLoadedPiece(entry.id),
            this.save,
          );
          if (mini) {
            this.drawFlutteringCloth(ctx, mini, drawW, drawH, i, tSec, isMemory, isFocused, true);
          } else {
            this.drawRawPlaceholderCloth(ctx, drawW, drawH, isFocused);
          }
        }
      }

      if (isMemory) {
        this.drawClothespin(ctx, 0);
      } else if (isDedicatedBay) {
        const pinOffset = Math.max(24, Math.round(drawW * 0.34));
        this.drawClothespin(ctx, -pinOffset);
        this.drawClothespin(ctx, 0);
        this.drawClothespin(ctx, pinOffset);
      } else {
        const pinOffset = Math.max(18, Math.round(drawW * 0.3));
        this.drawClothespin(ctx, -pinOffset);
        this.drawClothespin(ctx, pinOffset);
      }

      ctx.restore();
    }
  }

  private drawBalconySecrets(
    ctx: CanvasRenderingContext2D,
    w: number,
    parapetTopY: number,
    centerScreenX: number,
    scrollX: number,
    tSec: number,
  ): void {
    this.secretRects.clear();
    if (this.secretEntries.length === 0) return;

    const basePropSize = Math.round(Math.min(82, Math.max(66, this.height * 0.148)));

    for (const secret of this.secretEntries) {
      const slotPos = secret.slotPosition ?? secret.orderIndex - 0.5;
      const screenX = centerScreenX + slotPos * SLOT_SPACING - scrollX;
      if (screenX < -120 || screenX > w + 120) continue;

      const propSize =
        secret.tileCount > 1
          ? Math.round(Math.min(104, basePropSize * 1.28))
          : basePropSize;
      const drawY = Math.round(parapetTopY - propSize * 0.9375);
      const drawX = Math.round(screenX - propSize / 2);
      this.secretRects.set(secret.id, { x: drawX, y: drawY, w: propSize, h: propSize });

      const access: PieceAccessState = this.save
        ? getSecretAccessState(this.save, secret.id, this.manifest)
        : 'locked';
      const sprite = this.assets.getSecretSprite(secret.id);
      const dist = Math.abs(screenX - centerScreenX);
      const proximity = Math.max(0, Math.min(1, 1 - dist / 155));

      ctx.save();
      ctx.fillStyle = access === 'completed' ? 'rgba(54, 40, 28, 0.30)' : 'rgba(54, 40, 28, 0.22)';
      ctx.beginPath();
      ctx.ellipse(screenX, parapetTopY - 0.5, Math.round(propSize * 0.32), 4.6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (access === 'completed') {
        if (sprite && sprite.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(sprite, drawX, drawY, propSize, propSize);
        }
        ctx.restore();
        continue;
      }

      const pulse = this.reducedMotion
        ? 0.65
        : 0.62 + 0.38 * Math.sin(tSec * 2.4 + secret.orderIndex * 1.1);
      const glowStrength =
        access === 'active' ? 0.55 + 0.35 * pulse : proximity * (0.28 + 0.24 * pulse);

      if (glowStrength > 0.04) {
        const aura = ctx.createRadialGradient(
          screenX,
          drawY + propSize * 0.52,
          4,
          screenX,
          drawY + propSize * 0.52,
          propSize * 0.68,
        );
        aura.addColorStop(0, `rgba(255, 232, 162, ${(glowStrength * 0.72).toFixed(3)})`);
        aura.addColorStop(0.58, `rgba(226, 174, 82, ${(glowStrength * 0.32).toFixed(3)})`);
        aura.addColorStop(1, 'rgba(226, 174, 82, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(screenX, drawY + propSize * 0.52, propSize * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }

      if (sprite && sprite.naturalWidth > 0) {
        if (access === 'active' && secret.revealStyle === 'bw_to_color') {
          const mono = this.assets.getSecretMonochromeCanvas(secret.id, sprite);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(mono, drawX, drawY, propSize, propSize);

          const solvedTiles = this.save?.pieces[secret.id]?.solvedTiles ?? [];
          const { tileCols, tileRows } = secret.dimensions;
          for (const tileIdx of solvedTiles) {
            const q = computeTileQuadrantRect(
              tileIdx,
              tileCols,
              tileRows,
              drawX,
              drawY,
              propSize,
              propSize,
            );
            if (!q) continue;
            ctx.save();
            ctx.beginPath();
            ctx.rect(q.x, q.y, q.w, q.h);
            ctx.clip();
            ctx.drawImage(sprite, drawX, drawY, propSize, propSize);
            ctx.restore();
          }
          ctx.restore();
        } else {
          const sil = this.assets.getSecretSilhouetteCanvas(secret.id, sprite);
          ctx.save();
          ctx.globalAlpha = access === 'active' ? 0.96 : 0.76 + proximity * 0.22;
          if (glowStrength > 0.08) {
            ctx.shadowColor = `rgba(255, 224, 134, ${(glowStrength * 0.92).toFixed(3)})`;
            ctx.shadowBlur = 9;
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(sil, drawX, drawY, propSize, propSize);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = 'rgba(104, 84, 66, 0.58)';
        ctx.beginPath();
        ctx.arc(screenX, parapetTopY - 18, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      if ((proximity > 0.2 || access === 'active') && !this.reducedMotion) {
        const sparkleAlpha = access === 'active' ? 0.85 : Math.min(0.9, (proximity - 0.2) * 1.15);
        for (let k = 0; k < 3; k++) {
          const cycle = (tSec * 0.48 + k * 0.33 + secret.orderIndex * 0.19) % 1;
          const sx = screenX + Math.sin(tSec * 1.8 + k * 2.2) * 14 + (k - 1) * 9;
          const sy = drawY + propSize * 0.45 - cycle * 24;
          const fade = Math.sin(cycle * Math.PI) * sparkleAlpha;
          const sr = k === 1 ? 2.1 : 1.5;
          ctx.fillStyle = `rgba(255, 248, 212, ${fade.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    const layoutKey = `${Math.round(scrollX)}:${this.width}:${this.height}`;
    if (layoutKey !== this.lastSecretLayoutKey) {
      this.lastSecretLayoutKey = layoutKey;
      this.callbacks.onSecretLayout?.(this.secretRects);
    }
  }

  private drawWatercolorClouds(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    progressU: number,
    tSec: number,
  ): void {
    const puffSprite = this.assets.getCloudPuffSprite();
    const drift = this.reducedMotion ? 0 : tSec;
    const skyLimitY = h * 0.34;
    const parallax = progressU * 48;
    const span = w + 260;

    ctx.save();
    for (const c of CLOUD_LAYERS) {
      const rawX = c.baseX * span + drift * c.speed - parallax;
      const cx = (((rawX % span) + span) % span) - 130;
      const cy = skyLimitY * c.yRatio;
      ctx.globalAlpha = c.alpha;

      for (const [dx, dy, rx, ry] of CLOUD_PUFFS) {
        const px = cx + dx * c.scale;
        const py = cy + dy * c.scale;
        const rw = rx * c.scale;
        const rh = ry * c.scale;
        ctx.drawImage(puffSprite, px - rw, py - rh, rw * 2, rh * 2);
      }
    }
    ctx.restore();
  }

  private drawDistantSwallows(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    progressU: number,
    tSec: number,
  ): void {
    if (this.reducedMotion) return;
    const span = w + 120;
    const parallax = progressU * 34;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const b of DISTANT_SWALLOWS) {
      const rawX = b.baseX * span + tSec * b.speed - parallax;
      const bx = (((rawX % span) + span) % span) - 60;
      const by = h * b.yRatio + Math.sin(tSec * 0.68 + b.phase) * 5.2;

      const cycle = (tSec * 0.36 + b.phase) % 1;
      const flap = cycle < 0.56 ? Math.sin(cycle * Math.PI * 6) : -0.2;
      const spanW = 7.4 * b.scale;
      const liftY = flap * 3.4 * b.scale;

      ctx.strokeStyle = `rgba(76, 57, 46, ${b.alpha.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.05, 1.35 * b.scale);
      ctx.beginPath();
      ctx.moveTo(bx - spanW, by - liftY);
      ctx.quadraticCurveTo(bx - spanW * 0.45, by - liftY * 0.55 - 1.6 * b.scale, bx, by + 0.5 * b.scale);
      ctx.quadraticCurveTo(bx + spanW * 0.45, by - liftY * 0.55 - 1.6 * b.scale, bx + spanW, by - liftY);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSunlitMotes(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tSec: number,
  ): void {
    const haloSprite = this.assets.getMoteHaloSprite();
    const t = this.reducedMotion ? 0 : tSec;
    const span = w + 32;

    ctx.save();
    for (const m of SUNLIT_MOTES) {
      const mx = ((((m.fx * span + t * m.vx) % span) + span) % span) - 16;
      const my = m.fy * h + Math.sin(t * 0.9 + m.phase) * (this.reducedMotion ? 0 : 7);
      const twinkle = this.reducedMotion ? 0.62 : 0.42 + 0.34 * Math.sin(t * 1.45 + m.phase * 1.7);
      const rad = m.r * 3.2;
      ctx.globalAlpha = twinkle;
      ctx.drawImage(haloSprite, mx - rad, my - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }

  private sampleClothWind(
    slotIndex: number,
    tSec: number,
    v: number,
    isMemory: boolean,
  ): { dx: number; scaleX: number; shade: number } {
    if (this.reducedMotion || v <= 0.001) {
      return { dx: 0, scaleX: 1, shade: 0 };
    }
    const gust = 0.56 + 0.44 * Math.sin(tSec * 0.62 - slotIndex * 0.68);
    const flex = Math.pow(v, 1.55);
    const freq1 = isMemory ? 2.25 : 1.65;
    const freq2 = isMemory ? 4.05 : 3.0;
    const phase = tSec * freq1 - v * 2.75 - slotIndex * 0.85;
    const primary = Math.sin(phase);
    const ripple = Math.sin(tSec * freq2 - v * 4.6 + slotIndex * 1.15);
    const amp = (isMemory ? 4.4 : 5.6) * gust;
    const breezeLean = (isMemory ? 1.8 : 2.5) * gust;
    const dx = flex * (breezeLean + (primary + 0.32 * ripple) * amp);
    const foldSlope = Math.cos(phase);
    const scaleX = 1 - flex * Math.abs(foldSlope) * 0.032;
    const shade = flex * foldSlope * gust * 0.068;
    return { dx, scaleX, shade };
  }

  private drawFlutteringCloth(
    ctx: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    drawW: number,
    drawH: number,
    slotIndex: number,
    tSec: number,
    isMemory: boolean,
    drawFocusBorder: boolean,
    pixelated: boolean,
  ): void {
    const topY = 5;
    const strips = this.reducedMotion ? 1 : isMemory ? 10 : 14;
    const srcW = source.width;
    const srcH = source.height;

    ctx.save();
    ctx.imageSmoothingEnabled = !pixelated;
    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];

    for (let s = 0; s < strips; s++) {
      const v0 = s / strips;
      const v1 = (s + 1) / strips;
      const vMid = (v0 + v1) * 0.5;
      const wind = this.sampleClothWind(slotIndex, tSec, vMid, isMemory);

      const sy = v0 * srcH;
      const sh = Math.max(1, (v1 - v0) * srcH);
      const dy = topY + v0 * drawH;
      const dh = (v1 - v0) * drawH + (s < strips - 1 ? 0.85 : 0);
      const stripW = drawW * wind.scaleX;
      const dx = -stripW / 2 + wind.dx;

      ctx.drawImage(source, 0, sy, srcW, sh, dx, dy, stripW, dh);

      if (Math.abs(wind.shade) > 0.006) {
        ctx.fillStyle =
          wind.shade > 0
            ? `rgba(255, 250, 238, ${wind.shade.toFixed(3)})`
            : `rgba(42, 34, 30, ${(-wind.shade * 0.85).toFixed(3)})`;
        ctx.fillRect(dx, dy, stripW, dh);
      }

      if (drawFocusBorder) {
        if (s === 0) {
          leftPts.push({ x: -drawW / 2 - 1.5, y: topY - 1 });
          rightPts.push({ x: drawW / 2 + 1.5, y: topY - 1 });
        }
        leftPts.push({ x: dx - 1.5, y: dy + dh * 0.5 });
        rightPts.push({ x: dx + stripW + 1.5, y: dy + dh * 0.5 });
        if (s === strips - 1) {
          leftPts.push({ x: dx - 1.5, y: topY + drawH + 1 });
          rightPts.push({ x: dx + stripW + 1.5, y: topY + drawH + 1 });
        }
      }
    }

    ctx.fillStyle = 'rgba(255, 249, 232, 0.52)';
    ctx.fillRect(-drawW / 2 + 1, topY + 0.5, drawW - 2, 1.8);

    if (drawFocusBorder && leftPts.length > 1) {
      ctx.strokeStyle = 'rgba(232, 194, 120, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(leftPts[0]!.x, leftPts[0]!.y);
      for (let k = 1; k < leftPts.length; k++) {
        ctx.lineTo(leftPts[k]!.x, leftPts[k]!.y);
      }
      for (let k = rightPts.length - 1; k >= 0; k--) {
        ctx.lineTo(rightPts[k]!.x, rightPts[k]!.y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  private getWireYAtScreenX(
    screenX: number,
    centerScreenX: number,
    baseY: number,
    scrollX: number,
    tSec: number = 0,
  ): number {
    const slotCoord = (screenX - centerScreenX + scrollX) / SLOT_SPACING;
    for (let i = 0; i < this.poleSlots.length - 1; i++) {
      const a = this.poleSlots[i]!;
      const b = this.poleSlots[i + 1]!;
      if (slotCoord <= b || i === this.poleSlots.length - 2) {
        const local = Math.max(0, Math.min(1, (slotCoord - a) / (b - a)));
        const breathe = this.reducedMotion ? 0 : Math.sin(tSec * 0.85 - i * 0.7) * 1.25;
        return baseY + Math.sin(local * Math.PI) * (14 + breathe);
      }
    }
    return baseY;
  }

  private drawRooftopPole(
    ctx: CanvasRenderingContext2D,
    x: number,
    wireY: number,
    parapetTopY: number,
    wallClampY: number,
    canvasH: number,
    config: PolePlacement,
    tSec: number,
  ): void {
    const visual = this.assets.getPoleVisual(config.style);

    if (visual) {
      const { sprite, spec } = visual;
      const isWallClamped = spec.mount === 'wall-clamp';
      const anchorRatio = isWallClamped ? 0.914 : 1.0;
      const targetAnchorY = isWallClamped ? wallClampY : parapetTopY;
      const idealHeight = Math.round((targetAnchorY - wireY) / (anchorRatio - spec.wireYRatio));
      const maxHeightForHeadroom = Math.round((wireY - 14) / spec.wireYRatio);
      const mastHeight = Math.max(160, Math.min(idealHeight, maxHeightForHeadroom));
      const mastWidth = Math.round(mastHeight * (sprite.naturalWidth / sprite.naturalHeight));
      const localDrawX = Math.round(-mastWidth * spec.mastXRatio);
      const drawY = Math.round(wireY - mastHeight * spec.wireYRatio);
      const mastBottomY = drawY + mastHeight;

      const ironFlange = spec.needsBaseFlange ? this.assets.getExactPoleSprite('pole-iron') : null;
      const hasPaintedFlange = Boolean(ironFlange && ironFlange.naturalWidth > 0);
      const scale = mastHeight / sprite.naturalHeight;
      const flangeSrcY = hasPaintedFlange ? Math.round(ironFlange!.naturalHeight * 0.946) : 0;
      const flangeSrcH = hasPaintedFlange ? ironFlange!.naturalHeight - flangeSrcY : 0;
      const flangeDrawH = hasPaintedFlange ? Math.round(flangeSrcH * scale) : 0;
      const flangeTopY = hasPaintedFlange ? parapetTopY - flangeDrawH : parapetTopY;

      if (isWallClamped) {
        const shadowW = Math.max(7, Math.round(mastWidth * 0.22));
        ctx.fillStyle = 'rgba(54, 40, 28, 0.22)';
        ctx.fillRect(Math.round(x - shadowW * 0.35), parapetTopY + 6, shadowW, canvasH - parapetTopY);
      } else {
        ctx.fillStyle = 'rgba(58, 45, 40, 0.28)';
        ctx.beginPath();
        ctx.ellipse(x, parapetTopY - 1, 14, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(x, 0);
      if (config.flipX) {
        ctx.scale(-1, 1);
      }

      if (spec.needsBaseFlange) {
        const clipBottomY = hasPaintedFlange ? flangeTopY + 3 : parapetTopY;
        ctx.beginPath();
        ctx.rect(localDrawX - 4, 0, mastWidth + 8, clipBottomY);
        ctx.clip();
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (config.style === 'pole-windchime' && !this.reducedMotion) {
        // Animate the hanging wind chime around its exact upper-left brass hook pivot
        const chimeSrcW = Math.round(sprite.naturalWidth * (38 / 105));
        const chimeSrcY = Math.round(sprite.naturalHeight * (43 / 560));
        const chimeSrcH = Math.round(sprite.naturalHeight * (129 / 560));
        const chimeDrawW = Math.round(mastWidth * (38 / 105));
        const chimeDrawY = drawY + Math.round(mastHeight * (43 / 560));
        const chimeDrawH = Math.round(mastHeight * (129 / 560));

        // 1. Draw pole body & pulley excluding the hanging chime rect
        ctx.save();
        ctx.beginPath();
        ctx.rect(localDrawX - 2, drawY - 2, mastWidth + 4, mastHeight + 4);
        ctx.rect(localDrawX, chimeDrawY, chimeDrawW, chimeDrawH);
        ctx.clip('evenodd');
        ctx.drawImage(sprite, localDrawX, drawY, mastWidth, mastHeight);
        ctx.restore();

        // 2. Draw hanging chime rotated gently in the rooftop breeze
        const pivotX = localDrawX + mastWidth * (16.5 / 105);
        const pivotY = drawY + mastHeight * (44 / 560);
        const gust = 0.55 + 0.45 * Math.sin(tSec * 0.62 - 0.9);
        const swayAngle = gust * (Math.sin(tSec * 1.55) * 0.068 + Math.sin(tSec * 2.9) * 0.02);
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(swayAngle);
        ctx.drawImage(
          sprite,
          0,
          chimeSrcY,
          chimeSrcW,
          chimeSrcH,
          localDrawX - pivotX,
          chimeDrawY - pivotY,
          chimeDrawW,
          chimeDrawH,
        );
        ctx.restore();
      } else if (config.style === 'pole-weathervane' && !this.reducedMotion) {
        // Split cleanly on the 5px vertical spindle at y=58/560 so compass crossbars stay fixed
        // while the verdigris rooster + arrow gently yaw and tremble in the rooftop breeze.
        const splitRatio = 58 / 560;
        const vaneSrcH = Math.round(sprite.naturalHeight * splitRatio);
        const vaneDrawH = Math.round(mastHeight * splitRatio);
        const lowerSrcH = sprite.naturalHeight - vaneSrcH;
        const lowerDrawH = mastHeight - vaneDrawH;

        ctx.drawImage(
          sprite,
          0,
          vaneSrcH,
          sprite.naturalWidth,
          lowerSrcH,
          localDrawX,
          drawY + vaneDrawH,
          mastWidth,
          lowerDrawH,
        );

        const pivotX = localDrawX + mastWidth * (40 / 79);
        const pivotY = drawY + vaneDrawH;
        const gust = 0.52 + 0.48 * Math.sin(tSec * 0.62 - 2.1);

        // Combined 1A + 2B: realistic 3D yaw + metallic gust tremble + occasional smooth left/right direction swings
        const cycle = (tSec % 11.6) / 11.6;
        let baseYaw: number;
        if (cycle < 0.44) {
          baseYaw = 0; // Facing right
        } else if (cycle < 0.54) {
          const u = (cycle - 0.44) / 0.1;
          baseYaw = Math.PI * (0.5 - 0.5 * Math.cos(u * Math.PI)); // Smooth turn right -> left
        } else if (cycle < 0.9) {
          baseYaw = Math.PI; // Facing left
        } else {
          const u = (cycle - 0.9) / 0.1;
          baseYaw = Math.PI * (1 + 0.5 - 0.5 * Math.cos(u * Math.PI)); // Smooth turn left -> right
        }
        const yawFlutter = (0.28 + 0.26 * Math.sin(tSec * 0.92)) * gust;
        const rawScaleX = Math.cos(baseYaw + yawFlutter);
        const vaneScaleX =
          Math.abs(rawScaleX) < 0.06 ? (rawScaleX < 0 ? -0.06 : 0.06) : rawScaleX;
        const tremble = gust * (Math.sin(tSec * 7.8) * 0.026 + Math.sin(tSec * 12.6) * 0.013);

        // Keep vertical spindle visually solid even at the exact 90° profile crossing
        ctx.strokeStyle = '#6f6c68';
        ctx.lineWidth = Math.max(1.4, mastWidth * 0.045);
        ctx.beginPath();
        ctx.moveTo(pivotX, drawY + vaneDrawH * 0.65);
        ctx.lineTo(pivotX, pivotY + 1);
        ctx.stroke();

        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(tremble);
        ctx.scale(vaneScaleX, 1);
        ctx.drawImage(
          sprite,
          0,
          0,
          sprite.naturalWidth,
          vaneSrcH,
          localDrawX - pivotX,
          drawY - pivotY,
          mastWidth,
          vaneDrawH,
        );
        ctx.restore();
      } else if (
        config.style === 'antenna-bird' &&
        !this.reducedMotion &&
        this.assets.getExactPoleSprite('antenna-plain') &&
        this.assets.homecomingRobin &&
        this.assets.homecomingRobin.naturalWidth > 0
      ) {
        // Draw bird-free antenna base, then animate the perched morning robin with hops & left/right turns
        const plainAntenna = this.assets.getExactPoleSprite('antenna-plain')!;
        const robin = this.assets.homecomingRobin;
        ctx.drawImage(plainAntenna, localDrawX, drawY, mastWidth, mastHeight);

        const robinW = mastWidth * (robin.naturalWidth / sprite.naturalWidth);
        const robinH = mastHeight * (robin.naturalHeight / sprite.naturalHeight);
        const footX = localDrawX + mastWidth * (150 / 241);
        const footY = drawY + mastHeight * (40 / 560);

        // 9.4s organic morning bird cycle: look left -> hop & turn right -> joyful hop -> hop & turn left -> chirp bob
        const cyc = tSec % 9.4;
        let facing = 1; // +1 = original left-facing, -1 = turned right toward the clothesline
        let hopY = 0;
        let tilt = 0;

        if (cyc >= 1.2 && cyc < 1.56) {
          const u = (cyc - 1.2) / 0.36;
          hopY = -Math.sin(u * Math.PI) * 4.2;
          tilt = Math.sin(u * Math.PI) * 0.09;
          facing = u < 0.5 ? 1 : -1;
        } else if (cyc >= 1.56 && cyc < 5.4) {
          facing = -1;
          if (cyc >= 3.25 && cyc < 3.55) {
            const u = (cyc - 3.25) / 0.3;
            hopY = -Math.sin(u * Math.PI) * 2.8;
            tilt = -Math.sin(u * Math.PI) * 0.07;
          }
        } else if (cyc >= 5.4 && cyc < 5.76) {
          const u = (cyc - 5.4) / 0.36;
          hopY = -Math.sin(u * Math.PI) * 4.2;
          tilt = -Math.sin(u * Math.PI) * 0.09;
          facing = u < 0.5 ? -1 : 1;
        } else if (cyc >= 7.5 && cyc < 7.78) {
          const u = (cyc - 7.5) / 0.28;
          hopY = -Math.sin(u * Math.PI) * 2.2;
          tilt = Math.sin(u * Math.PI) * 0.06;
        }
        const breatheY = Math.sin(tSec * 2.6) * 0.4;

        ctx.save();
        ctx.translate(footX, footY + hopY + breatheY);
        ctx.rotate(tilt);
        ctx.scale(facing, 1);
        ctx.drawImage(robin, -robinW * (19 / 46), -robinH * (40 / 41), robinW, robinH);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, localDrawX, drawY, mastWidth, mastHeight);
      }

      if (config.style === 'pole-lamp-post') {
        // Warm vintage Edison bulb glow breathing gently beneath the green enamel shade
        const glowSprite = this.assets.getLampGlowSprite();
        const bulbX = localDrawX + mastWidth * 0.288;
        const bulbY = drawY + mastHeight * 0.108;
        let intensity = 0.56;
        if (!this.reducedMotion) {
          const breath = 0.5 + 0.5 * Math.sin(tSec * 1.42);
          const shimmer = 0.045 * Math.sin(tSec * 6.3) + 0.025 * Math.sin(tSec * 11.1);
          intensity = Math.max(0.22, Math.min(0.98, 0.30 + breath * 0.60 + shimmer));
        }
        const outerRad = mastWidth * (0.46 + intensity * 0.24);
        const innerRad = mastWidth * (0.18 + intensity * 0.08);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = intensity * 0.62;
        ctx.drawImage(
          glowSprite,
          bulbX - outerRad,
          bulbY + mastHeight * 0.01 - outerRad,
          outerRad * 2,
          outerRad * 2,
        );
        ctx.globalAlpha = intensity * 0.88;
        ctx.drawImage(
          glowSprite,
          bulbX - innerRad,
          bulbY - innerRad,
          innerRad * 2,
          innerRad * 2,
        );
        ctx.restore();
      }

      if (config.style === 'pole-birdhouse-end' && this.isSeasonComplete) {
        const robin = this.assets.homecomingRobin;
        if (robin && robin.naturalWidth > 0) {
          const robinW = Math.round(mastWidth * 0.48);
          const robinH = Math.round(robinW * (robin.naturalHeight / robin.naturalWidth));
          const footX = localDrawX + mastWidth * 0.42;
          const footY = drawY + mastHeight * 0.019;
          let bobY = 0;
          let tilt = 0;
          if (!this.reducedMotion) {
            bobY = Math.sin(tSec * 2.35) * 0.45;
            const hopPhase = (tSec % 5.6) / 0.45;
            if (hopPhase < 1) {
              const arc = Math.sin(hopPhase * Math.PI);
              bobY -= arc * 2.5;
              tilt = arc * 0.065;
            }
          }
          ctx.save();
          ctx.translate(footX, footY + bobY);
          ctx.rotate(tilt);
          ctx.drawImage(robin, -robinW * 0.44, -robinH + 1, robinW, robinH);
          ctx.restore();
        }
      }

      const extendTargetY = isWallClamped
        ? canvasH + 4
        : hasPaintedFlange
          ? flangeTopY + 3
          : parapetTopY;
      if (mastBottomY < extendTargetY) {
        const sliceStartRatio = isWallClamped ? 0.945 : 0.85;
        const sliceEndRatio = isWallClamped ? 0.98 : 0.93;
        const sliceSy = Math.round(sprite.naturalHeight * sliceStartRatio);
        const sliceSh = Math.max(6, Math.round(sprite.naturalHeight * (sliceEndRatio - sliceStartRatio)));
        const extTop = mastBottomY - (isWallClamped ? 8 : 4);
        ctx.drawImage(
          sprite,
          0,
          sliceSy,
          sprite.naturalWidth,
          sliceSh,
          localDrawX,
          extTop,
          mastWidth,
          extendTargetY - extTop,
        );
      }
      ctx.restore();

      if (hasPaintedFlange && ironFlange) {
        const flangeDrawW = Math.round(ironFlange.naturalWidth * scale);
        const flangeDrawX = Math.round(x - flangeDrawW * POLE_CATALOG['pole-iron'].mastXRatio);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          ironFlange,
          0,
          flangeSrcY,
          ironFlange.naturalWidth,
          flangeSrcH,
          flangeDrawX,
          flangeTopY,
          flangeDrawW,
          flangeDrawH,
        );
        ctx.restore();
      }
      return;
    }

    ctx.strokeStyle = '#6c737a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, parapetTopY);
    ctx.lineTo(x, wireY - 46);
    ctx.stroke();
  }

  private drawClothespin(ctx: CanvasRenderingContext2D, x: number): void {
    const pin = this.assets.clothespin;
    if (pin && pin.naturalWidth > 0) {
      const pinH = 34;
      const pinW = Math.round(pinH * (pin.naturalWidth / pin.naturalHeight));
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(pin, Math.round(x - pinW / 2), -17, pinW, pinH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#9e7b56';
      ctx.fillRect(x - 3.5, -10, 7, 19);
    }
  }

  private drawLockedBundle(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    orderIndex: number,
    isMemory: boolean,
    isFocused: boolean,
  ): void {
    const bundle = this.assets.lockedBundle;
    if (bundle && bundle.naturalWidth > 0) {
      const targetH = isMemory ? Math.round(h * 1.08) : Math.round(h * 0.86);
      const targetW = Math.round(targetH * (bundle.naturalWidth / bundle.naturalHeight));
      const bx = Math.round(-targetW / 2);
      const by = 4;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bundle, bx, by, targetW, targetH);
      ctx.restore();

      const tagCenterX = bx + targetW * 0.625;
      const tagCenterY = by + targetH * 0.645;
      ctx.save();
      ctx.translate(tagCenterX, tagCenterY);
      ctx.rotate(-0.37);
      ctx.fillStyle = isFocused ? '#a83c2c' : '#5b4b3c';
      const fontSize = isMemory ? 10 : Math.max(11, Math.round(targetW * 0.125));
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${orderIndex}`, 0, 0);
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#dcd3c1';
    ctx.fillRect(-w / 2, 4, w, h);
    ctx.fillStyle = '#5b636b';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${orderIndex}`, 0, 4 + h * 0.5);
  }

  private drawRawPlaceholderCloth(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isFocused: boolean,
  ): void {
    ctx.fillStyle = '#e8e1d3';
    ctx.fillRect(-w / 2, 5, w, h);
    ctx.strokeStyle = isFocused ? '#d49e46' : '#b8aa92';
    ctx.lineWidth = isFocused ? 2 : 1;
    ctx.strokeRect(-w / 2 + 0.5, 5.5, w - 1, h - 1);
  }
}
