import { describe, expect, it, vi } from 'vitest';
import { AdmobConsentStatus, RewardAdPluginEvents } from '@capacitor-community/admob';
import { initPlatformLifecycle } from '../platform/lifecycle';
import { createRewardedAdService, type RewardedAdBridge } from '../platform/rewardedAds';

describe('platform lifecycle coalescing (SC-01)', () => {
  it('coalesces duplicate native appStateChange and visibilitychange transitions', async () => {
    let docHidden = false;
    const docListeners = new Map<string, Set<EventListener>>();
    const fakeDoc = {
      get hidden() {
        return docHidden;
      },
      addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        if (typeof listener !== 'function') return;
        let set = docListeners.get(type);
        if (!set) {
          set = new Set();
          docListeners.set(type, set);
        }
        set.add(listener);
      },
      removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        if (typeof listener === 'function') {
          docListeners.get(type)?.delete(listener);
        }
      },
    };

    const captured: {
      backCb?: () => void;
      stateCb?: (s: { isActive: boolean }) => void;
    } = {};
    const backRemove = vi.fn().mockResolvedValue(undefined);
    const stateRemove = vi.fn().mockResolvedValue(undefined);
    const minimizeApp = vi.fn().mockResolvedValue(undefined);
    const setStyle = vi.fn().mockResolvedValue(undefined);
    const setBackgroundColor = vi.fn().mockResolvedValue(undefined);

    const onBack = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false);
    const onBackground = vi.fn();
    const onForeground = vi.fn();

    const cleanup = await initPlatformLifecycle(
      { onBack, onBackground, onForeground },
      {
        statusBarColor: '#f4ede0',
        env: {
          isNative: true,
          document: fakeDoc,
          statusBar: { setStyle, setBackgroundColor },
          app: {
            addListener: vi.fn().mockImplementation(async (eventName: string, cb: unknown) => {
              if (eventName === 'backButton') {
                captured.backCb = cb as () => void;
                return { remove: backRemove };
              }
              captured.stateCb = cb as (s: { isActive: boolean }) => void;
              return { remove: stateRemove };
            }),
            minimizeApp,
          },
        },
      },
    );

    expect(setBackgroundColor).toHaveBeenCalledWith({ color: '#f4ede0' });

    const fireVisibility = () => {
      for (const fn of docListeners.get('visibilitychange') ?? []) {
        fn({} as Event);
      }
    };

    // Both visibilitychange(hidden) and native appStateChange(false) fire -> only ONE onBackground
    docHidden = true;
    fireVisibility();
    captured.stateCb?.({ isActive: false });
    expect(onBackground).toHaveBeenCalledTimes(1);
    expect(onForeground).toHaveBeenCalledTimes(0);

    // Both native appStateChange(true) and visibilitychange(visible) fire -> only ONE onForeground
    captured.stateCb?.({ isActive: true });
    docHidden = false;
    fireVisibility();
    expect(onForeground).toHaveBeenCalledTimes(1);

    // Hardware back: first call handled -> no minimize; second unhandled -> minimizeApp
    captured.backCb?.();
    expect(minimizeApp).not.toHaveBeenCalled();
    captured.backCb?.();
    expect(minimizeApp).toHaveBeenCalledTimes(1);

    cleanup();
    expect(backRemove).toHaveBeenCalledTimes(1);
    expect(stateRemove).toHaveBeenCalledTimes(1);
    expect(docListeners.get('visibilitychange')?.size ?? 0).toBe(0);
  });
});

