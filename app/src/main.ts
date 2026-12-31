import '@fontsource/fraunces/latin-400-italic.css';
import '@fontsource/fraunces/latin-ext-400-italic.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/fraunces/latin-ext-600.css';
import '@fontsource/fraunces/latin-700.css';
import '@fontsource/fraunces/latin-ext-700.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-ext-500.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-ext-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-ext-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-ext-800.css';
import './ui/styles/tokens.css';
import './ui/styles/app.css';
import { Capacitor } from '@capacitor/core';
import { AudioFileMusicBackend, GenerativeMusicBackend } from './audio/musicEngine';
import { ProceduralAudioEngine } from './audio/proceduralAudio';
import { PortfolioLoader } from './data/portfolioLoader';
import { getActivePieceId } from './engine/progression';
import { detectDeviceLanguage, resolveLanguage, t } from './i18n/strings';
import { createHapticsService } from './platform/haptics';
import { hideNativeSplash, initPlatformLifecycle } from './platform/lifecycle';
import { createNotificationService, type WhisperTapTarget } from './platform/notifications';
import { createPurchaseService } from './platform/purchases';
import { createRewardedAdService } from './platform/rewardedAds';
import { createPlatformStorageAdapter } from './platform/storage';
import { GameStore } from './state/gameStore';
import { loadSaveState } from './state/persistence';
import { HomeScreen } from './ui/homeScreen';
import { escapeHtml } from './ui/html';
import { mountLaunchIntro, type LaunchIntroHandle } from './ui/launchIntro';
import { createOverlayController } from './ui/overlays';
import { PieceScreen } from './ui/pieceScreen';
import { createPurchaseCoordinator } from './ui/purchaseCoordinator';
import { AppRouter, type AppContext } from './ui/router';
import { SolveScreen } from './ui/solveScreen';
import { createWhisperCoordinator, resolveWhisperTapRoute } from './ui/whisperCoordinator';

const DEFAULT_ROOFTOP_TRACK_URL = './audio/Terrace_at_Noon.mp3';
const AUDIO_TRACKS = {
  calm: { rooftopUrl: './audio/Terrace_at_Noon.mp3' },
  lively: { rooftopUrl: './audio/Paper_Planes_at_Dawn.mp3' },
} as const;

function registerWebOnlyServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (Capacitor.isNativePlatform()) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  const register = () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline SW registration is best-effort in web/PWA mode
    });
  };

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}

