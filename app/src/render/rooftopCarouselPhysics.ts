export const SLOT_SPACING = 152;
const GLIDE_SPEED_PX = 460; // ~3 pieces/sec smooth continuous glide
const PAUSE_VELOCITY_CUTOFF_MS = 85;

/**
 * Pure, framework-free scroll/snap/fling/glide physics for the horizontal rooftop clothesline carousel.
 */
export class RooftopCarouselPhysics {
  private readonly slotXs: number[];
  private scrollX = 0;
  private targetScrollX: number | null = null;
  private velocityX = 0;
  private holdScrollDir: -1 | 0 | 1 = 0;

  constructor(slotCountOrPositions: number | readonly number[]) {
    if (typeof slotCountOrPositions === 'number') {
      const n = Math.max(0, slotCountOrPositions);
      this.slotXs = Array.from({ length: n }, (_, i) => i * SLOT_SPACING);
    } else {
      this.slotXs = slotCountOrPositions.map((slot) => slot * SLOT_SPACING);
    }
  }

  get maxScrollX(): number {
    return this.slotXs.length > 0 ? this.slotXs[this.slotXs.length - 1]! : 0;
  }

  getScrollX(): number {
    return this.scrollX;
  }

  getTargetScrollX(): number | null {
    return this.targetScrollX;
  }

  getHoldDir(): -1 | 0 | 1 {
    return this.holdScrollDir;
  }

  getProgressU(): number {
    return this.maxScrollX > 0 ? Math.max(0, Math.min(1, this.scrollX / this.maxScrollX)) : 0;
  }

  clampSlotIndex(idx: number): number {
    if (this.slotXs.length <= 0) return 0;
    return Math.max(0, Math.min(this.slotXs.length - 1, idx));
  }

  private findNearestIndex(x: number): number {
    if (this.slotXs.length <= 1) return 0;
    let bestIdx = 0;
    let bestDist = Math.abs(x - this.slotXs[0]!);
    for (let i = 1; i < this.slotXs.length; i++) {
      const dist = Math.abs(x - this.slotXs[i]!);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  getCenteredIndex(): number {
    return this.findNearestIndex(this.scrollX);
  }

  beginDrag(): void {
    this.holdScrollDir = 0;
    this.targetScrollX = null;
    this.velocityX = 0;
  }

  applyDragPosition(rawScrollX: number, instantVelocity: number, overscrollPx = 36): number {
    const clampedV = Math.max(-65, Math.min(65, instantVelocity));
    this.velocityX = this.velocityX * 0.35 + clampedV * 0.65;
    this.scrollX = Math.max(-overscrollPx, Math.min(this.maxScrollX + overscrollPx, rawScrollX));
    return this.getCenteredIndex();
  }

  applyWheelDelta(deltaPx: number): number {
    this.holdScrollDir = 0;
    this.targetScrollX = null;
    this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + deltaPx));
    return this.getCenteredIndex();
  }

  endDragAndSnap(pauseMs: number): number {
    // Zero stale velocity if thumb paused before lifting so carousel never ghost-flings
    const effectiveVel = pauseMs > PAUSE_VELOCITY_CUTOFF_MS ? 0 : this.velocityX;
    const projected = Math.max(0, Math.min(this.maxScrollX, this.scrollX + effectiveVel * 11));
    const clampedIdx = this.findNearestIndex(projected);
    this.targetScrollX = this.slotXs[clampedIdx] ?? 0;
    return clampedIdx;
  }

  snapToNearest(): number {
    const clampedIdx = this.getCenteredIndex();
    this.targetScrollX = this.slotXs[clampedIdx] ?? 0;
    return clampedIdx;
  }

  scrollToIndex(idx: number, instant = false): void {
    const clampedIdx = this.clampSlotIndex(idx);
    const x = this.slotXs[clampedIdx] ?? 0;
    if (instant) {
      this.scrollX = x;
      this.targetScrollX = null;
      this.velocityX = 0;
    } else {
      this.targetScrollX = x;
    }
  }

  scrollToSlotX(slotX: number, instant = false): number {
    const x = Math.max(0, Math.min(this.maxScrollX, slotX * SLOT_SPACING));
    if (instant) {
      this.scrollX = x;
      this.targetScrollX = null;
      this.velocityX = 0;
    } else {
      this.targetScrollX = x;
    }
    return this.getCenteredIndex();
  }

  stepIndex(delta: -1 | 1): number {
    const currentIdx = this.findNearestIndex(this.targetScrollX ?? this.scrollX);
    const nextIdx = this.clampSlotIndex(currentIdx + delta);
    this.holdScrollDir = 0;
    this.targetScrollX = this.slotXs[nextIdx] ?? 0;
    return nextIdx;
  }

  setHoldDir(dir: -1 | 0 | 1): { changed: boolean; snappedIndex: number | null } {
    if (this.holdScrollDir === dir) return { changed: false, snappedIndex: null };
    this.holdScrollDir = dir;
    if (dir !== 0) {
      this.targetScrollX = null;
      this.velocityX = 0;
      return { changed: true, snappedIndex: null };
    }
    const snappedIndex = this.snapToNearest();
    return { changed: true, snappedIndex };
  }

  isActive(dragging: boolean): boolean {
    return (
      dragging ||
      this.holdScrollDir !== 0 ||
      this.targetScrollX !== null ||
      this.scrollX < 0 ||
      this.scrollX > this.maxScrollX
    );
  }

  step(dtSec: number, dragging: boolean): { moved: boolean; centeredIndex: number } {
    if (dragging) {
      return { moved: false, centeredIndex: this.getCenteredIndex() };
    }

    const prevX = this.scrollX;

    if (this.holdScrollDir !== 0) {
      const nextX = Math.max(
        0,
        Math.min(this.maxScrollX, this.scrollX + this.holdScrollDir * GLIDE_SPEED_PX * dtSec),
      );
      this.scrollX = nextX;
      if (
        (this.holdScrollDir < 0 && nextX <= 0) ||
        (this.holdScrollDir > 0 && nextX >= this.maxScrollX)
      ) {
        this.holdScrollDir = 0;
      }
      return { moved: this.scrollX !== prevX, centeredIndex: this.getCenteredIndex() };
    }

    if (this.targetScrollX !== null) {
      const diff = this.targetScrollX - this.scrollX;
      if (Math.abs(diff) < 0.6) {
        this.scrollX = this.targetScrollX;
        this.targetScrollX = null;
      } else {
        // Frame-rate independent exponential snap smoothing (identical on 60Hz & 120Hz displays)
        this.scrollX += diff * (1 - Math.exp(-10.5 * dtSec));
      }
      return { moved: this.scrollX !== prevX, centeredIndex: this.getCenteredIndex() };
    }

    if (this.scrollX < 0 || this.scrollX > this.maxScrollX) {
      const clamped = Math.max(0, Math.min(this.maxScrollX, this.scrollX));
      this.scrollX += (clamped - this.scrollX) * (1 - Math.exp(-14.5 * dtSec));
      return { moved: this.scrollX !== prevX, centeredIndex: this.getCenteredIndex() };
    }

    return { moved: false, centeredIndex: this.getCenteredIndex() };
  }
}
