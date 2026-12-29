import { MAX_TILE_MISTAKES } from '../engine/nonogram';
import { resolveLanguage, t } from '../i18n/strings';
import { renderStoryCropCanvas, renderTextileCanvas } from '../render/textileCanvas';
import type { PieceData } from '../types/portfolio';
import type { LanguagePreference } from '../types/save';
import { escapeHtml, ghibliCrestSvg, lifeHeartSvg } from './html';
import type { AppContext, AppRouter, HintAdOptions, OutOfLivesOptions } from './router';

function blurActiveElement(): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement) {
    active.blur();
  }
}

export function openSettingsSheet(ctx: AppContext, router: AppRouter): void {
  if (router.hasActiveOverlay()) return;
  blurActiveElement();
  const backdrop = document.createElement('div');
  backdrop.className = 'overlay-backdrop';
  let confirmReset = false;
  let closed = false;

  const close = () => {
    if (closed) return true;
    closed = true;
    router.removeOverlay(close);
    backdrop.remove();
    return true;
  };

  router.pushOverlay(close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  const render = () => {
    const settings = ctx.store.getState().settings;
    const lang = resolveLanguage(settings.language);

    backdrop.innerHTML = `
      <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'settingsTitle'))}">
        <div class="sheet-handle"></div>
        ${ghibliCrestSvg()}
        <div class="sheet-header">
          <h2 class="sheet-title">${escapeHtml(t(lang, 'settingsTitle'))}</h2>
          <button class="icon-btn" id="btn-settings-close" aria-label="${escapeHtml(t(lang, 'btnClose'))}">✕</button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <p class="setting-label">${escapeHtml(t(lang, 'settingLanguage'))}</p>
            ${
              settings.language === 'auto'
                ? `<p class="setting-hint">${escapeHtml(t(lang, 'settingLanguageAutoHint'))}</p>`
                : ''
            }
          </div>
          <div class="seg-pill" role="group">
            <button data-lang="auto" class="${settings.language === 'auto' ? 'active' : ''}">${escapeHtml(t(lang, 'langAuto'))}</button>
            <button data-lang="tr" class="${settings.language === 'tr' ? 'active' : ''}">TR</button>
            <button data-lang="en" class="${settings.language === 'en' ? 'active' : ''}">EN</button>
            <button data-lang="de" class="${settings.language === 'de' ? 'active' : ''}">DE</button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <p class="setting-label">${escapeHtml(t(lang, 'settingMusic'))}</p>
            <p class="setting-hint">${escapeHtml(t(lang, 'settingMusicHint'))}</p>
          </div>
          <button class="toggle-switch ${settings.musicEnabled ? 'on' : ''}" id="toggle-music" aria-pressed="${settings.musicEnabled}" aria-label="${escapeHtml(t(lang, 'settingMusic'))}"></button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <p class="setting-label">${escapeHtml(t(lang, 'settingSound'))}</p>
            <p class="setting-hint">${escapeHtml(t(lang, 'settingSoundHint'))}</p>
          </div>
          <button class="toggle-switch ${settings.soundEnabled ? 'on' : ''}" id="toggle-sound" aria-pressed="${settings.soundEnabled}" aria-label="${escapeHtml(t(lang, 'settingSound'))}"></button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <p class="setting-label">${escapeHtml(t(lang, 'settingBreeze'))}</p>
            <p class="setting-hint">${escapeHtml(t(lang, 'settingBreezeHint'))}</p>
          </div>
          <button class="toggle-switch ${settings.breezeEnabled ? 'on' : ''}" id="toggle-breeze" aria-pressed="${settings.breezeEnabled}" aria-label="${escapeHtml(t(lang, 'settingBreeze'))}"></button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <p class="setting-label">${escapeHtml(t(lang, 'settingHaptics'))}</p>
          </div>
          <button class="toggle-switch ${settings.hapticsEnabled ? 'on' : ''}" id="toggle-haptics" aria-pressed="${settings.hapticsEnabled}" aria-label="${escapeHtml(t(lang, 'settingHaptics'))}"></button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <p class="setting-label">${escapeHtml(t(lang, 'settingAutoCross'))}</p>
            <p class="setting-hint">${escapeHtml(t(lang, 'settingAutoCrossHint'))}</p>
          </div>
          <button class="toggle-switch ${settings.autoCross ? 'on' : ''}" id="toggle-autocross" aria-pressed="${settings.autoCross}" aria-label="${escapeHtml(t(lang, 'settingAutoCross'))}"></button>
        </div>

        <div style="padding-top: 6px; display: flex; flex-direction: column; gap: 8px;">
          <button class="secondary-btn" style="width:100%;" id="btn-settings-howto">${escapeHtml(t(lang, 'btnHowToPlay'))}</button>
          ${
            confirmReset
              ? `
                <button class="danger-btn" id="btn-reset-confirm">${escapeHtml(t(lang, 'settingResetConfirm'))}</button>
                <button class="secondary-btn" id="btn-reset-cancel">${escapeHtml(t(lang, 'settingResetCancel'))}</button>
              `
              : `<button class="danger-btn" id="btn-reset-arm">${escapeHtml(t(lang, 'settingReset'))}</button>`
          }
          <p class="settings-version">${escapeHtml(t(lang, 'appName'))} · v${escapeHtml(typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0')}</p>
        </div>
      </div>
    `;

    backdrop.querySelector('#btn-settings-close')?.addEventListener('click', close);
    backdrop.querySelector('#btn-settings-howto')?.addEventListener('click', () => {
      ctx.haptics.tapLight();
      close();
      openHowToPlayModal(ctx, router);
    });

    backdrop.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.dataset.lang as LanguagePreference;
        ctx.audio.unlock();
        ctx.haptics.tapLight();
        void ctx.store.updateSettings({ language: nextLang }).then(() => render());
      });
    });

    const syncAudioSettings = () => {
      const s = ctx.store.getState().settings;
      ctx.audio.syncSettings({
        soundEnabled: s.soundEnabled,
        breezeEnabled: s.breezeEnabled,
        musicEnabled: s.musicEnabled,
      });
      if (s.soundEnabled || s.musicEnabled) ctx.audio.unlock();
    };

    backdrop.querySelector('#toggle-music')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.musicEnabled;
      ctx.haptics.tapLight();
      const savePromise = ctx.store.updateSettings({ musicEnabled: next });
      // Sync & unlock synchronously inside the click gesture for Safari / strict WebView autoplay rules
      syncAudioSettings();
      render();
      void savePromise;
    });

    backdrop.querySelector('#toggle-sound')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.soundEnabled;
      ctx.haptics.tapLight();
      const savePromise = ctx.store.updateSettings({ soundEnabled: next });
      syncAudioSettings();
      render();
      void savePromise;
    });

    backdrop.querySelector('#toggle-breeze')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.breezeEnabled;
      ctx.haptics.tapLight();
      const savePromise = ctx.store.updateSettings({ breezeEnabled: next });
      syncAudioSettings();
      render();
      void savePromise;
    });

    backdrop.querySelector('#toggle-haptics')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.hapticsEnabled;
      ctx.haptics.setEnabled(next);
      if (next) ctx.haptics.tapLight();
      void ctx.store.updateSettings({ hapticsEnabled: next }).then(() => render());
    });

    backdrop.querySelector('#toggle-autocross')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.autoCross;
      ctx.haptics.tapLight();
      void ctx.store.updateSettings({ autoCross: next }).then(() => render());
    });

    backdrop.querySelector('#btn-reset-arm')?.addEventListener('click', () => {
      confirmReset = true;
      render();
    });

    backdrop.querySelector('#btn-reset-cancel')?.addEventListener('click', () => {
      confirmReset = false;
      render();
    });

    backdrop.querySelector('#btn-reset-confirm')?.addEventListener('click', () => {
      void ctx.store.resetAllProgress().then(() => {
        close();
        ctx.navigate({ screen: 'home' });
      });
    });
  };

  render();
  ctx.overlayRoot.appendChild(backdrop);
}