describe('rewarded ad service native bridge & retry hygiene (SC-16)', () => {
  function createMockAdMob() {
    const listeners = new Map<RewardAdPluginEvents, () => void>();
    const removals: ReturnType<typeof vi.fn>[] = [];
    const bridge: RewardedAdBridge = {
      initialize: vi.fn().mockResolvedValue(undefined),
      prepareRewardVideoAd: vi.fn().mockResolvedValue(undefined),
      showRewardVideoAd: vi.fn().mockImplementation(() => new Promise(() => {})),
      addListener: vi.fn().mockImplementation(async (event: RewardAdPluginEvents, cb: () => void) => {
        listeners.set(event, cb);
        const remove = vi.fn().mockResolvedValue(undefined);
        removals.push(remove);
        return { remove };
      }),
    };
    return { bridge, listeners, removals };
  }

  it('returns rewarded, cleans listeners, and warms next ad after reward + dismiss', async () => {
    const { bridge, listeners, removals } = createMockAdMob();
    const ads = createRewardedAdService({
      isNative: true,
      platform: 'android',
      adMob: bridge,
      safetyTimeoutMs: 5000,
    });

    const promise = ads.showRewardedAd();
    await vi.waitFor(() => {
      expect(listeners.has(RewardAdPluginEvents.Dismissed)).toBe(true);
    });

    listeners.get(RewardAdPluginEvents.Rewarded)?.();
    listeners.get(RewardAdPluginEvents.Dismissed)?.();
    const outcome = await promise;

    expect(outcome).toBe('rewarded');
    expect(removals).toHaveLength(3);
    for (const r of removals) expect(r).toHaveBeenCalledTimes(1);
    // Prepared once before show + warmed once after successful show
    await vi.waitFor(() => {
      expect(bridge.prepareRewardVideoAd).toHaveBeenCalledTimes(2);
    });
  });

  it('does NOT immediately re-prepare when FailedToShow returns unavailable', async () => {
    const { bridge, listeners, removals } = createMockAdMob();
    const ads = createRewardedAdService({
      isNative: true,
      platform: 'android',
      adMob: bridge,
      safetyTimeoutMs: 5000,
    });

    const promise = ads.showRewardedAd();
    await vi.waitFor(() => {
      expect(listeners.has(RewardAdPluginEvents.FailedToShow)).toBe(true);
    });

    listeners.get(RewardAdPluginEvents.FailedToShow)?.();
    const outcome = await promise;

    expect(outcome).toBe('unavailable');
    expect(removals).toHaveLength(3);
    for (const r of removals) expect(r).toHaveBeenCalledTimes(1);
    // Only the initial prepare before show — NO immediate retry loop on unavailable!
    await new Promise((r) => setTimeout(r, 20));
    expect(bridge.prepareRewardVideoAd).toHaveBeenCalledTimes(1);
  });

  it('returns unavailable non-native service in production web mode', async () => {
    const ads = createRewardedAdService({ isNative: false, isDev: false });
    expect(ads.isAvailable()).toBe(false);
    expect(ads.isPrivacyOptionsRequired()).toBe(false);
    expect(await ads.showPrivacyOptions()).toBe(false);
    expect(await ads.showRewardedAd()).toBe('unavailable');
  });

  it('runs UMP GDPR consent flow before initializing AdMob and exposes EEA privacy options', async () => {
    const { bridge } = createMockAdMob();
    bridge.requestConsentInfo = vi.fn().mockResolvedValue({
      status: AdmobConsentStatus.REQUIRED,
      isConsentFormAvailable: true,
      canRequestAds: false,
      privacyOptionsRequirementStatus: 'REQUIRED',
    });
    bridge.showConsentForm = vi.fn().mockResolvedValue({
      status: AdmobConsentStatus.OBTAINED,
      isConsentFormAvailable: true,
      canRequestAds: true,
      privacyOptionsRequirementStatus: 'REQUIRED',
    });
    bridge.showPrivacyOptionsForm = vi.fn().mockResolvedValue(undefined);

    const ads = createRewardedAdService({
      isNative: true,
      platform: 'android',
      adMob: bridge,
      safetyTimeoutMs: 5000,
    });

    expect(ads.isPrivacyOptionsRequired()).toBe(false);
    await ads.preload();

    expect(bridge.requestConsentInfo).toHaveBeenCalledTimes(1);
    expect(bridge.showConsentForm).toHaveBeenCalledTimes(1);
    expect(bridge.initialize).toHaveBeenCalledTimes(1);
    expect(bridge.prepareRewardVideoAd).toHaveBeenCalledTimes(1);
    expect(ads.isPrivacyOptionsRequired()).toBe(true);

    expect(await ads.showPrivacyOptions()).toBe(true);
    expect(bridge.showPrivacyOptionsForm).toHaveBeenCalledTimes(1);
  });

  it('blocks ad requests cleanly when UMP reports canRequestAds === false', async () => {
    const { bridge } = createMockAdMob();
    bridge.requestConsentInfo = vi.fn().mockResolvedValue({
      status: AdmobConsentStatus.REQUIRED,
      isConsentFormAvailable: false,
      canRequestAds: false,
      privacyOptionsRequirementStatus: 'NOT_REQUIRED',
    });

    const ads = createRewardedAdService({
      isNative: true,
      platform: 'android',
      adMob: bridge,
      safetyTimeoutMs: 5000,
    });

    expect(await ads.showRewardedAd()).toBe('unavailable');
    expect(bridge.initialize).not.toHaveBeenCalled();
    expect(bridge.prepareRewardVideoAd).not.toHaveBeenCalled();
    expect(ads.isPrivacyOptionsRequired()).toBe(false);
  });
});
