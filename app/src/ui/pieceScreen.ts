import { extractDraftTileIndices } from '../engine/drafts';
import { formatGridDims } from '../engine/nonogram';
import { findManifestEntry, isPiecePerfect, pickNextUnsolvedTile } from '../engine/progression';
import { resolveLanguage, t } from '../i18n/strings';
import {
  computeTileQuadrantRect,
  createMonochromeSpriteCanvas,
} from '../render/monochromeSprite';
import { renderTextileCanvas } from '../render/textileCanvas';
import type { Language, PieceData } from '../types/portfolio';
import { backArrowSvg, escapeHtml } from './html';
import { computeTimelapseStepMs } from './navigation';
import { getDisplayMetadata } from './pieceDisplay';
import type { AppContext, ScreenView } from './router';

export class PieceScreen implements ScreenView {
  private readonly ctx: AppContext;
  private readonly pieceId: string;
  private root: HTMLElement | null = null;
  private piece: PieceData | null = null;
  private unsubscribe: (() => void) | null = null;
  private mounted = false;
  private shellRendered = false;
  private lastLang: Language | null = null;

  private zoomed = false;
  private completedArtImg: HTMLImageElement | null = null;
  private completedArtMono: HTMLCanvasElement | null = null;
  private completedArtSrc = '';
  private activeStoryIdx: number | null = null;
  private selectedSolvedTile: number | null = null;
  private timelapseTimer: ReturnType<typeof setInterval> | null = null;
  private timelapseCount: number | null = null;

  constructor(ctx: AppContext, pieceId: string) {
    this.ctx = ctx;
    this.pieceId = pieceId;
  }

  mount(container: HTMLElement): void {
    this.mounted = true;
    const screen = document.createElement('section');
    screen.className = 'screen';
    screen.innerHTML = `<div class="loading-state">...</div>`;
    container.appendChild(screen);
    this.root = screen;

    this.unsubscribe = this.ctx.store.subscribe(() => {
      if (!this.mounted || !this.piece) return;
      this.syncView();
    });

    void this.loadAndRender();
  }

  unmount(): void {
    this.mounted = false;
    this.shellRendered = false;
    this.stopTimelapse();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.completedArtImg = null;
    this.completedArtMono = null;
    this.completedArtSrc = '';
    this.root = null;
  }

  private ensureCompletedArtLoaded(relPath: string): HTMLImageElement | null {
    if (this.completedArtSrc === relPath && this.completedArtImg) {
      return this.completedArtImg.naturalWidth > 0 ? this.completedArtImg : null;
    }
    this.completedArtSrc = relPath;
    this.completedArtMono = null;
    if (typeof Image === 'undefined') return null;
    const img = new Image();
    img.decoding = 'async';
    this.completedArtImg = img;
    img.onload = () => {
      if (!this.mounted || this.completedArtSrc !== relPath) return;
      this.completedArtMono = null;
      this.renderCanvasOnly();
    };
    img.src = `./${relPath}`;
    return img.naturalWidth > 0 ? img : null;
  }

  private getCompletedArtMono(img: HTMLImageElement): HTMLCanvasElement {
    if (this.completedArtMono) {
      return this.completedArtMono;
    }
    const maxDim = 512;
    const natW = Math.max(1, img.naturalWidth || maxDim);
    const natH = Math.max(1, img.naturalHeight || maxDim);
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    this.completedArtMono = createMonochromeSpriteCanvas(
      img,
      Math.max(1, Math.round(natW * scale)),
      Math.max(1, Math.round(natH * scale)),
    );
    return this.completedArtMono;
  }

  private stopTimelapse(): void {
    if (this.timelapseTimer !== null) {
      clearInterval(this.timelapseTimer);
      this.timelapseTimer = null;
    }
    this.timelapseCount = null;
  }

