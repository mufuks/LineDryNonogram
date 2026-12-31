import { CERVOCRAFT_BRAND } from '../brand/cervoCraft';
import { formatGridDims } from '../engine/nonogram';
import {
  computeSeasonSummary,
  computeSecretSummary,
  computeUnlockedPieceIds,
  getActivePieceId,
  getOrderedPieces,
  getPieceAccessState,
  getSecretAccessState,
  isPiecePerfect,
} from '../engine/progression';
import { resolveLanguage, t } from '../i18n/strings';
import { RooftopScene, type SecretHitRect } from '../render/rooftopScene';
import type { ManifestPieceEntry } from '../types/portfolio';
import { escapeHtml, leafArrowSvg } from './html';
import { getDisplayMetadata } from './pieceDisplay';
import type { AppContext, ScreenView } from './router';
import { shouldOfferWhisperInvite } from './whisperCoordinator';

export class HomeScreen implements ScreenView {
  private readonly ctx: AppContext;
  private readonly orderedPieces: ManifestPieceEntry[];
  private readonly initialFocusId?: string;
  private readonly initialFocusSlotX?: number;
  private root: HTMLElement | null = null;
  private scene: RooftopScene | null = null;
  private unsubscribe: (() => void) | null = null;
  private focusedPieceId = '';
  private unlockedIds: ReadonlySet<string> = new Set();
  private preloading = false;
  private mounted = false;
  private readonly secretHitButtons = new Map<string, HTMLButtonElement>();
  private dotButtons: HTMLButtonElement[] = [];
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private activeHoldDir: -1 | 0 | 1 = 0;
  private activeHoldPointerId: number | null = null;
  private holdEngaged = false;
  private holdStartPieceId = '';
  private holdStartX = 0;
  private holdStartY = 0;
  private whisperInviteTimer: ReturnType<typeof setTimeout> | null = null;

  // Cached focus-card DOM refs for zero-teardown in-place swipe updates
  private cardTitleEl: HTMLElement | null = null;
  private cardPerfectEl: HTMLElement | null = null;
  private cardOrderEl: HTMLElement | null = null;
  private cardSubEl: HTMLElement | null = null;
  private cardProgressTrackEl: HTMLElement | null = null;
  private cardProgressFillEl: HTMLElement | null = null;
  private cardArtModeBtn: HTMLButtonElement | null = null;
  private cardCtaBtn: HTMLButtonElement | null = null;

  constructor(ctx: AppContext, focusPieceId?: string, focusSlotX?: number) {
    this.ctx = ctx;
    this.orderedPieces = getOrderedPieces(ctx.manifest);
    this.initialFocusId = focusPieceId;
    this.initialFocusSlotX = focusSlotX;
  }

