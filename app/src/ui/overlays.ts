import { Capacitor } from '@capacitor/core';
import {
  buildSupportMailto,
  CERVOCRAFT_BRAND,
  cervoCraftSealImg,
} from '../brand/cervoCraft';
import { MAX_TILE_MISTAKES } from '../engine/nonogram';
import { computeRooftopJournalStats, isPiecePerfect } from '../engine/progression';
import { resolveLanguage, t, type StringKey } from '../i18n/strings';
import { isDebugBuildEnabled } from '../platform/debugMode';
import type { RewardedAdOutcome } from '../platform/rewardedAds';
import { renderStoryCropCanvas, renderTextileCanvas } from '../render/textileCanvas';
import type { Language, PaletteData, PieceData, PieceKind } from '../types/portfolio';
import type { LanguagePreference, MusicMood } from '../types/save';
import { escapeHtml, ghibliCrestSvg, lifeHeartSvg } from './html';
import { computeSecretRevealScale } from './navigation';
import type { AppContext, OverlayStack } from './router';

const PRIVACY_POLICY_URL = 'https://mufuks.github.io/LineDryNonogram/privacy.html';

export interface OutOfLivesOptions {
  isSingleTile?: boolean;
  gridDims?: string;
  maxLives?: number;
  pieceKind?: PieceKind;
  atelierPackOwned?: boolean;
  offerAd?: boolean;
  onRestart: () => void;
  onBack: () => void;
  onAtelierContinue?: (fromFreshPurchase?: boolean) => void;
  onRewarded?: () => void;
}

export interface HintAdOptions {
  gridDims?: string;
  onRewarded?: () => void;
  onAtelierUnlocked?: () => void;
}

export interface SecretUnlockOptions {
  secretId: string;
  orderIndex: number;
  tileCount?: number;
  dimsLabel?: string;
  unlockWithSeasonComplete?: boolean;
  offerAd?: boolean;
  onRewarded?: () => void;
  onAtelierUnlocked?: () => void;
}

export interface AtelierPackModalOptions {
  stacked?: boolean;
  onUnlocked?: (source: 'purchased' | 'restored') => void;
}

export interface OverlayController {
  openSettings(): void;
  openHowToPlay(): void;
  openRooftopJournal(): void;
  openWhisperInvite(): void;
  openAtelierPack(options?: AtelierPackModalOptions): void;
  openStoryDiscovery(piece: PieceData, storyIndices: number[], onContinue: () => void): void;
  openPieceHang(piece: PieceData, onHang: () => void): void;
  openOutOfLives(options: OutOfLivesOptions): void;
  openHintAd(options: HintAdOptions): void;
  openSecretUnlock(options: SecretUnlockOptions): void;
  openSecretInspect(piece: PieceData, onReplay: () => void): void;
}

interface MountedOverlay {
  backdrop: HTMLDivElement;
  isClosed(): boolean;
  close(force?: boolean): boolean;
}

function blurActiveElement(): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement) {
    active.blur();
  }
}

/**
 * Shared overlay lifecycle wrapper: guards active overlay collisions, blurs active controls,
 * registers hardware-back and Escape key dismissal, and cleans up DOM/listeners deterministically.
 */
function mountOverlay(
  stack: OverlayStack,
  options: {
    centered?: boolean;
    allowStacking?: boolean;
    dismissOnBackdrop?: boolean;
    canClose?: () => boolean;
    onClose?: (force: boolean) => void;
  } = {},
): MountedOverlay | null {
  if (!options.allowStacking && stack.hasActiveOverlay()) return null;
  blurActiveElement();

  const backdrop = document.createElement('div');
  backdrop.className = options.centered ? 'overlay-backdrop centered' : 'overlay-backdrop';
  let closed = false;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && stack.isTopOverlay(close)) {
      e.preventDefault();
      close(false);
    }
  };

  const close = (force = false): boolean => {
    if (closed) return true;
    if (!force && options.canClose && !options.canClose()) return false;
    closed = true;
    window.removeEventListener('keydown', onKeyDown);
    stack.removeOverlay(close);
    backdrop.remove();
    options.onClose?.(force);
    return true;
  };

  stack.pushOverlay(close);
  window.addEventListener('keydown', onKeyDown);
  if (options.dismissOnBackdrop !== false) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close(false);
    });
  }

  return {
    backdrop,
    isClosed: () => closed,
    close,
  };
}

/** Shared audio-pause wrapper around rewarded ads (eliminates 3x caller-side try/finally clones). */
async function runRewardedAdWithAudioPause(
  ctx: AppContext,
  lang: Language,
  setStatus: (msg: string) => void,
): Promise<RewardedAdOutcome> {
  ctx.audio.setPaused(true, 'ad');
  try {
    return await ctx.ads.showRewardedAd((sec) => {
      setStatus(t(lang, 'adTestCountdown', { sec }));
    });
  } finally {
    ctx.audio.setPaused(false, 'ad');
  }
}

/** Shared rewarded-ad button state machine (busy lock, sibling disable, status feedback, error recovery). */
function bindRewardedAdButton(params: {
  ctx: AppContext;
  lang: Language;
  adBtn: HTMLButtonElement | null;
  siblingButtons: Array<HTMLButtonElement | null>;
  statusEl: HTMLElement | null;
  dismissedMessageKey: StringKey;
  isClosed: () => boolean;
  setBusy: (busy: boolean) => void;
  isBusy: () => boolean;
  onRewarded: () => void;
}): void {
  const {
    ctx,
    lang,
    adBtn,
    siblingButtons,
    statusEl,
    dismissedMessageKey,
    isClosed,
    setBusy,
    isBusy,
    onRewarded,
  } = params;
  if (!adBtn) return;

  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };
  const setDisabled = (disabled: boolean) => {
    adBtn.disabled = disabled;
    for (const btn of siblingButtons) {
      if (btn) btn.disabled = disabled;
    }
  };

  adBtn.addEventListener('click', () => {
    if (isBusy()) return;
    setBusy(true);
    ctx.haptics.tapLight();
    setDisabled(true);
    setStatus(t(lang, 'adLoading'));

    void runRewardedAdWithAudioPause(ctx, lang, setStatus)
      .then((outcome) => {
        if (isClosed()) return;
        setBusy(false);
        if (outcome === 'rewarded') {
          onRewarded();
          return;
        }
        setDisabled(false);
        setStatus(
          outcome === 'dismissed' ? t(lang, dismissedMessageKey) : t(lang, 'adUnavailable'),
        );
      })
      .catch(() => {
        if (isClosed()) return;
        setBusy(false);
        setDisabled(false);
        setStatus(t(lang, 'adUnavailable'));
      });
  });
}

function renderSecretRevealStage(
  canvas: HTMLCanvasElement | null,
  piece: PieceData,
  palette: PaletteData,
): void {
  if (!canvas) return;
  const maxDim = Math.max(piece.dimensions.width, piece.dimensions.height);
  const scale =
    piece.kind === 'secret'
      ? computeSecretRevealScale(maxDim)
      : piece.kind === 'memory'
        ? 12
        : Math.max(2, Math.floor(170 / maxDim));
  renderTextileCanvas(canvas, piece, palette, {
    scale,
    solvedTiles: new Set(piece.tiles.map((ti) => ti.index)),
    forceFullColor: true,
    seamlessIfComplete: true,
    transparentCutout: true,
  });
  canvas.style.width = `${piece.dimensions.width * scale}px`;
  canvas.style.height = `${piece.dimensions.height * scale}px`;
}

