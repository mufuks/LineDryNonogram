import {
  computeUnlockedPieceIds,
  getPieceAccessState,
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
  clothespin: HTMLImageElement | null;
  lockedBundle: HTMLImageElement | null;
}

type PoleStyle = 'antenna-bird' | 'antenna-plain' | 'pole-iron' | 'pole-wood';

interface PoleConfig {
  style: PoleStyle;
  flipX: boolean;
}

const SLOT_SPACING = 152;
const POLE_SPECS: Record<
  PoleStyle,
  { mastXRatio: number; wireYRatio: number; needsBaseFlange: boolean }
> = {
  'antenna-bird': { mastXRatio: 0.448, wireYRatio: 0.235, needsBaseFlange: true },
  'antenna-plain': { mastXRatio: 0.448, wireYRatio: 0.235, needsBaseFlange: true },
  'pole-iron': { mastXRatio: 0.512, wireYRatio: 0.205, needsBaseFlange: false },
  'pole-wood': { mastXRatio: 0.488, wireYRatio: 0.25, needsBaseFlange: false },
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

export interface RooftopSceneCallbacks {
  onFocusChange?: (pieceId: string) => void;
  onPieceTap?: (pieceId: string) => void;
}

export class RooftopScene {
  private readonly canvas: HTMLCanvasElement;
  private readonly orderedEntries: ManifestPieceEntry[];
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
  private dragging = false;
  private dragStartX = 0;
  private dragStartScrollX = 0;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerTime = 0;

  private width = 393;
  private height = 420;
  private rafId: number | null = null;
  private running = false;
  private reducedMotion = false;
  private readonly thumbCache = new Map<string, SlotVisualCache>();
  private readonly slotRects = new Map<string, { x: number; y: number; w: number; h: number }>();
  private readonly poleSlots: number[];
  private resizeObserver: ResizeObserver | null = null;

  private readonly art: RooftopArtAssets = {
    panorama: null,
    antennaBird: null,
    antennaPlain: null,
    poleIron: null,
    poleWood: null,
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
    this.manifest = manifest;
    this.palette = palette;
    this.callbacks = callbacks;
    this.orderedEntries = [...manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);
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
    loadImage('./art/rooftop-panorama.webp', (img) => {
      this.art.panorama = img;
      onAssetLoaded();
    });
    loadImage('./art/antenna-bird.png', (img) => {
      this.art.antennaBird = img;
      onAssetLoaded();
    });
    loadImage('./art/antenna-plain.png', (img) => {
      this.art.antennaPlain = img;
      onAssetLoaded();
    });
    loadImage('./art/pole-iron-post.png', (img) => {
      this.art.poleIron = img;
      onAssetLoaded();
    });
    loadImage('./art/pole-wood-post.png', (img) => {
      this.art.poleWood = img;
      onAssetLoaded();
    });
    loadImage('./art/clothespin.png', (img) => {
      this.art.clothespin = img;
      onAssetLoaded();
    });
    loadImage('./art/locked-bundle.png', (img) => {
      this.art.lockedBundle = img;
      onAssetLoaded();
    });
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
      this.requestDraw();
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.dragMoved = false;
    this.targetScrollX = null;
    this.velocityX = 0;
    this.dragStartX = e.clientX;
    this.dragStartScrollX = this.scrollX;
    this.lastPointerX = e.clientX;
    this.lastPointerTime = performance.now();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer id
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.dragStartX;
    if (Math.abs(dx) > 6) {
      this.dragMoved = true;
    }
    const now = performance.now();
    const dt = Math.max(1, now - this.lastPointerTime);
    this.velocityX = ((this.lastPointerX - e.clientX) / dt) * 16;
    this.lastPointerX = e.clientX;
    this.lastPointerTime = now;

    this.scrollX = Math.max(-36, Math.min(this.maxScrollX + 36, this.dragStartScrollX - dx));
    this.syncCenteredFocus();
    this.requestDraw();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (!this.dragMoved) {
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
    }

    const projected = Math.max(0, Math.min(this.maxScrollX, this.scrollX + this.velocityX * 7));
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
    if (!this.dragging) return;
    this.dragging = false;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const clampedIdx = Math.max(
      0,
      Math.min(this.orderedEntries.length - 1, Math.round(this.scrollX / SLOT_SPACING)),
    );
    this.targetScrollX = clampedIdx * SLOT_SPACING;
    this.requestDraw();
  };

  private onWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;
    e.preventDefault();
    this.targetScrollX = null;
    this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + delta * 0.7));
    this.syncCenteredFocus();
    this.requestDraw();
  };

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });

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

  getCenteredPieceId(): string {
    const idx = Math.max(
      0,
      Math.min(this.orderedEntries.length - 1, Math.round(this.scrollX / SLOT_SPACING)),
    );
    return this.orderedEntries[idx]?.id ?? this.focusedPieceId;
  }

  hitTest(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const [pieceId, box] of this.slotRects.entries()) {
      if (x >= box.x - 14 && x <= box.x + box.w + 14 && y >= box.y - 22 && y <= box.y + box.h + 18) {
        return pieceId;
      }
    }
    return null;
  }

  private isPhysicsActive(): boolean {
    return (
      this.dragging ||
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
    this.stepPhysics();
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
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.thumbCache.clear();
  }

  private stepPhysics(): void {
    if (this.dragging) return;
    if (this.targetScrollX !== null) {
      const diff = this.targetScrollX - this.scrollX;
      if (Math.abs(diff) < 0.6) {
        this.scrollX = this.targetScrollX;
        this.targetScrollX = null;
      } else {
        this.scrollX += diff * 0.16;
      }
    } else if (this.scrollX < 0 || this.scrollX > this.maxScrollX) {
      const clamped = Math.max(0, Math.min(this.maxScrollX, this.scrollX));
      this.scrollX += (clamped - this.scrollX) * 0.22;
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

    // 2. Varied Mediterranean rooftop poles & TV antennas anchored onto the stone parapet
    const parapetAnchorY = Math.round(h * 0.945);
    const lineBaseY = Math.round(h * 0.27);
    const centerScreenX = w * 0.5;
    for (let pIdx = 0; pIdx < this.poleSlots.length; pIdx++) {
      const postX = centerScreenX + this.poleSlots[pIdx]! * SLOT_SPACING - this.scrollX;
      if (postX < -130 || postX > w + 130) continue;
      const poleConfig = this.getPoleConfig(pIdx, this.poleSlots.length);
      this.drawRooftopPole(ctx, postX, lineBaseY, parapetAnchorY, poleConfig);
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
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY) + 1.5;
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4c4640';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= wireSamples; i++) {
      const wx = lerp(drawStartX, drawEndX, i / wireSamples);
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY);
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // 4. Hanging textiles, memories & locked linen bundles on the line
    this.slotRects.clear();
    const tSec = nowMs / 1000;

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
      const wireY = this.getWireYAtScreenX(screenX, centerScreenX, lineBaseY);
      const swayAmp = this.reducedMotion ? 0 : isFocused ? 0.016 : 0.026;
      const swayAngle = Math.sin(tSec * 1.15 + i * 0.78) * swayAmp;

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
      ctx.rotate(swayAngle);

      if (access === 'locked') {
        this.drawLockedBundle(ctx, drawW, drawH, entry.orderIndex, isMemory, isFocused);
      } else if (isMemory && access !== 'completed') {
        this.drawUnsolvedMemoryCloth(ctx, drawW, drawH, isFocused);
      } else {
        // Warm soft drop shadow behind hanging woven textile
        ctx.save();
        ctx.shadowColor = isFocused ? 'rgba(58, 45, 40, 0.28)' : 'rgba(58, 45, 40, 0.16)';
        ctx.shadowBlur = isFocused ? 14 : 8;
        ctx.shadowOffsetX = 4;
        ctx.shadowOffsetY = 8;

        const mini = this.getSlotMiniCanvas(entry, access);
        if (mini) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(mini, -drawW / 2, 5, drawW, drawH);
        } else {
          this.drawRawPlaceholderCloth(ctx, drawW, drawH, isFocused);
        }
        ctx.restore();

        if (isFocused) {
          ctx.strokeStyle = 'rgba(212, 158, 70, 0.85)';
          ctx.lineWidth = 2;
          ctx.strokeRect(-drawW / 2 - 2, 3, drawW + 4, drawH + 4);
        }
      }

      // Hand-painted wooden clothespins gripping the wire & textile hem
      if (isMemory) {
        this.drawClothespin(ctx, 0);
      } else {
        const pinOffset = Math.max(18, Math.round(drawW * 0.3));
        this.drawClothespin(ctx, -pinOffset);
        this.drawClothespin(ctx, pinOffset);
      }

      ctx.restore();
    }

    ctx.restore();
  }

  private getWireYAtScreenX(screenX: number, centerScreenX: number, baseY: number): number {
    const slotCoord = (screenX - centerScreenX + this.scrollX) / SLOT_SPACING;
    for (let i = 0; i < this.poleSlots.length - 1; i++) {
      const a = this.poleSlots[i]!;
      const b = this.poleSlots[i + 1]!;
      if (slotCoord <= b || i === this.poleSlots.length - 2) {
        const local = Math.max(0, Math.min(1, (slotCoord - a) / (b - a)));
        return baseY + Math.sin(local * Math.PI) * 14;
      }
    }
    return baseY;
  }

  private getPoleConfig(pIdx: number, totalPoles: number): PoleConfig {
    if (pIdx === 0) return { style: 'antenna-bird', flipX: false };
    if (pIdx === totalPoles - 1) return { style: 'antenna-bird', flipX: true };

    const intermediateOrder: PoleConfig[] = [
      { style: 'pole-iron', flipX: false },
      { style: 'pole-wood', flipX: false },
      { style: 'antenna-plain', flipX: true },
      { style: 'pole-iron', flipX: true },
      { style: 'pole-wood', flipX: true },
      { style: 'antenna-plain', flipX: false },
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
    }
  }

  private drawRooftopPole(
    ctx: CanvasRenderingContext2D,
    x: number,
    wireY: number,
    parapetAnchorY: number,
    config: PoleConfig,
  ): void {
    const sprite = this.getPoleSprite(config.style);
    const spec = POLE_SPECS[config.style];

    if (sprite && sprite.naturalWidth > 0) {
      const idealHeight = Math.round((parapetAnchorY - wireY) / (1 - spec.wireYRatio));
      const maxHeightForHeadroom = Math.round((wireY - 16) / spec.wireYRatio);
      const mastHeight = Math.max(160, Math.min(idealHeight, maxHeightForHeadroom));
      const mastWidth = Math.round(mastHeight * (sprite.naturalWidth / sprite.naturalHeight));
      const localDrawX = Math.round(-mastWidth * spec.mastXRatio);
      const drawY = Math.round(wireY - mastHeight * spec.wireYRatio);
      const mastBottomY = drawY + mastHeight;

      // Ground contact shadow on the stone parapet
      ctx.fillStyle = 'rgba(58, 45, 40, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, parapetAnchorY - 1, spec.needsBaseFlange ? 12 : 13, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(x, 0);
      if (config.flipX) {
        ctx.scale(-1, 1);
      }

      // Clip feathered bottom tip of TV antenna masts cleanly at the mounting collar
      if (spec.needsBaseFlange) {
        ctx.beginPath();
        ctx.rect(localDrawX - 4, 0, mastWidth + 8, parapetAnchorY - 1);
        ctx.clip();
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite, localDrawX, drawY, mastWidth, mastHeight);

      // If clamped for top headroom on short viewports, extend pole shaft smoothly down to parapetAnchorY
      if (mastBottomY < parapetAnchorY) {
        const isWood = config.style === 'pole-wood';
        const shaftW = Math.max(5, Math.round(mastWidth * (isWood ? 0.14 : 0.052)));
        ctx.fillStyle = isWood ? '#9c8568' : '#73828e';
        ctx.fillRect(Math.round(-shaftW / 2), mastBottomY - 3, shaftW, parapetAnchorY - mastBottomY + 4);
        ctx.fillStyle = isWood ? '#705d47' : '#4e5963';
        ctx.fillRect(
          Math.round(shaftW * 0.15),
          mastBottomY - 3,
          Math.max(1, Math.round(shaftW * 0.35)),
          parapetAnchorY - mastBottomY + 4,
        );
      }
      ctx.restore();

      // Bolted weathered iron parapet flange for TV antenna masts so base sits solidly on stone
      if (spec.needsBaseFlange) {
        ctx.save();
        ctx.fillStyle = '#55616b';
        ctx.strokeStyle = '#3a3530';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(x, parapetAnchorY - 2, 11.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#7c8b96';
        ctx.beginPath();
        ctx.ellipse(x, parapetAnchorY - 3.2, 8.8, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Collar sleeve gripping the mast
        ctx.fillStyle = '#657480';
        ctx.fillRect(x - 5.5, parapetAnchorY - 9, 11, 6);
        ctx.strokeRect(x - 5.5, parapetAnchorY - 9, 11, 6);
        ctx.restore();
      }
      return;
    }

    // Minimal fallback while sprite decodes
    ctx.strokeStyle = '#6c737a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, parapetAnchorY);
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
      ctx.shadowColor = 'rgba(58, 45, 40, 0.25)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      // Place clothespin so its gripping jaws straddle y = 0 (wire) and y = 5 (rug top hem)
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
      ctx.shadowColor = isFocused ? 'rgba(58, 45, 40, 0.28)' : 'rgba(58, 45, 40, 0.16)';
      ctx.shadowBlur = isFocused ? 12 : 7;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 6;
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

  private drawUnsolvedMemoryCloth(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isFocused: boolean,
  ): void {
    ctx.save();
    ctx.shadowColor = isFocused ? 'rgba(58, 45, 40, 0.26)' : 'rgba(58, 45, 40, 0.16)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#f2eadb';
    ctx.fillRect(-w / 2, 5, w, h);
    ctx.restore();

    ctx.strokeStyle = isFocused ? '#d49e46' : '#b8aa92';
    ctx.lineWidth = isFocused ? 2 : 1.2;
    ctx.strokeRect(-w / 2 + 0.5, 5.5, w - 1, h - 1);

    ctx.strokeStyle = 'rgba(40, 61, 79, 0.32)';
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(-w / 2 + 9, 14, w - 18, h - 18);
    ctx.setLineDash([]);

    ctx.fillStyle = '#a83c2c';
    ctx.beginPath();
    ctx.arc(0, 5 + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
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