  private async loadAndRender(): Promise<void> {
    try {
      const piece = await this.ctx.loader.loadPiece(this.pieceId);
      if (!this.mounted) return;
      this.piece = piece;
      const rec = this.ctx.store.ensurePieceReconciled(piece);
      if (piece.kind === 'memory' && rec.completed && piece.storyDetails.length > 0) {
        this.activeStoryIdx = 0;
      }
      this.renderShell();
      this.syncView();
    } catch {
      if (!this.mounted || !this.root) return;
      const lang = resolveLanguage(this.ctx.store.getState().settings.language);
      this.root.innerHTML = `<div class="loading-state">${escapeHtml(t(lang, 'loadingError'))}</div>`;
    }
  }

  private startTimelapse(): void {
    if (!this.piece) return;
    this.stopTimelapse();
    this.activeStoryIdx = null;
    this.selectedSolvedTile = null;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      this.syncView();
      return;
    }

    this.timelapseCount = 0;
    const total = this.piece.tiles.length;
    this.timelapseTimer = setInterval(() => {
      if (!this.mounted || !this.piece || this.timelapseCount === null) {
        this.stopTimelapse();
        return;
      }
      this.timelapseCount += 1;
      if (this.timelapseCount >= total) {
        this.stopTimelapse();
        this.syncView();
        return;
      }
      this.renderCanvasOnly();
    }, computeTimelapseStepMs(total));