export function createOverlayController(ctx: AppContext, stack: OverlayStack): OverlayController {
  return {
    openSettings: () => openSettingsSheet(ctx, stack),
    openHowToPlay: () => openHowToPlayModal(ctx, stack),
    openRooftopJournal: () => openRooftopJournalModal(ctx, stack),
    openWhisperInvite: () => openWhisperInviteModal(ctx, stack),
    openAtelierPack: (options) => openAtelierPackModal(ctx, stack, options),
    openStoryDiscovery: (piece, indices, onContinue) =>
      openStoryDiscoverySheet(ctx, stack, piece, indices, onContinue),
    openPieceHang: (piece, onHang) => openPieceHangModal(ctx, stack, piece, onHang),
    openOutOfLives: (options) => openOutOfLivesModal(ctx, stack, options),
    openHintAd: (options) => openHintAdModal(ctx, stack, options),
    openSecretUnlock: (options) => openSecretUnlockModal(ctx, stack, options),
    openSecretInspect: (piece, onReplay) => openSecretInspectModal(ctx, stack, piece, onReplay),
  };
}

function formatAtelierUnlockLabel(ctx: AppContext, lang: Language): string {
  const price = ctx.purchases.getProduct()?.priceString;
  return price
    ? t(lang, 'btnAtelierUnlockWithPrice', { price })
    : t(lang, 'btnAtelierUnlock');
}

function formatAtelierLinkLabel(ctx: AppContext, lang: Language): string {
  const price = ctx.purchases.getProduct()?.priceString;
  return price
    ? t(lang, 'btnAtelierLinkWithPrice', { price })
    : t(lang, 'btnAtelierLinkShort');
}

