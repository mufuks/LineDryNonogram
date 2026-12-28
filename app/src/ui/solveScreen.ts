import {
  applyCellAction,
  applyHint,
  cloneGrid,
  computeGentleHint,
  deserializeGrid,
  evaluateClueSegments,
  evaluateLineStatus,
  extractTargetBits,
  findSoftCheckConflicts,
  initializeTileGrid,
  isLineOverflow,
  resolveDragAction,
  type DragAction,
  type Grid10,
  type TargetBits10,
} from '../engine/nonogram';
import { getDisplayMetadata, pickNextUnsolvedTile } from '../engine/progression';
import { resolveLanguage, t } from '../i18n/strings';
import { playTileRinseWave, type RinseAnimationController } from '../render/rinseEffect';
import { renderTileColorCanvas } from '../render/textileCanvas';
import type { Language, PieceData, TileData } from '../types/portfolio';
import { escapeHtml } from './html';
import type { AppContext, ScreenView } from './router';

const MAX_UNDO_STEPS = 50;
let softTouchTipShownInSession = false;

export class SolveScreen implements ScreenView {
  private readonly ctx: AppContext;
  private readonly pieceId: string;
  private readonly tileIndex: number;
  private readonly isReplay: boolean;

  private root: HTMLElement | null = null;
  private piece: PieceData | null = null;
  private tile: TileData | null = null;
  private targetBits: TargetBits10 = [];
  private grid: Grid10 = [];
  private undoStack: Grid10[] = [];

  private tool: 'fill' | 'cross' = 'fill';
  private phase: 'playing' | 'rinsing' | 'done' = 'playing';
  private toastMessage = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private conflictTimer: ReturnType<typeof setTimeout> | null = null;
  private clearArmed = false;
  private clearArmTimer: ReturnType<typeof setTimeout> | null = null;
  private conflictKeys = new Set<string>();
  private hintKey: string | null = null;
  private pureMismatchNotified = false;

  // Axis-locked drag state
  private activePointerId: number | null = null;
  private dragAction: DragAction | null = null;
  private anchorR = -1;
  private anchorC = -1;
  private lastR = -1;
  private lastC = -1;
  private lockedAxis: 'row' | 'col' | null = null;
  private strokePushedUndo = false;
  private strokeVisited = new Set<string>();
  private activeCrosshairR = -1;
  private activeCrosshairC = -1;

  private rinseCtrl: RinseAnimationController | null = null;
  private unsubscribe: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private mounted = false;
  private cellSizePx = 30;
  private rowGutterPx = 68;
  private colHeaderPx = 72;
  private lastSettingsKey = '';

  // Cached board DOM refs populated in renderShell() for O(1) drag updates
  private cellEls: HTMLElement[][] = [];
  private rowClueEls: HTMLElement[] = [];
  private colClueEls: HTMLElement[] = [];
  private rowClueNumEls: HTMLElement[][] = [];
  private colClueNumEls: HTMLElement[][] = [];
  private strokePillEl: HTMLElement | null = null;
  private gridWrapEl: HTMLElement | null = null;

  constructor(ctx: AppContext, pieceId: string, tileIndex: number, isReplay: boolean) {
    this.ctx = ctx;
    this.pieceId = pieceId;
    this.tileIndex = tileIndex;
    this.isReplay = isReplay;
  }

  mount(container: HTMLElement): void {
    this.mounted = true;
    const screen = document.createElement('section');
    screen.className = 'screen';
    screen.innerHTML = `<div class="loading-state">...</div>`;
    container.appendChild(screen);
    this.root = screen;

    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.onWindowPointerRelease);
    window.addEventListener('pointercancel', this.onWindowPointerRelease);
    window.addEventListener('blur', this.releaseDrag);
    window.addEventListener('keydown', this.onKeyDown);

    const settingsKeyOf = () => {
      const s = this.ctx.store.getState().settings;
      return `${resolveLanguage(s.language)}:${s.solveMode}:${s.autoCross}`;
    };
    this.lastSettingsKey = settingsKeyOf();

    this.unsubscribe = this.ctx.store.subscribe(() => {
      if (!this.mounted || !this.piece || !this.tile) return;
      if (this.phase === 'rinsing') return;
      const nextKey = settingsKeyOf();
      if (nextKey === this.lastSettingsKey) return;
      this.lastSettingsKey = nextKey;
      this.renderShell();
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.recomputeBoardSizing());
      this.resizeObserver.observe(screen);
    }