    this.syncView();
  }

  private getSolvedSet(piece: PieceData): Set<number> {
    const rec = this.ctx.store.getState().pieces[piece.id];
    if (rec?.completed) {
      return new Set(piece.tiles.map((ti) => ti.index));
    }
    return new Set(rec?.solvedTiles ?? []);
  }

  private renderShell(): void {
    if (!this.root || !this.piece) return;
    const piece = this.piece;
    const lang = resolveLanguage(this.ctx.store.getState().settings.language);
    const isMemory = piece.kind === 'memory';
    this.lastLang = lang;
    this.shellRendered = true;

    this.root.innerHTML = `
      <img class="workbench-bg-img" src="./art/backgrounds/workbench-bg.webp" alt="" aria-hidden="true" />
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn bordered" id="btn-piece-back" aria-label="${escapeHtml(t(lang, 'btnBackToRooftop'))}">${backArrowSvg()}</button>
        </div>
        <div class="topbar-center">
          <h1 class="screen-title" id="piece-title"></h1>
          <p class="screen-sub" id="piece-sub"></p>
        </div>
        <div class="topbar-right">
          ${
            !isMemory
              ? `<button class="icon-btn bordered" id="btn-piece-zoom"></button>`
              : `<button class="icon-btn bordered" id="btn-piece-settings" aria-label="${escapeHtml(t(lang, 'settingsTitle'))}"><img class="ui-icon" src="./art/icons/icon-settings.png" alt="" aria-hidden="true" /></button>`
          }
        </div>
      </header>

      <div class="piece-body">
        <div class="textile-well">
          <div class="textile-stage">
            <canvas id="piece-canvas" class="pixel-canvas"></canvas>
            ${
              !isMemory
                ? `<div class="tile-hit-grid" id="piece-tile-grid" style="grid-template-columns: repeat(${piece.dimensions.tileCols}, 1fr); grid-template-rows: repeat(${piece.dimensions.tileRows}, 1fr);">
                    ${piece.tiles
                      .map(
                        (ti) =>
                          `<button class="tile-hit-btn" data-tidx="${ti.index}" aria-label="${escapeHtml(t(lang, 'tileCoord', { col: ti.tx + 1, row: ti.ty + 1 }))}"></button>`,
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>
        </div>
        <div id="piece-popover-slot"></div>
        <div id="piece-story-slot"></div>
        <div id="piece-hem-slot"></div>
      </div>

      <footer class="piece-footer" id="piece-footer"></footer>
    `;

    this.root.querySelector('#btn-piece-back')?.addEventListener('click', () => {
      this.ctx.haptics.tapLight();
      if (piece.kind === 'secret') {
        this.ctx.navigate({ screen: 'home', focusSlotX: piece.slotPosition });
      } else {
        this.ctx.navigate({ screen: 'home', focusPieceId: piece.id });
      }
    });

    this.root.querySelector('#btn-piece-zoom')?.addEventListener('click', () => {
      this.ctx.haptics.tapLight();
      this.zoomed = !this.zoomed;
      this.syncView();
    });

    this.root.querySelector('#btn-piece-settings')?.addEventListener('click', () => {
      this.ctx.haptics.tapLight();
      this.ctx.modals.openSettings();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-tidx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.ctx.audio.unlock();
        this.ctx.haptics.tapLight();
        this.stopTimelapse();
        const tidx = Number(btn.dataset.tidx);
        const solvedSet = this.getSolvedSet(piece);
        if (solvedSet.has(tidx)) {
          this.selectedSolvedTile = this.selectedSolvedTile === tidx ? null : tidx;
          this.activeStoryIdx = null;
          this.syncView();
        } else {
          this.ctx.navigate({ screen: 'solve', pieceId: piece.id, tileIndex: tidx, isReplay: false });
        }
      });
    });
  }

  private renderCanvasOnly(): void {
    if (!this.root || !this.piece) return;
    const canvas = this.root.querySelector<HTMLCanvasElement>('#piece-canvas');
    if (!canvas) return;

    const save = this.ctx.store.getState();
    const rec = save.pieces[this.piece.id];
    const isMemory = this.piece.kind === 'memory';
    const isCompleted = Boolean(rec?.completed);

    const solvedSet =
      this.timelapseCount !== null
        ? new Set(Array.from({ length: this.timelapseCount }, (_, i) => i))
        : this.getSolvedSet(this.piece);
    const draftSet = new Set(extractDraftTileIndices(rec?.drafts, this.piece.tiles.length));
    const highlightedSet = new Set<number>();
    if (this.activeStoryIdx !== null) {
      const sd = this.piece.storyDetails[this.activeStoryIdx];
      sd?.tiles.forEach((idx) => highlightedSet.add(idx));
    } else if (this.selectedSolvedTile !== null) {
      highlightedSet.add(this.selectedSolvedTile);
    }

    const recommendedTile =
      !isMemory &&
      !isCompleted &&
      this.timelapseCount === null &&
      this.activeStoryIdx === null &&
      this.selectedSolvedTile === null
        ? pickNextUnsolvedTile(this.piece, rec)
        : null;

    const wellEl = this.root.querySelector<HTMLElement>('.textile-well');
    const wellInnerW = wellEl ? Math.max(240, wellEl.clientWidth - 28) : 340;
    const maxMemoryDim = Math.max(1, this.piece.dimensions.width, this.piece.dimensions.height);
    const maxMultiScale = this.piece.dimensions.width <= 45 ? 10 : 7;
    const fitScale = isMemory
      ? Math.max(12, Math.min(20, Math.floor(220 / maxMemoryDim)))
      : Math.max(
          3,
          Math.min(maxMultiScale, Math.floor(wellInnerW / Math.max(1, this.piece.dimensions.width))),
        );
    const baseScale = isMemory ? fitScale : this.zoomed ? Math.round(fitScale * 1.65) : fitScale;
    const dispW = this.piece.dimensions.width * baseScale;
    const dispH = this.piece.dimensions.height * baseScale;

    const isBwToColor = this.piece.revealStyle === 'bw_to_color';
    const showBwToColorProgressive =
      isBwToColor &&
      !this.ctx.session.preferPixelArt &&
      (!isCompleted || this.timelapseCount !== null);
    const useCompletedArt = Boolean(
      this.piece.completedArt &&
        ((isCompleted && this.timelapseCount === null && !this.ctx.session.preferPixelArt) ||
          showBwToColorProgressive),
    );
    const artImg =
      useCompletedArt && this.piece.completedArt
        ? this.ensureCompletedArtLoaded(this.piece.completedArt)
        : null;

    if (useCompletedArt && artImg) {
      canvas.classList.add('smooth-art');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(dispW * dpr));
      const targetH = Math.max(1, Math.round(dispH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const { tileCols, tileRows } = this.piece.dimensions;
        const cellW = targetW / Math.max(1, tileCols);
        const cellH = targetH / Math.max(1, tileRows);

        if (showBwToColorProgressive) {
          // Vintage black-and-white TV base with solved quadrants blooming seamlessly into full 90s color
          const monoCanvas = this.getCompletedArtMono(artImg);
          ctx.drawImage(monoCanvas, 0, 0, targetW, targetH);

          for (const tile of this.piece.tiles) {
            if (!solvedSet.has(tile.index)) continue;
            const q = computeTileQuadrantRect(tile.index, tileCols, tileRows, 0, 0, targetW, targetH);
            if (!q) continue;
            ctx.save();
            ctx.beginPath();
            ctx.rect(q.x, q.y, q.w, q.h);
            ctx.clip();
            ctx.drawImage(artImg, 0, 0, targetW, targetH);
            ctx.restore();
          }

          // Subtle stitched quadrant seams around unsolved tiles
          ctx.strokeStyle = 'rgba(116, 92, 68, 0.28)';
          ctx.lineWidth = Math.max(1, Math.round(dpr));
          for (let ty = 0; ty < tileRows; ty++) {
            for (let tx = 0; tx < tileCols; tx++) {
              const idx = ty * tileCols + tx;
              const thisSolved = solvedSet.has(idx);
              if (tx + 1 < tileCols && (!thisSolved || !solvedSet.has(ty * tileCols + tx + 1))) {
                const sx = Math.round((tx + 1) * cellW) - 0.5;
                ctx.beginPath();
                ctx.moveTo(sx, ty * cellH);
                ctx.lineTo(sx, (ty + 1) * cellH);
                ctx.stroke();
              }
              if (ty + 1 < tileRows && (!thisSolved || !solvedSet.has((ty + 1) * tileCols + tx))) {
                const sy = Math.round((ty + 1) * cellH) - 0.5;
                ctx.beginPath();
                ctx.moveTo(tx * cellW, sy);
                ctx.lineTo((tx + 1) * cellW, sy);
                ctx.stroke();
              }
            }
          }

          // Draft markers on unsolved quadrants (suppressed during rinse timelapse)
          if (this.timelapseCount === null) {
            for (const tile of this.piece.tiles) {
              if (solvedSet.has(tile.index) || !draftSet.has(tile.index)) continue;
              const px = tile.tx * cellW;
              const py = tile.ty * cellH;
              const dot = Math.max(6, Math.round(7 * dpr));
              const pad = Math.max(5, Math.round(6 * dpr));
              ctx.fillStyle = '#283d4f';
              ctx.fillRect(px + cellW - dot - pad, py + pad, dot, dot);
            }
          }

          // Gentle corner frame on recommended next unsolved quadrant
          if (recommendedTile !== null && !solvedSet.has(recommendedTile)) {
            const recTile = this.piece.tiles[recommendedTile];
            if (recTile) {
              const px = recTile.tx * cellW;
              const py = recTile.ty * cellH;
              const leg = Math.max(10, Math.round(Math.min(cellW, cellH) * 0.22));
              const pad = Math.max(3, Math.round(3 * dpr));
              ctx.fillStyle = 'rgba(212, 158, 70, 0.12)';
              ctx.fillRect(px + pad, py + pad, cellW - pad * 2, cellH - pad * 2);
              ctx.strokeStyle = 'rgba(168, 60, 44, 0.72)';
              ctx.lineWidth = Math.max(2, Math.round(2 * dpr));
              ctx.beginPath();
              ctx.moveTo(px + pad, py + pad + leg);
              ctx.lineTo(px + pad, py + pad);
              ctx.lineTo(px + pad + leg, py + pad);
              ctx.moveTo(px + cellW - pad - leg, py + pad);
              ctx.lineTo(px + cellW - pad, py + pad);
              ctx.lineTo(px + cellW - pad, py + pad + leg);
              ctx.moveTo(px + pad, py + cellH - pad - leg);
              ctx.lineTo(px + pad, py + cellH - pad);
              ctx.lineTo(px + pad + leg, py + cellH - pad);
              ctx.moveTo(px + cellW - pad - leg, py + cellH - pad);
              ctx.lineTo(px + cellW - pad, py + cellH - pad);
              ctx.lineTo(px + cellW - pad, py + cellH - pad - leg);
              ctx.stroke();
            }
          }
        } else {
          ctx.drawImage(artImg, 0, 0, targetW, targetH);
        }

        if (highlightedSet.size > 0) {
          for (const tile of this.piece.tiles) {
            if (!highlightedSet.has(tile.index)) continue;
            const px = tile.tx * cellW;
            const py = tile.ty * cellH;
            ctx.strokeStyle = '#d49e46';
            ctx.lineWidth = Math.max(2, Math.round(2.5 * dpr));
            ctx.strokeRect(px + 2, py + 2, cellW - 4, cellH - 4);
            ctx.strokeStyle = '#f4ede0';
            ctx.lineWidth = Math.max(1, Math.round(dpr));
            ctx.strokeRect(px + 5, py + 5, cellW - 10, cellH - 10);
          }
        }
      }
    } else {
      canvas.classList.remove('smooth-art');
      renderTextileCanvas(canvas, this.piece, this.ctx.palette, {
        scale: baseScale,
        solvedTiles: solvedSet,
        draftTiles: this.timelapseCount !== null ? undefined : draftSet,
        highlightedTiles: highlightedSet,
        recommendedTile,
        forceFullColor: false,
        seamlessIfComplete: true,
        transparentCutout: this.piece.kind === 'secret',
      });
    }
    canvas.style.width = `${dispW}px`;
    canvas.style.height = `${dispH}px`;
  }

  private syncView(): void {
    if (!this.root || !this.piece) return;
    const piece = this.piece;
    const save = this.ctx.store.getState();
    const lang = resolveLanguage(save.settings.language);

    // Re-render static aria labels only when active language changes
    if (!this.shellRendered || this.lastLang !== lang) {
      this.renderShell();
    }

    const rec = save.pieces[piece.id];
    const entry = findManifestEntry(this.ctx.manifest, piece.id);
    const meta = entry
      ? getDisplayMetadata(this.ctx.manifest, entry, save, lang, piece.storyDetails.length)
      : {
          title: piece.title[lang],
          subtitle: piece.subtitle[lang],
          showRealArtwork: true,
          showHemTicket: Boolean(rec?.completed),
        };

    const isMemory = piece.kind === 'memory';
    const isCompleted = Boolean(rec?.completed);
    const solvedSet = this.getSolvedSet(piece);
    const discoveredSet = new Set(
      isCompleted
        ? piece.storyDetails.map((_, idx) => idx)
        : (rec?.discoveredStories ?? []),
    );
    const nextTile = pickNextUnsolvedTile(piece, rec);

    // 1. Update header labels & zoom button in place
    const titleEl = this.root.querySelector('#piece-title');
    if (titleEl) titleEl.textContent = meta.title;
    const subEl = this.root.querySelector('#piece-sub');
    if (subEl) {
      const baseSub = t(lang, 'tilesCount', {
        solved: solvedSet.size,
        total: piece.tiles.length,
      });
      const pieceIsPerfect = isPiecePerfect({ tileCount: piece.tiles.length }, rec);
      subEl.innerHTML = pieceIsPerfect
        ? `${escapeHtml(baseSub)} · <span class="piece-perfect-inline">✦ ${escapeHtml(t(lang, 'perfectBadge'))}</span>`
        : escapeHtml(baseSub);
    }

    const zoomBtn = this.root.querySelector<HTMLButtonElement>('#btn-piece-zoom');
    if (zoomBtn) {
      zoomBtn.textContent = this.zoomed ? '1×' : t(lang, 'zoomInBadge');
      zoomBtn.setAttribute('aria-label', this.zoomed ? t(lang, 'btnZoomOut') : t(lang, 'btnZoomIn'));
    }

    const well = this.root.querySelector<HTMLElement>('.textile-well');
    well?.classList.toggle('zoomed', this.zoomed && !isMemory);

    // 2. Update canvas & recommended tile highlight without resetting .textile-well scroll
    this.renderCanvasOnly();
    const recIdx =
      !isMemory &&
      !isCompleted &&
      this.activeStoryIdx === null &&
      this.selectedSolvedTile === null
        ? nextTile
        : null;
    this.root.querySelectorAll<HTMLButtonElement>('[data-tidx]').forEach((btn) => {
      btn.classList.toggle('recommended', recIdx !== null && Number(btn.dataset.tidx) === recIdx);
    });

    // 3. Update tile popover slot
    const popoverSlot = this.root.querySelector('#piece-popover-slot');
    if (popoverSlot) {
      if (this.selectedSolvedTile !== null && !isMemory) {
        const tile = piece.tiles[this.selectedSolvedTile];
        if (tile) {
          const linkedStory = piece.storyDetails.find(
            (sd, idx) => discoveredSet.has(idx) && sd.tiles.includes(tile.index),
          );
          const isTilePerfect = Boolean(rec?.perfectTiles?.includes(tile.index));
          popoverSlot.innerHTML = `
            <div class="tile-popover">
              <div class="tile-popover-text">
                <p class="tile-popover-title">${escapeHtml(t(lang, 'tileCoord', { col: tile.tx + 1, row: tile.ty + 1 }))}${isTilePerfect ? ` <span class="piece-perfect-inline">✦</span>` : ''}</p>
                <p class="tile-popover-desc">${escapeHtml(linkedStory ? linkedStory.label[lang] : isTilePerfect ? t(lang, 'perfectTileNote') : t(lang, 'tilePopoverNoStory'))}</p>
              </div>
              <button class="secondary-btn" id="btn-popover-replay">${escapeHtml(t(lang, 'btnReplayTile'))}</button>
            </div>
          `;
          popoverSlot.querySelector('#btn-popover-replay')?.addEventListener('click', () => {
            if (this.selectedSolvedTile === null) return;
            this.ctx.haptics.tapLight();
            this.ctx.navigate({
              screen: 'solve',
              pieceId: piece.id,
              tileIndex: this.selectedSolvedTile,
              isReplay: true,
            });
          });
        } else {
          popoverSlot.innerHTML = '';
        }
      } else {
        popoverSlot.innerHTML = '';
      }
    }

    // 4. Update discovered story pills slot (compact single-row bar)
    const storySlot = this.root.querySelector('#piece-story-slot');
    if (storySlot) {
      if (piece.storyDetails.length > 0) {
        const discoveredList = piece.storyDetails
          .map((sd, idx) => ({ sd, idx }))
          .filter(({ idx }) => discoveredSet.has(idx));
        const activeStory =
          this.activeStoryIdx !== null && discoveredSet.has(this.activeStoryIdx)
            ? piece.storyDetails[this.activeStoryIdx]
            : null;
        storySlot.innerHTML = `
          <div class="story-bar">
            <div class="story-bar-row">
              <span class="story-bar-head">
                ${escapeHtml(
                  t(lang, 'discoveredStoriesCount', {
                    found: discoveredList.length,
                    total: piece.storyDetails.length,
                  }),
                )}
              </span>
              ${
                discoveredList.length > 0
                  ? `<div class="story-pills">
                      ${discoveredList
                        .map(
                          ({ sd, idx }) => `
                          <button class="story-pill ${this.activeStoryIdx === idx ? 'active' : ''}" data-story-idx="${idx}">
                            ✦ ${escapeHtml(sd.label[lang])}
                          </button>
                        `,
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>
            ${
              activeStory
                ? `<div class="story-desc-box">${escapeHtml(activeStory.description[lang])}</div>`
                : ''
            }
          </div>
        `;
        storySlot.querySelectorAll<HTMLButtonElement>('[data-story-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.ctx.haptics.tapLight();
            const idx = Number(btn.dataset.storyIdx);
            this.selectedSolvedTile = null;
            this.activeStoryIdx = this.activeStoryIdx === idx ? null : idx;
            this.syncView();
          });
        });
      } else {
        storySlot.innerHTML = '';
      }
    }

    // 5. Update stitched hem ticket slot (only occupies space once unlocked/completed!)
    const hemSlot = this.root.querySelector('#piece-hem-slot');
    if (hemSlot) {
      hemSlot.innerHTML = meta.showHemTicket
        ? `
          <div class="hem-ticket-card">
            <p class="hem-ticket-label">${escapeHtml(t(lang, 'hemTicketLabel'))}</p>
            <p class="hem-ticket-quote">“${escapeHtml(piece.hemTicket[lang])}”</p>
          </div>
        `
        : '';
    }

    // 6. Update footer action slot
    const footer = this.root.querySelector('#piece-footer');
    if (footer) {
      const memDims = formatGridDims(piece.dimensions.width, piece.dimensions.height);
      const artToggleBtn =
        isCompleted && piece.completedArt
          ? `<button class="secondary-btn" id="btn-art-mode">${escapeHtml(
              this.ctx.session.preferPixelArt ? t(lang, 'btnViewArt') : t(lang, 'btnViewPixel'),
            )}</button>`
          : '';
      footer.innerHTML = isMemory
        ? `
            ${artToggleBtn}
            <button class="primary-btn" style="flex:1;" id="btn-memory-replay">${escapeHtml(t(lang, 'btnReplayMemory', { dims: memDims }))}</button>
          `
        : isCompleted
          ? `
              ${artToggleBtn}
              <button class="secondary-btn" style="flex:1;" id="btn-timelapse">
                ${escapeHtml(this.timelapseTimer !== null ? t(lang, 'btnStopReplay') : t(lang, 'btnWatchRinse'))}
              </button>
            `
          : `
              <button class="primary-btn accent" id="btn-next-tile" ${nextTile === null ? 'disabled' : ''}>
                ${escapeHtml(t(lang, 'btnNextTile'))}
              </button>
            `;

      footer.querySelector('#btn-art-mode')?.addEventListener('click', () => {
        this.ctx.haptics.tapLight();
        this.stopTimelapse();
        this.ctx.session.preferPixelArt = !this.ctx.session.preferPixelArt;
        this.syncView();
      });

      footer.querySelector('#btn-next-tile')?.addEventListener('click', () => {
        if (nextTile === null) return;
        this.ctx.audio.unlock();
        this.ctx.haptics.tapLight();
        this.ctx.navigate({ screen: 'solve', pieceId: piece.id, tileIndex: nextTile, isReplay: false });
      });

      footer.querySelector('#btn-timelapse')?.addEventListener('click', () => {
        this.ctx.haptics.tapLight();
        if (this.timelapseTimer !== null) {
          this.stopTimelapse();
          this.syncView();
        } else {
          this.startTimelapse();
        }
      });

      footer.querySelector('#btn-memory-replay')?.addEventListener('click', () => {
        this.ctx.audio.unlock();
        this.ctx.haptics.tapLight();
        this.ctx.navigate({ screen: 'solve', pieceId: piece.id, tileIndex: 0, isReplay: true });
      });
    }
  }
}
