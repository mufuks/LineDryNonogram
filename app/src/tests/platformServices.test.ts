import { describe, expect, it, vi } from 'vitest';
import { AdmobConsentStatus, RewardAdPluginEvents } from '@capacitor-community/admob';
import { WHISPER_ID_CLOSING, WHISPER_ID_DEBUG, WHISPER_ID_FIRST } from '../engine/whispers';
import { initPlatformLifecycle } from '../platform/lifecycle';
import {
  createNotificationService,
  WHISPER_CHANNEL_ID,
  type LocalNotificationsBridge,
} from '../platform/notifications';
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

describe('local notification service seam (Rooftop Whispers)', () => {
  function createMockLocalNotifications(displayPermission: string = 'granted') {
    let tapListener: ((action: { notification: { extra?: unknown } }) => void) | null = null;
    const removeListener = vi.fn().mockResolvedValue(undefined);
    const plugin: LocalNotificationsBridge = {
      checkPermissions: vi.fn().mockResolvedValue({ display: displayPermission }),
      requestPermissions: vi.fn().mockResolvedValue({ display: displayPermission }),
      createChannel: vi.fn().mockResolvedValue(undefined),
      schedule: vi.fn().mockResolvedValue({ notifications: [] }),
      cancel: vi.fn().mockResolvedValue(undefined),
      getPending: vi.fn().mockResolvedValue({ notifications: [] }),
      getDeliveredNotifications: vi.fn().mockResolvedValue({ notifications: [] }),
      removeDeliveredNotifications: vi.fn().mockResolvedValue(undefined),
      addListener: vi.fn().mockImplementation(async (_event, cb) => {
        tapListener = cb;
        return { remove: removeListener };
      }),
    };
    return {
      plugin,
      removeListener,
      fireTap(extra: unknown) {
        tapListener?.({ notification: { extra } });
      },
    };
  }

  it('returns unsupported safe no-ops in non-native web runtime', async () => {
    const svc = createNotificationService({ isNative: false, platform: 'web' });
    expect(svc.isSupported()).toBe(false);
    expect(await svc.checkPermission()).toBe('unsupported');
    expect(await svc.requestPermission()).toBe('unsupported');
    await expect(svc.ensureChannel()).resolves.toBeUndefined();
    await expect(svc.syncWhispers([])).resolves.toBeUndefined();
    await expect(svc.cancelAll()).resolves.toBeUndefined();
    const unsub = await svc.onNotificationTap(() => {});
    unsub();
  });

  it('creates Android channel, cancels managed IDs first, and schedules inexact notifications without allowWhileIdle', async () => {
    const { plugin } = createMockLocalNotifications('granted');
    plugin.getDeliveredNotifications = vi.fn().mockResolvedValue({
      notifications: [
        { id: WHISPER_ID_FIRST, title: 'old', body: 'old' },
        { id: 9999, title: 'foreign', body: 'foreign' },
      ],
    });
    const svc = createNotificationService({
      isNative: true,
      platform: 'android',
      plugin,
    });

    const future1 = new Date(Date.now() + 86_400_000);
    const future2 = new Date(Date.now() + 86_400_000 * 3);
    await svc.syncWhispers(
      [
        {
          id: WHISPER_ID_FIRST,
          at: future1,
          title: 'Whisper 1',
          body: 'Body 1',
          targetKind: 'piece',
          pieceId: 'runner-01',
        },
        {
          id: WHISPER_ID_CLOSING,
          at: future2,
          title: 'Whisper 2',
          body: 'Body 2',
          targetKind: 'piece',
          pieceId: 'runner-01',
        },
      ],
      { name: 'Rooftop Whispers', description: 'Gentle reminders' },
    );

    expect(plugin.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({
        id: WHISPER_CHANNEL_ID,
        name: 'Rooftop Whispers',
        importance: 3,
      }),
    );
    expect(plugin.cancel).toHaveBeenCalledWith({
      notifications: [
        { id: WHISPER_ID_FIRST },
        { id: WHISPER_ID_CLOSING },
        { id: WHISPER_ID_DEBUG },
      ],
    });
    // Removes only managed Line Dry delivered notifications, leaving foreign IDs untouched
    expect(plugin.removeDeliveredNotifications).toHaveBeenCalledWith({
      notifications: [{ id: WHISPER_ID_FIRST, title: 'old', body: 'old' }],
    });

    expect(plugin.schedule).toHaveBeenCalledTimes(1);
    const scheduledArgs = vi.mocked(plugin.schedule).mock.calls[0]![0];
    expect(scheduledArgs.notifications).toHaveLength(2);
    for (const n of scheduledArgs.notifications) {
      expect(n.channelId).toBe(WHISPER_CHANNEL_ID);
      expect(n.smallIcon).toBe('ic_stat_linedry');
      expect(n.iconColor).toBe('#C86B45');
      expect(n.isExactNotification).toBe(false);
      expect(n.schedule?.allowWhileIdle).toBeUndefined();
    }
    expect(scheduledArgs.notifications[0]?.extra).toEqual({
      targetKind: 'piece',
      pieceId: 'runner-01',
    });
  });

  it('cancels pending whispers and never calls schedule when OS permission is revoked (Review Focus #3)', async () => {
    const { plugin } = createMockLocalNotifications('denied');
    const svc = createNotificationService({
      isNative: true,
      platform: 'android',
      plugin,
    });

    await expect(
      svc.syncWhispers([
        {
          id: WHISPER_ID_FIRST,
          at: new Date(Date.now() + 60_000),
          title: 'T',
          body: 'B',
          targetKind: 'rooftop',
        },
      ]),
    ).resolves.toBeUndefined();

    expect(plugin.cancel).toHaveBeenCalledTimes(1);
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it('parses notification tap extras safely, dispatches targets, and cleans up listener (Review Focus #2)', async () => {
    const { plugin, removeListener, fireTap } = createMockLocalNotifications('granted');
    const svc = createNotificationService({
      isNative: true,
      platform: 'ios',
      plugin,
    });

    const received: unknown[] = [];
    const cleanup = await svc.onNotificationTap((target) => {
      received.push(target);
    });

    fireTap({ targetKind: 'secret', pieceId: 'secret-01', focusSlotX: 1.5 });
    fireTap({ targetKind: 'piece', pieceId: 'runner-01' });
    fireTap('corrupt-non-object');
    fireTap(null);

    expect(received).toEqual([
      { targetKind: 'secret', pieceId: 'secret-01', focusSlotX: 1.5 },
      { targetKind: 'piece', pieceId: 'runner-01' },
      { targetKind: 'rooftop' },
      { targetKind: 'rooftop' },
    ]);

    cleanup();
    expect(removeListener).toHaveBeenCalledTimes(1);
  });

  it('aborts in-flight syncWhispers when cancelAll interleaves on rapid background->foreground transition (Review Fix #4)', async () => {
    const { plugin } = createMockLocalNotifications('granted');
    let resolvePerm!: (val: { display: 'granted' }) => void;
    plugin.checkPermissions = vi.fn(
      () =>
        new Promise<{ display: 'granted' }>((resolve) => {
          resolvePerm = resolve;
        }),
    );

    const svc = createNotificationService({
      isNative: true,
      platform: 'android',
      plugin,
    });

    const syncPromise = svc.syncWhispers([
      {
        id: WHISPER_ID_FIRST,
        at: new Date(Date.now() + 60_000),
        title: 'T',
        body: 'B',
        targetKind: 'rooftop',
      },
    ]);

    // Foreground clear races ahead while syncWhispers is awaiting checkPermissions
    await svc.cancelAll();
    resolvePerm({ display: 'granted' });
    await syncPromise;

    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it('preserves debug whisper ID 1099 during routine background sync when includeDebug is false (Review Fix #3)', async () => {
    const { plugin } = createMockLocalNotifications('granted');
    const svc = createNotificationService({
      isNative: true,
      platform: 'android',
      plugin,
    });

    await svc.cancelAll({ includeDebug: false });
    expect(plugin.cancel).toHaveBeenLastCalledWith({
      notifications: [{ id: WHISPER_ID_FIRST }, { id: WHISPER_ID_CLOSING }],
    });

    await svc.syncWhispers(
      [
        {
          id: WHISPER_ID_FIRST,
          at: new Date(Date.now() + 60_000),
          title: 'T',
          body: 'B',
          targetKind: 'rooftop',
        },
      ],
      undefined,
      { includeDebug: false },
    );
    expect(plugin.cancel).toHaveBeenLastCalledWith({
      notifications: [{ id: WHISPER_ID_FIRST }, { id: WHISPER_ID_CLOSING }],
    });
  });
});
