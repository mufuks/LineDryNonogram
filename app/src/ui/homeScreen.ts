import {
  computeSeasonSummary,
  computeSecretSummary,
  computeUnlockedPieceIds,
  getActivePieceId,
  getPieceAccessState,
  getSecretAccessState,
} from '../engine/progression';
import { resolveLanguage, t } from '../i18n/strings';
import { RooftopScene, type SecretHitRect } from '../render/rooftopScene';
import type { ManifestPieceEntry } from '../types/portfolio';
import { escapeHtml, leafArrowSvg } from './html';
import { getDisplayMetadata } from './pieceDisplay';
import type { AppContext, ScreenView } from './router';

let seasonBannerDismissed = false;

export class HomeScreen implements ScreenView {
  private readonly ctx: AppContext;
  private readonly initialFocusId?: string;
  private readonly initialFocusSlotX?: number;
  private root: HTMLElement | null = null;
  private scene: RooftopScene | null = null;
  private unsubscribe: (() => void) | null = null;
  private focusedPieceId = '';
  private mounted = false;
  private readonly secretHitButtons = new Map<string, HTMLButtonElement>();
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private activeHoldDir: -1 | 0 | 1 = 0;
  private activeHoldPointerId: number | null = null;
  private holdEngaged = false;
  private holdStartPieceId = '';
  private holdStartX = 0;
  private holdStartY = 0;

  constructor(ctx: AppContext, focusPieceId?: string, focusSlotX?: number) {
    this.ctx = ctx;
    this.initialFocusId = focusPieceId;
    this.initialFocusSlotX = focusSlotX;
  }

