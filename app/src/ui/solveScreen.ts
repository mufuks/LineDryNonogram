import {
  applyAutoCrossToCompletedLines,
  applyCellAction,
  applyHint,
  computeGentleHint,
  deserializeGrid,
  evaluateClueSegments,
  evaluateLineStatus,
  extractTargetBits,
  initializeTileGrid,
  MAX_FREE_TILE_HINTS,
  MAX_TILE_MISTAKES,
  resolveDragAction,
  type DragAction,
  type Grid10,
  type HintResult,
  type TargetBits10,
} from '../engine/nonogram';
import { getDisplayMetadata, pickNextUnsolvedTile } from '../engine/progression';
import { resolveLanguage, t } from '../i18n/strings';
import { playTileRinseWave, type RinseAnimationController } from '../render/rinseEffect';
import { renderTileColorCanvas } from '../render/textileCanvas';
import type { PieceData, TileData } from '../types/portfolio';
import { backArrowSvg, escapeHtml, lifeHeartSvg } from './html';
import type { AppContext, ScreenView } from './router';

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

  private tool: 'fill' | 'cross' = 'fill';
  private phase: 'playing' | 'failed' | 'rinsing' | 'done' = 'playing';
  private mistakes = 0;
  private freeHintsUsed = 0;
  private toastMessage = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private clearArmed = false;
  private clearArmTimer: ReturnType<typeof setTimeout> | null = null;
  private hintKey: string | null = null;
  private lastRejectedCellKey: string | null = null;
  private firstRunTipDismissed = false;

  // Axis-locked drag state
  private activePointerId: number | null = null;
  private dragAction: DragAction | null = null;
  private anchorClientX = 0;
  private anchorClientY = 0;
  private anchorR = -1;
  private anchorC = -1;
  private lastR = -1;
  private lastC = -1;
  private lockedAxis: 'row' | 'col' | null = null;
  private strokeVisited = new Set<string>();
  private activeCrosshairR = -1;
  private activeCrosshairC = -1;

  private rinseCtrl: RinseAnimationController | null = null;
  private unsubscribe: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private mounted = false;
  private gridSize = 10;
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
    screen.className = 'screen screen-solve';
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
      return `${resolveLanguage(s.language)}:${s.autoCross}`;
    };
    this.lastSettingsKey = settingsKeyOf();

    let lastAutoCross = this.ctx.store.getState().settings.autoCross;

    this.unsubscribe = this.ctx.store.subscribe(() => {
      if (!this.mounted || !this.piece || !this.tile) return;
      if (this.phase === 'rinsing') return;
      const nextSettings = this.ctx.store.getState().settings;
      const nextKey = settingsKeyOf();
      if (nextKey === this.lastSettingsKey) return;
      this.lastSettingsKey = nextKey;
      // Retroactively cross [0] and completed lines when autoCross is switched ON mid-puzzle
      if (!lastAutoCross && nextSettings.autoCross && this.phase === 'playing') {
        const retro = applyAutoCrossToCompletedLines(this.grid, this.targetBits, this.tile);
        if (retro.autoCrossedCells.length > 0) {
          this.grid = retro.grid;
          this.persistDraft();
        }
      }
      lastAutoCross = nextSettings.autoCross;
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
      this.gridSize = piece.dimensions.tileSize || tile.rowClues.length || 10;
      this.targetBits = extractTargetBits(piece, tile);

      const record = this.ctx.store.ensurePieceReconciled(piece);
      const settings = this.ctx.store.getState().settings;
      const savedDraft = !this.isReplay ? record.drafts[tile.index] : undefined;
      const restored = savedDraft ? deserializeGrid(savedDraft, this.gridSize) : null;
      this.grid = restored ?? initializeTileGrid(tile, settings);
      const savedMistakes = !this.isReplay ? (record.tileMistakes?.[tile.index] ?? 0) : 0;
      this.mistakes =
        savedMistakes >= 1 && savedMistakes <= MAX_TILE_MISTAKES ? savedMistakes : 0;
      const savedHints = !this.isReplay ? (record.tileHintsUsed?.[tile.index] ?? 0) : 0;
      this.freeHintsUsed =
        savedHints >= 1 && savedHints <= MAX_FREE_TILE_HINTS ? savedHints : 0;
      this.phase = this.mistakes >= MAX_TILE_MISTAKES ? 'failed' : 'playing';

      this.recomputeBoardSizing(false);
      this.renderShell();
      if (this.phase === 'failed') {
        this.openOutOfLivesPrompt();
      }
    } catch {
      if (!this.mounted || !this.root) return;
      const lang = resolveLanguage(this.ctx.store.getState().settings.language);
      this.root.innerHTML = `<div class="loading-state">${escapeHtml(t(lang, 'loadingError'))}</div>`;
    }
  }

  private recomputeBoardSizing(renderOnChange = true): void {
    if (!this.root || this.phase === 'rinsing') return;
    const rect = this.root.getBoundingClientRect();
    const isLarge = this.gridSize >= 15;
    // Reserve full horizontal wrapper chrome (.solve-body + .board-shell + safety margin)
    const availW = Math.max(280, (rect.width || 393) - (isLarge ? 20 : 24));
    const availH = Math.max(300, (rect.height || 851) - (isLarge ? 216 : 224));

    const maxRowClues = this.tile
      ? Math.max(1, ...this.tile.rowClues.map((c) => c.length))
      : 3;
    const maxColClues = this.tile
      ? Math.max(1, ...this.tile.colClues.map((c) => c.length))
      : 3;

    const rowGutter = isLarge
      ? maxRowClues >= 5
        ? availW < 350
          ? 54
          : 60
        : maxRowClues === 4
          ? availW < 350
            ? 48
            : 54
          : availW < 350
            ? 42
            : 48
      : maxRowClues >= 5
        ? availW < 340
          ? 56
          : 62
        : maxRowClues === 4
          ? availW < 340
            ? 50
            : 56
          : availW < 340
            ? 44
            : 50;
    const colHeader = isLarge
      ? Math.max(54, maxColClues >= 5 ? (availH < 420 ? 64 : 70) : maxColClues === 4 ? 58 : 54)
      : Math.max(60, maxColClues >= 5 ? (availH < 420 ? 68 : 74) : 62);
    const maxCellW = Math.floor((availW - rowGutter) / this.gridSize);
    const maxCellH = Math.floor((availH - colHeader) / this.gridSize);
    const minCell = isLarge ? 18 : this.gridSize >= 12 ? 20 : 24;
    const nextCell = Math.max(minCell, Math.min(36, maxCellW, maxCellH));

    if (
      nextCell !== this.cellSizePx ||
      rowGutter !== this.rowGutterPx ||
      colHeader !== this.colHeaderPx
    ) {
      this.cellSizePx = nextCell;
      this.rowGutterPx = rowGutter;
      this.colHeaderPx = colHeader;
      if (renderOnChange && this.piece && this.tile) {
        this.renderShell();
      }
    }
  }

  private hasBoardEdits(): boolean {
    if (!this.tile || this.grid.length !== this.gridSize) return false;
    const settings = this.ctx.store.getState().settings;
    const baseline = initializeTileGrid(this.tile, settings);
    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        if (this.grid[r]?.[c] !== baseline[r]?.[c]) return true;
      }
    }
    return false;
  }

  private dismissFirstRunTip(): void {
    if (this.firstRunTipDismissed) return;
    this.firstRunTipDismissed = true;
    this.root?.querySelector('#solve-first-tip')?.remove();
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
    const c = Math.floor(((clientX - rect.left) / rect.width) * this.gridSize);
    const r = Math.floor(((clientY - rect.top) / rect.height) * this.gridSize);
    return { r, c };
  }

  private resolveCellFromPoint(clientX: number, clientY: number): { r: number; c: number } | null {
    const raw = this.resolveUnclampedCellFromPoint(clientX, clientY);
    if (!raw || raw.r < 0 || raw.r >= this.gridSize || raw.c < 0 || raw.c >= this.gridSize) {
      return null;
    }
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
      this.disarmClear();
      this.dismissFirstRunTip();
      this.grid = result.grid;
      this.strokeVisited.add(key);
      this.hintKey = null;
      this.lastRejectedCellKey = null;
    }

    if (result.rejected) {
      this.dismissFirstRunTip();
      this.ctx.audio.playSoftReject();
      this.ctx.haptics.softReject();
      const isWrongFill = this.dragAction === 'fill';
      this.flashCellNudge(r, c, isWrongFill);

      const rejectKey = `${r},${c}:${this.dragAction}`;
      const lang = resolveLanguage(settings.language);
      // Protect confused casual players from draining multiple hearts on the exact same blank cell
      // until they interact with another cell (regardless of how long they pause to think).
      if (this.lastRejectedCellKey === rejectKey) {
        this.setToast(t(lang, 'mistakeRepeatGuardToast'), 2200);
        if (result.haltDrag) {
          this.releaseDrag();
          return false;
        }
        return true;
      }

      this.lastRejectedCellKey = rejectKey;
      this.mistakes = Math.min(MAX_TILE_MISTAKES, this.mistakes + 1);
      const remaining = MAX_TILE_MISTAKES - this.mistakes;
      this.syncLivesInPlace(remaining);

      if (!this.isReplay && this.piece && this.tile) {
        this.ctx.store.saveTileMistakes(this.piece, this.tile.index, this.mistakes);
      }

      if (remaining <= 0) {
        this.phase = 'failed';
        this.releaseDrag();
        this.openOutOfLivesPrompt();
        return false;
      }

      const toastText = isWrongFill
        ? remaining === 1
          ? t(lang, 'mistakeWrongFillLastToast')
          : t(lang, 'mistakeWrongFillToast', { remaining })
        : remaining === 1
          ? t(lang, 'mistakeWrongCrossLastToast')
          : t(lang, 'mistakeWrongCrossToast', { remaining });
      this.setToast(toastText, 2400);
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
      this.persistDraft();
    }

    return true;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing' || !this.tile || this.ctx.hasActiveOverlay()) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    if (this.activePointerId !== null) return;
    const hit = this.resolveCellFromPoint(e.clientX, e.clientY);
    if (!hit) return;

    e.preventDefault();
    this.ctx.audio.unlock();

    const effectiveTool = e.button === 2 ? 'cross' : this.tool;
    const currentVal = this.grid[hit.r]![hit.c]!;
    this.activePointerId = e.pointerId;
    this.dragAction = resolveDragAction(currentVal, effectiveTool);
    this.anchorClientX = e.clientX;
    this.anchorClientY = e.clientY;
    this.anchorR = hit.r;
    this.anchorC = hit.c;
    this.lastR = hit.r;
    this.lastC = hit.c;
    this.lockedAxis = null;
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

    // Lock drag axis using pixel displacement from pointerdown (not cell-edge crossings),
    // preventing edge touches from falsely locking perpendicularly into an adjacent row/col.
    if (this.lockedAxis === null) {
      const dxPx = Math.abs(e.clientX - this.anchorClientX);
      const dyPx = Math.abs(e.clientY - this.anchorClientY);
      if (Math.max(dxPx, dyPx) < 7) return;
      this.lockedAxis = dxPx >= dyPx ? 'row' : 'col';
    }

    // Clamp only the moving axis to [0..gridSize-1] so edge rows/cols and fast off-edge swipes always complete
    const maxIdx = this.gridSize - 1;
    const targetR = this.lockedAxis === 'row' ? this.anchorR : Math.max(0, Math.min(maxIdx, raw.r));
    const targetC = this.lockedAxis === 'col' ? this.anchorC : Math.max(0, Math.min(maxIdx, raw.c));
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

  private handleClear(): void {
    if (this.phase !== 'playing' || !this.tile) return;
    if (!this.hasBoardEdits()) return;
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
    this.grid = initializeTileGrid(this.tile, settings);
    // Keep spent mistakes & freeHintsUsed intact so Clear cannot exploit free lives or hints
    this.hintKey = null;
    this.lastRejectedCellKey = null;
    this.ctx.audio.playErase();
    this.ctx.haptics.tapLight();
    this.syncCellsAndClues([]);
    if (!this.isReplay && this.piece) {
      this.ctx.store.clearDraft(this.piece, this.tile.index);
    }
    this.updateToolbarInPlace();
  }

  private restartTileFresh(): void {
    if (!this.tile || !this.piece) return;
    const settings = this.ctx.store.getState().settings;
    this.grid = initializeTileGrid(this.tile, settings);
    this.mistakes = 0;
    // Preserve freeHintsUsed so dying 3 times + restarting cannot farm infinite free hints
    this.hintKey = null;
    this.lastRejectedCellKey = null;
    this.clearArmed = false;
    this.phase = 'playing';
    this.toastMessage = '';
    if (!this.isReplay) {
      this.ctx.store.clearDraft(this.piece, this.tile.index, { resetMistakes: true });
    }
    this.renderShell();
  }

  private grantExtraLife(): void {
    this.mistakes = Math.max(0, MAX_TILE_MISTAKES - 1);
    this.lastRejectedCellKey = null;
    this.phase = 'playing';
    if (!this.isReplay && this.piece && this.tile) {
      this.ctx.store.saveTileMistakes(this.piece, this.tile.index, this.mistakes);
    }
    this.syncLivesInPlace();
    const lang = resolveLanguage(this.ctx.store.getState().settings.language);
    this.ctx.audio.playLineComplete();
    this.ctx.haptics.lineComplete();
    this.setToast(t(lang, 'adRewardGranted'), 2600);
  }

  private openOutOfLivesPrompt(): void {
    const canOfferAd = this.ctx.ads.isAvailable();
    const lang = resolveLanguage(this.ctx.store.getState().settings.language);
    this.ctx.openOutOfLives({
      isSingleTile: this.piece?.tiles.length === 1,
      gridSize: this.gridSize,
      pieceKind: this.piece?.kind,
      onRestart: () => {
        this.restartTileFresh();
      },
      onBack: () => {
        // Keep draft, 0/3 mistakes, and hint usage intact when stepping back so progress isn't silently lost
        this.ctx.goBack();
      },
      ...(canOfferAd
        ? {
            onWatchAdContinue: async (setStatus) => {
              this.ctx.audio.setPaused(true, 'ad');
              try {
                return await this.ctx.ads.showRewardedAd((sec) => {
                  setStatus(t(lang, 'adTestCountdown', { sec }));
                });
              } finally {
                this.ctx.audio.setPaused(false, 'ad');
              }
            },
            onRewarded: () => {
              if (this.mounted) {
                this.grantExtraLife();
              }
            },
          }
        : {}),
    });
  }

  private buildLivesInnerHtml(lostIndex?: number): string {
    const remaining = Math.max(0, MAX_TILE_MISTAKES - this.mistakes);
    return Array.from({ length: MAX_TILE_MISTAKES }, (_, idx) => {
      const filled = idx < remaining;
      const cls = ['life-heart', filled ? 'active' : 'empty'];
      if (lostIndex === idx) cls.push('just-lost');
      return `<span class="${cls.join(' ')}">${lifeHeartSvg(filled)}</span>`;
    }).join('');
  }

  private syncLivesInPlace(lostIndex?: number): void {
    const pill = this.root?.querySelector<HTMLElement>('#solve-lives-pill');
    if (!pill) return;
    const lang = resolveLanguage(this.ctx.store.getState().settings.language);
    const remaining = Math.max(0, MAX_TILE_MISTAKES - this.mistakes);
    pill.setAttribute(
      'aria-label',
      t(lang, 'livesAriaLabel', { remaining, max: MAX_TILE_MISTAKES }),
    );
    pill.classList.toggle('danger', remaining === 1);
    pill.innerHTML = this.buildLivesInnerHtml(lostIndex);
  }

  private buildHintBadgeHtml(): string {
    const freeLeft = Math.max(0, MAX_FREE_TILE_HINTS - this.freeHintsUsed);
    if (freeLeft > 0) {
      return `<span class="hint-badge" id="solve-hint-badge">${freeLeft}</span>`;
    }
    if (this.ctx.ads.isAvailable()) {
      return `<span class="hint-badge ad" id="solve-hint-badge" aria-hidden="true">▶</span>`;
    }
    return `<span class="hint-badge empty" id="solve-hint-badge">0</span>`;
  }

  private syncHintButtonInPlace(): void {
    const btn = this.root?.querySelector<HTMLButtonElement>('#btn-solve-hint');
    if (!btn) return;
    const freeLeft = Math.max(0, MAX_FREE_TILE_HINTS - this.freeHintsUsed);
    btn.classList.toggle('hint-needs-ad', freeLeft === 0 && this.ctx.ads.isAvailable());
    btn.classList.toggle('hint-exhausted', freeLeft === 0 && !this.ctx.ads.isAvailable());
    const badge = btn.querySelector('#solve-hint-badge');
    if (badge) {
      badge.outerHTML = this.buildHintBadgeHtml();
    }
  }

  private applyResolvedHint(hint: HintResult, fromAd: boolean): void {
    if (!this.tile || this.phase !== 'playing') return;
    const settings = this.ctx.store.getState().settings;
    this.disarmClear();
    const res = applyHint(this.grid, this.targetBits, this.tile, hint, settings);
    if (!res.changed) return;

    this.grid = res.grid;
    this.dismissFirstRunTip();
    this.hintKey = `${hint.r},${hint.c}`;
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
    const lang = resolveLanguage(settings.language);
    this.setToast(t(lang, fromAd ? 'hintAdGranted' : 'hintApplied'), 2400);
    this.syncCellsAndClues(res.autoCrossedCells);
    this.updateToolbarInPlace();
    if (res.solved) {
      this.triggerSolvedSequence();
    } else {
      this.persistDraft();
    }
  }

  private handleHint(): void {
    if (this.phase !== 'playing' || !this.tile || this.ctx.hasActiveOverlay()) return;
    this.ctx.audio.unlock();
    const hint = computeGentleHint(this.grid, this.targetBits);
    if (!hint) return;

    const lang = resolveLanguage(this.ctx.store.getState().settings.language);
    if (this.freeHintsUsed < MAX_FREE_TILE_HINTS) {
      this.freeHintsUsed = Math.min(MAX_FREE_TILE_HINTS, this.freeHintsUsed + 1);
      if (!this.isReplay && this.piece) {
        this.ctx.store.saveTileHintsUsed(this.piece, this.tile.index, this.freeHintsUsed);
      }
      this.syncHintButtonInPlace();
      this.applyResolvedHint(hint, false);
      return;
    }

    if (!this.ctx.ads.isAvailable()) {
      this.ctx.haptics.softReject();
      this.setToast(t(lang, 'hintExhaustedNoAd'), 2400);
      return;
    }

    this.ctx.haptics.tapLight();
    this.ctx.openHintAd({
      gridSize: this.gridSize,
      onWatchAdHint: async (setStatus) => {
        this.ctx.audio.setPaused(true, 'ad');
        try {
          return await this.ctx.ads.showRewardedAd((sec) => {
            setStatus(t(lang, 'adTestCountdown', { sec }));
          });
        } finally {
          this.ctx.audio.setPaused(false, 'ad');
        }
      },
      onRewarded: () => {
        if (!this.mounted) return;
        const freshHint = computeGentleHint(this.grid, this.targetBits);
        if (freshHint) {
          this.applyResolvedHint(freshHint, true);
        }
      },
    });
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
    const canvasPx = this.cellSizePx * this.gridSize;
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
      if (
        outcome.pieceJustCompleted ||
        ((piece.kind === 'memory' || piece.kind === 'secret') && !this.isReplay)
      ) {
        this.ctx.openPieceHang(piece, () => {
          if (piece.kind === 'secret') {
            this.ctx.navigate({ screen: 'home', focusSlotX: piece.slotPosition });
            return;
          }
          const nextFocus = outcome.nextUnlockedPieceId ?? piece.id;
          this.ctx.navigate({ screen: 'home', focusPieceId: nextFocus });
        });
      } else {
        this.renderPostRinseToolbar();
      }
    };

    if (
      outcome.newlyDiscoveredStories.length > 0 &&
      piece.kind !== 'memory' &&
      piece.kind !== 'secret'
    ) {
      this.ctx.openStoryDiscovery(piece, outcome.newlyDiscoveredStories, proceedAfterStories);
    } else {
      proceedAfterStories();
    }
  }

  private flashCellNudge(r: number, c: number, showRejectX: boolean): void {
    const cell = this.cellEls[r]?.[c];
    if (!cell) return;
    const cls = showRejectX ? 'soft-reject-x' : 'soft-reject-cross';
    cell.classList.remove('soft-nudge', 'soft-reject-x', 'soft-reject-cross');
    void cell.offsetWidth;
    cell.classList.add(cls);
  }

  private syncCellsAndClues(autoCrossed: Array<{ r: number; c: number }>): void {
    if (!this.root || !this.tile || this.cellEls.length === 0) return;
    const autoSet = new Set(autoCrossed.map((p) => `${p.r},${p.c}`));
    const status = evaluateLineStatus(this.grid, this.targetBits, this.tile);

    const n = this.gridSize;
    for (let r = 0; r < n; r++) {
      const rowComplete = Boolean(status.rowsComplete[r]);
      const rowClues = this.tile.rowClues[r] ?? [0];
      const rowEl = this.rowClueEls[r];
      rowEl?.classList.toggle('clue-done', rowComplete);
      const segs = evaluateClueSegments(this.grid[r]!, this.targetBits[r]!, rowClues, rowComplete);
      const spans = this.rowClueNumEls[r] ?? [];
      for (let idx = 0; idx < spans.length; idx++) {
        spans[idx]!.classList.toggle('clue-num-done', Boolean(segs[idx]));
      }
    }
    for (let c = 0; c < n; c++) {
      const colComplete = Boolean(status.colsComplete[c]);
      const colClues = this.tile.colClues[c] ?? [0];
      const colCells = Array.from({ length: n }, (_, rr) => this.grid[rr]![c]!);
      const colTarget = Array.from({ length: n }, (_, rr) => this.targetBits[rr]?.[c] ?? false);
      const colEl = this.colClueEls[c];
      colEl?.classList.toggle('clue-done', colComplete);
      const segs = evaluateClueSegments(colCells, colTarget, colClues, colComplete);
      const spans = this.colClueNumEls[c] ?? [];
      for (let idx = 0; idx < spans.length; idx++) {
        spans[idx]!.classList.toggle('clue-num-done', Boolean(segs[idx]));
      }
    }

    for (let r = 0; r < n; r++) {
      const rowEls = this.cellEls[r]!;
      const rowGrid = this.grid[r]!;
      for (let c = 0; c < n; c++) {
        const cell = rowEls[c]!;
        const val = rowGrid[c]!;
        const key = `${r},${c}`;
        cell.classList.toggle('filled', val === 1);
        cell.classList.toggle('crossed', val === 2);
        cell.textContent = '';
        if (val !== 0) cell.classList.remove('soft-reject-x', 'soft-reject-cross');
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

    const n = this.gridSize;
    for (let i = 0; i < n; i++) {
      this.rowClueEls[i]?.classList.toggle('clue-active', i === activeR);
      this.colClueEls[i]?.classList.toggle('clue-active', i === activeC);
    }
    for (let r = 0; r < n; r++) {
      const rowEls = this.cellEls[r]!;
      for (let c = 0; c < n; c++) {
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
        const maxLeft = this.rowGutterPx + this.cellSizePx * n - 18;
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

    const clearBtn = this.root.querySelector<HTMLButtonElement>('#btn-solve-clear');
    const clearLabel = this.root.querySelector<HTMLElement>('#solve-clear-label');
    if (clearBtn && clearLabel) {
      const lang = resolveLanguage(this.ctx.store.getState().settings.language);
      const canClear = this.hasBoardEdits();
      if (!canClear && this.clearArmed) {
        this.clearArmed = false;
      }
      clearBtn.disabled = !canClear;
      clearBtn.classList.toggle('armed', this.clearArmed && canClear);
      clearLabel.textContent =
        this.clearArmed && canClear ? t(lang, 'btnClearConfirm') : t(lang, 'btnClear');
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
      this.piece.kind === 'secret' || (this.piece.kind === 'memory' && !this.isReplay)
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
      if (this.piece!.kind === 'secret') {
        this.ctx.navigate({ screen: 'home', focusSlotX: this.piece!.slotPosition });
      } else if (this.piece!.kind === 'memory' && !this.isReplay) {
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
    this.lastSettingsKey = `${lang}:${settings.autoCross}`;
    const entry =
      this.ctx.manifest.pieces.find((p) => p.id === piece.id) ??
      this.ctx.manifest.secrets?.find((s) => s.id === piece.id);
    const meta = entry
      ? getDisplayMetadata(this.ctx.manifest, entry, save, lang, piece.storyDetails.length)
      : {
          title: piece.title[lang],
          subtitle: piece.subtitle[lang],
          showRealArtwork: false,
          showHemTicket: false,
        };

    const tileSub =
      piece.kind === 'secret'
        ? `${t(lang, 'secretTileLabel')}${this.isReplay ? ` · ${t(lang, 'replayBadge')}` : ''}`
        : piece.kind === 'memory'
          ? `${t(lang, 'memoryTileLabel')}${this.isReplay ? ` · ${t(lang, 'replayBadge')}` : ''}`
          : `${t(lang, 'tileCoord', { col: tile.tx + 1, row: tile.ty + 1 })}${this.isReplay ? ` · ${t(lang, 'replayBadge')}` : ''}`;

    const n = this.gridSize;
    const status = evaluateLineStatus(this.grid, this.targetBits, tile);
    const boardPx = this.cellSizePx * n;
    const rec = save.pieces[piece.id];
    const solvedSet = new Set(
      rec?.completed ? piece.tiles.map((ti) => ti.index) : (rec?.solvedTiles ?? []),
    );

    // Auto-scaled live textile locator in top-left corner for multi-tile pieces;
    // omit on 1x1 memories so casual players don't mistake a static red dot for a paint swatch.
    let cornerHtml = '';
    if (piece.tiles.length > 1) {
      const maxDim = Math.max(piece.dimensions.tileCols, piece.dimensions.tileRows);
      const miniGap = maxDim >= 6 ? 1 : 2;
      const maxMiniBox = Math.min(this.rowGutterPx, this.colHeaderPx) - 8;
      const miniCell = Math.max(
        4,
        Math.min(6, Math.floor((maxMiniBox - 10 - (maxDim - 1) * miniGap) / maxDim)),
      );
      cornerHtml = `<div class="corner-minimap" style="grid-template-columns: repeat(${piece.dimensions.tileCols}, ${miniCell}px); gap: ${miniGap}px;" aria-hidden="true">
        ${piece.tiles
          .map((ti) => {
            const cls = ['minimap-cell'];
            if (ti.index === tile.index) cls.push('current');
            else if (solvedSet.has(ti.index)) cls.push('solved');
            return `<span class="${cls.join(' ')}" style="width:${miniCell}px;height:${miniCell}px;"></span>`;
          })
          .join('')}
      </div>`;
    }

    const colCluesHtml = tile.colClues
      .map((clues, c) => {
        const colComplete = Boolean(status.colsComplete[c]);
        const colCells = Array.from({ length: n }, (_, rr) => this.grid[rr]![c]!);
        const colTarget = Array.from({ length: n }, (_, rr) => this.targetBits[rr]?.[c] ?? false);
        const segs = evaluateClueSegments(colCells, colTarget, clues, colComplete);
        return `
        <div class="clue-col ${colComplete ? 'clue-done' : ''} ${n >= 15 ? 'ultra-dense' : clues.length >= 5 || n >= 12 ? 'dense' : ''}" data-clue-col="${c}">
          ${clues.map((num, idx) => `<span class="clue-num ${segs[idx] ? 'clue-num-done' : ''}">${num}</span>`).join('')}
        </div>
      `;
      })
      .join('');

    const rowCluesHtml = tile.rowClues
      .map((clues, r) => {
        const rowComplete = Boolean(status.rowsComplete[r]);
        const segs = evaluateClueSegments(this.grid[r]!, this.targetBits[r]!, clues, rowComplete);
        return `
        <div class="clue-row ${rowComplete ? 'clue-done' : ''} ${n >= 15 ? 'ultra-dense' : clues.length >= 5 || n >= 12 ? 'dense' : ''}" data-clue-row="${r}" style="height:${this.cellSizePx}px;">
          ${clues.map((num, idx) => `<span class="clue-num ${segs[idx] ? 'clue-num-done' : ''}">${num}</span>`).join('')}
        </div>
      `;
      })
      .join('');

    const isSepIndex = (idx: number): boolean =>
      n === 12 ? idx === 3 || idx === 7 : (idx + 1) % 5 === 0 && idx < n - 1;

    let cellsHtml = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const val = this.grid[r]![c]!;
        const cls = ['nono-cell'];
        if ((r + c) % 2 === 1) cls.push('zebra-alt');
        if (val === 1) cls.push('filled');
        if (val === 2) cls.push('crossed');
        if (c === n - 1) cls.push('last-col');
        if (r === n - 1) cls.push('last-row');
        if (isSepIndex(c)) cls.push('sep-right');
        if (isSepIndex(r)) cls.push('sep-bottom');
        const key = `${r},${c}`;
        if (this.hintKey === key) cls.push('hint-pulse');
        const aria = escapeHtml(t(lang, 'cellAriaLabel', { row: r + 1, col: c + 1 }));
        cellsHtml += `<div class="${cls.join(' ')}" role="button" aria-label="${aria}" data-r="${r}" data-c="${c}"></div>`;
      }
    }

    const isFinishedView = this.phase === 'rinsing' || this.phase === 'done';
    const remainingLives = Math.max(0, MAX_TILE_MISTAKES - this.mistakes);
    const showLives = !isFinishedView;
    const canClear = this.hasBoardEdits();
    const showFirstRunTip =
      !isFinishedView &&
      !this.firstRunTipDismissed &&
      !this.isReplay &&
      piece.kind !== 'secret' &&
      entry?.orderIndex === 1 &&
      !rec?.completed &&
      !canClear;

    this.root.innerHTML = `
      <img class="workbench-bg-img" src="./art/backgrounds/workbench-bg.webp" alt="" aria-hidden="true" />
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn bordered" id="btn-solve-back" aria-label="${escapeHtml(piece.kind === 'secret' || (piece.kind === 'memory' && !this.isReplay) ? t(lang, 'btnBackToRooftop') : t(lang, 'btnBackToTextile'))}">${backArrowSvg()}</button>
        </div>
        <div class="topbar-center">
          <h1 class="screen-title">${escapeHtml(meta.title)}</h1>
          <p class="screen-sub">${escapeHtml(tileSub)}</p>
        </div>
        <div class="topbar-right">
          <button class="icon-btn bordered ${isFinishedView ? 'hidden-soft' : ''} ${this.freeHintsUsed >= MAX_FREE_TILE_HINTS ? (this.ctx.ads.isAvailable() ? 'hint-needs-ad' : 'hint-exhausted') : ''}" id="btn-solve-hint" aria-label="${escapeHtml(t(lang, 'btnHint'))}">
            <img class="ui-icon" src="./art/icons/icon-hint.png" alt="" aria-hidden="true" />
            <span>${escapeHtml(t(lang, 'btnHint'))}</span>
            ${this.buildHintBadgeHtml()}
          </button>
          <button class="icon-btn bordered" id="btn-solve-settings" aria-label="${escapeHtml(t(lang, 'settingsTitle'))}">
            <img class="ui-icon" src="./art/icons/icon-settings.png" alt="" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="solve-body">
        <div class="solve-hud">
          ${
            showLives
              ? `<div class="lives-pill ${remainingLives === 1 ? 'danger' : ''}" id="solve-lives-pill" role="status" aria-label="${escapeHtml(t(lang, 'livesAriaLabel', { remaining: remainingLives, max: MAX_TILE_MISTAKES }))}">${this.buildLivesInnerHtml()}</div>`
              : ''
          }
          <div class="solve-status-toast" id="solve-toast">${escapeHtml(this.toastMessage)}</div>
          ${
            showFirstRunTip
              ? `<div class="first-run-tip" id="solve-first-tip">
                  <span>${escapeHtml(t(lang, 'firstRunTip'))}</span>
                  <button type="button" class="first-run-tip-link" id="btn-first-tip-howto">${escapeHtml(t(lang, 'btnHowToPlay'))}</button>
                </div>`
              : ''
          }
        </div>
        <div class="board-shell ${n >= 15 ? 'grid-15' : ''} ${isFinishedView ? 'board-rinsed' : ''}" id="board-shell">
          <div class="stroke-pill" id="stroke-pill" style="display:none;"></div>
          <div class="nono-layout" style="grid-template-columns: ${this.rowGutterPx}px ${boardPx}px; grid-template-rows: ${this.colHeaderPx}px ${boardPx}px;">
            <div class="clue-corner">${cornerHtml}</div>
            <div style="display:grid; grid-template-columns: repeat(${n}, ${this.cellSizePx}px); height:${this.colHeaderPx}px;">
              ${colCluesHtml}
            </div>
            <div style="display:flex; flex-direction:column;">
              ${rowCluesHtml}
            </div>
            <div class="grid-cells-wrap" id="nono-grid-cells" style="width:${boardPx}px; height:${boardPx}px; grid-template-columns: repeat(${n}, 1fr); grid-template-rows: repeat(${n}, 1fr);">
              ${cellsHtml}
            </div>
          </div>
        </div>
      </div>

      <footer class="solve-toolbar" id="solve-toolbar">
        <div class="solve-toolbar-row">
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
          <button class="tool-action-btn ${this.clearArmed && canClear ? 'armed' : ''}" id="btn-solve-clear" ${canClear ? '' : 'disabled'}>
            <img class="ui-icon" src="./art/icons/icon-clear.png" alt="" aria-hidden="true" />
            <span id="solve-clear-label">${escapeHtml(this.clearArmed && canClear ? t(lang, 'btnClearConfirm') : t(lang, 'btnClear'))}</span>
          </button>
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
    this.cellEls = Array.from({ length: n }, () => Array<HTMLElement>(n));
    this.root.querySelectorAll<HTMLElement>('.nono-cell').forEach((cell) => {
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      if (r >= 0 && r < n && c >= 0 && c < n) {
        this.cellEls[r]![c] = cell;
      }
    });
    this.rowClueEls = [];
    this.rowClueNumEls = [];
    this.colClueEls = [];
    this.colClueNumEls = [];
    for (let i = 0; i < n; i++) {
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

    this.root.querySelector('#btn-solve-clear')?.addEventListener('click', () => this.handleClear());

    this.root.querySelector('#btn-first-tip-howto')?.addEventListener('click', () => {
      this.ctx.haptics.tapLight();
      this.dismissFirstRunTip();
      this.ctx.openHowToPlay();
    });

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