export function openSettingsSheet(ctx: AppContext, stack: OverlayStack): void {
  let restoreBusy = false;
  const overlay = mountOverlay(stack, {
    canClose: () => !restoreBusy,
  });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  let confirmReset = false;
  let renderedLang: Language | null = null;
  let whispersOn = ctx.store.getState().settings.whispersEnabled;
  let whispersOsDenied = false;
  let whisperToggleBusy = false;
  let atelierBannerNoteKey: 'atelierPurchaseSuccess' | 'atelierRestoreSuccess' | null = null;

  const syncControlsInPlace = () => {
    const settings = ctx.store.getState().settings;
    const lang = resolveLanguage(settings.language);
    if (renderedLang !== lang) {
      renderFull();
      return;
    }

    backdrop.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === settings.language);
    });
    const autoHint = backdrop.querySelector<HTMLElement>('#setting-lang-auto-hint');
    if (autoHint) {
      autoHint.hidden = settings.language !== 'auto';
    }

    const activeMusic = !settings.musicEnabled ? 'off' : settings.musicMood;
    backdrop.querySelectorAll<HTMLButtonElement>('[data-music-choice]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.musicChoice === activeMusic);
    });

    const syncToggle = (id: string, on: boolean) => {
      const btn = backdrop.querySelector<HTMLButtonElement>(id);
      if (!btn) return;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    };
    syncToggle('#toggle-sound', settings.soundEnabled);
    syncToggle('#toggle-breeze', settings.breezeEnabled);
    syncToggle('#toggle-haptics', settings.hapticsEnabled);
    syncToggle('#toggle-autocross', settings.autoCross);
    syncToggle('#toggle-whispers', whispersOn);

    const osDeniedHint = backdrop.querySelector<HTMLElement>('#setting-whispers-os-denied');
    if (osDeniedHint) {
      osDeniedHint.hidden = !whispersOsDenied;
    }

    const resetArmBtn = backdrop.querySelector<HTMLButtonElement>('#btn-reset-arm');
    const resetConfirmGroup = backdrop.querySelector<HTMLElement>('#reset-confirm-group');
    if (resetArmBtn) resetArmBtn.hidden = confirmReset;
    if (resetConfirmGroup) resetConfirmGroup.hidden = !confirmReset;
  };

  const renderFull = () => {
    const settings = ctx.store.getState().settings;
    const lang = resolveLanguage(settings.language);
    const season = ctx.manifest.season;
    const showDebugTools = isDebugBuildEnabled();
    const showWhispersSetting = ctx.notifications.isSupported();
    const showAtelierCard = ctx.purchases.isSupported();
    const atelierOwned = ctx.purchases.isOwned();
    const showAdPrivacy = !atelierOwned && ctx.ads.isPrivacyOptionsRequired();
    const totalPieces = ctx.manifest.pieces.length;
    const totalSecrets = ctx.manifest.secrets?.length ?? 0;
    const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0';
    const supportHref = buildSupportMailto({
      appName: 'Line Dry: Nonogram',
      version: appVersion,
      language: lang,
      platform: Capacitor.getPlatform(),
      screen:
        typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : undefined,
    });
    renderedLang = lang;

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
            <p class="setting-hint" id="setting-lang-auto-hint" ${settings.language === 'auto' ? '' : 'hidden'}>${escapeHtml(t(lang, 'settingLanguageAutoHint'))}</p>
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
          <div class="seg-pill" role="group" aria-label="${escapeHtml(t(lang, 'settingMusic'))}">
            <button data-music-choice="off" class="${!settings.musicEnabled ? 'active' : ''}">${escapeHtml(t(lang, 'musicMoodOff'))}</button>
            <button data-music-choice="calm" class="${settings.musicEnabled && settings.musicMood === 'calm' ? 'active' : ''}">${escapeHtml(t(lang, 'musicMoodCalm'))}</button>
            <button data-music-choice="lively" class="${settings.musicEnabled && settings.musicMood === 'lively' ? 'active' : ''}">${escapeHtml(t(lang, 'musicMoodLively'))}</button>
          </div>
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

        ${
          showWhispersSetting
            ? `<div class="setting-row">
                <div class="setting-info">
                  <p class="setting-label">${escapeHtml(t(lang, 'settingWhispers'))}</p>
                  <p class="setting-hint">${escapeHtml(t(lang, 'settingWhispersHint'))}</p>
                  <p class="setting-hint setting-hint-warn" id="setting-whispers-os-denied" ${whispersOsDenied ? '' : 'hidden'}>${escapeHtml(t(lang, 'settingWhispersOsDeniedHint'))}</p>
                </div>
                <button class="toggle-switch ${whispersOn ? 'on' : ''}" id="toggle-whispers" aria-pressed="${whispersOn}" aria-label="${escapeHtml(t(lang, 'settingWhispers'))}"></button>
              </div>`
            : ''
        }

        ${
          showAtelierCard
            ? `<div class="atelier-settings-card ${atelierOwned ? 'owned' : ''}">
                <p class="atelier-settings-title">✦ ${escapeHtml(t(lang, atelierOwned ? 'atelierPackActiveTitle' : 'atelierPackSettingsTitle'))}</p>
                <p class="atelier-settings-desc">${escapeHtml(t(lang, atelierOwned ? 'atelierPackActiveDesc' : 'atelierPackSettingsDesc'))}</p>
                ${
                  atelierOwned && atelierBannerNoteKey
                    ? `<p class="atelier-settings-success">${escapeHtml(t(lang, atelierBannerNoteKey))}</p>`
                    : ''
                }
                ${
                  !atelierOwned
                    ? `<button type="button" class="primary-btn sage" id="btn-settings-atelier-open">${escapeHtml(formatAtelierUnlockLabel(ctx, lang))}</button>
                       <button type="button" class="atelier-restore-btn" id="btn-settings-atelier-restore">${escapeHtml(t(lang, 'btnRestorePurchases'))}</button>
                       <p class="modal-ad-status" id="settings-atelier-status"></p>`
                    : ''
                }
              </div>`
            : ''
        }

        <div style="padding-top: 6px; display: flex; flex-direction: column; gap: 8px;">
          <button class="secondary-btn" style="width:100%;" id="btn-settings-howto">${escapeHtml(t(lang, 'btnHowToPlay'))}</button>
          <button class="danger-btn" id="btn-reset-arm" ${confirmReset ? 'hidden' : ''}>${escapeHtml(t(lang, 'settingReset', { season }))}</button>
          <div class="reset-confirm-group" id="reset-confirm-group" ${confirmReset ? '' : 'hidden'}>
            <button class="danger-btn" id="btn-reset-confirm">${escapeHtml(t(lang, 'settingResetConfirm', { season }))}</button>
            <button class="secondary-btn" id="btn-reset-cancel">${escapeHtml(t(lang, 'settingResetCancel'))}</button>
          </div>
          ${
            showDebugTools
              ? `<div class="debug-tools-box">
                  <p class="debug-tools-label">${escapeHtml(t(lang, 'debugSectionLabel'))}</p>
                  <button class="secondary-btn" style="width:100%;" id="btn-debug-solve-all">${escapeHtml(t(lang, 'btnDebugSolveAll', { pieces: totalPieces, secrets: totalSecrets }))}</button>
                  <button class="secondary-btn" style="width:100%;" id="btn-debug-replay-intro">${escapeHtml(t(lang, 'btnDebugReplayIntro'))}</button>
                  ${
                    showWhispersSetting
                      ? `<button class="secondary-btn" style="width:100%;" id="btn-debug-test-whisper">${escapeHtml(t(lang, 'btnDebugTestWhisper'))}</button>`
                      : ''
                  }
                  <button class="secondary-btn" style="width:100%;" id="btn-debug-toggle-atelier">${escapeHtml(t(lang, atelierOwned ? 'btnDebugToggleAtelierOff' : 'btnDebugToggleAtelierOn'))}</button>
                  <button class="secondary-btn" style="width:100%;" id="btn-debug-reset-all">${escapeHtml(t(lang, 'btnDebugResetAll'))}</button>
                </div>`
              : ''
          }
          <div class="settings-studio-colophon">
            ${cervoCraftSealImg({ size: 70, className: 'settings-studio-seal' })}
            <p class="settings-studio-signature">
              <strong>${escapeHtml(t(lang, 'appName'))}</strong>
              <span>· ${escapeHtml(CERVOCRAFT_BRAND.byline)}</span>
            </p>
            <div class="settings-legal-links">
              <a class="settings-legal-link" href="${PRIVACY_POLICY_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(t(lang, 'btnPrivacyPolicy'))}</a>
              <span class="settings-legal-sep" aria-hidden="true">·</span>
              <a class="settings-legal-link" href="${escapeHtml(supportHref)}" aria-label="${escapeHtml(t(lang, 'btnContactSupport'))}">${escapeHtml(CERVOCRAFT_BRAND.email)}</a>
              ${
                showAdPrivacy
                  ? `<span class="settings-legal-sep" aria-hidden="true">·</span><button type="button" class="settings-legal-link" id="btn-ad-privacy">${escapeHtml(t(lang, 'btnAdPrivacyOptions'))}</button>`
                  : ''
              }
            </div>
            <p class="settings-version">v${escapeHtml(appVersion)}</p>
          </div>
        </div>
      </div>
    `;

    backdrop.querySelector('#btn-settings-close')?.addEventListener('click', () => close());
    backdrop.querySelector('#btn-settings-howto')?.addEventListener('click', () => {
      ctx.haptics.tapLight();
      close();
      openHowToPlayModal(ctx, stack);
    });

    backdrop.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.dataset.lang as LanguagePreference;
        ctx.audio.unlock();
        ctx.haptics.tapLight();
        void ctx.store.updateSettings({ language: nextLang }).then(() => syncControlsInPlace());
      });
    });

    const unlockIfAudible = () => {
      const s = ctx.store.getState().settings;
      if (s.soundEnabled || s.musicEnabled) ctx.audio.unlock();
    };

    backdrop.querySelectorAll<HTMLButtonElement>('[data-music-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = btn.dataset.musicChoice;
        const cur = ctx.store.getState().settings;
        const patch: Partial<{ musicEnabled: boolean; musicMood: MusicMood }> =
          choice === 'off'
            ? { musicEnabled: false }
            : { musicEnabled: true, musicMood: choice === 'lively' ? 'lively' : 'calm' };
        if (
          patch.musicEnabled === cur.musicEnabled &&
          (patch.musicMood === undefined || patch.musicMood === cur.musicMood)
        ) {
          return;
        }
        ctx.haptics.tapLight();
        // updateSettings synchronously emits to main.ts store subscription (audio/haptics) inside click gesture
        const savePromise = ctx.store.updateSettings(patch);
        unlockIfAudible();
        syncControlsInPlace();
        void savePromise;
      });
    });

    backdrop.querySelector('#toggle-sound')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.soundEnabled;
      ctx.haptics.tapLight();
      const savePromise = ctx.store.updateSettings({ soundEnabled: next });
      unlockIfAudible();
      syncControlsInPlace();
      void savePromise;
    });

    backdrop.querySelector('#toggle-breeze')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.breezeEnabled;
      ctx.haptics.tapLight();
      const savePromise = ctx.store.updateSettings({ breezeEnabled: next });
      unlockIfAudible();
      syncControlsInPlace();
      void savePromise;
    });

    backdrop.querySelector('#toggle-haptics')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.hapticsEnabled;
      const savePromise = ctx.store.updateSettings({ hapticsEnabled: next });
      if (next) ctx.haptics.tapLight();
      syncControlsInPlace();
      void savePromise;
    });

    backdrop.querySelector('#toggle-autocross')?.addEventListener('click', () => {
      const next = !ctx.store.getState().settings.autoCross;
      ctx.haptics.tapLight();
      const savePromise = ctx.store.updateSettings({ autoCross: next });
      syncControlsInPlace();
      void savePromise;
    });

    if (showWhispersSetting) {
      backdrop.querySelector('#toggle-whispers')?.addEventListener('click', () => {
        if (whisperToggleBusy) return;
        whisperToggleBusy = true;
        ctx.haptics.tapLight();
        void ctx.whispers
          .toggleInSettings(whispersOn)
          .then((outcome) => {
            if (isClosed()) return;
            whispersOn = outcome.enabled;
            whispersOsDenied = outcome.osDenied;
            syncControlsInPlace();
          })
          .finally(() => {
            whisperToggleBusy = false;
          });
      });

      void ctx.whispers.resolveSettingsViewState().then((viewState) => {
        if (isClosed()) return;
        whispersOn = viewState.on;
        whispersOsDenied = viewState.osDenied;
        syncControlsInPlace();
      });
    }

    if (showAtelierCard && !atelierOwned) {
      const atelierOpenBtn = backdrop.querySelector<HTMLButtonElement>('#btn-settings-atelier-open');
      const atelierRestoreBtn = backdrop.querySelector<HTMLButtonElement>('#btn-settings-atelier-restore');
      const atelierStatusEl = backdrop.querySelector<HTMLElement>('#settings-atelier-status');

      atelierOpenBtn?.addEventListener('click', () => {
        if (restoreBusy) return;
        ctx.haptics.tapLight();
        openAtelierPackModal(ctx, stack, {
          stacked: true,
          onUnlocked: (source) => {
            atelierBannerNoteKey =
              source === 'restored' ? 'atelierRestoreSuccess' : 'atelierPurchaseSuccess';
            if (!isClosed()) renderFull();
          },
        });
      });

      atelierRestoreBtn?.addEventListener('click', () => {
        if (restoreBusy || atelierRestoreBtn.disabled) return;
        restoreBusy = true;
        ctx.haptics.tapLight();
        atelierRestoreBtn.disabled = true;
        if (atelierOpenBtn) atelierOpenBtn.disabled = true;
        if (atelierStatusEl) atelierStatusEl.textContent = t(lang, 'atelierRestoring');
        void ctx.purchases
          .restore()
          .then((outcome) => {
            restoreBusy = false;
            if (isClosed()) return;
            if (outcome === 'restored') {
              atelierBannerNoteKey = 'atelierRestoreSuccess';
              ctx.audio.playStoryDiscover();
              ctx.haptics.success();
              renderFull();
              return;
            }
            atelierRestoreBtn.disabled = false;
            if (atelierOpenBtn) atelierOpenBtn.disabled = false;
            if (atelierStatusEl) {
              atelierStatusEl.textContent =
                outcome === 'busy'
                  ? t(lang, 'atelierRestoring')
                  : outcome === 'not_found'
                    ? t(lang, 'atelierRestoreNotFound')
                    : t(lang, 'atelierRestoreUnavailable');
            }
          })
          .catch(() => {
            restoreBusy = false;
            if (isClosed()) return;
            atelierRestoreBtn.disabled = false;
            if (atelierOpenBtn) atelierOpenBtn.disabled = false;
            if (atelierStatusEl) atelierStatusEl.textContent = t(lang, 'atelierRestoreUnavailable');
          });
      });

      void ctx.purchases.refreshProduct().then(() => {
        if (isClosed() || !atelierOpenBtn) return;
        atelierOpenBtn.textContent = formatAtelierUnlockLabel(ctx, lang);
      });
    }

    backdrop.querySelector('#btn-reset-arm')?.addEventListener('click', () => {
      confirmReset = true;
      syncControlsInPlace();
    });

    backdrop.querySelector('#btn-reset-cancel')?.addEventListener('click', () => {
      confirmReset = false;
      syncControlsInPlace();
    });

    backdrop.querySelector('#btn-ad-privacy')?.addEventListener('click', () => {
      ctx.haptics.tapLight();
      ctx.audio.setPaused(true, 'ad');
      void ctx.ads.showPrivacyOptions().finally(() => {
        ctx.audio.setPaused(false, 'ad');
      });
    });

    backdrop.querySelector('#btn-reset-confirm')?.addEventListener('click', () => {
      void ctx.store.resetAllProgress().then(() => {
        close();
        ctx.navigate({ screen: 'home' });
      });
    });

    if (showDebugTools) {
      const solveAllBtn = backdrop.querySelector<HTMLButtonElement>('#btn-debug-solve-all');
      const replayIntroBtn = backdrop.querySelector<HTMLButtonElement>('#btn-debug-replay-intro');
      const testWhisperBtn = backdrop.querySelector<HTMLButtonElement>('#btn-debug-test-whisper');
      const toggleAtelierBtn = backdrop.querySelector<HTMLButtonElement>('#btn-debug-toggle-atelier');
      const resetAllBtn = backdrop.querySelector<HTMLButtonElement>('#btn-debug-reset-all');

      toggleAtelierBtn?.addEventListener('click', () => {
        ctx.haptics.tapLight();
        atelierBannerNoteKey = null;
        void ctx.purchases.setDebugOwned(!ctx.purchases.isOwned()).then(() => {
          if (!isClosed()) renderFull();
        });
      });

      replayIntroBtn?.addEventListener('click', () => {
        ctx.haptics.tapLight();
        close();
        ctx.replayLaunchIntro?.();
      });

      testWhisperBtn?.addEventListener('click', () => {
        if (testWhisperBtn.disabled) return;
        testWhisperBtn.disabled = true;
        ctx.haptics.tapLight();
        void ctx.whispers
          .scheduleDebugTest()
          .then((outcome) => {
            if (isClosed()) return;
            const curLang = resolveLanguage(ctx.store.getState().settings.language);
            testWhisperBtn.textContent = t(
              curLang,
              outcome === 'scheduled' ? 'debugTestWhisperScheduled' : 'debugTestWhisperDenied',
            );
          })
          .finally(() => {
            if (!isClosed()) {
              testWhisperBtn.disabled = false;
            }
          });
      });

      solveAllBtn?.addEventListener('click', () => {
        if (solveAllBtn.disabled) return;
        solveAllBtn.disabled = true;
        if (resetAllBtn) resetAllBtn.disabled = true;
        solveAllBtn.textContent = t(lang, 'btnDebugSolving');
        ctx.haptics.tapLight();

        const allIds = [
          ...ctx.manifest.pieces.map((p) => p.id),
          ...(ctx.manifest.secrets ?? []).map((s) => s.id),
        ];
        void Promise.allSettled(allIds.map((id) => ctx.loader.loadPiece(id)))
          .then((settled) => {
            const loaded = settled
              .filter(
                (r): r is PromiseFulfilledResult<PieceData> => r.status === 'fulfilled',
              )
              .map((r) => r.value);
            return ctx.store.completeAllForDebug(loaded);
          })
          .then(() => {
            close();
            ctx.navigate({ screen: 'home' });
          })
          .catch(() => {
            solveAllBtn.disabled = false;
            if (resetAllBtn) resetAllBtn.disabled = false;
            solveAllBtn.textContent = t(lang, 'btnDebugSolveAll', {
              pieces: totalPieces,
              secrets: totalSecrets,
            });
          });
      });

      resetAllBtn?.addEventListener('click', () => {
        ctx.haptics.tapLight();
        void ctx.notifications.cancelAll();
        void ctx.store
          .resetAllProgress({ includeSecrets: true, resetWhisperPrompt: true })
          .then(() => {
            close();
            ctx.navigate({ screen: 'home' });
          });
      });
    }
  };

  renderFull();
  ctx.overlayRoot.appendChild(backdrop);
}

export function openHowToPlayModal(ctx: AppContext, stack: OverlayStack): void {
  const overlay = mountOverlay(stack, { centered: true });
  if (!overlay) return;
  const { backdrop, close } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);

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

export function openRooftopJournalModal(ctx: AppContext, stack: OverlayStack): void {
  const overlay = mountOverlay(stack, { centered: true });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  const save = ctx.store.getState();
  const lang = resolveLanguage(save.settings.language);

  const buildStoryCounts = (): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const p of ctx.manifest.pieces) {
      const cached = ctx.loader.getCachedPiece(p.id);
      if (cached) counts.set(p.id, cached.storyDetails.length);
    }
    return counts;
  };

  const renderBody = (storyCounts: ReadonlyMap<string, number>) => {
    const stats = computeRooftopJournalStats(ctx.manifest, save, storyCounts);
    const allStoriesKnown = storyCounts.size >= ctx.manifest.pieces.length;
    const storiesValue = allStoriesKnown
      ? `${stats.discoveredStories} / ${stats.totalStories}`
      : `${stats.discoveredStories}`;
    const perfectSub =
      stats.perfectSecrets > 0
        ? t(lang, 'journalPerfectSubWithSecrets', {
            tiles: stats.perfectTiles,
            secrets: stats.perfectSecrets,
          })
        : t(lang, 'journalPerfectSub', { tiles: stats.perfectTiles });
    const robinNote = stats.isSeasonComplete
      ? t(lang, 'journalRobinHomeNote')
      : t(lang, 'journalRobinWaitingNote');

    const isSupporter = save.atelierPackOwned === true;

    backdrop.innerHTML = `
      <div class="ceremony-card journal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'journalTitle'))}">
        ${ghibliCrestSvg()}
        <p class="ceremony-kicker">${escapeHtml(t(lang, 'journalKicker', { season: ctx.manifest.season }))}</p>
        <h2 class="ceremony-title">${escapeHtml(t(lang, 'journalTitle'))}</h2>
        ${isSupporter ? `<span class="perfect-stitch-badge supporter-badge">✦ ${escapeHtml(t(lang, 'journalSupporterBadge'))}</span>` : ''}

        <div class="journal-grid">
          <div class="journal-stat">
            <span class="journal-stat-value">${stats.completedPieces} / ${stats.totalPieces}</span>
            <span class="journal-stat-label">${escapeHtml(t(lang, 'journalPiecesLabel'))}</span>
          </div>
          <div class="journal-stat">
            <span class="journal-stat-value">${stats.solvedTiles} / ${stats.totalTiles}</span>
            <span class="journal-stat-label">${escapeHtml(t(lang, 'journalTilesLabel'))}</span>
          </div>
          <div class="journal-stat">
            <span class="journal-stat-value">✦ ${stats.solvedSecrets} / ${stats.totalSecrets}</span>
            <span class="journal-stat-label">${escapeHtml(t(lang, 'journalSecretsLabel'))}</span>
          </div>
          <div class="journal-stat perfect">
            <span class="journal-stat-value">✦ ${stats.perfectPieces} / ${stats.totalPieces}</span>
            <span class="journal-stat-label">${escapeHtml(t(lang, 'journalPerfectLabel'))}</span>
            <span class="journal-stat-sub">${escapeHtml(perfectSub)}</span>
          </div>
        </div>

        <div class="journal-stories-row">
          <span class="journal-stories-label">${escapeHtml(t(lang, 'journalStoriesLabel'))}</span>
          <span class="journal-stories-value" id="journal-stories-value">${escapeHtml(storiesValue)}</span>
        </div>

        <p class="journal-robin-note ${stats.isSeasonComplete ? 'home' : ''}">${escapeHtml(robinNote)}</p>

        <button class="primary-btn sage" id="btn-journal-close">${escapeHtml(t(lang, 'btnClose'))}</button>
      </div>
    `;

    backdrop.querySelector('#btn-journal-close')?.addEventListener('click', () => {
      ctx.haptics.tapLight();
      close();
    });
  };

  const initialCounts = buildStoryCounts();
  renderBody(initialCounts);
  ctx.overlayRoot.appendChild(backdrop);

  if (initialCounts.size < ctx.manifest.pieces.length) {
    void Promise.allSettled(ctx.manifest.pieces.map((p) => ctx.loader.loadPiece(p.id))).then(
      () => {
        if (isClosed()) return;
        const fullCounts = buildStoryCounts();
        const stats = computeRooftopJournalStats(ctx.manifest, save, fullCounts);
        const storiesEl = backdrop.querySelector<HTMLElement>('#journal-stories-value');
        if (storiesEl && fullCounts.size >= ctx.manifest.pieces.length) {
          storiesEl.textContent = `${stats.discoveredStories} / ${stats.totalStories}`;
        }
      },
    );
  }
}

export function openStoryDiscoverySheet(
  ctx: AppContext,
  stack: OverlayStack,
  piece: PieceData,
  storyIndices: number[],
  onContinue: () => void,
): void {
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const details = storyIndices
    .map((idx) => piece.storyDetails[idx])
    .filter((d): d is NonNullable<typeof d> => d !== undefined);
  if (details.length === 0) {
    onContinue();
    return;
  }

  const overlay = mountOverlay(stack, {
    allowStacking: true,
    dismissOnBackdrop: false,
    onClose: (force) => {
      if (!force) onContinue();
    },
  });
  if (!overlay) return;
  const { backdrop, close } = overlay;

  ctx.audio.playStoryDiscover();
  ctx.haptics.success();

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
    <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'storyDiscoveredHeading'))}">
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

  backdrop.querySelector('#btn-story-continue')?.addEventListener('click', () => close(false));
  ctx.overlayRoot.appendChild(backdrop);
}

export function openPieceHangModal(
  ctx: AppContext,
  stack: OverlayStack,
  piece: PieceData,
  onHang: () => void,
): void {
  const overlay = mountOverlay(stack, {
    centered: true,
    allowStacking: true,
    dismissOnBackdrop: false,
    onClose: (force) => {
      if (!force) onHang();
    },
  });
  if (!overlay) return;
  const { backdrop, close } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);

  ctx.audio.playPieceHang();
  ctx.haptics.success();

  const kicker =
    piece.kind === 'secret'
      ? t(lang, 'secretCompleteKicker')
      : piece.kind === 'memory'
        ? t(lang, 'memoryCompleteKicker')
        : t(lang, 'pieceCompleteKicker');
  const ctaText =
    piece.kind === 'secret' ? t(lang, 'btnPlaceOnWall') : t(lang, 'btnHangOnLine');

  const stageHtml =
    piece.kind === 'secret'
      ? `
        <div class="secret-reveal-stage">
          <img class="secret-reveal-ghibli" src="./art/secrets/${escapeHtml(piece.id)}.png" alt="" aria-hidden="true" />
          <canvas id="ceremony-canvas" class="pixel-canvas secret-reveal-pixel"></canvas>
        </div>
      `
      : piece.completedArt
        ? `
          <div class="ceremony-hang-stage">
            <div class="ceremony-sway">
              <img class="ceremony-completed-art" src="./${escapeHtml(piece.completedArt)}" alt="${escapeHtml(piece.title[lang])}" />
            </div>
          </div>
        `
        : `
          <div class="ceremony-hang-stage">
            <div class="ceremony-sway">
              <canvas id="ceremony-canvas" class="pixel-canvas"></canvas>
            </div>
          </div>
        `;

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(piece.title[lang])}">
      ${ghibliCrestSvg()}
      <p class="ceremony-kicker">${escapeHtml(kicker)}</p>
      <h2 class="ceremony-title">${escapeHtml(piece.title[lang])}</h2>
      <p class="ceremony-subtitle">${escapeHtml(piece.subtitle[lang])}</p>
      ${stageHtml}
      <div class="hem-ticket-card" style="width:100%;text-align:left;">
        <p class="hem-ticket-label">${escapeHtml(t(lang, 'hemTicketLabel'))}</p>
        <p class="hem-ticket-quote">“${escapeHtml(piece.hemTicket[lang])}”</p>
      </div>
      <button class="primary-btn sage" id="btn-hang-done">${escapeHtml(ctaText)}</button>
    </div>
  `;

  renderSecretRevealStage(
    backdrop.querySelector<HTMLCanvasElement>('#ceremony-canvas'),
    piece,
    ctx.palette,
  );

  backdrop.querySelector('#btn-hang-done')?.addEventListener('click', () => close(false));
  ctx.overlayRoot.appendChild(backdrop);
}

