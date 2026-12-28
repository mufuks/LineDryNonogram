import { getPieceAccessState, type PieceAccessState } from '../engine/progression';
import type { ManifestData, ManifestPieceEntry, PaletteData, PieceData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import { renderTextileCanvas } from './textileCanvas';

interface SlotVisualCache {
  key: string;
  canvas: HTMLCanvasElement;
}

const SLOT_SPACING = 148;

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
  private loadedPieces: ReadonlyMap<string, PieceData> = new Map();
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
  private height = 360;
  private rafId: number | null = null;
  private running = false;
  private reducedMotion = false;
  private readonly thumbCache = new Map<string, SlotVisualCache>();
  private readonly slotRects = new Map<string, { x: number; y: number; w: number; h: number }>();
  private readonly poleSlots: number[];
  private resizeObserver: ResizeObserver | null = null;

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

    this.bindEvents();
    this.measure();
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

    // Snap smoothly toward nearest slot along momentum direction
    const projected = Math.max(0, Math.min(this.maxScrollX, this.scrollX + this.velocityX * 7));
    const nearestIdx = Math.round(projected / SLOT_SPACING);
    const clampedIdx = Math.max(0, Math.min(this.orderedEntries.length - 1, nearestIdx));
    this.targetScrollX = clampedIdx * SLOT_SPACING;
    const nextEntry = this.orderedEntries[clampedIdx];
    if (nextEntry && nextEntry.id !== this.focusedPieceId) {
      this.focusedPieceId = nextEntry.id;
      this.callbacks.onFocusChange?.(nextEntry.id);
    }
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
  };

  private onWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;
    e.preventDefault();
    this.targetScrollX = null;
    this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + delta * 0.7));
    this.syncCenteredFocus();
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
    loadedPieces: ReadonlyMap<string, PieceData>,
    focusedPieceId: string,
  ): void {
    this.save = save;
    this.loadedPieces = loadedPieces;
    this.focusedPieceId = focusedPieceId;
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

  start(): void {
    if (this.running) return;
    this.running = true;
    this.measure();
    const loop = (now: number) => {
      if (!this.running) return;
      this.stepPhysics();
      this.draw(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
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
    const piece = this.loadedPieces.get(entry.id);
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

    // 1. Subtle Anatolian rooftop sky shifting from warm morning linen -> golden afternoon -> calm dusk
    const topColor =
      progressU < 0.5
        ? lerpHex('#e6dfd0', '#dfc9ad', progressU * 2)
        : lerpHex('#dfc9ad', '#bfb4b0', (progressU - 0.5) * 2);
    const bottomColor =
      progressU < 0.5
        ? lerpHex('#f5efe3', '#f3e5cf', progressU * 2)
        : lerpHex('#f3e5cf', '#e4cfc1', (progressU - 0.5) * 2);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, topColor);
    skyGrad.addColorStop(1, bottomColor);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft afternoon sun halo
    const sunX = w * 0.78 - progressU * w * 0.28;
    const sunY = h * 0.22 + progressU * h * 0.14;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 92);
    sunGrad.addColorStop(0, 'rgba(244, 237, 224, 0.78)');
    sunGrad.addColorStop(0.5, 'rgba(212, 158, 70, 0.16)');
    sunGrad.addColorStop(1, 'rgba(212, 158, 70, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Distant apartment rooftop silhouettes (gentle parallax)
    const parapetY = h - 38;
    this.drawSkyline(ctx, w, parapetY, this.scrollX * 0.16, '#d9cfc0', 46, 0);
    this.drawSkyline(ctx, w, parapetY, this.scrollX * 0.34, '#c7bca9', 26, 1);

    // 3. Bent aluminum TV antennas anchoring the clothesline (visible from launch slot #1 to finale)
    const lineBaseY = Math.round(h * 0.22);
    const centerScreenX = w * 0.5;
    for (let pIdx = 0; pIdx < this.poleSlots.length; pIdx++) {
      const postX = centerScreenX + this.poleSlots[pIdx]! * SLOT_SPACING - this.scrollX;
      if (postX < -80 || postX > w + 80) continue;
      this.drawTvAntennaPole(ctx, postX, lineBaseY, parapetY, pIdx);
    }

    // 4. Taut catenary clothesline wire anchored directly between the first and last TV antenna poles
    const firstWireX = centerScreenX + this.poleSlots[0]! * SLOT_SPACING - this.scrollX;
    const lastWireX = centerScreenX + this.poleSlots[this.poleSlots.length - 1]! * SLOT_SPACING - this.scrollX;
    ctx.strokeStyle = '#585c60';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const wireSamples = 48;
    const drawStartX = Math.max(-20, firstWireX);
    const drawEndX = Math.min(w + 20, lastWireX);
    for (let i = 0; i <= wireSamples; i++) {
      const wx = lerp(drawStartX, drawEndX, i / wireSamples);
      const wy = this.getWireYAtScreenX(wx, centerScreenX, lineBaseY);
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // 5. Concrete rooftop parapet wall along the bottom
    ctx.fillStyle = '#d3c8b6';
    ctx.fillRect(0, parapetY, w, h - parapetY);
    ctx.fillStyle = '#bfb29c';
    ctx.fillRect(0, parapetY, w, 5);
    ctx.fillStyle = 'rgba(30, 36, 43, 0.08)';
    ctx.fillRect(0, parapetY + 5, w, 3);

    // 6. Hanging pieces on the line
    this.slotRects.clear();
    const tSec = nowMs / 1000;

    for (let i = 0; i < this.orderedEntries.length; i++) {
      const entry = this.orderedEntries[i]!;
      const screenX = centerScreenX + i * SLOT_SPACING - this.scrollX;
      if (screenX < -130 || screenX > w + 130) continue;

      const access: PieceAccessState = this.save
        ? getPieceAccessState(this.manifest, this.save, entry.id)
        : i === 0
          ? 'active'
          : 'locked';
      const isFocused = entry.id === this.focusedPieceId;
      const wireY = this.getWireYAtScreenX(screenX, centerScreenX, lineBaseY);
      const swayAmp = this.reducedMotion ? 0 : isFocused ? 0.015 : 0.025;
      const swayAngle = Math.sin(tSec * 1.15 + i * 0.78) * swayAmp;

      const isMemory = entry.kind === 'memory';
      const aspect = entry.dimensions.width / entry.dimensions.height;
      const maxH = isMemory ? 66 : Math.min(182, Math.max(126, h - lineBaseY - 76));
      const pieceH = isMemory ? maxH : maxH;
      const pieceW = isMemory ? maxH : Math.round(pieceH * aspect);
      const scaleBoost = isFocused ? 1.05 : 0.94;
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

      // Soft warm shadow behind hanging piece
      ctx.fillStyle = isFocused ? 'rgba(30, 36, 43, 0.16)' : 'rgba(30, 36, 43, 0.10)';
      ctx.fillRect(-drawW / 2 + 5, 10, drawW, drawH);

      if (access === 'locked') {
        this.drawLockedBundle(ctx, drawW, drawH, entry.orderIndex, isMemory, isFocused);
      } else if (isMemory && access !== 'completed') {
        this.drawUnsolvedMemoryCloth(ctx, drawW, drawH, isFocused);
      } else {
        const mini = this.getSlotMiniCanvas(entry, access);
        if (mini) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(mini, -drawW / 2, 4, drawW, drawH);
        } else {
          this.drawRawPlaceholderCloth(ctx, drawW, drawH, isFocused);
        }
        if (isFocused) {
          ctx.strokeStyle = 'rgba(212, 158, 70, 0.75)';
          ctx.lineWidth = 2;
          ctx.strokeRect(-drawW / 2 - 2, 2, drawW + 4, drawH + 4);
        }
      }

      // Wooden clothespins gripping the wire
      if (isMemory) {
        this.drawClothespin(ctx, 0, -9, access === 'completed', isFocused);
      } else {
        const pinOffset = Math.max(18, Math.round(drawW * 0.3));
        this.drawClothespin(ctx, -pinOffset, -9, access === 'completed', isFocused);
        this.drawClothespin(ctx, pinOffset, -9, access === 'completed', isFocused);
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

  private drawSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    baseY: number,
    offsetX: number,
    color: string,
    maxHeight: number,
    layerSeed: number,
  ): void {
    ctx.fillStyle = color;
    const blockW = 54 + layerSeed * 18;
    const startIdx = Math.floor(offsetX / blockW) - 1;
    const count = Math.ceil(w / blockW) + 3;
    for (let i = startIdx; i < startIdx + count; i++) {
      const hash = Math.abs(Math.sin(i * 12.9898 + layerSeed * 78.233) * 43758.5453) % 1;
      const bh = 24 + Math.round(hash * maxHeight);
      const bx = i * blockW - offsetX;
      ctx.fillRect(bx, baseY - bh, blockW - 4, bh);
      // Small rooftop solar heater / chimney box on some buildings
      if (hash > 0.62) {
        ctx.fillRect(bx + 10, baseY - bh - 8, 12, 8);
      }
    }
  }

  private drawTvAntennaPole(
    ctx: CanvasRenderingContext2D,
    x: number,
    wireY: number,
    parapetY: number,
    seed: number,
  ): void {
    const topY = wireY - 46;
    const tilt = seed % 2 === 0 ? 4 : -3;

    ctx.strokeStyle = '#6c737a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, parapetY);
    ctx.lineTo(x, topY);
    ctx.stroke();

    // Tilted aluminum Yagi antenna cross-boom + dipole tines
    ctx.strokeStyle = '#7e868d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 22, topY + 14 + tilt);
    ctx.lineTo(x + 24, topY + 6 - tilt);
    ctx.stroke();

    for (const dx of [-16, -6, 6, 16]) {
      const ty = topY + 10 + (dx < 0 ? tilt * 0.5 : -tilt * 0.4);
      ctx.beginPath();
      ctx.moveTo(x + dx, ty - 7);
      ctx.lineTo(x + dx, ty + 7);
      ctx.stroke();
    }
  }

  private drawClothespin(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isCompleted: boolean,
    isFocused: boolean,
  ): void {
    ctx.fillStyle = '#9e7b56';
    ctx.fillRect(x - 3.5, y, 7, 17);
    ctx.fillStyle = '#6e5238';
    ctx.fillRect(x, y, 3.5, 17);
    ctx.fillStyle = '#3a2d28';
    ctx.fillRect(x - 3.5, y + 8, 7, 2);
    if (isCompleted) {
      ctx.fillStyle = '#566d64';
      ctx.beginPath();
      ctx.arc(x, y - 4, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (isFocused) {
      ctx.fillStyle = '#d49e46';
      ctx.beginPath();
      ctx.arc(x, y - 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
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
    ctx.fillStyle = '#dcd3c1';
    ctx.fillRect(-w / 2, 4, w, h);
    ctx.strokeStyle = isFocused ? '#a67028' : '#b8aa92';
    ctx.lineWidth = isFocused ? 2 : 1;
    ctx.strokeRect(-w / 2 + 0.5, 4.5, w - 1, h - 1);

    // Quiet linen bundle tie band
    ctx.fillStyle = 'rgba(91, 99, 107, 0.14)';
    ctx.fillRect(-w / 2 + 4, 4 + h * 0.45, w - 8, 4);

    // Small pinned paper number tag
    const tagW = isMemory ? 34 : 42;
    const tagH = 22;
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(-tagW / 2, 4 + h * 0.5 - tagH / 2, tagW, tagH);
    ctx.strokeStyle = '#c49576';
    ctx.lineWidth = 1;
    ctx.strokeRect(-tagW / 2 + 0.5, 4 + h * 0.5 - tagH / 2 + 0.5, tagW - 1, tagH - 1);

    ctx.fillStyle = '#5b636b';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${orderIndex}`, 0, 4 + h * 0.5 + 0.5);
  }

  private drawUnsolvedMemoryCloth(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isFocused: boolean,
  ): void {
    ctx.fillStyle = '#efe7d8';
    ctx.fillRect(-w / 2, 4, w, h);
    ctx.strokeStyle = isFocused ? '#d49e46' : '#b8aa92';
    ctx.lineWidth = isFocused ? 2 : 1.2;
    ctx.strokeRect(-w / 2 + 0.5, 4.5, w - 1, h - 1);

    // Subtle stitched 10x10 cloth square icon in the center (zero spoilers!)
    ctx.strokeStyle = 'rgba(40, 61, 79, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(-w / 2 + 8, 12, w - 16, h - 16);
    ctx.setLineDash([]);

    ctx.fillStyle = '#a83c2c';
    ctx.beginPath();
    ctx.arc(0, 4 + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRawPlaceholderCloth(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isFocused: boolean,
  ): void {
    ctx.fillStyle = '#e8e1d3';
    ctx.fillRect(-w / 2, 4, w, h);
    ctx.strokeStyle = isFocused ? '#d49e46' : '#b8aa92';
    ctx.lineWidth = isFocused ? 2 : 1;
    ctx.strokeRect(-w / 2 + 0.5, 4.5, w - 1, h - 1);
  }
}
