import {
  computeUnlockedPieceIds,
  getPieceAccessState,
  getSecretAccessState,
  type PieceAccessState,
} from '../engine/progression';
import type { ManifestData, ManifestPieceEntry, PaletteData, PieceData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import { renderTextileCanvas } from './textileCanvas';

interface SlotVisualCache {
  key: string;
  canvas: HTMLCanvasElement;
}

interface RooftopArtAssets {
  panorama: HTMLImageElement | null;
  antennaBird: HTMLImageElement | null;
  antennaPlain: HTMLImageElement | null;
  poleIron: HTMLImageElement | null;
  poleWood: HTMLImageElement | null;
  poleBougainvillea: HTMLImageElement | null;
  poleLampPost: HTMLImageElement | null;
  poleScrollIron: HTMLImageElement | null;
  poleWeathervane: HTMLImageElement | null;
  poleTimberPouch: HTMLImageElement | null;
  clothespin: HTMLImageElement | null;
  lockedBundle: HTMLImageElement | null;
}

type PoleStyle =
  | 'antenna-bird'
  | 'antenna-plain'
  | 'pole-iron'
  | 'pole-wood'
  | 'pole-bougainvillea'
  | 'pole-lamp-post'
  | 'pole-scroll-iron'
  | 'pole-weathervane'
  | 'pole-timber-pouch';

interface PoleConfig {
  style: PoleStyle;
  flipX: boolean;
}

const SLOT_SPACING = 152;
const POLE_SPECS: Record<
  PoleStyle,
  { mastXRatio: number; wireYRatio: number; needsBaseFlange: boolean }
> = {
  'antenna-bird': { mastXRatio: 0.446, wireYRatio: 0.235, needsBaseFlange: true },
  'antenna-plain': { mastXRatio: 0.446, wireYRatio: 0.235, needsBaseFlange: true },
  'pole-iron': { mastXRatio: 0.506, wireYRatio: 0.205, needsBaseFlange: false },
  'pole-wood': { mastXRatio: 0.488, wireYRatio: 0.25, needsBaseFlange: false },
  'pole-bougainvillea': { mastXRatio: 0.488, wireYRatio: 0.195, needsBaseFlange: false },
  'pole-lamp-post': { mastXRatio: 0.679, wireYRatio: 0.218, needsBaseFlange: false },
  'pole-scroll-iron': { mastXRatio: 0.636, wireYRatio: 0.215, needsBaseFlange: false },
  'pole-weathervane': { mastXRatio: 0.506, wireYRatio: 0.268, needsBaseFlange: false },
  'pole-timber-pouch': { mastXRatio: 0.314, wireYRatio: 0.245, needsBaseFlange: false },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = Number.parseInt(hexA.slice(1), 16);
  const b = Number.parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function loadImage(src: string, onLoad: (img: HTMLImageElement) => void): void {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => onLoad(img);
  img.src = src;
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
  private readonly palette: PaletteData;
  private readonly callbacks: RooftopSceneCallbacks;

  private save: SaveStateV1 | null = null;
  private unlockedIds: ReadonlySet<string> = new Set();
  private getLoadedPiece: (id: string) => PieceData | undefined = () => undefined;
  private focusedPieceId: string;

  private scrollX = 0;
  private targetScrollX: number | null = null;
  private velocityX = 0;
  private holdScrollDir: -1 | 0 | 1 = 0;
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
  private readonly thumbCache = new Map<string, SlotVisualCache>();
  private unsolvedClothCache: { focused: HTMLCanvasElement; normal: HTMLCanvasElement } | null = null;
  private readonly slotRects = new Map<string, { x: number; y: number; w: number; h: number }>();
  private readonly secretRects = new Map<string, SecretHitRect>();
  private lastSecretLayoutKey = '';
  private readonly secretSprites = new Map<string, HTMLImageElement>();
  private readonly secretSilhouettes = new Map<string, HTMLCanvasElement>();
  private readonly poleSlots: number[];
  private resizeObserver: ResizeObserver | null = null;

  private readonly art: RooftopArtAssets = {
    panorama: null,
    antennaBird: null,
    antennaPlain: null,
    poleIron: null,
    poleWood: null,
    poleBougainvillea: null,
    poleLampPost: null,
    poleScrollIron: null,
    poleWeathervane: null,
    poleTimberPouch: null,
    clothespin: null,
    lockedBundle: null,
  };

  constructor(
    canvas: HTMLCanvasElement,
    manifest: ManifestData,
    palette: PaletteData,
    callbacks: RooftopSceneCallbacks = {},
  ) {
    this.canvas = canvas;
    this.interactionHost = canvas.parentElement ?? canvas;
    this.manifest = manifest;
    this.palette = palette;
    this.callbacks = callbacks;
    this.orderedEntries = [...manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);
    this.secretEntries = [...(manifest.secrets ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
    this.focusedPieceId = this.orderedEntries[0]?.id ?? '';

    const lastSlot = Math.max(0, this.orderedEntries.length - 1);
    const poles: number[] = [-0.82];
    for (let s = 2.5; s <= lastSlot - 1.5; s += 3) {
      poles.push(s);
    }
    poles.push(lastSlot + 0.82);
    this.poleSlots = poles;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.loadArtAssets();
    this.bindEvents();
    this.measure();
  }

  private loadArtAssets(): void {
    const onAssetLoaded = () => this.requestDraw();
    loadImage('./art/backgrounds/rooftop-panorama.webp', (img) => {
      this.art.panorama = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/antenna-bird.png', (img) => {
      this.art.antennaBird = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/antenna-plain.png', (img) => {
      this.art.antennaPlain = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-iron-post.png', (img) => {
      this.art.poleIron = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-wood-post.png', (img) => {
      this.art.poleWood = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-bougainvillea.png', (img) => {
      this.art.poleBougainvillea = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-lamp-post.png', (img) => {
      this.art.poleLampPost = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-scroll-iron.png', (img) => {
      this.art.poleScrollIron = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-weathervane.png', (img) => {
      this.art.poleWeathervane = img;
      onAssetLoaded();
    });
    loadImage('./art/poles/pole-timber-pouch.png', (img) => {
      this.art.poleTimberPouch = img;
      onAssetLoaded();
    });
    loadImage('./art/props/clothespin.png', (img) => {
      this.art.clothespin = img;
      onAssetLoaded();
    });
    loadImage('./art/props/locked-bundle.png', (img) => {
      this.art.lockedBundle = img;
      onAssetLoaded();
    });
    for (const secret of this.secretEntries) {
      loadImage(`./art/secrets/${secret.id}.png`, (img) => {
        this.secretSprites.set(secret.id, img);
        this.secretSilhouettes.delete(secret.id);
        onAssetLoaded();
      });
    }
  }

  private get maxScrollX(): number {
    return Math.max(0, (this.orderedEntries.length - 1) * SLOT_SPACING);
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

  private clearWheelSnapTimer(): void {
    if (this.wheelSnapTimer !== null) {
      clearTimeout(this.wheelSnapTimer);
      this.wheelSnapTimer = null;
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
    this.holdScrollDir = 0;
    this.dragMoved = false;
    this.targetScrollX = null;
    this.velocityX = 0;
    this.dragStartX = e.clientX;
    this.dragStartScrollX = this.scrollX;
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
    const instantV = Math.max(-65, Math.min(65, ((this.lastPointerX - e.clientX) / dt) * 16));
    this.velocityX = this.velocityX * 0.35 + instantV * 0.65;
    this.lastPointerX = e.clientX;
    this.lastPointerTime = now;

    this.scrollX = Math.max(-36, Math.min(this.maxScrollX + 36, this.dragStartScrollX - dx));
    this.syncCenteredFocus();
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
      this.velocityX = 0;
      if (wasOnSecretBtn) {
        // Native button click handles activation once (touch tap, mouse click, keyboard & a11y)
        return;
      }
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

    // Zero stale velocity if thumb paused before lifting so carousel never ghost-flings
    const pauseMs = performance.now() - this.lastPointerTime;
    const effectiveVel = pauseMs > 85 ? 0 : this.velocityX;
    const projected = Math.max(0, Math.min(this.maxScrollX, this.scrollX + effectiveVel * 11));
    const nearestIdx = Math.round(projected / SLOT_SPACING);
    const clampedIdx = Math.max(0, Math.min(this.orderedEntries.length - 1, nearestIdx));
    this.targetScrollX = clampedIdx * SLOT_SPACING;
    const nextEntry = this.orderedEntries[clampedIdx];
    if (nextEntry && nextEntry.id !== this.focusedPieceId) {
      this.focusedPieceId = nextEntry.id;
      this.callbacks.onFocusChange?.(nextEntry.id);
    }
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
    const clampedIdx = Math.max(
      0,
      Math.min(this.orderedEntries.length - 1, Math.round(this.scrollX / SLOT_SPACING)),
    );
    this.targetScrollX = clampedIdx * SLOT_SPACING;
    this.requestDraw();
  }

  private onWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;
    e.preventDefault();
    this.holdScrollDir = 0;
    this.targetScrollX = null;
    this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + delta * 0.7));
    this.syncCenteredFocus();
    this.requestDraw();
    this.clearWheelSnapTimer();
    this.wheelSnapTimer = setTimeout(() => {
      this.wheelSnapTimer = null;
      if (this.dragging || this.holdScrollDir !== 0) return;
      const clampedIdx = Math.max(
        0,
        Math.min(this.orderedEntries.length - 1, Math.round(this.scrollX / SLOT_SPACING)),
      );
      this.targetScrollX = clampedIdx * SLOT_SPACING;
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

  private syncCenteredFocus(): void {
    const centered = this.getCenteredPieceId();
    if (centered && centered !== this.focusedPieceId) {
      this.focusedPieceId = centered;
      this.callbacks.onFocusChange?.(centered);
    }
  }

  updateState(
    save: SaveStateV1,
    getLoadedPiece: (id: string) => PieceData | undefined,
    focusedPieceId: string,
  ): void {
    this.save = save;
    this.unlockedIds = computeUnlockedPieceIds(this.manifest, save);
    this.getLoadedPiece = getLoadedPiece;
    this.focusedPieceId = focusedPieceId;
    this.requestDraw();
  }

  scrollToPiece(pieceId: string, instant: boolean = false): void {
    const idx = this.orderedEntries.findIndex((p) => p.id === pieceId);
    if (idx < 0) return;
    this.clearWheelSnapTimer();
    const x = idx * SLOT_SPACING;
    if (instant) {
      this.scrollX = x;
      this.targetScrollX = null;
      this.velocityX = 0;
    } else {
      this.targetScrollX = x;
    }
    this.requestDraw();
  }

  scrollToSlotX(slotX: number, instant: boolean = false): void {
    this.clearWheelSnapTimer();
    const x = Math.max(0, Math.min(this.maxScrollX, slotX * SLOT_SPACING));
    if (instant) {
      this.scrollX = x;
      this.targetScrollX = null;
      this.velocityX = 0;
    } else {
      this.targetScrollX = x;
    }
    this.syncCenteredFocus();
    this.requestDraw();
  }

  stepPiece(delta: -1 | 1): void {
    const currentIdx = Math.max(
      0,
      Math.min(
        this.orderedEntries.length - 1,
        Math.round((this.targetScrollX ?? this.scrollX) / SLOT_SPACING),
      ),
    );
    const nextIdx = Math.max(0, Math.min(this.orderedEntries.length - 1, currentIdx + delta));
    const nextEntry = this.orderedEntries[nextIdx];
    if (!nextEntry) return;
    this.clearWheelSnapTimer();
    this.holdScrollDir = 0;
    this.targetScrollX = nextIdx * SLOT_SPACING;
    if (nextEntry.id !== this.focusedPieceId) {
      this.focusedPieceId = nextEntry.id;
      this.callbacks.onFocusChange?.(nextEntry.id);
    }
    this.requestDraw();
  }

  setHoldScrollDir(dir: -1 | 0 | 1): void {
    if (this.holdScrollDir === dir) return;
    this.clearWheelSnapTimer();
    this.holdScrollDir = dir;
    if (dir !== 0) {
      this.targetScrollX = null;
      this.velocityX = 0;
      this.lastFrameMs = 0;
      this.requestDraw();
      return;
    }
    // Snap cleanly to the nearest centered piece on release
    const clampedIdx = Math.max(
      0,
      Math.min(this.orderedEntries.length - 1, Math.round(this.scrollX / SLOT_SPACING)),
    );
    this.targetScrollX = clampedIdx * SLOT_SPACING;
    const nextEntry = this.orderedEntries[clampedIdx];
    if (nextEntry && nextEntry.id !== this.focusedPieceId) {
      this.focusedPieceId = nextEntry.id;
      this.callbacks.onFocusChange?.(nextEntry.id);
    }
    this.requestDraw();
  }

  getCenteredPieceId(): string {
    const idx = Math.max(
      0,
      Math.min(this.orderedEntries.length - 1, Math.round(this.scrollX / SLOT_SPACING)),
    );
    return this.orderedEntries[idx]?.id ?? this.focusedPieceId;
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
    // Prioritize focused center piece when wide textiles overlap adjacent slot padding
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

  private isPhysicsActive(): boolean {
    return (
      this.dragging ||
      this.holdScrollDir !== 0 ||
      this.targetScrollX !== null ||
      this.scrollX < 0 ||
      this.scrollX > this.maxScrollX
    );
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
    this.stepPhysics(dtSec);
    this.draw(now);
    // Pause continuous 60fps ticking when reduced-motion is on and scrolling is settled
    if (!this.reducedMotion || this.isPhysicsActive()) {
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
    this.thumbCache.clear();
    this.secretSprites.clear();
    this.secretSilhouettes.clear();
    this.unsolvedClothCache = null;
  }

  private stepPhysics(dtSec: number): void {
    if (this.dragging) return;
    if (this.holdScrollDir !== 0) {
      const glideSpeed = 460; // ~3 pieces/sec smooth continuous glide
      const nextX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + this.holdScrollDir * glideSpeed * dtSec));
      this.scrollX = nextX;
      this.syncCenteredFocus();
      if ((this.holdScrollDir < 0 && nextX <= 0) || (this.holdScrollDir > 0 && nextX >= this.maxScrollX)) {
        this.holdScrollDir = 0;
      }
      return;
    }
    if (this.targetScrollX !== null) {
      const diff = this.targetScrollX - this.scrollX;
      if (Math.abs(diff) < 0.6) {
        this.scrollX = this.targetScrollX;
        this.targetScrollX = null;
      } else {
        // Frame-rate independent exponential snap smoothing (works identically on 60Hz & 120Hz phones)
        this.scrollX += diff * (1 - Math.exp(-10.5 * dtSec));
      }
      this.syncCenteredFocus();
    } else if (this.scrollX < 0 || this.scrollX > this.maxScrollX) {
      const clamped = Math.max(0, Math.min(this.maxScrollX, this.scrollX));
      this.scrollX += (clamped - this.scrollX) * (1 - Math.exp(-14.5 * dtSec));
    }
  }

  private getSlotMiniCanvas(
    entry: ManifestPieceEntry,
    access: PieceAccessState,
  ): HTMLCanvasElement | null {
    const piece = this.getLoadedPiece(entry.id);
    if (!piece) return null;
    if (access === 'locked') return null;
    if (entry.kind === 'memory' && access !== 'completed') return null;

    const rec = this.save?.pieces[entry.id];
    const solvedKey =
      access === 'completed'
        ? 'full'
        : (rec?.solvedTiles ?? []).join(',');
    const cacheKey = `${piece.checksum}:${access}:${solvedKey}`;
    const cached = this.thumbCache.get(entry.id);
    if (cached && cached.key === cacheKey) {
      return cached.canvas;
    }

    const offscreen = document.createElement('canvas');
    const solvedSet = new Set(rec?.solvedTiles ?? []);
    const scale = entry.kind === 'memory' ? 4 : 2;
    renderTextileCanvas(offscreen, piece, this.palette, {
      scale,
      solvedTiles: solvedSet,
      forceFullColor: access === 'completed',
      seamlessIfComplete: true,
      transparentCutout: true,
    });
    this.thumbCache.set(entry.id, { key: cacheKey, canvas: offscreen });
    return offscreen;
  }

  private draw(nowMs: number): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    const dpr = this.canvas.width / Math.max(1, this.width);
    ctx.save();
    ctx.scale(dpr, dpr);

    const w = this.width;
    const h = this.height;
    const progressU = this.maxScrollX > 0 ? Math.max(0, Math.min(1, this.scrollX / this.maxScrollX)) : 0;

    // 1. Hand-painted Ghibli Gouache Panoramic Rooftop Backdrop (seamless horizontal pan)
    if (this.art.panorama && this.art.panorama.naturalWidth > 0) {
      const img = this.art.panorama;
      const drawH = h;
      const drawW = Math.max(w, Math.round(drawH * (img.naturalWidth / img.naturalHeight)));
      const panTravel = Math.max(0, drawW - w);
      const drawX = -Math.round(progressU * panTravel);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, drawX, 0, drawW, drawH);

      // Subtle warm golden-hour -> gentle dusk glaze across the 18-piece journey
      if (progressU > 0.25) {
        const duskAlpha = ((progressU - 0.25) / 0.75) * 0.16;
        const glaze = ctx.createLinearGradient(0, 0, 0, h);
        glaze.addColorStop(0, `rgba(110, 68, 92, ${(duskAlpha * 0.85).toFixed(3)})`);
        glaze.addColorStop(0.55, `rgba(212, 134, 78, ${(duskAlpha * 0.55).toFixed(3)})`);
        glaze.addColorStop(1, `rgba(40, 61, 79, ${(duskAlpha * 0.45).toFixed(3)})`);
        ctx.fillStyle = glaze;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      // Smooth warm fallback while panorama decodes
      const topColor = lerpHex('#ece4d4', '#dfc9ad', progressU);
      const bottomColor = lerpHex('#f5efe3', '#e8d4bc', progressU);
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, topColor);
      skyGrad.addColorStop(1, bottomColor);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // 1b. Slow drifting Ghibli sunlit watercolor cloud wisps in upper sky (behind poles & textiles)
    const tSec = nowMs / 1000;
    this.drawWatercolorClouds(ctx, w, h, progressU, tSec);

    // 2. Varied Mediterranean rooftop poles & TV antennas anchored physically to the stone parapet
    const parapetTopY = Math.round(h * 0.888); // sunlit flat stone coping surface (geranium-pot plane)
    const wallClampY = Math.round(h * 0.936); // vertical front stone wall face below coping lip
    const lineBaseY = Math.round(h * 0.27);
    const centerScreenX = w * 0.5;
    for (let pIdx = 0; pIdx < this.poleSlots.length; pIdx++) {
      const postX = centerScreenX + this.poleSlots[pIdx]! * SLOT_SPACING - this.scrollX;
      if (postX < -130 || postX > w + 130) continue;
      const poleConfig = this.getPoleConfig(pIdx, this.poleSlots.length);
      this.drawRooftopPole(ctx, postX, lineBaseY, parapetTopY, wallClampY, h, poleConfig);
    }

    // 3. Natural twisted clothesline cord anchored directly between antenna poles
    const firstWireX = centerScreenX + this.poleSlots[0]! * SLOT_SPACING - this.scrollX;
    const lastWireX = centerScreenX + this.poleSlots[this.poleSlots.length - 1]! * SLOT_SPACING - this.scrollX;
    const drawStartX = Math.max(-24, firstWireX);
    const drawEndX = Math.min(w + 24, lastWireX);
    const wireSamples = 48;

    // Subtle soft cord shadow + warm charcoal twine stroke
    ctx.strokeStyle = 'rgba(58, 45, 40, 0.22)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= wireSamples; i++) {
      const wx = lerp(drawStartX, drawEndX, i / wireSamples);
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY, tSec) + 1.5;
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4c4640';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= wireSamples; i++) {
      const wx = lerp(drawStartX, drawEndX, i / wireSamples);
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY, tSec);
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // 4. Hanging textiles, memories & locked linen bundles on the line
    this.slotRects.clear();

    for (let i = 0; i < this.orderedEntries.length; i++) {
      const entry = this.orderedEntries[i]!;
      const screenX = centerScreenX + i * SLOT_SPACING - this.scrollX;
      if (screenX < -140 || screenX > w + 140) continue;

      const access: PieceAccessState = this.save
        ? getPieceAccessState(this.manifest, this.save, entry.id, this.unlockedIds)
        : i === 0
          ? 'active'
          : 'locked';
      const isFocused = entry.id === this.focusedPieceId;
      const wireY = this.getWireYAtScreenX(screenX, centerScreenX, lineBaseY, tSec);

      const isMemory = entry.kind === 'memory';
      const aspect = entry.dimensions.width / entry.dimensions.height;
      const maxH = isMemory ? 72 : Math.min(184, Math.max(128, h - lineBaseY - 96));
      const pieceH = maxH;
      const pieceW = isMemory ? maxH : Math.round(pieceH * aspect);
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
        // Twine-tied linen bundles are rigid packets, so they take a soft gust-driven pendulum sway
        const gust = this.reducedMotion ? 0 : 0.55 + 0.45 * Math.sin(tSec * 0.62 - i * 0.68);
        const bundleAngle = this.reducedMotion
          ? 0
          : (isFocused ? 0.014 : 0.022) * gust * Math.sin(tSec * 1.35 - i * 0.72) + 0.012 * gust;
        ctx.save();
        ctx.rotate(bundleAngle);
        this.drawLockedBundle(ctx, drawW, drawH, entry.orderIndex, isMemory, isFocused);
        ctx.restore();
      } else if (isMemory && access !== 'completed') {
        const clothCanvas = this.getUnsolvedMemoryCanvas(isFocused);
        this.drawFlutteringCloth(ctx, clothCanvas, drawW, drawH, i, tSec, true, false, false);
      } else {
        const mini = this.getSlotMiniCanvas(entry, access);
        if (mini) {
          this.drawFlutteringCloth(ctx, mini, drawW, drawH, i, tSec, isMemory, isFocused, true);
        } else {
          this.drawRawPlaceholderCloth(ctx, drawW, drawH, isFocused);
        }
      }

      // Hand-painted wooden clothespins remain firmly anchored on the clothesline wire
      if (isMemory) {
        this.drawClothespin(ctx, 0);
      } else {
        const pinOffset = Math.max(18, Math.round(drawW * 0.3));
        this.drawClothespin(ctx, -pinOffset);
        this.drawClothespin(ctx, pinOffset);
      }

      ctx.restore();
    }

    // 4b. Ghibli Balcony Secret Keepsakes resting directly on the sunlit stone parapet between memory pairs
    this.drawBalconySecrets(ctx, w, parapetTopY, centerScreenX, tSec);

    // 5. Delicate sunlit afternoon pollen / dust motes drifting across the warm rooftop breeze
    this.drawSunlitMotes(ctx, w, h, tSec);

    ctx.restore();
  }

  private getSecretSilhouetteCanvas(secretId: string, sprite: HTMLImageElement): HTMLCanvasElement {
    const cached = this.secretSilhouettes.get(secretId);
    if (cached) return cached;
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 160;
    const g = off.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(sprite, 0, 0, 160, 160);
      g.globalCompositeOperation = 'source-in';
      const grad = g.createLinearGradient(0, 18, 0, 150);
      grad.addColorStop(0, '#78624f');
      grad.addColorStop(1, '#503f31');
      g.fillStyle = grad;
      g.fillRect(0, 0, 160, 160);
    }
    this.secretSilhouettes.set(secretId, off);
    return off;
  }

  private drawBalconySecrets(
    ctx: CanvasRenderingContext2D,
    w: number,
    parapetTopY: number,
    centerScreenX: number,
    tSec: number,
  ): void {
    this.secretRects.clear();
    if (this.secretEntries.length === 0) return;

    const propSize = Math.round(Math.min(82, Math.max(66, this.height * 0.148)));
    // Hand-painted 192x192 Ghibli PNGs rest their base cleanly at y=180/192 (93.75%) onto parapetTopY
    const drawY = Math.round(parapetTopY - propSize * 0.9375);

    for (const secret of this.secretEntries) {
      const slotPos = secret.slotPosition ?? secret.orderIndex - 0.5;
      const screenX = centerScreenX + slotPos * SLOT_SPACING - this.scrollX;
      if (screenX < -90 || screenX > w + 90) continue;

      const drawX = Math.round(screenX - propSize / 2);
      this.secretRects.set(secret.id, { x: drawX, y: drawY, w: propSize, h: propSize });

      const access: PieceAccessState = this.save
        ? getSecretAccessState(this.save, secret.id)
        : 'locked';
      const sprite = this.secretSprites.get(secret.id);
      const dist = Math.abs(screenX - centerScreenX);
      const proximity = Math.max(0, Math.min(1, 1 - dist / 155));

      ctx.save();

      // Grounded stone contact shadow on top of sunlit flat coping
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

      // Locked silhouette or ad-unlocked in-progress keepsake:
      // Gently awakens with warm sunlit golden halo & tiny floating sparkles when gliding near
      const pulse = this.reducedMotion ? 0.65 : 0.62 + 0.38 * Math.sin(tSec * 2.4 + secret.orderIndex * 1.1);
      const glowStrength = access === 'active' ? 0.55 + 0.35 * pulse : proximity * (0.28 + 0.24 * pulse);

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
        const sil = this.getSecretSilhouetteCanvas(secret.id, sprite);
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
      } else {
        // Minimal muted silhouette fallback while SVG decodes
        ctx.fillStyle = 'rgba(104, 84, 66, 0.58)';
        ctx.beginPath();
        ctx.arc(screenX, parapetTopY - 18, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delicate Ghibli golden sparkles drifting upward when awakened by proximity (or active)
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

    const layoutKey = `${Math.round(this.scrollX)}:${this.width}:${this.height}`;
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
    const drift = this.reducedMotion ? 0 : tSec;
    const skyLimitY = h * 0.34;
    const parallax = progressU * 48;
    const clouds: Array<{
      baseX: number;
      y: number;
      scale: number;
      speed: number;
      alpha: number;
    }> = [
      { baseX: 0.22, y: skyLimitY * 0.44, scale: 1.05, speed: 3.2, alpha: 0.32 },
      { baseX: 0.82, y: skyLimitY * 0.28, scale: 0.9, speed: 2.3, alpha: 0.28 },
      { baseX: 0.52, y: skyLimitY * 0.72, scale: 0.76, speed: 4.1, alpha: 0.21 },
    ];
    const puffs: ReadonlyArray<readonly [number, number, number, number]> = [
      [-58, 8, 52, 18],
      [-20, -6, 56, 26],
      [24, -3, 52, 23],
      [62, 8, 44, 16],
      [6, 12, 74, 14],
    ];

    ctx.save();
    for (const c of clouds) {
      const span = w + 260;
      const rawX = c.baseX * span + drift * c.speed - parallax;
      const cx = (((rawX % span) + span) % span) - 130;
      const cy = c.y;

      for (const [dx, dy, rx, ry] of puffs) {
        const px = cx + dx * c.scale;
        const py = cy + dy * c.scale;
        const rad = rx * c.scale;
        const grad = ctx.createRadialGradient(px, py - ry * 0.2 * c.scale, rad * 0.1, px, py, rad);
        grad.addColorStop(0, `rgba(255, 250, 238, ${c.alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(252, 242, 224, ${(c.alpha * 0.52).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(252, 242, 224, 0)');
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawSunlitMotes(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tSec: number,
  ): void {
    const t = this.reducedMotion ? 0 : tSec;
    const motes: ReadonlyArray<{
      fx: number;
      fy: number;
      r: number;
      vx: number;
      phase: number;
    }> = [
      { fx: 0.16, fy: 0.14, r: 1.5, vx: 5.5, phase: 0.4 },
      { fx: 0.28, fy: 0.24, r: 1.2, vx: 4.2, phase: 1.9 },
      { fx: 0.46, fy: 0.12, r: 1.7, vx: 6.1, phase: 3.1 },
      { fx: 0.61, fy: 0.22, r: 1.15, vx: 3.8, phase: 4.6 },
      { fx: 0.87, fy: 0.19, r: 1.45, vx: 5.0, phase: 2.3 },
      { fx: 0.22, fy: 0.58, r: 1.35, vx: 4.6, phase: 5.2 },
      { fx: 0.81, fy: 0.62, r: 1.25, vx: 3.9, phase: 1.1 },
    ];

    ctx.save();
    for (const m of motes) {
      const span = w + 32;
      const mx = ((((m.fx * span + t * m.vx) % span) + span) % span) - 16;
      const my = m.fy * h + Math.sin(t * 0.9 + m.phase) * (this.reducedMotion ? 0 : 7);
      const twinkle = this.reducedMotion ? 0.62 : 0.42 + 0.34 * Math.sin(t * 1.45 + m.phase * 1.7);

      const halo = ctx.createRadialGradient(mx, my, 0, mx, my, m.r * 3.2);
      halo.addColorStop(0, `rgba(255, 251, 234, ${(twinkle * 0.85).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(255, 236, 178, ${(twinkle * 0.42).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255, 236, 178, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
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
    // Traveling rooftop breeze drifting left-to-right across neighboring textiles
    const gust = 0.56 + 0.44 * Math.sin(tSec * 0.62 - slotIndex * 0.68);
    // Top hem (v=0) stays taut under clothespins; lower skirt billows organically (v^1.55)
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

    // 1. Strip-sliced organic wind-wave rendering (hanging freely in open air — no impossible sky shadow)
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

      // Delicate sunlit / shaded cloth-fold glaze traveling down the billowing fabric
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

    // 3. Delicate afternoon sunlit top-hem rim & warm softened golden focus outline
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

  private getUnsolvedMemoryCanvas(isFocused: boolean): HTMLCanvasElement {
    if (!this.unsolvedClothCache) {
      const make = (focused: boolean): HTMLCanvasElement => {
        const size = 96;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const g = c.getContext('2d');
        if (g) {
          g.fillStyle = '#f2eadb';
          g.fillRect(0, 0, size, size);
          g.strokeStyle = focused ? '#d49e46' : '#b8aa92';
          g.lineWidth = focused ? 3 : 2;
          g.strokeRect(1.5, 1.5, size - 3, size - 3);
          g.strokeStyle = 'rgba(40, 61, 79, 0.34)';
          g.lineWidth = 1.5;
          g.setLineDash([4, 4]);
          g.strokeRect(12, 12, size - 24, size - 24);
          g.setLineDash([]);
          g.fillStyle = '#a83c2c';
          g.beginPath();
          g.arc(size / 2, size / 2, 5.2, 0, Math.PI * 2);
          g.fill();
        }
        return c;
      };
      this.unsolvedClothCache = { focused: make(true), normal: make(false) };
    }
    return isFocused ? this.unsolvedClothCache.focused : this.unsolvedClothCache.normal;
  }

  private getWireYAtScreenX(
    screenX: number,
    centerScreenX: number,
    baseY: number,
    tSec: number = 0,
  ): number {
    const slotCoord = (screenX - centerScreenX + this.scrollX) / SLOT_SPACING;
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

  private getPoleConfig(pIdx: number, totalPoles: number): PoleConfig {
    if (pIdx === 0) return { style: 'antenna-bird', flipX: false };
    if (pIdx === totalPoles - 1) return { style: 'antenna-bird', flipX: true };

    // 8 unique intermediate Mediterranean poles across Season 1 (zero visual repetition!)
    const intermediateOrder: PoleConfig[] = [
      { style: 'pole-iron', flipX: false },
      { style: 'pole-wood', flipX: false },
      { style: 'pole-bougainvillea', flipX: false },
      { style: 'antenna-plain', flipX: true },
      { style: 'pole-lamp-post', flipX: false },
      { style: 'pole-scroll-iron', flipX: false },
      { style: 'pole-weathervane', flipX: false },
      { style: 'pole-timber-pouch', flipX: false },
    ];
    return intermediateOrder[(pIdx - 1) % intermediateOrder.length]!;
  }

  private getPoleSprite(style: PoleStyle): HTMLImageElement | null {
    switch (style) {
      case 'antenna-bird':
        return this.art.antennaBird ?? this.art.antennaPlain;
      case 'antenna-plain':
        return this.art.antennaPlain ?? this.art.antennaBird;
      case 'pole-iron':
        return this.art.poleIron ?? this.art.antennaPlain;
      case 'pole-wood':
        return this.art.poleWood ?? this.art.antennaPlain;
      case 'pole-bougainvillea':
        return this.art.poleBougainvillea ?? this.art.poleIron;
      case 'pole-lamp-post':
        return this.art.poleLampPost ?? this.art.poleIron;
      case 'pole-scroll-iron':
        return this.art.poleScrollIron ?? this.art.poleIron;
      case 'pole-weathervane':
        return this.art.poleWeathervane ?? this.art.poleIron;
      case 'pole-timber-pouch':
        return this.art.poleTimberPouch ?? this.art.poleWood;
    }
  }

  private drawRooftopPole(
    ctx: CanvasRenderingContext2D,
    x: number,
    wireY: number,
    parapetTopY: number,
    wallClampY: number,
    canvasH: number,
    config: PoleConfig,
  ): void {
    const sprite = this.getPoleSprite(config.style);
    const spec = POLE_SPECS[config.style];
    const isWallClamped = config.style === 'pole-wood' || config.style === 'pole-timber-pouch';

    if (sprite && sprite.naturalWidth > 0) {
      // Wall-clamped timber posts bolt their iron strap (~91.4% down sprite) against the vertical wall face
      // and descend cleanly past the bottom edge; top-mounted iron poles & antennas bolt onto the flat stone coping.
      const anchorRatio = isWallClamped ? 0.914 : 1.0;
      const targetAnchorY = isWallClamped ? wallClampY : parapetTopY;
      const idealHeight = Math.round((targetAnchorY - wireY) / (anchorRatio - spec.wireYRatio));
      const maxHeightForHeadroom = Math.round((wireY - 14) / spec.wireYRatio);
      const mastHeight = Math.max(160, Math.min(idealHeight, maxHeightForHeadroom));
      const mastWidth = Math.round(mastHeight * (sprite.naturalWidth / sprite.naturalHeight));
      const localDrawX = Math.round(-mastWidth * spec.mastXRatio);
      const drawY = Math.round(wireY - mastHeight * spec.wireYRatio);
      const mastBottomY = drawY + mastHeight;

      const ironFlange = spec.needsBaseFlange ? this.art.poleIron : null;
      const hasPaintedFlange = Boolean(ironFlange && ironFlange.naturalWidth > 0);
      const scale = mastHeight / sprite.naturalHeight;
      const flangeSrcY = hasPaintedFlange ? Math.round(ironFlange!.naturalHeight * 0.946) : 0;
      const flangeSrcH = hasPaintedFlange ? ironFlange!.naturalHeight - flangeSrcY : 0;
      const flangeDrawH = hasPaintedFlange ? Math.round(flangeSrcH * scale) : 0;
      const flangeTopY = hasPaintedFlange ? parapetTopY - flangeDrawH : parapetTopY;

      if (isWallClamped) {
        // Subtle vertical cast shadow against the front stone wall face behind the timber post
        const shadowW = Math.max(7, Math.round(mastWidth * 0.22));
        ctx.fillStyle = 'rgba(54, 40, 28, 0.22)';
        ctx.fillRect(Math.round(x - shadowW * 0.35), parapetTopY + 6, shadowW, canvasH - parapetTopY);
      } else {
        // Grounded contact shadow directly on top of the sunlit flat stone coping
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

      // Clip feathered bottom tip of TV antenna masts cleanly right inside the painted collar
      if (spec.needsBaseFlange) {
        const clipBottomY = hasPaintedFlange ? flangeTopY + 3 : parapetTopY;
        ctx.beginPath();
        ctx.rect(localDrawX - 4, 0, mastWidth + 8, clipBottomY);
        ctx.clip();
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite, localDrawX, drawY, mastWidth, mastHeight);

      // Extend shaft seamlessly using a painted texture slice from the sprite itself (zero flat rectangles);
      // preserve pole-iron's own painted base flange intact by ending at parapetTopY when hasPaintedFlange is false.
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

      // Splice the genuine hand-painted bolted galvanized steel base flange from pole-iron-post.png
      if (hasPaintedFlange && ironFlange) {
        const flangeDrawW = Math.round(ironFlange.naturalWidth * scale);
        const flangeDrawX = Math.round(x - flangeDrawW * 0.506);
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

    // Minimal fallback while sprite decodes
    ctx.strokeStyle = '#6c737a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, parapetTopY);
    ctx.lineTo(x, wireY - 46);
    ctx.stroke();
  }

  private drawClothespin(ctx: CanvasRenderingContext2D, x: number): void {
    const pin = this.art.clothespin;
    if (pin && pin.naturalWidth > 0) {
      const pinH = 34;
      const pinW = Math.round(pinH * (pin.naturalWidth / pin.naturalHeight));
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // Place clothespin cleanly straddling y = 0 (wire) and y = 5 (rug top hem)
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
    const bundle = this.art.lockedBundle;
    if (bundle && bundle.naturalWidth > 0) {
      // Scale locked linen bundle naturally (compact square-ish for memories, taller for giant textiles)
      const targetH = isMemory ? Math.round(h * 1.08) : Math.round(h * 0.86);
      const targetW = Math.round(targetH * (bundle.naturalWidth / bundle.naturalHeight));
      const bx = Math.round(-targetW / 2);
      const by = 4;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bundle, bx, by, targetW, targetH);
      ctx.restore();

      // Render dynamic order number directly onto the tilted blank cream paper tag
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

    // Minimal fallback while bundle decodes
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