export function openOutOfLivesModal(
  ctx: AppContext,
  stack: OverlayStack,
  options: OutOfLivesOptions,
): void {
  let busy = false;
  let pendingAction: 'restart' | 'back' | 'rewarded' | 'atelier' | 'atelier_fresh' | null = null;

  const overlay = mountOverlay(stack, {
    centered: true,
    dismissOnBackdrop: false,
    canClose: () => !busy,
    onClose: (force) => {
      const action = pendingAction ?? (force ? 'force' : 'back');
      if (action === 'restart') options.onRestart();
      else if (action === 'back') options.onBack();
      else if (action === 'atelier') options.onAtelierContinue?.(false);
      else if (action === 'atelier_fresh') options.onAtelierContinue?.(true);
      else if (action === 'rewarded') options.onRewarded?.();
    },
  });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);

  const dismissWith = (action: 'restart' | 'back' | 'rewarded' | 'atelier' | 'atelier_fresh') => {
    pendingAction = action;
    close(true);
  };

  const atelierOwned = Boolean(options.atelierPackOwned);
  const showAtelierUpsell = !atelierOwned && ctx.purchases.isSupported();
  const maxLives = options.maxLives ?? MAX_TILE_MISTAKES;
  const emptyHearts = Array.from({ length: maxLives }, () => lifeHeartSvg(false)).join('');
  const dims = options.gridDims ?? '10×10';
  const bodyKey = atelierOwned
    ? options.pieceKind === 'secret' && options.isSingleTile
      ? 'outOfLivesBodySecretAtelier'
      : options.isSingleTile
        ? 'outOfLivesBodySingleAtelier'
        : 'outOfLivesBodyAtelier'
    : options.pieceKind === 'secret' && options.isSingleTile
      ? 'outOfLivesBodySecret'
      : options.isSingleTile
        ? 'outOfLivesBodySingle'
        : 'outOfLivesBody';

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'outOfLivesTitle'))}">
      ${ghibliCrestSvg()}
      <div class="modal-hearts-row" aria-hidden="true">${emptyHearts}</div>
      <p class="ceremony-kicker madder">${escapeHtml(t(lang, 'outOfLivesKicker', { max: maxLives }))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'outOfLivesTitle'))}</h2>
      <p class="ceremony-subtitle">${escapeHtml(t(lang, bodyKey, { dims }))}</p>
      <p class="modal-ad-status" id="modal-ad-status"></p>
      <div class="modal-action-stack">
        ${
          atelierOwned
            ? `<button class="primary-btn sage" id="btn-lives-atelier">${escapeHtml(t(lang, 'btnAtelierExtraLife'))}</button>`
            : options.offerAd
              ? `<button class="primary-btn sage" id="btn-lives-ad">${escapeHtml(t(lang, 'btnWatchAdExtraLife'))}</button>`
              : ''
        }
        <button class="primary-btn accent" id="btn-lives-restart">${escapeHtml(t(lang, 'btnRestartTile'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-lives-back">${escapeHtml(t(lang, 'btnBack'))}</button>
        ${
          showAtelierUpsell
            ? `<button type="button" class="atelier-upsell-link" id="btn-lives-atelier-upsell">${escapeHtml(formatAtelierLinkLabel(ctx, lang))}</button>`
            : ''
        }
      </div>
    </div>
  `;

  const atelierBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-atelier');
  const adBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-ad');
  const restartBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-restart');
  const backBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-back');
  const upsellBtn = backdrop.querySelector<HTMLButtonElement>('#btn-lives-atelier-upsell');
  const statusEl = backdrop.querySelector<HTMLElement>('#modal-ad-status');

  atelierBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    dismissWith('atelier');
  });

  restartBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    dismissWith('restart');
  });

  backBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    dismissWith('back');
  });

  upsellBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    openAtelierPackModal(ctx, stack, {
      stacked: true,
      onUnlocked: () => {
        if (!isClosed()) dismissWith('atelier_fresh');
      },
    });
  });

  if (!atelierOwned && options.offerAd) {
    bindRewardedAdButton({
      ctx,
      lang,
      adBtn,
      siblingButtons: [restartBtn, backBtn, upsellBtn],
      statusEl,
      dismissedMessageKey: 'adNotCompleted',
      isClosed,
      isBusy: () => busy,
      setBusy: (next) => {
        busy = next;
      },
      onRewarded: () => dismissWith('rewarded'),
    });
  }

  ctx.overlayRoot.appendChild(backdrop);
}

export function openHintAdModal(
  ctx: AppContext,
  stack: OverlayStack,
  options: HintAdOptions,
): void {
  let busy = false;
  const overlay = mountOverlay(stack, {
    centered: true,
    canClose: () => !busy,
  });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const showAtelierUpsell = !ctx.purchases.isOwned() && ctx.purchases.isSupported();

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'hintAdTitle'))}">
      ${ghibliCrestSvg()}
      <div class="modal-hint-emblem" aria-hidden="true">
        <img class="modal-hint-icon" src="./art/icons/icon-hint.png" alt="" />
      </div>
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'hintAdKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'hintAdTitle'))}</h2>
      <p class="ceremony-subtitle">${escapeHtml(t(lang, 'hintAdBody', { dims: options.gridDims ?? '10×10' }))}</p>
      <p class="modal-ad-status" id="modal-hint-ad-status"></p>
      <div class="modal-action-stack">
        <button class="primary-btn sage" id="btn-hint-watch-ad">${escapeHtml(t(lang, 'btnWatchAdHint'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-hint-cancel">${escapeHtml(t(lang, 'btnCancel'))}</button>
        ${
          showAtelierUpsell
            ? `<button type="button" class="atelier-upsell-link" id="btn-hint-atelier-upsell">${escapeHtml(formatAtelierLinkLabel(ctx, lang))}</button>`
            : ''
        }
      </div>
    </div>
  `;

  const adBtn = backdrop.querySelector<HTMLButtonElement>('#btn-hint-watch-ad');
  const cancelBtn = backdrop.querySelector<HTMLButtonElement>('#btn-hint-cancel');
  const upsellBtn = backdrop.querySelector<HTMLButtonElement>('#btn-hint-atelier-upsell');
  const statusEl = backdrop.querySelector<HTMLElement>('#modal-hint-ad-status');

  cancelBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    close(false);
  });

  upsellBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    openAtelierPackModal(ctx, stack, {
      stacked: true,
      onUnlocked: () => {
        if (!isClosed()) {
          close(true);
          options.onAtelierUnlocked?.();
        }
      },
    });
  });

  bindRewardedAdButton({
    ctx,
    lang,
    adBtn,
    siblingButtons: [cancelBtn, upsellBtn],
    statusEl,
    dismissedMessageKey: 'hintAdNotCompleted',
    isClosed,
    isBusy: () => busy,
    setBusy: (next) => {
      busy = next;
    },
    onRewarded: () => {
      close(true);
      options.onRewarded?.();
    },
  });

  ctx.overlayRoot.appendChild(backdrop);
}

