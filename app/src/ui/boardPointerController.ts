import { resolveDragAction, type CellState, type DragAction } from '../engine/nonogram';

export interface CrosshairState {
  active: boolean;
  r: number;
  c: number;
  span: number;
}

export interface BoardPointerCallbacks {
  canInteract: () => boolean;
  getGridDims: () => { rows: number; cols: number };
  getTool: () => 'fill' | 'cross';
  getCellState: (r: number, c: number) => CellState;
  getGridRect: () => DOMRect | null;
  /** Optional viewport containment check so clipped zoomed cells behind clue strips cannot be tapped. */
  isPointInsideViewport?: (clientX: number, clientY: number) => boolean;
  /** Optional touch grace delay (ms) before committing the first cell so 2-finger pinch gestures never lose a life. */
  getMultiTouchDelayMs?: () => number;
  onUnlockAudio: () => void;
  /** Return false to halt the current stroke immediately (e.g., on mistake or tile solve). */
  onStrokeCell: (r: number, c: number, action: DragAction) => boolean;
  onCrosshairChange: (state: CrosshairState) => void;
}

const AXIS_LOCK_THRESHOLD_PX = 7;

/**
 * Axis-locked touch & mouse stroke controller for the nonogram grid.
 * Interpolates intermediate cells along the locked row/column so fast thumb swipes never skip cells.
 */
export class BoardPointerController {
  private readonly cb: BoardPointerCallbacks;
  private activePointerId: number | null = null;
  private dragAction: DragAction | null = null;
  private anchorClientX = 0;
  private anchorClientY = 0;
  private anchorR = -1;
  private anchorC = -1;
  private lastR = -1;
  private lastC = -1;
  private lockedAxis: 'row' | 'col' | null = null;
  private readonly strokeVisited = new Set<string>();
  private crosshairR = -1;
  private crosshairC = -1;
  private pendingCommit = false;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(callbacks: BoardPointerCallbacks) {
    this.cb = callbacks;
  }

  hasVisited(r: number, c: number): boolean {
    return this.strokeVisited.has(`${r},${c}`);
  }

  markVisited(r: number, c: number): void {
    this.strokeVisited.add(`${r},${c}`);
  }

  getCrosshairState(): CrosshairState {
    const active = this.activePointerId !== null;
    const span =
      active && this.anchorR >= 0 && this.anchorC >= 0 && this.crosshairR >= 0 && this.crosshairC >= 0
        ? Math.max(Math.abs(this.crosshairR - this.anchorR), Math.abs(this.crosshairC - this.anchorC)) + 1
        : 0;
    return {
      active,
      r: this.crosshairR,
      c: this.crosshairC,
      span,
    };
  }

  private clearPendingTimer(): void {
    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.pendingCommit = false;
  }

  private commitPendingAnchor(): boolean {
    if (!this.pendingCommit || !this.dragAction || this.anchorR < 0 || this.anchorC < 0) {
      return this.activePointerId !== null && this.dragAction !== null;
    }
    this.clearPendingTimer();
    const ok = this.cb.onStrokeCell(this.anchorR, this.anchorC, this.dragAction);
    if (ok && this.activePointerId !== null) {
      this.cb.onCrosshairChange(this.getCrosshairState());
    }
    return ok;
  }

  cancelPendingOrRelease = (): void => {
    this.clearPendingTimer();
    this.release();
  };

  release = (): void => {
    this.clearPendingTimer();
    const wasActive = this.activePointerId !== null || this.crosshairR >= 0 || this.crosshairC >= 0;
    this.activePointerId = null;
    this.dragAction = null;
    this.lockedAxis = null;
    this.anchorR = -1;
    this.anchorC = -1;
    this.lastR = -1;
    this.lastC = -1;
    this.strokeVisited.clear();
    this.crosshairR = -1;
    this.crosshairC = -1;
    if (wasActive) {
      this.cb.onCrosshairChange(this.getCrosshairState());
    }
  };