export function openHowToPlayModal(ctx: AppContext, router: AppRouter): void {
  if (router.hasActiveOverlay()) return;
  blurActiveElement();
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const backdrop = document.createElement('div');
  backdrop.className = 'overlay-backdrop centered';
  let closed = false;

  const close = () => {
    if (closed) return true;
    closed = true;
    router.removeOverlay(close);
    backdrop.remove();
    return true;
  };

  router.pushOverlay(close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  backdrop.innerHTML = `
    <div class="ceremony-card howto-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'howToPlayTitle'))}">
      ${ghibliCrestSvg()}
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'howToPlayKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'howToPlayTitle'))}</h2>
      <div class="howto-rules">
        <div class="howto-rule">
          <span class="howto-badge">2 3</span>
          <div>
            <h4>${escapeHtml(t(lang, 'howToPlayRule1Title'))}</h4>
            <p>${escapeHtml(t(lang, 'howToPlayRule1Body'))}</p>
            <div class="howto-mini-demo" aria-hidden="true">
              <span class="howto-demo-clue">2 3</span>
              <span class="howto-demo-strip">
                <span class="howto-demo-cell filled"></span>
                <span class="howto-demo-cell filled"></span>
                <span class="howto-demo-cell crossed">×</span>
                <span class="howto-demo-cell filled"></span>
                <span class="howto-demo-cell filled"></span>
                <span class="howto-demo-cell filled"></span>
              </span>
            </div>
          </div>
        </div>
        <div class="howto-rule">
          <span class="howto-badge cross">■ ×</span>
          <div>
            <h4>${escapeHtml(t(lang, 'howToPlayRule2Title'))}</h4>
            <p>${escapeHtml(t(lang, 'howToPlayRule2Body'))}</p>
          </div>
        </div>
        <div class="howto-rule">
          <span class="howto-badge heart">♥ 1</span>
          <div>
            <h4>${escapeHtml(t(lang, 'howToPlayRule3Title'))}</h4>
            <p>${escapeHtml(t(lang, 'howToPlayRule3Body'))}</p>
          </div>
        </div>
      </div>
      <button class="primary-btn sage" id="btn-howto-done">${escapeHtml(t(lang, 'btnGotIt'))}</button>
    </div>
  `;

  backdrop.querySelector('#btn-howto-done')?.addEventListener('click', () => {
    ctx.haptics.tapLight();
    close();
  });
  ctx.overlayRoot.appendChild(backdrop);
}

export function openStoryDiscoverySheet(
  ctx: AppContext,
  router: AppRouter,
  piece: PieceData,
  storyIndices: number[],
  onContinue: () => void,
): void {
  blurActiveElement();
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const details = storyIndices
    .map((idx) => piece.storyDetails[idx])
    .filter((d): d is NonNullable<typeof d> => d !== undefined);
  if (details.length === 0) {
    onContinue();
    return;
  }

  ctx.audio.playStoryDiscover();
  ctx.haptics.success();

  const backdrop = document.createElement('div');
  backdrop.className = 'overlay-backdrop';
  let closed = false;

  const close = (force = false) => {
    if (closed) return true;
    closed = true;
    router.removeOverlay(close);
    backdrop.remove();
    if (!force) {
      onContinue();
    }
    return true;
  };

  router.pushOverlay(close);

  const itemsHtml = details
    .map(
      (d) => `
      <div class="story-card-item">
        <h4>${escapeHtml(d.label[lang])}</h4>
        <p>${escapeHtml(d.description[lang])}</p>
      </div>
    `,
    )
    .join('');

  backdrop.innerHTML = `
    <div class="sheet-panel" role="dialog" aria-modal="true">
      <div class="sheet-handle"></div>
      ${ghibliCrestSvg()}
      <p class="ceremony-kicker" style="text-align:center;">${escapeHtml(t(lang, 'storyDiscoveredHeading'))}</p>
      <div class="story-crop-stage">
        <canvas id="story-crop-canvas" class="pixel-canvas"></canvas>
      </div>
      ${itemsHtml}
      <button class="primary-btn accent" id="btn-story-continue">${escapeHtml(t(lang, 'btnContinueFlow'))}</button>
    </div>
  `;

  const cropCanvas = backdrop.querySelector<HTMLCanvasElement>('#story-crop-canvas');
  if (cropCanvas) {
    const combinedTiles = Array.from(new Set(details.flatMap((d) => d.tiles)));
    const rec = ctx.store.getState().pieces[piece.id];
    const revealedSet = new Set<number>([...(rec?.solvedTiles ?? []), ...combinedTiles]);
    renderStoryCropCanvas(cropCanvas, piece, combinedTiles, ctx.palette, 176, revealedSet);
  }

  backdrop.querySelector('#btn-story-continue')?.addEventListener('click', () => {
    close(false);
  });
  ctx.overlayRoot.appendChild(backdrop);
}

export function openPieceHangModal(
  ctx: AppContext,
  router: AppRouter,
  piece: PieceData,
  onHang: () => void,
): void {
  blurActiveElement();
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  ctx.audio.playPieceHang();
  ctx.haptics.success();

  const backdrop = document.createElement('div');
  backdrop.className = 'overlay-backdrop centered';
  let closed = false;

  const close = (force = false) => {
    if (closed) return true;
    closed = true;
    router.removeOverlay(close);
    backdrop.remove();
    if (!force) {
      onHang();
    }
    return true;
  };

  router.pushOverlay(close);

  const kicker =
    piece.kind === 'memory'
      ? t(lang, 'memoryCompleteKicker')
      : t(lang, 'pieceCompleteKicker');

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true">
      ${ghibliCrestSvg()}
      <p class="ceremony-kicker">${escapeHtml(kicker)}</p>
      <h2 class="ceremony-title">${escapeHtml(piece.title[lang])}</h2>
      <p class="ceremony-subtitle">${escapeHtml(piece.subtitle[lang])}</p>
      <div class="ceremony-hang-stage">
        <div class="ceremony-sway">
          <canvas id="ceremony-canvas" class="pixel-canvas"></canvas>
        </div>
      </div>
      <div class="hem-ticket-card" style="width:100%;text-align:left;">
        <p class="hem-ticket-label">${escapeHtml(t(lang, 'hemTicketLabel'))}</p>
        <p class="hem-ticket-quote">“${escapeHtml(piece.hemTicket[lang])}”</p>
      </div>
      <button class="primary-btn sage" id="btn-hang-done">${escapeHtml(t(lang, 'btnHangOnLine'))}</button>
    </div>
  `;

  const canvas = backdrop.querySelector<HTMLCanvasElement>('#ceremony-canvas');
  if (canvas) {
    const maxDim = Math.max(piece.dimensions.width, piece.dimensions.height);
    const scale = piece.kind === 'memory' ? 12 : Math.max(2, Math.floor(170 / maxDim));
    renderTextileCanvas(canvas, piece, ctx.palette, {
      scale,
      solvedTiles: new Set(piece.tiles.map((ti) => ti.index)),
      forceFullColor: true,
      seamlessIfComplete: true,
      transparentCutout: true,
    });
    canvas.style.width = `${piece.dimensions.width * scale}px`;
    canvas.style.height = `${piece.dimensions.height * scale}px`;
  }

  backdrop.querySelector('#btn-hang-done')?.addEventListener('click', () => {
    close(false);
  });
  ctx.overlayRoot.appendChild(backdrop);
}

export function openOutOfLivesModal(
  ctx: AppContext,
  router: AppRouter,
  options: OutOfLivesOptions,
): void {
  if (router.hasActiveOverlay()) return;
  blurActiveElement();
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const backdrop = document.createElement('div');
  backdrop.className = 'overlay-backdrop centered';
  let closed = false;
  let busy = false;

  const dismiss = (action: 'restart' | 'back' | 'rewarded' | 'force') => {
    if (closed) return;
    closed = true;
    router.removeOverlay(closeByBack);
    backdrop.remove();
    if (action === 'restart') {
      options.onRestart();
    } else if (action === 'back') {
      options.onBack();
    } else if (action === 'rewarded') {
      options.onRewarded?.();
    }
  };

  const closeByBack = (force = false): boolean => {
    if (busy && !force) return false;
    dismiss(force ? 'force' : 'back');
    return true;
  };
  router.pushOverlay(closeByBack);

  const emptyHearts = Array.from({ length: MAX_TILE_MISTAKES }, () => lifeHeartSvg(false)).join('');
  const bodyKey = options.isSingleTile ? 'outOfLivesBodySingle' : 'outOfLivesBody';

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'outOfLivesTitle'))}">
      ${ghibliCrestSvg()}
      <div class="modal-hearts-row" aria-hidden="true">${emptyHearts}</div>
      <p class="ceremony-kicker madder">${escapeHtml(t(lang, 'outOfLivesKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'outOfLivesTitle'))}</h2>
      <p class="ceremony-subtitle">${escapeHtml(t(lang, bodyKey))}</p>
      <p class="modal-ad-status" id="modal-ad-status"></p>
      <div class="modal-action-stack">
        ${
          options.onWatchAdContinue
            ? `<button class="primary-btn sage" id="btn-lives-ad">${escapeHtml(t(lang, 'btnWatchAdExtraLife'))}</button>`
            : ''
        }
        <button class="primary-btn accent" id="btn-lives-restart">${escapeHtml(t(lang, 'btnRestartTile'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-lives-back">${escapeHtml(t(lang, 'btnBack'))}</button>
      </div>
    </div>
  `;

  const adBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-ad');
  const restartBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-restart');
  const backBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-back');
  const statusEl = backdrop.querySelector<HTMLElement>('#modal-ad-status');

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  restartBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    dismiss('restart');
  });

  backBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    dismiss('back');
  });

  adBtn?.addEventListener('click', () => {
    if (busy || !options.onWatchAdContinue) return;
    busy = true;
    ctx.haptics.tapLight();
    adBtn.disabled = true;
    if (restartBtn) restartBtn.disabled = true;
    if (backBtn) backBtn.disabled = true;
    setStatus(t(lang, 'adLoading'));

    void options
      .onWatchAdContinue(setStatus)
      .then((outcome) => {
        if (closed) return;
        busy = false;
        if (outcome === 'rewarded') {
          dismiss('rewarded');
          return;
        }
        adBtn.disabled = false;
        if (restartBtn) restartBtn.disabled = false;
        if (backBtn) backBtn.disabled = false;
        setStatus(
          outcome === 'dismissed' ? t(lang, 'adNotCompleted') : t(lang, 'adUnavailable'),
        );
      })
      .catch(() => {
        if (closed) return;
        busy = false;
        adBtn.disabled = false;
        if (restartBtn) restartBtn.disabled = false;
        if (backBtn) backBtn.disabled = false;
        setStatus(t(lang, 'adUnavailable'));
      });
  });

  ctx.overlayRoot.appendChild(backdrop);
}