export function openSecretUnlockModal(
  ctx: AppContext,
  stack: OverlayStack,
  options: SecretUnlockOptions,
): void {
  let busy = false;
  const overlay = mountOverlay(stack, {
    centered: true,
    canClose: () => !busy,
  });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const canWatchAd = Boolean(options.offerAd);
  const showAtelierUpsell = !ctx.purchases.isOwned() && ctx.purchases.isSupported();
  const titleText = t(lang, 'secretSilhouetteTitle', { order: options.orderIndex });
  const tileCount = options.tileCount ?? 1;
  const isMultiTile = tileCount > 1;
  const dims = options.dimsLabel ?? (isMultiTile ? '30×30' : '15×15');
  const isSeasonGiftMulti = isMultiTile && Boolean(options.unlockWithSeasonComplete);
  const bodyText = isSeasonGiftMulti
    ? canWatchAd
      ? t(lang, 'secretUnlockMultiBody', { dims, total: tileCount })
      : t(lang, 'secretUnlockMultiNoAdBody', { dims, total: tileCount })
    : canWatchAd
      ? t(lang, 'secretUnlockBody')
      : t(lang, 'secretUnlockNoAdBody');
  const watchBtnLabel = isMultiTile
    ? t(lang, 'btnWatchAdSecretMulti', { dims })
    : t(lang, 'btnWatchAdSecret');

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(titleText)}">
      ${ghibliCrestSvg()}
      <div class="secret-modal-emblem" aria-hidden="true">
        <img class="secret-modal-silhouette" src="./art/secrets/${escapeHtml(options.secretId)}.png" alt="" />
      </div>
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'secretUnlockKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(titleText)}</h2>
      <p class="ceremony-subtitle">${escapeHtml(bodyText)}</p>
      <p class="modal-ad-status" id="modal-secret-ad-status"></p>
      <div class="modal-action-stack">
        ${
          canWatchAd
            ? `<button class="primary-btn sage" id="btn-secret-watch-ad">${escapeHtml(watchBtnLabel)}</button>`
            : ''
        }
        <button class="secondary-btn" style="width:100%;" id="btn-secret-cancel">${escapeHtml(t(lang, 'btnLeaveForNow'))}</button>
        ${
          showAtelierUpsell
            ? `<button type="button" class="atelier-upsell-link" id="btn-secret-atelier-upsell">${escapeHtml(formatAtelierLinkLabel(ctx, lang))}</button>`
            : ''
        }
      </div>
    </div>
  `;

  const adBtn = backdrop.querySelector<HTMLButtonElement>('#btn-secret-watch-ad');
  const cancelBtn = backdrop.querySelector<HTMLButtonElement>('#btn-secret-cancel');
  const upsellBtn = backdrop.querySelector<HTMLButtonElement>('#btn-secret-atelier-upsell');
  const statusEl = backdrop.querySelector<HTMLElement>('#modal-secret-ad-status');

  cancelBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    close(false);
  });

  upsellBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    openAtelierPackModal(ctx, stack, {
      stacked: true,
      onUnlocked: () => {
        if (!isClosed()) {
          close(true);
          options.onAtelierUnlocked?.();
        }
      },
    });
  });

  if (canWatchAd) {
    bindRewardedAdButton({
      ctx,
      lang,
      adBtn,
      siblingButtons: [cancelBtn, upsellBtn],
      statusEl,
      dismissedMessageKey: 'secretAdNotCompleted',
      isClosed,
      isBusy: () => busy,
      setBusy: (next) => {
        busy = next;
      },
      onRewarded: () => {
        close(true);
        options.onRewarded?.();
      },
    });
  }

  ctx.overlayRoot.appendChild(backdrop);
}

export function openSecretInspectModal(
  ctx: AppContext,
  stack: OverlayStack,
  piece: PieceData,
  onReplay: () => void,
): void {
  const overlay = mountOverlay(stack, { centered: true });
  if (!overlay) return;
  const { backdrop, close } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);
  const isPerfect = isPiecePerfect(
    { tileCount: piece.tiles.length },
    ctx.store.getState().pieces[piece.id],
  );

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(piece.title[lang])}">
      ${ghibliCrestSvg()}
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'secretCompleteKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(piece.title[lang])}</h2>
      <p class="ceremony-subtitle">${escapeHtml(piece.subtitle[lang])}</p>
      ${isPerfect ? `<span class="perfect-stitch-badge">✦ ${escapeHtml(t(lang, 'perfectBadge'))}</span>` : ''}
      <div class="secret-reveal-stage">
        <img class="secret-reveal-ghibli" src="./art/secrets/${escapeHtml(piece.id)}.png" alt="" aria-hidden="true" />
        <canvas id="secret-inspect-canvas" class="pixel-canvas secret-reveal-pixel"></canvas>
      </div>
      <div class="hem-ticket-card" style="width:100%;text-align:left;">
        <p class="hem-ticket-label">${escapeHtml(t(lang, 'hemTicketLabel'))}</p>
        <p class="hem-ticket-quote">“${escapeHtml(piece.hemTicket[lang])}”</p>
      </div>
      <div class="modal-action-stack">
        <button class="primary-btn accent" id="btn-secret-replay">${escapeHtml(t(lang, 'btnReplaySecret'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-secret-close">${escapeHtml(t(lang, 'btnClose'))}</button>
      </div>
    </div>
  `;

  renderSecretRevealStage(
    backdrop.querySelector<HTMLCanvasElement>('#secret-inspect-canvas'),
    piece,
    ctx.palette,
  );

  backdrop.querySelector('#btn-secret-replay')?.addEventListener('click', () => {
    ctx.haptics.tapLight();
    close();
    onReplay();
  });
  backdrop.querySelector('#btn-secret-close')?.addEventListener('click', () => {
    ctx.haptics.tapLight();
    close();
  });

  ctx.overlayRoot.appendChild(backdrop);
}