    void this.loadAndInit();
  }

  unmount(): void {
    this.mounted = false;
    this.releaseDrag();
    this.rinseCtrl?.cancel();
    this.rinseCtrl = null;
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    if (this.conflictTimer !== null) clearTimeout(this.conflictTimer);
    if (this.clearArmTimer !== null) clearTimeout(this.clearArmTimer);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerRelease);
    window.removeEventListener('pointercancel', this.onWindowPointerRelease);
    window.removeEventListener('blur', this.releaseDrag);
    window.removeEventListener('keydown', this.onKeyDown);
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    void this.ctx.store.flush();
    this.root = null;
  }

  private async loadAndInit(): Promise<void> {
    try {
      const piece = await this.ctx.loader.loadPiece(this.pieceId);
      if (!this.mounted) return;
      const tile = piece.tiles[this.tileIndex];
      if (!tile) {
        this.ctx.goBack();
        return;
      }

      this.piece = piece;
      this.tile = tile;
      this.targetBits = extractTargetBits(piece, tile);

      const record = this.ctx.store.ensurePieceReconciled(piece);
      const settings = this.ctx.store.getState().settings;
      const savedDraft = !this.isReplay ? record.drafts[tile.index] : undefined;
      const restored = savedDraft ? deserializeGrid(savedDraft) : null;
      this.grid = restored ?? initializeTileGrid(tile, settings);
      this.undoStack = [];
      this.phase = 'playing';

      this.recomputeBoardSizing();
      this.renderShell();
    } catch {
      if (!this.mounted || !this.root) return;
      const lang = resolveLanguage(this.ctx.store.getState().settings.language);
      this.root.innerHTML = `<div class="loading-state">${escapeHtml(t(lang, 'loadingError'))}</div>`;
    }
  }

  private recomputeBoardSizing(): void {
    if (!this.root || this.phase === 'rinsing') return;
    const rect = this.root.getBoundingClientRect();
    const availW = Math.max(300, (rect.width || 393) - 18);
    const availH = Math.max(300, (rect.height || 851) - 248);

    const maxRowClues = this.tile
      ? Math.max(1, ...this.tile.rowClues.map((c) => c.length))
      : 3;
    const maxColClues = this.tile
      ? Math.max(1, ...this.tile.colClues.map((c) => c.length))
      : 3;

    const rowGutter =
      maxRowClues >= 5
        ? availW < 340
          ? 60
          : 65
        : maxRowClues === 4
          ? availW < 340
            ? 54
            : 58
          : availW < 340
            ? 48
            : 52;
    const colHeader = Math.max(62, maxColClues >= 5 ? (availH < 420 ? 68 : 74) : 64);
    const maxCellW = Math.floor((availW - rowGutter) / 10);
    const maxCellH = Math.floor((availH - colHeader) / 10);
    const nextCell = Math.max(24, Math.min(35, maxCellW, maxCellH));

    if (
      nextCell !== this.cellSizePx ||
      rowGutter !== this.rowGutterPx ||
      colHeader !== this.colHeaderPx
    ) {
      this.cellSizePx = nextCell;
      this.rowGutterPx = rowGutter;
      this.colHeaderPx = colHeader;
      if (this.piece && this.tile) {
        this.renderShell();
      }
    }
  }

  private setToast(msg: string, durationMs: number = 2200): void {
    this.toastMessage = msg;
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    const toastEl = this.root?.querySelector('#solve-toast');
    if (toastEl) toastEl.textContent = msg;
    if (msg) {
      this.toastTimer = setTimeout(() => {
        this.toastMessage = '';
        const el = this.root?.querySelector('#solve-toast');
        if (el) el.textContent = '';
      }, durationMs);
    }
  }

  private disarmClear(): void {
    if (!this.clearArmed) return;
    this.clearArmed = false;
    if (this.clearArmTimer !== null) {
      clearTimeout(this.clearArmTimer);
      this.clearArmTimer = null;
    }
    this.updateToolbarInPlace();
  }

  private pushUndo(snapshot: Grid10): void {
    this.disarmClear();
    this.undoStack.push(cloneGrid(snapshot));
    if (this.undoStack.length > MAX_UNDO_STEPS) {
      this.undoStack.shift();
    }
  }

  private persistDraft(): void {
    if (this.isReplay || !this.piece || !this.tile || this.phase !== 'playing') return;
    this.ctx.store.saveDraftDebounced(this.piece, this.tile.index, this.grid);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.mounted || this.phase !== 'playing' || this.ctx.hasActiveOverlay()) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'Space' || e.key.toLowerCase() === 'x')) {
      e.preventDefault();
      this.tool = this.tool === 'fill' ? 'cross' : 'fill';
      this.updateToolbarInPlace();
    } else if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.handleUndo();
    }
  };

  private onWindowPointerRelease = (e: PointerEvent) => {
    if (this.activePointerId !== null && e.pointerId === this.activePointerId) {
      this.releaseDrag();
    }
  };

  private releaseDrag = () => {
    this.activePointerId = null;
    this.dragAction = null;
    this.lockedAxis = null;
    this.anchorR = -1;
    this.anchorC = -1;
    this.lastR = -1;
    this.lastC = -1;
    this.strokePushedUndo = false;
    this.strokeVisited.clear();
    this.activeCrosshairR = -1;
    this.activeCrosshairC = -1;
    this.syncCrosshairAndPill();
  };

  private resolveUnclampedCellFromPoint(
    clientX: number,
    clientY: number,
  ): { r: number; c: number } | null {
    const gridEl = this.gridWrapEl;
    if (!gridEl) return null;
    const rect = gridEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const c = Math.floor(((clientX - rect.left) / rect.width) * 10);
    const r = Math.floor(((clientY - rect.top) / rect.height) * 10);
    return { r, c };
  }

  private resolveCellFromPoint(clientX: number, clientY: number): { r: number; c: number } | null {
    const raw = this.resolveUnclampedCellFromPoint(clientX, clientY);
    if (!raw || raw.r < 0 || raw.r >= 10 || raw.c < 0 || raw.c >= 10) return null;
    return raw;
  }

  private applyStrokeCell(r: number, c: number): boolean {
    if (!this.tile || !this.dragAction || this.phase !== 'playing') return false;
    const key = `${r},${c}`;
    if (this.strokeVisited.has(key)) return true;

    const settings = this.ctx.store.getState().settings;
    const prevGrid = this.grid;
    const result = applyCellAction(
      prevGrid,
      this.targetBits,
      this.tile,
      r,
      c,
      this.dragAction,
      settings,
    );

    if (result.changed) {
      if (!this.strokePushedUndo) {
        this.pushUndo(prevGrid);
        this.strokePushedUndo = true;
      }
      this.grid = result.grid;
      this.strokeVisited.add(key);
      this.hintKey = null;
      this.conflictKeys.delete(key);
    }

    if (result.rejected) {
      this.ctx.audio.playSoftReject();
      this.ctx.haptics.softReject();
      this.flashCellNudge(r, c, this.dragAction === 'fill');
      if (!softTouchTipShownInSession && settings.solveMode === 'soft') {
        softTouchTipShownInSession = true;
        this.setToast(t(resolveLanguage(settings.language), 'softTouchFirstTip'), 3800);
      }
      if (result.haltDrag) {
        this.releaseDrag();
        return false;
      }
      return true;
    }

    if (result.changed) {
      if (this.dragAction === 'fill') {
        this.ctx.audio.playFill();
        this.ctx.haptics.tapLight();
      } else if (this.dragAction === 'cross') {
        this.ctx.audio.playCross();
        this.ctx.haptics.tapLight();
      } else {
        this.ctx.audio.playErase();
      }

      if (result.completedRows.length > 0 || result.completedCols.length > 0) {
        if (!result.solved) {
          this.ctx.audio.playLineComplete();
          this.ctx.haptics.lineComplete();
        }
      }

      this.syncCellsAndClues(result.autoCrossedCells);
      this.updateToolbarInPlace();

      if (result.solved) {
        this.triggerSolvedSequence();
        return false;
      }
      this.maybeToastPureMismatch(settings.solveMode, resolveLanguage(settings.language));
      this.persistDraft();
    }

    return true;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' || !this.tile) return;
    if (this.activePointerId !== null) return;
    const hit = this.resolveCellFromPoint(e.clientX, e.clientY);
    if (!hit) return;

    e.preventDefault();
    this.ctx.audio.unlock();

    const effectiveTool = e.button === 2 ? 'cross' : this.tool;
    const currentVal = this.grid[hit.r]![hit.c]!;
    this.activePointerId = e.pointerId;
    this.dragAction = resolveDragAction(currentVal, effectiveTool);
    this.anchorR = hit.r;
    this.anchorC = hit.c;
    this.lastR = hit.r;
    this.lastC = hit.c;
    this.lockedAxis = null;
    this.strokePushedUndo = false;
    this.strokeVisited.clear();
    this.activeCrosshairR = hit.r;
    this.activeCrosshairC = hit.c;

    this.applyStrokeCell(hit.r, hit.c);
    this.syncCrosshairAndPill();
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'playing' || this.activePointerId !== e.pointerId || !this.dragAction) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.releaseDrag();
      return;
    }

    const raw = this.resolveUnclampedCellFromPoint(e.clientX, e.clientY);
    if (!raw) return;

    // Lock axis on first move away from anchor so thumbs never drift into adjacent rows
    if (this.lockedAxis === null) {
      const dr = Math.abs(raw.r - this.anchorR);
      const dc = Math.abs(raw.c - this.anchorC);
      if (dr === 0 && dc === 0) return;
      this.lockedAxis = dc >= dr ? 'row' : 'col';
    }

    // Clamp only the moving axis to [0..9] so edge rows/cols and fast off-edge swipes always complete
    const targetR = this.lockedAxis === 'row' ? this.anchorR : Math.max(0, Math.min(9, raw.r));
    const targetC = this.lockedAxis === 'col' ? this.anchorC : Math.max(0, Math.min(9, raw.c));
    if (targetR === this.lastR && targetC === this.lastC) return;

    // Interpolate along locked axis so fast thumb swipes never skip intermediate cells
    if (this.lockedAxis === 'row') {
      const step = targetC > this.lastC ? 1 : -1;
      for (let c = this.lastC + step; step > 0 ? c <= targetC : c >= targetC; c += step) {
        this.lastC = c;
        this.activeCrosshairR = targetR;
        this.activeCrosshairC = c;
        if (!this.applyStrokeCell(targetR, c)) return;
      }
    } else {
      const step = targetR > this.lastR ? 1 : -1;
      for (let r = this.lastR + step; step > 0 ? r <= targetR : r >= targetR; r += step) {
        this.lastR = r;
        this.activeCrosshairR = r;
        this.activeCrosshairC = targetC;
        if (!this.applyStrokeCell(r, targetC)) return;
      }
    }

    this.syncCrosshairAndPill();
  };

  private handleUndo(): void {
    if (this.phase !== 'playing' || this.undoStack.length === 0) return;
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.grid = prev;
    this.conflictKeys.clear();
    this.hintKey = null;
    this.ctx.audio.playErase();
    this.ctx.haptics.tapLight();
    this.syncCellsAndClues([]);
    this.persistDraft();
    this.updateToolbarInPlace();
  }

  private handleClear(): void {
    if (this.phase !== 'playing' || !this.tile) return;
    if (!this.clearArmed) {
      this.clearArmed = true;
      this.ctx.haptics.tapLight();
      this.updateToolbarInPlace();
      if (this.clearArmTimer !== null) clearTimeout(this.clearArmTimer);
      this.clearArmTimer = setTimeout(() => {
        this.clearArmTimer = null;
        this.clearArmed = false;
        this.updateToolbarInPlace();
      }, 2600);
      return;
    }

    this.clearArmed = false;
    if (this.clearArmTimer !== null) {
      clearTimeout(this.clearArmTimer);
      this.clearArmTimer = null;
    }
    const settings = this.ctx.store.getState().settings;
    const fresh = initializeTileGrid(this.tile, settings);
    this.pushUndo(this.grid);
    this.grid = fresh;
    this.conflictKeys.clear();
    this.hintKey = null;
    this.ctx.audio.playErase();
    this.ctx.haptics.tapLight();
    this.syncCellsAndClues([]);
    if (!this.isReplay && this.piece) {
      this.ctx.store.clearDraft(this.piece, this.tile.index);
    }
    this.updateToolbarInPlace();
  }

  private handleHint(): void {
    if (this.phase !== 'playing' || !this.tile) return;
    this.ctx.audio.unlock();
    const hint = computeGentleHint(this.grid, this.targetBits);
    if (!hint) return;

    const settings = this.ctx.store.getState().settings;
    this.pushUndo(this.grid);
    const res = applyHint(this.grid, this.targetBits, this.tile, hint, settings);
    if (res.changed) {
      this.grid = res.grid;
      this.hintKey = `${hint.r},${hint.c}`;
      this.conflictKeys.delete(this.hintKey);
      if (hint.targetState === 0) {
        this.ctx.audio.playErase();
      } else {
        this.ctx.audio.playFill();
      }
      this.ctx.haptics.tapLight();
      if (!res.solved && (res.completedRows.length > 0 || res.completedCols.length > 0)) {
        this.ctx.audio.playLineComplete();
        this.ctx.haptics.lineComplete();
      }
      this.setToast(t(resolveLanguage(settings.language), 'hintApplied'));
      this.syncCellsAndClues(res.autoCrossedCells);
      this.updateToolbarInPlace();
      if (res.solved) {
        this.triggerSolvedSequence();
      } else {
        this.persistDraft();
      }
    }
  }

  private handleSoftCheck(): void {
    if (this.phase !== 'playing') return;
    const lang = resolveLanguage(this.ctx.store.getState().settings.language);
    const conflicts = findSoftCheckConflicts(this.grid, this.targetBits);
    this.conflictKeys.clear();
    if (this.conflictTimer !== null) clearTimeout(this.conflictTimer);

    if (conflicts.length === 0) {
      this.ctx.haptics.tapLight();
      this.setToast(t(lang, 'softCheckClean'));
      this.syncCellsAndClues([]);
      return;
    }

    for (const pos of conflicts) {
      this.conflictKeys.add(`${pos.r},${pos.c}`);
    }
    this.ctx.audio.playSoftReject();
    this.ctx.haptics.softReject();
    this.setToast(t(lang, 'softCheckFound', { count: conflicts.length }));
    this.syncCellsAndClues([]);

    this.conflictTimer = setTimeout(() => {
      this.conflictKeys.clear();
      this.syncCellsAndClues([]);
    }, 1500);
  }

  private triggerSolvedSequence(): void {
    if (!this.piece || !this.tile || this.phase !== 'playing') return;
    this.releaseDrag();
    this.disarmClear();
    this.phase = 'rinsing';

    this.root?.querySelector('#btn-solve-hint')?.classList.add('hidden-soft');
    this.root?.querySelector('#board-shell')?.classList.add('board-rinsed');

    const piece = this.piece;
    const tile = this.tile;
    const outcome = this.ctx.store.markTileSolved(piece, tile.index, this.isReplay);

    this.ctx.audio.playRinseWave();
    this.ctx.haptics.success();

    const gridWrap = this.root?.querySelector<HTMLElement>('#nono-grid-cells');
    if (!gridWrap) {
      this.finishPostRinse(outcome);
      return;
    }

    const overlay = document.createElement('canvas');
    overlay.className = 'rinse-overlay-canvas';
    const canvasPx = this.cellSizePx * 10;
    overlay.width = canvasPx;
    overlay.height = canvasPx;
    gridWrap.appendChild(overlay);

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    overlay.addEventListener('click', () => {
      this.rinseCtrl?.skip();
    });

    this.rinseCtrl = playTileRinseWave(overlay, piece, tile, this.ctx.palette, {
      durationMs: 950,
      reducedMotion,
      onComplete: () => {
        if (!this.mounted) return;
        this.rinseCtrl = null;
        this.finishPostRinse(outcome);
      },
    });
  }

  private finishPostRinse(outcome: {
    newlyDiscoveredStories: number[];
    pieceJustCompleted: boolean;
    nextUnlockedPieceId: string | null;
  }): void {
    if (!this.piece) return;
    this.phase = 'done';
    const piece = this.piece;

    const proceedAfterStories = () => {
      if (!this.mounted) return;
      if (outcome.pieceJustCompleted || (piece.kind === 'memory' && !this.isReplay)) {
        this.ctx.openPieceHang(piece, () => {
          const nextFocus = outcome.nextUnlockedPieceId ?? piece.id;
          this.ctx.navigate({ screen: 'home', focusPieceId: nextFocus });
        });
      } else {
        this.renderPostRinseToolbar();
      }
    };

    if (outcome.newlyDiscoveredStories.length > 0 && piece.kind !== 'memory') {
      this.ctx.openStoryDiscovery(piece, outcome.newlyDiscoveredStories, proceedAfterStories);
    } else {
      proceedAfterStories();
    }
  }

  private maybeToastPureMismatch(solveMode: 'soft' | 'pure', lang: Language): void {
    if (solveMode !== 'pure' || this.pureMismatchNotified) return;
    let filled = 0;
    let empty = 0;
    let targetFilled = 0;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const v = this.grid[r]![c]!;
        if (v === 1) filled += 1;
        else if (v === 0) empty += 1;
        if (this.targetBits[r]?.[c]) targetFilled += 1;
      }
    }
    if (empty === 0 || (targetFilled > 0 && filled >= targetFilled)) {
      this.pureMismatchNotified = true;
      this.setToast(t(lang, 'pureMismatchHint'), 3600);
    }
  }

  private flashCellNudge(r: number, c: number, showRejectX: boolean): void {
    const cell = this.cellEls[r]?.[c];
    if (!cell) return;
    const cls = showRejectX ? 'soft-reject-x' : 'soft-nudge';
    cell.classList.remove('soft-nudge', 'soft-reject-x');
    void cell.offsetWidth;
    cell.classList.add(cls);
  }

  private syncCellsAndClues(autoCrossed: Array<{ r: number; c: number }>): void {
    if (!this.root || !this.tile || this.cellEls.length === 0) return;
    const autoSet = new Set(autoCrossed.map((p) => `${p.r},${p.c}`));
    const solveMode = this.ctx.store.getState().settings.solveMode;
    const status = evaluateLineStatus(this.grid, this.targetBits, this.tile, solveMode);

    for (let r = 0; r < 10; r++) {
      const rowComplete = Boolean(status.rowsComplete[r]);
      const rowClues = this.tile.rowClues[r] ?? [0];
      const rowEl = this.rowClueEls[r];
      rowEl?.classList.toggle('clue-done', rowComplete);
      rowEl?.classList.toggle(
        'clue-overflow',
        solveMode === 'pure' && isLineOverflow(this.grid[r]!, rowClues),
      );
      const segs = evaluateClueSegments(this.grid[r]!, rowClues, rowComplete);
      const spans = this.rowClueNumEls[r] ?? [];
      for (let idx = 0; idx < spans.length; idx++) {
        spans[idx]!.classList.toggle('clue-num-done', Boolean(segs[idx]));
      }
    }
    for (let c = 0; c < 10; c++) {
      const colComplete = Boolean(status.colsComplete[c]);
      const colClues = this.tile.colClues[c] ?? [0];
      const colCells = Array.from({ length: 10 }, (_, rr) => this.grid[rr]![c]!);
      const colEl = this.colClueEls[c];
      colEl?.classList.toggle('clue-done', colComplete);
      colEl?.classList.toggle(
        'clue-overflow',
        solveMode === 'pure' && isLineOverflow(colCells, colClues),
      );
      const segs = evaluateClueSegments(colCells, colClues, colComplete);
      const spans = this.colClueNumEls[c] ?? [];
      for (let idx = 0; idx < spans.length; idx++) {
        spans[idx]!.classList.toggle('clue-num-done', Boolean(segs[idx]));
      }
    }

    for (let r = 0; r < 10; r++) {
      const rowEls = this.cellEls[r]!;
      const rowGrid = this.grid[r]!;
      for (let c = 0; c < 10; c++) {
        const cell = rowEls[c]!;
        const val = rowGrid[c]!;
        const key = `${r},${c}`;
        cell.classList.toggle('filled', val === 1);
        cell.textContent = val === 2 ? '×' : '';
        if (val !== 0) cell.classList.remove('soft-reject-x');
        cell.classList.toggle('conflict-pulse', this.conflictKeys.has(key));
        cell.classList.toggle('hint-pulse', this.hintKey === key);
        if (autoSet.has(key)) {
          cell.classList.remove('auto-crossed');
          void cell.offsetWidth;
          cell.classList.add('auto-crossed');
        }
      }
    }
  }

  private syncCrosshairAndPill(): void {
    if (!this.root || this.cellEls.length === 0) return;
    const activeR = this.activeCrosshairR;
    const activeC = this.activeCrosshairC;

    for (let i = 0; i < 10; i++) {
      this.rowClueEls[i]?.classList.toggle('clue-active', i === activeR);
      this.colClueEls[i]?.classList.toggle('clue-active', i === activeC);
    }
    for (let r = 0; r < 10; r++) {
      const rowEls = this.cellEls[r]!;
      for (let c = 0; c < 10; c++) {
        rowEls[c]!.classList.toggle('crosshair', activeR >= 0 && (r === activeR || c === activeC));
      }
    }

    const pill = this.strokePillEl;
    if (pill) {
      const span =
        this.lockedAxis === 'row'
          ? Math.abs(this.lastC - this.anchorC) + 1
          : this.lockedAxis === 'col'
            ? Math.abs(this.lastR - this.anchorR) + 1
            : this.strokeVisited.size;
      if (this.activePointerId !== null && span >= 2 && activeC >= 0) {
        const rawLeft = Math.round(this.rowGutterPx + 6 + (activeC + 0.5) * this.cellSizePx);
        const maxLeft = this.rowGutterPx + this.cellSizePx * 10 - 18;
        const clampedLeft = Math.max(44, Math.min(maxLeft, rawLeft));
        pill.style.display = 'inline-flex';
        pill.style.left = `${clampedLeft}px`;
        pill.textContent = String(span);
      } else {
        pill.style.display = 'none';
      }
    }
  }

  private updateToolbarInPlace(): void {
    if (!this.root || this.phase !== 'playing') return;
    const fillBtn = this.root.querySelector('#btn-tool-fill');
    const crossBtn = this.root.querySelector('#btn-tool-cross');
    fillBtn?.classList.toggle('active', this.tool === 'fill');
    crossBtn?.classList.toggle('active', this.tool === 'cross');

    const undoBtn = this.root.querySelector<HTMLButtonElement>('#btn-solve-undo');
    if (undoBtn) undoBtn.disabled = this.undoStack.length === 0;

    const clearBtn = this.root.querySelector<HTMLButtonElement>('#btn-solve-clear');
    const clearLabel = this.root.querySelector<HTMLElement>('#solve-clear-label');
    if (clearBtn && clearLabel) {
      const lang = resolveLanguage(this.ctx.store.getState().settings.language);
      clearBtn.classList.toggle('armed', this.clearArmed);
      clearLabel.textContent = this.clearArmed ? t(lang, 'btnClearConfirm') : t(lang, 'btnClear');
    }
  }

  private renderPostRinseToolbar(): void {
    if (!this.root || !this.piece) return;
    const toolbar = this.root.querySelector('#solve-toolbar');
    if (!toolbar) return;

    const save = this.ctx.store.getState();
    const lang = resolveLanguage(save.settings.language);
    const rec = save.pieces[this.piece.id];
    const nextTile = this.isReplay ? null : pickNextUnsolvedTile(this.piece, rec);

    const backLabel =
      this.piece.kind === 'memory' && !this.isReplay
        ? t(lang, 'btnBackToRooftop')
        : this.piece.kind === 'memory'
          ? t(lang, 'btnInspect')
          : t(lang, 'btnBackToTextile');

    toolbar.innerHTML = `
      <div class="post-rinse-bar">
        <p class="post-rinse-caption">${escapeHtml(t(lang, 'rinseDoneBanner'))}</p>
        <div class="${nextTile !== null ? 'post-rinse-buttons' : ''}">
          <button class="secondary-btn" style="width:100%;" id="btn-post-back">
            ${escapeHtml(backLabel)}
          </button>
          ${
            nextTile !== null
              ? `<button class="primary-btn accent" id="btn-post-next">${escapeHtml(t(lang, 'btnNextTile'))}</button>`
              : ''
          }
        </div>
      </div>
    `;

    toolbar.querySelector('#btn-post-back')?.addEventListener('click', () => {
      this.ctx.haptics.tapLight();
      if (this.piece!.kind === 'memory' && !this.isReplay) {
        this.ctx.navigate({ screen: 'home', focusPieceId: this.piece!.id });
      } else {
        this.ctx.navigate({ screen: 'piece', pieceId: this.piece!.id });
      }
    });

    toolbar.querySelector('#btn-post-next')?.addEventListener('click', () => {
      if (nextTile === null || !this.piece) return;
      this.ctx.haptics.tapLight();
      this.ctx.navigate({
        screen: 'solve',
        pieceId: this.piece.id,
        tileIndex: nextTile,
        isReplay: false,
      });
    });
  }

  private renderShell(): void {
    if (!this.root || !this.piece || !this.tile) return;
    this.releaseDrag();
    const piece = this.piece;
    const tile = this.tile;
    const save = this.ctx.store.getState();
    const settings = save.settings;
    const lang = resolveLanguage(settings.language);
    this.lastSettingsKey = `${lang}:${settings.solveMode}:${settings.autoCross}`;
    const entry = this.ctx.manifest.pieces.find((p) => p.id === piece.id)!;
    const meta = getDisplayMetadata(this.ctx.manifest, entry, save, lang, piece.storyDetails.length);

    const tileSub =
      piece.kind === 'memory'
        ? `${t(lang, 'memoryTileLabel')}${this.isReplay ? ` · ${t(lang, 'replayBadge')}` : ''}`
        : `${t(lang, 'tileCoord', { col: tile.tx + 1, row: tile.ty + 1 })}${this.isReplay ? ` · ${t(lang, 'replayBadge')}` : ''}`;

    const status = evaluateLineStatus(this.grid, this.targetBits, tile, settings.solveMode);
    const boardPx = this.cellSizePx * 10;
    const rec = save.pieces[piece.id];
    const solvedSet = new Set(
      rec?.completed ? piece.tiles.map((ti) => ti.index) : (rec?.solvedTiles ?? []),
    );

    // Live miniature textile locator in top-left corner (replaces technical "10x10" label)
    const cornerHtml =
      piece.tiles.length > 1
        ? `<div class="corner-minimap" style="grid-template-columns: repeat(${piece.dimensions.tileCols}, 6px);" aria-hidden="true">
            ${piece.tiles
              .map((ti) => {
                const cls = ['minimap-cell'];
                if (ti.index === tile.index) cls.push('current');
                else if (solvedSet.has(ti.index)) cls.push('solved');
                return `<span class="${cls.join(' ')}"></span>`;
              })
              .join('')}
          </div>`
        : `<div class="corner-minimap" style="grid-template-columns: 12px;" aria-hidden="true"><span class="minimap-cell current" style="width:12px;height:12px;"></span></div>`;

    const colCluesHtml = tile.colClues
      .map((clues, c) => {
        const colComplete = Boolean(status.colsComplete[c]);
        const colCells = Array.from({ length: 10 }, (_, rr) => this.grid[rr]![c]!);
        const colOverflow = settings.solveMode === 'pure' && isLineOverflow(colCells, clues);
        const segs = evaluateClueSegments(colCells, clues, colComplete);
        return `
        <div class="clue-col ${colComplete ? 'clue-done' : ''} ${colOverflow ? 'clue-overflow' : ''}" data-clue-col="${c}">
          ${clues.map((n, idx) => `<span class="clue-num ${segs[idx] ? 'clue-num-done' : ''}">${n}</span>`).join('')}
        </div>
      `;
      })
      .join('');

    const rowCluesHtml = tile.rowClues
      .map((clues, r) => {
        const rowComplete = Boolean(status.rowsComplete[r]);
        const rowOverflow = settings.solveMode === 'pure' && isLineOverflow(this.grid[r]!, clues);
        const segs = evaluateClueSegments(this.grid[r]!, clues, rowComplete);
        return `
        <div class="clue-row ${rowComplete ? 'clue-done' : ''} ${rowOverflow ? 'clue-overflow' : ''} ${clues.length >= 5 ? 'dense' : ''}" data-clue-row="${r}" style="height:${this.cellSizePx}px;">
          ${clues.map((n, idx) => `<span class="clue-num ${segs[idx] ? 'clue-num-done' : ''}">${n}</span>`).join('')}
        </div>
      `;
      })
      .join('');

    let cellsHtml = '';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const val = this.grid[r]![c]!;
        const cls = ['nono-cell'];
        if ((r + c) % 2 === 1) cls.push('zebra-alt');
        if (val === 1) cls.push('filled');
        if (c === 4) cls.push('sep-right');
        if (r === 4) cls.push('sep-bottom');
        const key = `${r},${c}`;
        if (this.conflictKeys.has(key)) cls.push('conflict-pulse');
        if (this.hintKey === key) cls.push('hint-pulse');
        const aria = escapeHtml(t(lang, 'cellAriaLabel', { row: r + 1, col: c + 1 }));
        cellsHtml += `<div class="${cls.join(' ')}" role="button" aria-label="${aria}" data-r="${r}" data-c="${c}">${val === 2 ? '×' : ''}</div>`;
      }
    }

    const isFinishedView = this.phase === 'rinsing' || this.phase === 'done';

    this.root.innerHTML = `
      <img class="workbench-bg-img" src="./art/workbench-bg.webp" alt="" aria-hidden="true" />
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn bordered" id="btn-solve-back" aria-label="${escapeHtml(piece.kind === 'memory' && !this.isReplay ? t(lang, 'btnBackToRooftop') : t(lang, 'btnBackToTextile'))}">←</button>
        </div>
        <div class="topbar-center">
          <h1 class="screen-title">${escapeHtml(meta.title)}</h1>
          <p class="screen-sub">${escapeHtml(tileSub)}</p>
        </div>
        <div class="topbar-right">
          <button class="icon-btn bordered ${isFinishedView ? 'hidden-soft' : ''}" id="btn-solve-hint" aria-label="${escapeHtml(t(lang, 'btnHint'))}">
            <img class="ui-icon" src="./art/icons/icon-hint.png" alt="" aria-hidden="true" />
            <span>${escapeHtml(t(lang, 'btnHint'))}</span>
          </button>
          <button class="icon-btn bordered" id="btn-solve-settings" aria-label="${escapeHtml(t(lang, 'settingsTitle'))}">
            <img class="ui-icon" src="./art/icons/icon-settings.png" alt="" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="solve-body">
        <div class="solve-status-toast" id="solve-toast">${escapeHtml(this.toastMessage)}</div>
        <div class="board-shell ${isFinishedView ? 'board-rinsed' : ''}" id="board-shell">
          <div class="stroke-pill" id="stroke-pill" style="display:none;"></div>
          <div class="nono-layout" style="grid-template-columns: ${this.rowGutterPx}px ${boardPx}px; grid-template-rows: ${this.colHeaderPx}px ${boardPx}px;">
            <div class="clue-corner">${cornerHtml}</div>
            <div style="display:grid; grid-template-columns: repeat(10, ${this.cellSizePx}px); height:${this.colHeaderPx}px;">
              ${colCluesHtml}
            </div>
            <div style="display:flex; flex-direction:column;">
              ${rowCluesHtml}
            </div>
            <div class="grid-cells-wrap" id="nono-grid-cells" style="width:${boardPx}px; height:${boardPx}px;">
              ${cellsHtml}
            </div>
          </div>
        </div>
      </div>

      <footer class="solve-toolbar" id="solve-toolbar">
        <div class="tool-switch" role="group">
          <button class="tool-switch-btn ${this.tool === 'fill' ? 'active' : ''}" id="btn-tool-fill">
            <img class="ui-icon-lg" src="./art/icons/icon-fill.png" alt="" aria-hidden="true" />
            <span>${escapeHtml(t(lang, 'btnFill'))}</span>
          </button>
          <button class="tool-switch-btn ${this.tool === 'cross' ? 'active' : ''}" id="btn-tool-cross">
            <img class="ui-icon-lg" src="./art/icons/icon-cross.png" alt="" aria-hidden="true" />
            <span>${escapeHtml(t(lang, 'btnCross'))}</span>
          </button>
        </div>
        <div class="tool-actions-row">
          <button class="tool-action-btn" id="btn-solve-undo" ${this.undoStack.length === 0 ? 'disabled' : ''}>
            <img class="ui-icon" src="./art/icons/icon-undo.png" alt="" aria-hidden="true" />
            <span>${escapeHtml(t(lang, 'btnUndo'))}</span>
          </button>
          <button class="tool-action-btn ${this.clearArmed ? 'armed' : ''}" id="btn-solve-clear">
            <img class="ui-icon" src="./art/icons/icon-clear.png" alt="" aria-hidden="true" />
            <span id="solve-clear-label">${escapeHtml(this.clearArmed ? t(lang, 'btnClearConfirm') : t(lang, 'btnClear'))}</span>
          </button>
          ${
            settings.solveMode === 'pure'
              ? `<button class="tool-action-btn" id="btn-solve-check">✓ ${escapeHtml(t(lang, 'btnSoftCheck'))}</button>`
              : ''
          }
        </div>
      </footer>
    `;

    this.root.querySelector('#btn-solve-back')?.addEventListener('click', () => {
      if (this.phase === 'rinsing') return;
      this.ctx.haptics.tapLight();
      this.ctx.goBack();
    });

    this.root.querySelector('#btn-solve-hint')?.addEventListener('click', () => {
      if (this.phase !== 'playing') return;
      this.handleHint();
    });

    this.root.querySelector('#btn-solve-settings')?.addEventListener('click', () => {
      if (this.phase === 'rinsing') return;
      this.ctx.haptics.tapLight();
      this.ctx.openSettings();
    });

    const gridEl = this.root.querySelector<HTMLElement>('#nono-grid-cells');
    this.gridWrapEl = gridEl;
    this.strokePillEl = this.root.querySelector<HTMLElement>('#stroke-pill');
    this.cellEls = Array.from({ length: 10 }, () => Array<HTMLElement>(10));
    this.root.querySelectorAll<HTMLElement>('.nono-cell').forEach((cell) => {
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      if (r >= 0 && r < 10 && c >= 0 && c < 10) {
        this.cellEls[r]![c] = cell;
      }
    });
    this.rowClueEls = [];
    this.rowClueNumEls = [];
    this.colClueEls = [];
    this.colClueNumEls = [];
    for (let i = 0; i < 10; i++) {
      const rEl = this.root.querySelector<HTMLElement>(`[data-clue-row="${i}"]`);
      if (rEl) {
        this.rowClueEls[i] = rEl;
        this.rowClueNumEls[i] = Array.from(rEl.querySelectorAll<HTMLElement>('.clue-num'));
      }
      const cEl = this.root.querySelector<HTMLElement>(`[data-clue-col="${i}"]`);
      if (cEl) {
        this.colClueEls[i] = cEl;
        this.colClueNumEls[i] = Array.from(cEl.querySelectorAll<HTMLElement>('.clue-num'));
      }
    }

    if (gridEl) {
      gridEl.addEventListener('contextmenu', (e) => e.preventDefault());
      gridEl.addEventListener('pointerdown', this.handlePointerDown);
    }

    this.root.querySelector('#btn-tool-fill')?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.haptics.tapLight();
      this.tool = 'fill';
      this.updateToolbarInPlace();
    });

    this.root.querySelector('#btn-tool-cross')?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.haptics.tapLight();
      this.tool = 'cross';
      this.updateToolbarInPlace();
    });

    this.root.querySelector('#btn-solve-undo')?.addEventListener('click', () => this.handleUndo());
    this.root.querySelector('#btn-solve-clear')?.addEventListener('click', () => this.handleClear());
    this.root.querySelector('#btn-solve-check')?.addEventListener('click', () => this.handleSoftCheck());

    if (this.phase === 'done') {
      const wrap = this.root.querySelector<HTMLElement>('#nono-grid-cells');
      if (wrap) {
        const doneCanvas = document.createElement('canvas');
        doneCanvas.className = 'rinse-overlay-canvas';
        renderTileColorCanvas(doneCanvas, piece, tile, this.ctx.palette, this.cellSizePx);
        wrap.appendChild(doneCanvas);
      }
      this.renderPostRinseToolbar();
    }
  }
}
