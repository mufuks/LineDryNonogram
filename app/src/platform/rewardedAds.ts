import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  MaxAdContentRating,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

export type RewardedAdOutcome = 'rewarded' | 'dismissed' | 'unavailable';

export interface ConsentInfoSnapshot {
  status: AdmobConsentStatus | string;
  isConsentFormAvailable?: boolean;
  canRequestAds?: boolean;
  privacyOptionsRequirementStatus?: 'REQUIRED' | 'NOT_REQUIRED' | 'UNKNOWN' | string;
}

export interface RewardedAdService {
  isAvailable(): boolean;
  isPrivacyOptionsRequired(): boolean;
  showPrivacyOptions(): Promise<boolean>;
  preload(): Promise<void>;
  showRewardedAd(onProgress?: (secondsRemaining: number) => void): Promise<RewardedAdOutcome>;
}

export interface RewardedAdBridge {
  initialize(options: {
    initializeForTesting: boolean;
    maxAdContentRating: MaxAdContentRating;
  }): Promise<void>;
  prepareRewardVideoAd(options: {
    adId: string;
    isTesting: boolean;
    npa: boolean;
    immersiveMode: boolean;
  }): Promise<unknown>;
  showRewardVideoAd(): Promise<unknown>;
  requestConsentInfo?(options?: { tagForUnderAgeOfConsent?: boolean }): Promise<ConsentInfoSnapshot>;
  showConsentForm?(): Promise<ConsentInfoSnapshot>;
  showPrivacyOptionsForm?(): Promise<void>;
  addListener(
    eventName: RewardAdPluginEvents,
    listenerFunc: () => void,
  ): Promise<PluginListenerHandle>;
}

export interface RewardedAdEnv {
  isNative?: boolean;
  platform?: string;
  isDev?: boolean;
  adMob?: RewardedAdBridge;
  androidAdId?: string;
  iosAdId?: string;
  safetyTimeoutMs?: number;
}

// Google's official public test Rewarded Ad Unit IDs (safe for development / test APKs)
const GOOGLE_TEST_REWARDED_ANDROID = 'ca-app-pub-3940256099942544/5224354917';
const GOOGLE_TEST_REWARDED_IOS = 'ca-app-pub-3940256099942544/1712485313';

function resolveAdConfig(env?: RewardedAdEnv): { adId: string; isTesting: boolean } {
  const platform = env?.platform ?? Capacitor.getPlatform();
  const androidId = env?.androidAdId ?? import.meta.env?.VITE_ADMOB_ANDROID_REWARDED_ID;
  const iosId = env?.iosAdId ?? import.meta.env?.VITE_ADMOB_IOS_REWARDED_ID;
  const prodId = (platform === 'ios' ? iosId : androidId)?.trim();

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

function createNativeAdMobService(env?: RewardedAdEnv): RewardedAdService {
  const { adId, isTesting } = resolveAdConfig(env);
  const adMob: RewardedAdBridge = env?.adMob ?? (AdMob as unknown as RewardedAdBridge);
  const safetyTimeoutMs = env?.safetyTimeoutMs ?? 90000;
  let consentChecked = false;
  let consentPromise: Promise<boolean> | null = null;
  let canRequestAds = true;
  let privacyOptionsRequired = false;
  let initialized = false;
  let initPromise: Promise<boolean> | null = null;
  let prepared = false;
  let preparePromise: Promise<boolean> | null = null;

  async function ensureConsentGathered(): Promise<boolean> {
    if (consentChecked) return canRequestAds;
    if (consentPromise) return consentPromise;

    consentPromise = (async () => {
      if (typeof adMob.requestConsentInfo !== 'function') {
        consentChecked = true;
        canRequestAds = true;
        privacyOptionsRequired = false;
        return true;
      }

      try {
        let info = await withTimeout(
          adMob.requestConsentInfo({ tagForUnderAgeOfConsent: false }),
          6000,
        );
        if (
          info.isConsentFormAvailable &&
          info.status === AdmobConsentStatus.REQUIRED &&
          typeof adMob.showConsentForm === 'function'
        ) {
          info = await withTimeout(adMob.showConsentForm(), 60000);
        }
        privacyOptionsRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
        canRequestAds = info.canRequestAds !== false;
        consentChecked = true;
        return canRequestAds;
      } catch {
        // Offline or UMP unconfigured during local testing: stay resilient without blocking play
        privacyOptionsRequired = false;
        canRequestAds = true;
        return true;
      } finally {
        consentPromise = null;
      }
    })();

    return consentPromise;
  }

  async function ensureInitialized(): Promise<boolean> {
    if (initialized) return true;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const allowed = await ensureConsentGathered();
      if (!allowed) return false;
      try {
        await withTimeout(
          adMob.initialize({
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
          adMob.prepareRewardVideoAd({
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
    isPrivacyOptionsRequired: () => privacyOptionsRequired,
    async showPrivacyOptions(): Promise<boolean> {
      if (typeof adMob.showPrivacyOptionsForm !== 'function') return false;
      try {
        await withTimeout(adMob.showPrivacyOptionsForm(), 60000);
        // Refresh consent status after user updates their EEA ad privacy choice
        consentChecked = false;
        await ensureConsentGathered();
        return true;
      } catch {
        return false;
      }
    },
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
          const safetyTimer = setTimeout(
            () => finish(earned ? 'rewarded' : 'unavailable'),
            safetyTimeoutMs,
          );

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
            // Warm the next rewarded ad quietly only when showing succeeded (avoid immediate retry loops when offline/unavailable)
            if (outcome !== 'unavailable') {
              void ensurePrepared();
            }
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
                adMob.addListener(RewardAdPluginEvents.Rewarded, () => {
                  earned = true;
                }),
              );
              if (!ok1) return;

              const ok2 = await registerListener(
                adMob.addListener(RewardAdPluginEvents.Dismissed, () => {
                  finish(earned ? 'rewarded' : 'dismissed');
                }),
              );
              if (!ok2) return;

              const ok3 = await registerListener(
                adMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
                  finish('unavailable');
                }),
              );
              if (!ok3) return;

              // Note: on Android, showRewardVideoAd() only resolves on reward; Dismissed settles early closes!
              adMob.showRewardVideoAd().then(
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
    isPrivacyOptionsRequired: () => false,
    async showPrivacyOptions(): Promise<boolean> {
      return false;
    },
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

export function createRewardedAdService(env?: RewardedAdEnv): RewardedAdService {
  const isNative = env?.isNative ?? Capacitor.isNativePlatform();
  if (isNative) {
    return createNativeAdMobService(env);
  }
  const isDev = env?.isDev ?? Boolean(import.meta.env?.DEV);
  if (isDev) {
    return createDevWebPreviewAdService();
  }
  return {
    isAvailable: () => false,
    isPrivacyOptionsRequired: () => false,
    async showPrivacyOptions(): Promise<boolean> {
      return false;
    },
    async preload(): Promise<void> {},
    async showRewardedAd(): Promise<RewardedAdOutcome> {
      return 'unavailable';
    },
  };
}