  handleWindowPointerRelease = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId === this.activePointerId) {
      if (e.type !== 'pointercancel' && this.pendingCommit && this.cb.canInteract()) {
        this.commitPendingAnchor();
      }
      this.release();
    }
  };

  private resolveUnclampedCell(clientX: number, clientY: number): { r: number; c: number } | null {
    const rect = this.cb.getGridRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const { rows, cols } = this.cb.getGridDims();
    const c = Math.floor(((clientX - rect.left) / rect.width) * cols);
    const r = Math.floor(((clientY - rect.top) / rect.height) * rows);
    return { r, c };
  }

  handlePointerDown = (e: PointerEvent): void => {
    if (!this.cb.canInteract()) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    if (this.activePointerId !== null) return;
    if (this.cb.isPointInsideViewport && !this.cb.isPointInsideViewport(e.clientX, e.clientY)) {
      return;
    }

    const raw = this.resolveUnclampedCell(e.clientX, e.clientY);
    const { rows, cols } = this.cb.getGridDims();
    if (!raw || raw.r < 0 || raw.r >= rows || raw.c < 0 || raw.c >= cols) return;

    e.preventDefault();
    this.cb.onUnlockAudio();

    const effectiveTool = e.button === 2 ? 'cross' : this.cb.getTool();
    const currentVal = this.cb.getCellState(raw.r, raw.c);
    const action = resolveDragAction(currentVal, effectiveTool);

    this.activePointerId = e.pointerId;
    this.dragAction = action;
    this.anchorClientX = e.clientX;
    this.anchorClientY = e.clientY;
    this.anchorR = raw.r;
    this.anchorC = raw.c;
    this.lastR = raw.r;
    this.lastC = raw.c;
    this.lockedAxis = null;
    this.strokeVisited.clear();
    this.crosshairR = raw.r;
    this.crosshairC = raw.c;

    const delayMs = e.pointerType !== 'mouse' ? (this.cb.getMultiTouchDelayMs?.() ?? 0) : 0;
    if (delayMs > 0) {
      this.pendingCommit = true;
      this.pendingTimer = setTimeout(() => {
        if (this.pendingCommit && this.cb.canInteract()) {
          this.commitPendingAnchor();
        }
      }, delayMs);
      return;
    }

    if (this.cb.onStrokeCell(raw.r, raw.c, action)) {
      this.cb.onCrosshairChange(this.getCrosshairState());
    }
  };

  handlePointerMove = (e: PointerEvent): void => {
    if (!this.cb.canInteract() || this.activePointerId !== e.pointerId || !this.dragAction) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.release();
      return;
    }

    const raw = this.resolveUnclampedCell(e.clientX, e.clientY);
    if (!raw) return;

    if (this.lockedAxis === null) {
      const dxPx = Math.abs(e.clientX - this.anchorClientX);
      const dyPx = Math.abs(e.clientY - this.anchorClientY);
      if (Math.max(dxPx, dyPx) < AXIS_LOCK_THRESHOLD_PX) return;
      this.lockedAxis = dxPx >= dyPx ? 'row' : 'col';
      if (this.pendingCommit && !this.commitPendingAnchor()) return;
    }

    const { rows, cols } = this.cb.getGridDims();
    const targetR = this.lockedAxis === 'row' ? this.anchorR : Math.max(0, Math.min(rows - 1, raw.r));
    const targetC = this.lockedAxis === 'col' ? this.anchorC : Math.max(0, Math.min(cols - 1, raw.c));
    if (targetR === this.lastR && targetC === this.lastC) return;

    const action = this.dragAction;
    if (this.lockedAxis === 'row') {
      const step = targetC > this.lastC ? 1 : -1;
      for (let c = this.lastC + step; step > 0 ? c <= targetC : c >= targetC; c += step) {
        this.lastC = c;
        this.crosshairR = targetR;
        this.crosshairC = c;
        if (!this.cb.onStrokeCell(targetR, c, action)) return;
      }
    } else {
      const step = targetR > this.lastR ? 1 : -1;
      for (let r = this.lastR + step; step > 0 ? r <= targetR : r >= targetR; r += step) {
        this.lastR = r;
        this.crosshairR = r;
        this.crosshairC = targetC;
        if (!this.cb.onStrokeCell(r, targetC, action)) return;
      }
    }

    this.cb.onCrosshairChange(this.getCrosshairState());
  };
}