export function openWhisperInviteModal(ctx: AppContext, stack: OverlayStack): void {
  let busy = false;
  let handled = false;
  const overlay = mountOverlay(stack, {
    centered: true,
    canClose: () => !busy,
    onClose: () => {
      if (!handled) {
        handled = true;
        void ctx.whispers.dismissInvite();
      }
    },
  });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);

  backdrop.innerHTML = `
    <div class="ceremony-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'whisperInviteTitle'))}">
      ${ghibliCrestSvg()}
      <div class="whisper-invite-emblem" aria-hidden="true">
        <img class="whisper-invite-pin" src="./art/props/clothespin.png" alt="" />
      </div>
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'whisperInviteKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'whisperInviteTitle'))}</h2>
      <p class="ceremony-subtitle">${escapeHtml(t(lang, 'whisperInviteBody'))}</p>
      <p class="modal-ad-status" id="whisper-invite-status"></p>
      <div class="modal-action-stack">
        <button class="primary-btn sage" id="btn-whisper-accept">${escapeHtml(t(lang, 'btnWhisperInviteAccept'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-whisper-decline">${escapeHtml(t(lang, 'btnWhisperInviteDecline'))}</button>
      </div>
    </div>
  `;

  const acceptBtn = backdrop.querySelector<HTMLButtonElement>('#btn-whisper-accept');
  const declineBtn = backdrop.querySelector<HTMLButtonElement>('#btn-whisper-decline');
  const statusEl = backdrop.querySelector<HTMLElement>('#whisper-invite-status');

  acceptBtn?.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    handled = true;
    ctx.haptics.tapLight();
    acceptBtn.disabled = true;
    if (declineBtn) declineBtn.disabled = true;

    void ctx.whispers
      .acceptInvite()
      .then((outcome) => {
        if (isClosed()) return;
        busy = false;
        if (outcome === 'granted') {
          close(true);
          return;
        }
        if (statusEl) {
          statusEl.textContent = t(lang, 'whisperInviteDeniedNote');
        }
        if (declineBtn) {
          declineBtn.disabled = false;
          declineBtn.textContent = t(lang, 'btnClose');
        }
      })
      .catch(() => {
        if (isClosed()) return;
        busy = false;
        close(true);
      });
  });

  declineBtn?.addEventListener('click', () => {
    if (busy) return;
    handled = true;
    ctx.haptics.tapLight();
    void ctx.whispers.dismissInvite();
    close(true);
  });

  ctx.overlayRoot.appendChild(backdrop);
}