export function openHintAdModal(
  ctx: AppContext,
  router: AppRouter,
  options: HintAdOptions,
): void {
  if (router.hasActiveOverlay()) return;
  blurActiveElement();
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const backdrop = document.createElement('div');
  backdrop.className = 'overlay-backdrop centered';
  let closed = false;
  let busy = false;

  const close = (force = false): boolean => {
    if (closed) return true;
    if (busy && !force) return false;
    closed = true;
    router.removeOverlay(close);
    backdrop.remove();
    return true;
  };

  router.pushOverlay(close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close(false);
  });

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'hintAdTitle'))}">
      ${ghibliCrestSvg()}
      <div class="modal-hint-emblem" aria-hidden="true">
        <img class="modal-hint-icon" src="./art/icons/icon-hint.png" alt="" />
      </div>
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'hintAdKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'hintAdTitle'))}</h2>
      <p class="ceremony-subtitle">${escapeHtml(t(lang, 'hintAdBody'))}</p>
      <p class="modal-ad-status" id="modal-hint-ad-status"></p>
      <div class="modal-action-stack">
        <button class="primary-btn sage" id="btn-hint-watch-ad">${escapeHtml(t(lang, 'btnWatchAdHint'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-hint-cancel">${escapeHtml(t(lang, 'btnCancel'))}</button>
      </div>
    </div>
  `;

  const adBtn = backdrop.querySelector<HTMLButtonElement>('#btn-hint-watch-ad');
  const cancelBtn = backdrop.querySelector<HTMLButtonElement>('#btn-hint-cancel');
  const statusEl = backdrop.querySelector<HTMLElement>('#modal-hint-ad-status');

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  cancelBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    close(false);
  });

  adBtn?.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    ctx.haptics.tapLight();
    adBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    setStatus(t(lang, 'adLoading'));

    void options
      .onWatchAdHint(setStatus)
      .then((outcome) => {
        if (closed) return;
        busy = false;
        if (outcome === 'rewarded') {
          close(true);
          options.onRewarded?.();
          return;
        }
        adBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
        setStatus(
          outcome === 'dismissed' ? t(lang, 'hintAdNotCompleted') : t(lang, 'adUnavailable'),
        );
      })
      .catch(() => {
        if (closed) return;
        busy = false;
        adBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
        setStatus(t(lang, 'adUnavailable'));
      });
  });

  ctx.overlayRoot.appendChild(backdrop);
}