async function bootstrap(): Promise<void> {
  const mountRoot = document.getElementById('app');
  if (!mountRoot) return;

  const frame = document.createElement('main');
  frame.className = 'app-frame';

  const screenHost = document.createElement('div');
  screenHost.className = 'screen-host';

  const overlayRoot = document.createElement('div');
  frame.appendChild(screenHost);
  frame.appendChild(overlayRoot);
  mountRoot.innerHTML = '';
  mountRoot.appendChild(frame);

  const initialLang = detectDeviceLanguage();
  screenHost.innerHTML = '<div class="loading-state" aria-busy="true"></div>';

  try {
    const loader = new PortfolioLoader(window.fetch.bind(window), './portfolio');
    const storage = createPlatformStorageAdapter();
    const notifications = createNotificationService();

    // Register cold-start notification tap listener before loading assets so HomeScreen mounts once on the tapped target
    let pendingColdTapTarget: WhisperTapTarget | null = null;
    let liveTapHandler: ((target: WhisperTapTarget) => void) | null = null;
    const tapListenerReady = notifications.onNotificationTap((target) => {
      if (liveTapHandler) {
        liveTapHandler(target);
      } else {
        pendingColdTapTarget = target;
      }
    });

    const [palette, manifest, initialSave] = await Promise.all([
      loader.loadPalette(),
      loader.loadManifest(),
      loadSaveState(storage, 'auto'),
      tapListenerReady,
    ]);

    const store = new GameStore(manifest, initialSave, storage);
    const audio = new ProceduralAudioEngine({
      soundEnabled: initialSave.settings.soundEnabled,
      breezeEnabled: initialSave.settings.breezeEnabled,
      musicEnabled: initialSave.settings.musicEnabled,
      musicMood: initialSave.settings.musicMood,
      musicBackend: new AudioFileMusicBackend({
        rooftopUrl: DEFAULT_ROOFTOP_TRACK_URL,
        initialMood: initialSave.settings.musicMood,
        tracks: AUDIO_TRACKS,
        fallbackBackend: new GenerativeMusicBackend(),
      }),
    });

    // Wake AudioContext cleanly on the very first touch/click/key gesture anywhere in the app
    const unlockOnGesture = () => {
      audio.unlock();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { capture: true, passive: true });
    window.addEventListener('keydown', unlockOnGesture, { capture: true, passive: true });
    const haptics = createHapticsService(initialSave.settings.hapticsEnabled);
    const ads = createRewardedAdService();
    const purchaseService = createPurchaseService();
    const purchases = createPurchaseCoordinator({ store, purchases: purchaseService });
    const whispers = createWhisperCoordinator({ manifest, store, notifications });

    // Start silent store entitlement sync first, then fetch live price only if still unowned (avoids Android BillingClient contention)
    void purchases.startInitialSync().finally(() => {
      if (store.getState().atelierPackOwned !== true) {
        void purchases.refreshProduct();
      }
    });

    // Reactively sync HTML lang, audio settings, haptics, and whisper disable cleanup from the store
    let activeResolvedLang = resolveLanguage(initialSave.settings.language);
    let prevWhispersEnabled = initialSave.settings.whispersEnabled;
    document.documentElement.lang = activeResolvedLang;
    store.subscribe((state) => {
      activeResolvedLang = resolveLanguage(state.settings.language);
      document.documentElement.lang = activeResolvedLang;
      audio.syncSettings({
        soundEnabled: state.settings.soundEnabled,
        breezeEnabled: state.settings.breezeEnabled,
        musicEnabled: state.settings.musicEnabled,
        musicMood: state.settings.musicMood,
      });
      haptics.setEnabled(state.settings.hapticsEnabled);
      if (prevWhispersEnabled && !state.settings.whispersEnabled) {
        void notifications.cancelAll();
      }
      prevWhispersEnabled = state.settings.whispersEnabled;
    });

    const router = new AppRouter(screenHost, (route, ctx) => {
      if (route.screen === 'piece') {
        return new PieceScreen(ctx, route.pieceId);
      }
      if (route.screen === 'solve') {
        return new SolveScreen(ctx, route.pieceId, route.tileIndex, route.isReplay);
      }
      return new HomeScreen(ctx, route.focusPieceId, route.focusSlotX);
    });

    let activeIntro: LaunchIntroHandle | null = null;
    let adsPreloadStarted = false;
    const triggerAdsPreloadOnce = () => {
      if (adsPreloadStarted || !ads.isAvailable()) return;
      adsPreloadStarted = true;
      void purchases.waitForInitialSync(2000).then(() => {
        if (store.getState().atelierPackOwned === true) return;
        void ads.preload();
      });
    };
    const playLaunchIntro = (preloadAfter: boolean = false) => {
      activeIntro?.destroy();
      activeIntro = mountLaunchIntro(frame, {
        onSkipGesture: () => audio.unlock(),
        onFinish: () => {
          activeIntro = null;
          if (preloadAfter) {
            triggerAdsPreloadOnce();
          }
        },
      });
    };

    const ctx: AppContext = {
      loader,
      palette,
      manifest,
      store,
      audio,
      haptics,
      ads,
      purchases,
      notifications,
      whispers,
      overlayRoot,
      session: {
        seasonBannerDismissed: false,
        preferPixelArt: false,
        pendingWhisperInvite: false,
      },
      navigate: (route) => router.navigate(route),
      goBack: () => router.goBack(),
      hasActiveOverlay: () => router.hasActiveOverlay(),
      replayLaunchIntro: () => playLaunchIntro(false),
      modals: null as unknown as ReturnType<typeof createOverlayController>,
    };
    ctx.modals = createOverlayController(ctx, router);

    router.attachContext(ctx);

    const activePieceId = getActivePieceId(manifest, initialSave);
    const defaultHomeRoute = { screen: 'home' as const, focusPieceId: activePieceId };
    const initialRoute = pendingColdTapTarget
      ? (resolveWhisperTapRoute(
          pendingColdTapTarget,
          defaultHomeRoute,
          manifest,
          initialSave,
        ) ?? defaultHomeRoute)
      : defaultHomeRoute;
    pendingColdTapTarget = null;
    router.navigate(initialRoute);
    void whispers.clearOnForeground();
    liveTapHandler = (target) => {
      void whispers.clearOnForeground();
      const nextRoute = resolveWhisperTapRoute(
        target,
        router.getRoute(),
        manifest,
        store.getState(),
      );
      if (nextRoute) {
        router.navigate(nextRoute);
      }
    };
    // Defer AdMob UMP consent & preload until right after the launch intro completes so no GDPR modal interrupts the intro
    playLaunchIntro(true);
    registerWebOnlyServiceWorker();
    void hideNativeSplash();

    void initPlatformLifecycle({
      onBack: () => router.goBack(),
      onBackground: () => {
        audio.setPaused(true, 'lifecycle');
        void store.flush();
        void whispers.syncForBackground();
      },
      onForeground: () => {
        audio.setPaused(false, 'lifecycle');
        void whispers.clearOnForeground();
        void purchases.syncEntitlements();
        const nextResolved = resolveLanguage(store.getState().settings.language);
        if (nextResolved !== activeResolvedLang) {
          activeResolvedLang = nextResolved;
          document.documentElement.lang = nextResolved;
          store.notifyLocaleChange();
        }
      },
    }).catch(() => {
      // Native lifecycle listeners are best-effort and must never block gameplay
    });
  } catch (err) {
    console.error('Line Dry bootstrap failed:', err);
    screenHost.innerHTML = `<div class="loading-state">${escapeHtml(t(initialLang, 'loadingError'))}</div>`;
  } finally {
    void hideNativeSplash();
  }
}

void bootstrap();