  mount(container: HTMLElement): void {
    this.mounted = true;
    const save = this.ctx.store.getState();
    this.focusedPieceId =
      this.initialFocusId ?? getActivePieceId(this.ctx.manifest, save);
    this.unlockedIds = computeUnlockedPieceIds(this.ctx.manifest, save);

    const screen = document.createElement('section');
    screen.className = 'screen';
    screen.innerHTML = `
      <header class="topbar">
        <div class="topbar-left">
          <div class="brand-lockup">
            <h1 class="brand-wordmark" id="home-brand"></h1>
            <span class="brand-studio-byline" id="home-studio-byline">${escapeHtml(CERVOCRAFT_BRAND.byline)}</span>
          </div>
        </div>
        <div class="topbar-right">
          <button type="button" class="progress-pill progress-pill-btn" id="home-progress-pill"></button>
          <button class="icon-btn bordered" id="btn-home-settings" aria-label="Settings">
            <img class="ui-icon" src="./art/icons/icon-settings.png" alt="" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div class="home-stage-wrap">
        <canvas class="rooftop-canvas" id="rooftop-canvas"></canvas>
        <div class="home-secret-hits" id="home-secret-hits"></div>
        <button type="button" class="secret-counter-pill" id="home-secrets-pill"></button>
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

      <footer class="home-card" id="home-card">
        <img class="home-card-pin" src="./art/props/clothespin.png" alt="" aria-hidden="true" />
        <div class="home-card-head">
          <h2 class="home-card-title" id="home-card-title"></h2>
          <div class="home-card-meta-right">
            <span class="perfect-stitch-badge" id="home-card-perfect" hidden></span>
            <span class="home-order" id="home-card-order"></span>
          </div>
        </div>
        <p class="home-card-subtitle" id="home-card-subtitle"></p>
        <div class="progress-track" id="home-card-progress-track">
          <div class="progress-fill" id="home-card-progress-fill"></div>
        </div>
        <div class="home-card-actions">
          <button type="button" class="secondary-btn home-art-mode-btn" id="btn-home-art-mode" hidden></button>
          <button class="primary-btn" id="btn-home-cta"></button>
        </div>
      </footer>
    `;
    container.appendChild(screen);
    this.root = screen;

    this.cardTitleEl = screen.querySelector('#home-card-title');
    this.cardPerfectEl = screen.querySelector('#home-card-perfect');
    this.cardOrderEl = screen.querySelector('#home-card-order');
    this.cardSubEl = screen.querySelector('#home-card-subtitle');
    this.cardProgressTrackEl = screen.querySelector('#home-card-progress-track');
    this.cardProgressFillEl = screen.querySelector('#home-card-progress-fill');
    this.cardArtModeBtn = screen.querySelector<HTMLButtonElement>('#btn-home-art-mode');
    this.cardCtaBtn = screen.querySelector<HTMLButtonElement>('#btn-home-cta');

    this.cardArtModeBtn?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.audio.playFill();
      this.ctx.haptics.tapLight();
      this.ctx.session.preferPixelArt = !this.ctx.session.preferPixelArt;
      this.scene?.setPreferPixelArt(this.ctx.session.preferPixelArt);
      this.syncFocusCard();
    });

    this.cardCtaBtn?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.openFocusedPiece(this.focusedPieceId);
    });

    screen.querySelector('#home-progress-pill')?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.haptics.tapLight();
      this.ctx.modals.openRooftopJournal();
    });

    screen.querySelector('#home-secrets-pill')?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.haptics.tapLight();
      this.ctx.modals.openRooftopJournal();
    });

    screen.querySelector('#btn-home-settings')?.addEventListener('click', () => {
      this.ctx.audio.unlock();
      this.ctx.haptics.tapLight();
      this.ctx.modals.openSettings();
    });

    this.bindGlideButton(screen.querySelector<HTMLButtonElement>('#btn-rooftop-prev'), -1);
    this.bindGlideButton(screen.querySelector<HTMLButtonElement>('#btn-rooftop-next'), 1);
    window.addEventListener('blur', this.cancelHoldGlide);

    this.buildSecretHitButtons(screen.querySelector<HTMLElement>('#home-secret-hits'));
    this.buildProgressDots(screen.querySelector<HTMLElement>('#home-dots'));

    const canvas = screen.querySelector<HTMLCanvasElement>('#rooftop-canvas');
    if (canvas) {
      this.scene = new RooftopScene(canvas, this.ctx.manifest, this.ctx.palette, {
        onFocusChange: (pieceId) => {
          this.focusedPieceId = pieceId;
          this.syncFocusCard();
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
      this.scene.setPreferPixelArt(this.ctx.session.preferPixelArt);
      this.scene.updateState(save, (id) => this.ctx.loader.getCachedPiece(id), this.focusedPieceId);
      if (this.initialFocusSlotX !== undefined) {
        this.scene.scrollToSlotX(this.initialFocusSlotX, true);
      } else {
        this.scene.scrollToPiece(this.focusedPieceId, true);
      }
      this.scene.start();
    }

    this.syncProgressChrome();
    this.syncFocusCard();
    void this.preloadUnlockedPieces();

    if (this.ctx.session.pendingWhisperInvite) {
      this.ctx.session.pendingWhisperInvite = false;
      this.whisperInviteTimer = setTimeout(() => {
        this.whisperInviteTimer = null;
        if (!this.mounted || this.ctx.hasActiveOverlay()) return;
        if (
          shouldOfferWhisperInvite(
            this.ctx.notifications.isSupported(),
            this.ctx.manifest,
            this.ctx.store.getState(),
          )
        ) {
          this.ctx.modals.openWhisperInvite();
        }
      }, 450);
    }

    this.unsubscribe = this.ctx.store.subscribe(() => {
      if (!this.mounted) return;
      const nextSave = this.ctx.store.getState();
      this.unlockedIds = computeUnlockedPieceIds(this.ctx.manifest, nextSave);
      this.scene?.updateState(
        nextSave,
        (id) => this.ctx.loader.getCachedPiece(id),
        this.focusedPieceId,
      );
      this.syncProgressChrome();
      this.syncFocusCard();
      void this.preloadUnlockedPieces();
    });
  }

  unmount(): void {
    this.mounted = false;
    if (this.whisperInviteTimer !== null) {
      clearTimeout(this.whisperInviteTimer);
      this.whisperInviteTimer = null;
    }
    this.cancelHoldGlide();
    window.removeEventListener('blur', this.cancelHoldGlide);
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.scene?.destroy();
    this.scene = null;
    this.secretHitButtons.clear();
    this.dotButtons = [];
    this.root = null;
  }

  private buildProgressDots(dotsEl: HTMLElement | null): void {
    this.dotButtons = [];
    if (!dotsEl) return;
    dotsEl.innerHTML = '';
    for (const dotEntry of this.orderedPieces) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = dotEntry.kind === 'giant_textile' ? 'home-dot giant' : 'home-dot';
      btn.dataset.dotPiece = dotEntry.id;
      btn.setAttribute('aria-label', `#${dotEntry.orderIndex}`);
      btn.addEventListener('click', () => {
        if (dotEntry.id === this.focusedPieceId) return;
        this.ctx.audio.unlock();
        this.ctx.haptics.tapLight();
        this.focusedPieceId = dotEntry.id;
        this.scene?.scrollToPiece(dotEntry.id, false);
        this.syncFocusCard();
      });
      dotsEl.appendChild(btn);
      this.dotButtons.push(btn);
    }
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
    if (this.preloading) return;
    this.preloading = true;
    try {
      for (const entry of this.orderedPieces) {
        if (!this.unlockedIds.has(entry.id) || this.ctx.loader.getCachedPiece(entry.id)) continue;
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
            this.syncFocusCard();
          }
        } catch {
          // Non-fatal: placeholder cloth remains rendered if load fails
        }
      }
    } finally {
      this.preloading = false;
    }
  }

  private openFocusedPiece(pieceId: string): void {
    const save = this.ctx.store.getState();
    const entry = this.orderedPieces.find((p) => p.id === pieceId);
    if (!entry) return;

    const access = getPieceAccessState(this.ctx.manifest, save, entry.id, this.unlockedIds);
    if (access === 'locked') {
      this.ctx.haptics.softReject();
      return;
    }

    this.ctx.haptics.tapLight();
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
    const access = getSecretAccessState(save, secretId, this.ctx.manifest);
    const isMultiTile = entry.tileCount > 1;
    this.ctx.haptics.tapLight();

    if (access === 'active') {
      if (isMultiTile) {
        this.ctx.navigate({ screen: 'piece', pieceId: secretId });
      } else {
        this.ctx.navigate({ screen: 'solve', pieceId: secretId, tileIndex: 0, isReplay: false });
      }
      return;
    }

    if (access === 'completed') {
      if (isMultiTile) {
        this.ctx.navigate({ screen: 'piece', pieceId: secretId });
        return;
      }
      void this.ctx.loader
        .loadPiece(entry.file)
        .then((piece) => {
          if (!this.mounted) return;
          this.ctx.modals.openSecretInspect(piece, () => {
            this.ctx.navigate({ screen: 'solve', pieceId: secretId, tileIndex: 0, isReplay: true });
          });
        })
        .catch(() => {
          // Ignore transient fetch failure
        });
      return;
    }

    const canOfferAd = this.ctx.ads.isAvailable();
    const openSecretAfterUnlock = (playFeedback: boolean) => {
      if (!this.mounted) return;
      if (playFeedback) {
        this.ctx.audio.playStoryDiscover();
        this.ctx.haptics.success();
      }
      if (isMultiTile) {
        this.ctx.navigate({ screen: 'piece', pieceId: entry.id });
      } else {
        this.ctx.navigate({
          screen: 'solve',
          pieceId: entry.id,
          tileIndex: 0,
          isReplay: false,
        });
      }
    };

    this.ctx.modals.openSecretUnlock({
      secretId: entry.id,
      orderIndex: entry.orderIndex,
      tileCount: entry.tileCount,
      dimsLabel: formatGridDims(entry.dimensions.width, entry.dimensions.height),
      unlockWithSeasonComplete: Boolean(entry.unlockWithSeasonComplete),
      offerAd: canOfferAd,
      ...(canOfferAd
        ? {
            onRewarded: () => {
              if (!this.mounted) return;
              this.ctx.store.unlockSecret(entry.id);
              openSecretAfterUnlock(true);
            },
          }
        : {}),
      // Atelier modal already plays celebration audio & haptics on unlock
      onAtelierUnlocked: () => openSecretAfterUnlock(false),
    });
  }

  /** Updates topbar counters, season banner, secret aria-labels, and dot completion state (store changes). */
  private syncProgressChrome(): void {
    if (!this.root) return;
    const save = this.ctx.store.getState();
    const lang = resolveLanguage(save.settings.language);
    const summary = computeSeasonSummary(this.ctx.manifest, save);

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
      pillEl.setAttribute('aria-label', t(lang, 'journalOpenAria'));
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
        this.ctx.session.seasonBannerDismissed = false;
      }
      if (summary.isSeasonComplete && !this.ctx.session.seasonBannerDismissed) {
        bannerSlot.innerHTML = `
          <div class="season-banner">
            <button type="button" class="season-banner-close" id="btn-season-banner-close" aria-label="${escapeHtml(t(lang, 'btnClose'))}">✕</button>
            <h3>${escapeHtml(t(lang, 'seasonCompleteTitle', { season: this.ctx.manifest.season }))}</h3>
            <p>${escapeHtml(t(lang, 'seasonCompleteBody'))}</p>
          </div>
        `;
        bannerSlot.querySelector('#btn-season-banner-close')?.addEventListener('click', () => {
          this.ctx.haptics.tapLight();
          this.ctx.session.seasonBannerDismissed = true;
          this.syncProgressChrome();
        });
      } else {
        bannerSlot.innerHTML = '';
      }
    }

    for (const secret of this.ctx.manifest.secrets ?? []) {
      const btn = this.secretHitButtons.get(secret.id);
      if (!btn) continue;
      const secAccess = getSecretAccessState(save, secret.id, this.ctx.manifest);
      const dims = formatGridDims(secret.dimensions.width, secret.dimensions.height);
      const label =
        secAccess === 'completed'
          ? `${secret.title[lang]} (${dims})`
          : `${t(lang, 'secretSilhouetteTitle', { order: secret.orderIndex })} (${dims})`;
      btn.setAttribute('aria-label', label);
    }

    for (let i = 0; i < this.dotButtons.length; i++) {
      const dotEntry = this.orderedPieces[i]!;
      const acc = getPieceAccessState(this.ctx.manifest, save, dotEntry.id, this.unlockedIds);
      this.dotButtons[i]!.classList.toggle('done', acc === 'completed');
    }
  }

  /** Lightweight in-place update invoked on every carousel focus change during swipe or hold-glide. */
  private syncFocusCard(): void {
    if (!this.root) return;
    const save = this.ctx.store.getState();
    const lang = resolveLanguage(save.settings.language);
    const entry =
      this.orderedPieces.find((p) => p.id === this.focusedPieceId) ?? this.orderedPieces[0];
    if (!entry) return;

    const focusIdx = this.orderedPieces.findIndex((p) => p.id === entry.id);

    for (let i = 0; i < this.dotButtons.length; i++) {
      this.dotButtons[i]!.classList.toggle('active', i === focusIdx);
    }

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
      const atEnd = focusIdx >= this.orderedPieces.length - 1;
      nextBtn.disabled = atEnd;
      nextBtn.classList.toggle('edge-hidden', atEnd);
      nextBtn.setAttribute('aria-label', t(lang, 'rooftopNextAria'));
      if (atEnd && this.activeHoldDir === 1) this.cancelHoldGlide();
    }

    const access = getPieceAccessState(this.ctx.manifest, save, entry.id, this.unlockedIds);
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

    if (this.cardTitleEl) this.cardTitleEl.textContent = meta.title;
    if (this.cardPerfectEl) {
      const showPerfect = isPiecePerfect(entry, rec);
      this.cardPerfectEl.hidden = !showPerfect;
      if (showPerfect) {
        this.cardPerfectEl.textContent = `✦ ${t(lang, 'perfectBadge')}`;
      }
    }
    if (this.cardOrderEl) {
      this.cardOrderEl.textContent = `#${entry.orderIndex} / ${this.ctx.manifest.totalPieces}`;
    }
    if (this.cardSubEl) this.cardSubEl.textContent = meta.subtitle;
    if (this.cardProgressTrackEl) {
      this.cardProgressTrackEl.hidden = access === 'locked';
    }
    if (this.cardProgressFillEl) {
      this.cardProgressFillEl.style.width = `${pct}%`;
    }
    if (this.cardArtModeBtn) {
      const canToggleArt = access === 'completed' && Boolean(entry.completedArt);
      this.cardArtModeBtn.hidden = !canToggleArt;
      if (canToggleArt) {
        this.cardArtModeBtn.textContent = this.ctx.session.preferPixelArt
          ? t(lang, 'btnViewArt')
          : t(lang, 'btnViewPixel');
      }
    }
    if (this.cardCtaBtn) {
      this.cardCtaBtn.className = ctaClass;
      this.cardCtaBtn.disabled = access === 'locked';
      this.cardCtaBtn.textContent = ctaLabel;
    }
  }
}