export function openAtelierPackModal(
  ctx: AppContext,
  stack: OverlayStack,
  options?: AtelierPackModalOptions,
): void {
  let busy = false;
  const overlay = mountOverlay(stack, {
    centered: true,
    allowStacking: Boolean(options?.stacked),
    canClose: () => !busy,
  });
  if (!overlay) return;
  const { backdrop, close, isClosed } = overlay;
  const lang = resolveLanguage(ctx.store.getState().settings.language);

  backdrop.innerHTML = `
    <div class="ceremony-card atelier-modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(lang, 'atelierPackTitle'))}">
      ${ghibliCrestSvg()}
      <div class="atelier-modal-seal" aria-hidden="true">
        ${cervoCraftSealImg({ size: 64, className: 'atelier-modal-seal-img' })}
      </div>
      <p class="ceremony-kicker">${escapeHtml(t(lang, 'atelierPackKicker'))}</p>
      <h2 class="ceremony-title">${escapeHtml(t(lang, 'atelierPackTitle'))}</h2>
      <ul class="atelier-perks-list">
        <li><span class="atelier-perk-star" aria-hidden="true">✦</span><span>${escapeHtml(t(lang, 'atelierPackPerkSecrets'))}</span></li>
        <li><span class="atelier-perk-star" aria-hidden="true">✦</span><span>${escapeHtml(t(lang, 'atelierPackPerkHints'))}</span></li>
        <li><span class="atelier-perk-star" aria-hidden="true">✦</span><span>${escapeHtml(t(lang, 'atelierPackPerkLives'))}</span></li>
        <li><span class="atelier-perk-star" aria-hidden="true">✦</span><span>${escapeHtml(t(lang, 'atelierPackPerkSupporter'))}</span></li>
      </ul>
      <p class="modal-ad-status" id="atelier-modal-status"></p>
      <div class="modal-action-stack">
        <button class="primary-btn accent" id="btn-atelier-buy">${escapeHtml(formatAtelierUnlockLabel(ctx, lang))}</button>
        <button type="button" class="atelier-restore-btn" id="btn-atelier-restore">${escapeHtml(t(lang, 'btnRestorePurchases'))}</button>
        <button class="secondary-btn" style="width:100%;" id="btn-atelier-close">${escapeHtml(t(lang, 'btnLeaveForNow'))}</button>
      </div>
    </div>
  `;

  const buyBtn = backdrop.querySelector<HTMLButtonElement>('#btn-atelier-buy');
  const restoreBtn = backdrop.querySelector<HTMLButtonElement>('#btn-atelier-restore');
  const closeBtn = backdrop.querySelector<HTMLButtonElement>('#btn-atelier-close');
  const statusEl = backdrop.querySelector<HTMLElement>('#atelier-modal-status');

  const setDisabled = (disabled: boolean) => {
    if (buyBtn) buyBtn.disabled = disabled;
    if (restoreBtn) restoreBtn.disabled = disabled;
    if (closeBtn) closeBtn.disabled = disabled;
  };

  void ctx.purchases.refreshProduct().then(() => {
    if (isClosed() || !buyBtn) return;
    buyBtn.textContent = formatAtelierUnlockLabel(ctx, lang);
  });

  buyBtn?.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    ctx.haptics.tapLight();
    setDisabled(true);
    if (statusEl) statusEl.textContent = t(lang, 'atelierPurchasing');

    void ctx.purchases
      .purchase()
      .then((outcome) => {
        if (isClosed()) return;
        busy = false;
        if (outcome === 'purchased') {
          ctx.audio.playStoryDiscover();
          ctx.haptics.success();
          close(true);
          options?.onUnlocked?.('purchased');
          return;
        }
        setDisabled(false);
        if (statusEl) {
          statusEl.textContent =
            outcome === 'busy'
              ? t(lang, 'atelierPurchasing')
              : outcome === 'pending'
                ? t(lang, 'atelierPurchasePending')
                : outcome === 'cancelled'
                  ? t(lang, 'atelierPurchaseCancelled')
                  : t(lang, 'atelierPurchaseUnavailable');
        }
      })
      .catch(() => {
        if (isClosed()) return;
        busy = false;
        setDisabled(false);
        if (statusEl) statusEl.textContent = t(lang, 'atelierPurchaseUnavailable');
      });
  });

  restoreBtn?.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    ctx.haptics.tapLight();
    setDisabled(true);
    if (statusEl) statusEl.textContent = t(lang, 'atelierRestoring');

    void ctx.purchases
      .restore()
      .then((outcome) => {
        if (isClosed()) return;
        busy = false;
        if (outcome === 'restored') {
          ctx.audio.playStoryDiscover();
          ctx.haptics.success();
          close(true);
          options?.onUnlocked?.('restored');
          return;
        }
        setDisabled(false);
        if (statusEl) {
          statusEl.textContent =
            outcome === 'busy'
              ? t(lang, 'atelierRestoring')
              : outcome === 'not_found'
                ? t(lang, 'atelierRestoreNotFound')
                : t(lang, 'atelierRestoreUnavailable');
        }
      })
      .catch(() => {
        if (isClosed()) return;
        busy = false;
        setDisabled(false);
        if (statusEl) statusEl.textContent = t(lang, 'atelierRestoreUnavailable');
      });
  });

  closeBtn?.addEventListener('click', () => {
    if (busy) return;
    ctx.haptics.tapLight();
    close(false);
  });

  ctx.overlayRoot.appendChild(backdrop);
}
