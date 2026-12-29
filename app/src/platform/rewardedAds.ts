import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  MaxAdContentRating,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

export type RewardedAdOutcome = 'rewarded' | 'dismissed' | 'unavailable';

export interface RewardedAdService {
  isAvailable(): boolean;
  isTestMode(): boolean;
  preload(): Promise<void>;
  showRewardedAd(onProgress?: (secondsRemaining: number) => void): Promise<RewardedAdOutcome>;
}

// Google's official public test Rewarded Ad Unit IDs (safe for development / test APKs)
const GOOGLE_TEST_REWARDED_ANDROID = 'ca-app-pub-3940256099942544/5224354917';
const GOOGLE_TEST_REWARDED_IOS = 'ca-app-pub-3940256099942544/1712485313';

function resolveAdConfig(): { adId: string; isTesting: boolean } {
  const platform = Capacitor.getPlatform();
  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  const prodId =
    platform === 'ios'
      ? env.VITE_ADMOB_IOS_REWARDED_ID?.trim()
      : env.VITE_ADMOB_ANDROID_REWARDED_ID?.trim();

  if (prodId) {
    return { adId: prodId, isTesting: false };
  }
  return {
    adId: platform === 'ios' ? GOOGLE_TEST_REWARDED_IOS : GOOGLE_TEST_REWARDED_ANDROID,
    isTesting: true,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('ad_timeout')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function createNativeAdMobService(): RewardedAdService {
  const { adId, isTesting } = resolveAdConfig();
  let initialized = false;
  let initPromise: Promise<boolean> | null = null;
  let prepared = false;
  let preparePromise: Promise<boolean> | null = null;

  async function ensureInitialized(): Promise<boolean> {
    if (initialized) return true;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        await withTimeout(
          AdMob.initialize({
            initializeForTesting: isTesting,
            maxAdContentRating: MaxAdContentRating.General,
          }),
          6000,
        );
        initialized = true;
        return true;
      } catch {
        return false;
      } finally {
        initPromise = null;
      }
    })();

    return initPromise;
  }

  async function ensurePrepared(): Promise<boolean> {
    if (prepared) return true;
    if (preparePromise) return preparePromise;

    preparePromise = (async () => {
      const ok = await ensureInitialized();
      if (!ok) return false;
      try {
        await withTimeout(
          AdMob.prepareRewardVideoAd({
            adId,
            isTesting,
            npa: true,
            immersiveMode: true,
          }),
          10000,
        );
        prepared = true;
        return true;
      } catch {
        prepared = false;
        return false;
      } finally {
        preparePromise = null;
      }
    })();

    return preparePromise;
  }

  let activeShowPromise: Promise<RewardedAdOutcome> | null = null;

  return {
    isAvailable: () => true,
    isTestMode: () => isTesting,
    async preload(): Promise<void> {
      await ensurePrepared();
    },
    async showRewardedAd(): Promise<RewardedAdOutcome> {
      if (activeShowPromise) return activeShowPromise;

      const run = (async (): Promise<RewardedAdOutcome> => {
        const ready = await ensurePrepared();
        if (!ready) return 'unavailable';

        // Consume prepared flag up front so subsequent attempts prepare a fresh ad
        prepared = false;

        return new Promise<RewardedAdOutcome>((resolve) => {
          let settled = false;
          let earned = false;
          const handles: PluginListenerHandle[] = [];
          const safetyTimer = setTimeout(() => finish(earned ? 'rewarded' : 'unavailable'), 90000);

          const cleanup = () => {
            clearTimeout(safetyTimer);
            for (const h of handles) {
              void h.remove().catch(() => {});
            }
            handles.length = 0;
          };

          const finish = (outcome: RewardedAdOutcome) => {
            if (settled) return;
            settled = true;
            cleanup();
            // Warm the next rewarded ad quietly in the background
            void ensurePrepared();
            resolve(outcome);
          };

          const registerListener = async (
            register: Promise<PluginListenerHandle>,
          ): Promise<boolean> => {
            const handle = await register;
            if (settled) {
              void handle.remove().catch(() => {});
              return false;
            }
            handles.push(handle);
            return true;
          };

          void (async () => {
            try {
              const ok1 = await registerListener(
                AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
                  earned = true;
                }),
              );
              if (!ok1) return;

              const ok2 = await registerListener(
                AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
                  finish(earned ? 'rewarded' : 'dismissed');
                }),
              );
              if (!ok2) return;

              const ok3 = await registerListener(
                AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
                  finish('unavailable');
                }),
              );
              if (!ok3) return;

              // Note: on Android, showRewardVideoAd() only resolves on reward; Dismissed settles early closes!
              AdMob.showRewardVideoAd().then(
                () => {
                  earned = true;
                },
                () => {
                  finish('unavailable');
                },
              );
            } catch {
              finish('unavailable');
            }
          })();
        });
      })();

      activeShowPromise = run.finally(() => {
        activeShowPromise = null;
      });
      return activeShowPromise;
    },
  };
}

function createDevWebPreviewAdService(): RewardedAdService {
  let activeShowPromise: Promise<RewardedAdOutcome> | null = null;
  return {
    isAvailable: () => true,
    isTestMode: () => true,
    async preload(): Promise<void> {
      // No-op in local web preview
    },
    async showRewardedAd(onProgress?: (secondsRemaining: number) => void): Promise<RewardedAdOutcome> {
      if (activeShowPromise) return activeShowPromise;
      const run = (async (): Promise<RewardedAdOutcome> => {
        for (let sec = 3; sec >= 1; sec--) {
          onProgress?.(sec);
          await new Promise<void>((resolve) => setTimeout(resolve, 1000));
        }
        return 'rewarded';
      })();
      activeShowPromise = run.finally(() => {
        activeShowPromise = null;
      });
      return activeShowPromise;
    },
  };
}

export function createRewardedAdService(): RewardedAdService {
  if (Capacitor.isNativePlatform()) {
    return createNativeAdMobService();
  }
  const isDev = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
  if (isDev) {
    return createDevWebPreviewAdService();
  }
  return {
    isAvailable: () => false,
    isTestMode: () => false,
    async preload(): Promise<void> {},
    async showRewardedAd(): Promise<RewardedAdOutcome> {
      return 'unavailable';
    },
  };
}