  mount(container: HTMLElement): void {
    this.mounted = true;
    const save = this.ctx.store.getState();
    this.focusedPieceId =
      this.initialFocusId ?? getActivePieceId(this.ctx.manifest, save);

    const screen = document.createElement('section');
    screen.className = 'screen';
    screen.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <h1 class="brand-wordmark" id="home-brand"></h1>
        </div>
        <div class="topbar-right">
          <span class="progress-pill" id="home-progress-pill"></span>
          <button class="icon-btn bordered" id="btn-home-settings" aria-label="Settings">
            <img class="ui-icon" src="./art/icons/icon-settings.png" alt="" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="home-stage-wrap">
        <canvas class="rooftop-canvas" id="rooftop-canvas"></canvas>
        <div class="home-secret-hits" id="home-secret-hits"></div>
        <div class="secret-counter-pill" id="home-secrets-pill" role="status"></div>
        <div id="season-banner-slot"></div>
        <div class="home-nav-bar">
          <button type="button" class="rooftop-nav-btn prev" id="btn-rooftop-prev" aria-label="Previous">
            ${leafArrowSvg('left')}
          </button>
          <div class="home-dots" id="home-dots"></div>
          <button type="button" class="rooftop-nav-btn next" id="btn-rooftop-next" aria-label="Next">
            ${leafArrowSvg('right')}
          </button>
        </div>
      </div>

      <footer class="home-card" id="home-card"></footer>
    `;
    container.appendChild(screen);
    this.root = screen;

    screen.querySelector('#btn-home-settings')?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.haptics.tapLight();
      this.ctx.openSettings();
    });

    this.bindGlideButton(screen.querySelector<HTMLButtonElement>('#btn-rooftop-prev'), -1);
    this.bindGlideButton(screen.querySelector<HTMLButtonElement>('#btn-rooftop-next'), 1);
    window.addEventListener('blur', this.cancelHoldGlide);

    this.buildSecretHitButtons(screen.querySelector<HTMLElement>('#home-secret-hits'));

    const canvas = screen.querySelector<HTMLCanvasElement>('#rooftop-canvas');
    if (canvas) {
      this.scene = new RooftopScene(canvas, this.ctx.manifest, this.ctx.palette, {
        onFocusChange: (pieceId) => {
          this.focusedPieceId = pieceId;
          this.renderChrome();
        },
        onPieceTap: (pieceId) => {
          this.ctx.audio.unlock();
          this.openFocusedPiece(pieceId);
        },
        onSecretTap: (secretId) => {
          this.ctx.audio.unlock();
          this.handleSecretTap(secretId);
        },
        onSecretLayout: (rects) => {
          this.syncSecretHitButtons(rects);
        },
      });
      this.scene.updateState(save, (id) => this.ctx.loader.getCachedPiece(id), this.focusedPieceId);
      if (this.initialFocusSlotX !== undefined) {
        this.scene.scrollToSlotX(this.initialFocusSlotX, true);
      } else {
        this.scene.scrollToPiece(this.focusedPieceId, true);
      }
      this.scene.start();
    }

    this.renderChrome();
    void this.preloadUnlockedPieces();

    this.unsubscribe = this.ctx.store.subscribe(() => {
      if (!this.mounted) return;
      this.scene?.updateState(
        this.ctx.store.getState(),
        (id) => this.ctx.loader.getCachedPiece(id),
        this.focusedPieceId,
      );
      this.renderChrome();
      void this.preloadUnlockedPieces();
    });
  }

  unmount(): void {
    this.mounted = false;
    this.cancelHoldGlide();
    window.removeEventListener('blur', this.cancelHoldGlide);
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.scene?.destroy();
    this.scene = null;
    this.secretHitButtons.clear();
    this.root = null;
  }

  private buildSecretHitButtons(host: HTMLElement | null): void {
    this.secretHitButtons.clear();
    if (!host) return;
    const secrets = [...(this.ctx.manifest.secrets ?? [])].sort(
      (a, b) => a.orderIndex - b.orderIndex,
    );
    for (const secret of secrets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rooftop-secret-hit';
      btn.dataset.secretId = secret.id;
      btn.hidden = true;
      btn.addEventListener('click', () => {
        if (this.scene?.shouldSuppressSecretClick()) return;
        this.ctx.audio.unlock();
        this.handleSecretTap(secret.id);
      });
      host.appendChild(btn);
      this.secretHitButtons.set(secret.id, btn);
    }
  }

  private syncSecretHitButtons(rects: ReadonlyMap<string, SecretHitRect>): void {
    for (const [secretId, btn] of this.secretHitButtons.entries()) {
      const box = rects.get(secretId);
      if (!box) {
        btn.hidden = true;
        continue;
      }
      btn.hidden = false;
      btn.style.width = `${box.w}px`;
      btn.style.height = `${box.h}px`;
      btn.style.transform = `translate3d(${Math.round(box.x)}px, ${Math.round(box.y)}px, 0)`;
    }
  }

  private readonly cancelHoldGlide = (): void => {
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.holdEngaged) {
      this.holdEngaged = false;
      this.scene?.setHoldScrollDir(0);
    }
    this.activeHoldDir = 0;
    this.activeHoldPointerId = null;
  };

  private bindGlideButton(btn: HTMLButtonElement | null, dir: -1 | 1): void {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      if (btn.disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.ctx.audio.unlock();
      this.cancelHoldGlide();
      this.activeHoldDir = dir;
      this.activeHoldPointerId = e.pointerId;
      this.holdEngaged = false;
      this.holdStartPieceId = this.focusedPieceId;
      this.holdStartX = e.clientX;
      this.holdStartY = e.clientY;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures
      }
      this.holdTimer = setTimeout(() => {
        this.holdTimer = null;
        if (!this.mounted || this.activeHoldDir !== dir) return;
        this.holdEngaged = true;
        this.ctx.haptics.tapLight();
        this.scene?.setHoldScrollDir(dir);
      }, 190);
    });

    const release = (e: PointerEvent) => {
      if (this.activeHoldDir !== dir) return;
      if (this.activeHoldPointerId !== null && e.pointerId !== this.activeHoldPointerId) return;
      const wasHeld = this.holdEngaged;
      const startId = this.holdStartPieceId;
      const slidFarOff =
        Math.hypot(e.clientX - this.holdStartX, e.clientY - this.holdStartY) > 54;
      this.cancelHoldGlide();
      try {
        btn.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      if (btn.disabled) return;
      if (!wasHeld) {
        if (!slidFarOff) {
          this.ctx.haptics.tapLight();
          this.scene?.stepPiece(dir);
        }
      } else if (this.scene?.getCenteredPieceId() === startId) {
        // Eliminate the 190-350ms dead-zone: if hold engaged briefly before crossing half a slot, still advance 1 piece
        this.scene?.stepPiece(dir);
      }
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', (e) => {
      if (this.activeHoldDir === dir && e.pointerId === this.activeHoldPointerId) {
        this.cancelHoldGlide();
      }
    });
    btn.addEventListener('lostpointercapture', () => {
      if (this.activeHoldDir === dir) this.cancelHoldGlide();
    });
    btn.addEventListener('keydown', (e) => {
      if (btn.disabled) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.ctx.audio.unlock();
        this.ctx.haptics.tapLight();
        this.scene?.stepPiece(dir);
      }
    });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private async preloadUnlockedPieces(): Promise<void> {
    const save = this.ctx.store.getState();
    const unlocked = computeUnlockedPieceIds(this.ctx.manifest, save);
    const ordered = [...this.ctx.manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);

    for (const entry of ordered) {
      if (!unlocked.has(entry.id) || this.ctx.loader.getCachedPiece(entry.id)) continue;
      try {
        const piece = await this.ctx.loader.loadPiece(entry.file);
        if (!this.mounted) return;
        this.ctx.store.ensurePieceReconciled(piece);
        this.scene?.updateState(
          this.ctx.store.getState(),
          (id) => this.ctx.loader.getCachedPiece(id),
          this.focusedPieceId,
        );
        if (piece.id === this.focusedPieceId) {
          this.renderChrome();
        }
      } catch {
        // Non-fatal: placeholder cloth remains rendered if load fails
      }
    }
  }

  private openFocusedPiece(pieceId: string): void {
    const save = this.ctx.store.getState();
    const entry = this.ctx.manifest.pieces.find((p) => p.id === pieceId);
    if (!entry) return;

    const access = getPieceAccessState(this.ctx.manifest, save, entry.id);
    if (access === 'locked') {
      this.ctx.haptics.softReject();
      return;
    }

    this.ctx.haptics.tapLight();
    // Unsolved 10x10 memories launch straight into the 10x10 solver (zero redundant 1-tile map)
    if (entry.kind === 'memory' && access !== 'completed') {
      this.ctx.navigate({ screen: 'solve', pieceId: entry.id, tileIndex: 0, isReplay: false });
      return;
    }

    this.ctx.navigate({ screen: 'piece', pieceId: entry.id });
  }

  private handleSecretTap(secretId: string): void {
    const entry = this.ctx.manifest.secrets?.find((s) => s.id === secretId);
    if (!entry) return;
    if (entry.slotPosition !== undefined) {
      this.scene?.scrollToSlotX(entry.slotPosition, false);
    }

    const save = this.ctx.store.getState();
    const access = getSecretAccessState(save, secretId);
    this.ctx.haptics.tapLight();

    if (access === 'active') {
      this.ctx.navigate({ screen: 'solve', pieceId: secretId, tileIndex: 0, isReplay: false });
      return;
    }

    if (access === 'completed') {
      void this.ctx.loader
        .loadPiece(entry.file)
        .then((piece) => {
          if (!this.mounted) return;
          this.ctx.openSecretInspect(piece, () => {
            this.ctx.navigate({ screen: 'solve', pieceId: secretId, tileIndex: 0, isReplay: true });
          });
        })
        .catch(() => {
          // Ignore transient fetch failure
        });
      return;
    }

    const lang = resolveLanguage(save.settings.language);
    const canOfferAd = this.ctx.ads.isAvailable();
    this.ctx.openSecretUnlock({
      secretId: entry.id,
      orderIndex: entry.orderIndex,
      ...(canOfferAd
        ? {
            onWatchAdUnlock: async (setStatus) => {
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
              this.ctx.store.unlockSecret(entry.id);
              this.ctx.audio.playStoryDiscover();
              this.ctx.haptics.success();
              this.ctx.navigate({
                screen: 'solve',
                pieceId: entry.id,
                tileIndex: 0,
                isReplay: false,
              });
            },
          }
        : {}),
    });
  }

  private renderChrome(): void {
    if (!this.root) return;
    const save = this.ctx.store.getState();
    const lang = resolveLanguage(save.settings.language);
    const summary = computeSeasonSummary(this.ctx.manifest, save);
    const ordered = [...this.ctx.manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);

    const brandEl = this.root.querySelector('#home-brand');
    if (brandEl) brandEl.textContent = t(lang, 'appName');

    const settingsBtn = this.root.querySelector('#btn-home-settings');
    settingsBtn?.setAttribute('aria-label', t(lang, 'settingsTitle'));

    const pillEl = this.root.querySelector('#home-progress-pill');
    if (pillEl) {
      pillEl.textContent = t(lang, 'seasonProgressPill', {
        pieces: summary.completedPieces,
        totalPieces: summary.totalPieces,
        tiles: summary.solvedTiles,
        totalTiles: summary.totalTiles,
      });
    }

    const secretPillEl = this.root.querySelector<HTMLElement>('#home-secrets-pill');
    if (secretPillEl) {
      const secretSummary = computeSecretSummary(this.ctx.manifest, save);
      if (secretSummary.totalSecrets > 0) {
        secretPillEl.style.display = 'inline-flex';
        secretPillEl.textContent = `✦ ${secretSummary.solvedSecrets}/${secretSummary.totalSecrets}`;
        secretPillEl.setAttribute(
          'aria-label',
          t(lang, 'secretCounterAria', {
            solved: secretSummary.solvedSecrets,
            total: secretSummary.totalSecrets,
          }),
        );
      } else {
        secretPillEl.style.display = 'none';
      }
    }

    const bannerSlot = this.root.querySelector('#season-banner-slot');
    if (bannerSlot) {
      if (!summary.isSeasonComplete) {
        seasonBannerDismissed = false;
      }
      if (summary.isSeasonComplete && !seasonBannerDismissed) {
        bannerSlot.innerHTML = `
          <div class="season-banner">
            <button type="button" class="season-banner-close" id="btn-season-banner-close" aria-label="${escapeHtml(t(lang, 'btnClose'))}">✕</button>
            <h3>${escapeHtml(t(lang, 'seasonCompleteTitle'))}</h3>
            <p>${escapeHtml(t(lang, 'seasonCompleteBody'))}</p>
          </div>
        `;
        bannerSlot.querySelector('#btn-season-banner-close')?.addEventListener('click', () => {
          this.ctx.haptics.tapLight();
          seasonBannerDismissed = true;
          this.renderChrome();
        });
      } else {
        bannerSlot.innerHTML = '';
      }
    }

    for (const secret of this.ctx.manifest.secrets ?? []) {
      const btn = this.secretHitButtons.get(secret.id);
      if (!btn) continue;
      const secAccess = getSecretAccessState(save, secret.id);
      const dim = secret.dimensions.tileSize || 15;
      const label =
        secAccess === 'completed'
          ? `${secret.title[lang]} (${dim}×${dim})`
          : `${t(lang, 'secretSilhouetteTitle', { order: secret.orderIndex })} (${dim}×${dim})`;
      btn.setAttribute('aria-label', label);
    }

    const unlocked = computeUnlockedPieceIds(this.ctx.manifest, save);

    const dotsEl = this.root.querySelector('#home-dots');
    if (dotsEl) {
      const existingDots = dotsEl.querySelectorAll<HTMLButtonElement>('[data-dot-piece]');
      if (existingDots.length === ordered.length) {
        // Update dot classes in place during glide without tearing down 28 DOM buttons
        existingDots.forEach((btn, idx) => {
          const dotEntry = ordered[idx]!;
          const acc = getPieceAccessState(this.ctx.manifest, save, dotEntry.id, unlocked);
          btn.classList.toggle('giant', dotEntry.kind === 'giant_textile');
          btn.classList.toggle('done', acc === 'completed');
          btn.classList.toggle('active', dotEntry.id === this.focusedPieceId);
        });
      } else {
        dotsEl.innerHTML = ordered
          .map((dotEntry) => {
            const acc = getPieceAccessState(this.ctx.manifest, save, dotEntry.id, unlocked);
            const cls = ['home-dot'];
            if (dotEntry.kind === 'giant_textile') cls.push('giant');
            if (acc === 'completed') cls.push('done');
            if (dotEntry.id === this.focusedPieceId) cls.push('active');
            return `<button type="button" class="${cls.join(' ')}" data-dot-piece="${escapeHtml(dotEntry.id)}" aria-label="#${dotEntry.orderIndex}"></button>`;
          })
          .join('');

        dotsEl.querySelectorAll<HTMLButtonElement>('[data-dot-piece]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const pieceId = btn.dataset.dotPiece;
            if (!pieceId || pieceId === this.focusedPieceId) return;
            this.ctx.audio.unlock();
            this.ctx.haptics.tapLight();
            this.focusedPieceId = pieceId;
            this.scene?.scrollToPiece(pieceId, false);
            this.renderChrome();
          });
        });
      }
    }

    const entry: ManifestPieceEntry | undefined =
      ordered.find((p) => p.id === this.focusedPieceId) ?? ordered[0];
    if (!entry) return;

    const focusIdx = ordered.findIndex((p) => p.id === entry.id);
    const prevBtn = this.root.querySelector<HTMLButtonElement>('#btn-rooftop-prev');
    const nextBtn = this.root.querySelector<HTMLButtonElement>('#btn-rooftop-next');
    if (prevBtn) {
      const atStart = focusIdx <= 0;
      prevBtn.disabled = atStart;
      prevBtn.classList.toggle('edge-hidden', atStart);
      prevBtn.setAttribute('aria-label', t(lang, 'rooftopPrevAria'));
      if (atStart && this.activeHoldDir === -1) this.cancelHoldGlide();
    }
    if (nextBtn) {
      const atEnd = focusIdx >= ordered.length - 1;
      nextBtn.disabled = atEnd;
      nextBtn.classList.toggle('edge-hidden', atEnd);
      nextBtn.setAttribute('aria-label', t(lang, 'rooftopNextAria'));
      if (atEnd && this.activeHoldDir === 1) this.cancelHoldGlide();
    }

    const access = getPieceAccessState(this.ctx.manifest, save, entry.id, unlocked);
    const loadedPiece = this.ctx.loader.getCachedPiece(entry.id);
    const meta = getDisplayMetadata(
      this.ctx.manifest,
      entry,
      save,
      lang,
      loadedPiece?.storyDetails.length,
    );
    const rec = save.pieces[entry.id];
    const solvedCount =
      access === 'completed'
        ? entry.tileCount
        : Math.min(rec?.solvedTiles.length ?? 0, entry.tileCount);
    const pct = entry.tileCount > 0 ? Math.round((solvedCount / entry.tileCount) * 100) : 0;

    const ctaLabel =
      access === 'locked'
        ? t(lang, 'btnLocked')
        : access === 'completed'
          ? t(lang, 'btnInspect')
          : solvedCount > 0
            ? t(lang, 'btnContinue')
            : t(lang, 'btnStart');

    const ctaClass =
      access === 'completed'
        ? 'primary-btn sage'
        : access === 'active'
          ? 'primary-btn accent'
          : 'primary-btn';

    const card = this.root.querySelector('#home-card');
    if (card) {
      card.innerHTML = `
        <img class="home-card-pin" src="./art/props/clothespin.png" alt="" aria-hidden="true" />
        <div class="home-card-head">
          <h2 class="home-card-title">${escapeHtml(meta.title)}</h2>
          <span class="home-order">#${entry.orderIndex} / ${this.ctx.manifest.totalPieces}</span>
        </div>
        <p class="home-card-subtitle">${escapeHtml(meta.subtitle)}</p>
        ${
          access !== 'locked'
            ? `<div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>`
            : ''
        }
        <button class="${ctaClass}" id="btn-home-cta" ${access === 'locked' ? 'disabled' : ''}>
          ${escapeHtml(ctaLabel)}
        </button>
      `;

      card.querySelector('#btn-home-cta')?.addEventListener('click', () => {
        this.ctx.audio.unlock();
        this.openFocusedPiece(entry.id);
      });
    }
  }
}
