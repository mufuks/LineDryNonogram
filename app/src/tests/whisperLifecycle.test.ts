import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { WHISPER_ID_DEBUG, WHISPER_ID_FIRST } from '../engine/whispers';
import type {
  NotificationPermissionState,
  NotificationService,
  ScheduledWhisperInput,
} from '../platform/notifications';
import { GameStore } from '../state/gameStore';
import { createDefaultSaveState, type StorageAdapter } from '../state/persistence';
import type { ManifestData } from '../types/portfolio';
import {
  createWhisperCoordinator,
  resolveWhisperTapRoute,
  shouldOfferWhisperInvite,
} from '../ui/whisperCoordinator';

const PORTFOLIO_ROOT = path.resolve(__dirname, '../../../portfolio');
const MANIFEST = JSON.parse(
  fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
) as ManifestData;

function createMemoryStorage(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    async getItem(key) {
      return store.get(key) ?? null;
    },
    async setItem(key, value) {
      store.set(key, value);
    },
    async removeItem(key) {
      store.delete(key);
    },
  };
}

function createFakeNotificationService(options?: {
  supported?: boolean;
  permission?: NotificationPermissionState;
  requestImpl?: () => Promise<NotificationPermissionState>;
}) {
  let perm: NotificationPermissionState = options?.permission ?? 'granted';
  const scheduledBatches: ScheduledWhisperInput[][] = [];
  const svc: NotificationService = {
    isSupported: vi.fn(() => options?.supported ?? true),
    checkPermission: vi.fn(async () => perm),
    requestPermission: vi.fn(async () => {
      if (options?.requestImpl) {
        perm = await options.requestImpl();
      }
      return perm;
    }),
    ensureChannel: vi.fn(async () => {}),
    syncWhispers: vi.fn(async (items) => {
      if (perm !== 'granted') return;
      scheduledBatches.push([...items]);
    }),
    cancelAll: vi.fn(async () => {}),
    onNotificationTap: vi.fn(async () => () => {}),
  };
  return {
    svc,
    scheduledBatches,
    setPermission(next: NotificationPermissionState) {
      perm = next;
    },
  };
}

describe('whisper coordinator, tap routing, opt-in eligibility & concurrency guards', () => {
  it('routes warm/cold notification taps accurately without interrupting active play on same piece (Review Focus #2)', () => {
    const save = createDefaultSaveState('tr');

    // Warm tap on same piece while already solving or viewing it -> null (do not interrupt!)
    expect(
      resolveWhisperTapRoute(
        { targetKind: 'piece', pieceId: 'runner-01' },
        { screen: 'solve', pieceId: 'runner-01', tileIndex: 2, isReplay: false },
        MANIFEST,
        save,
      ),
    ).toBeNull();
    expect(
      resolveWhisperTapRoute(
        { targetKind: 'piece', pieceId: 'runner-01' },
        { screen: 'piece', pieceId: 'runner-01' },
        MANIFEST,
        save,
      ),
    ).toBeNull();

    // Tap targeting a balcony secret -> focuses exact parapet slot on home screen
    expect(
      resolveWhisperTapRoute(
        { targetKind: 'secret', pieceId: 'secret-01', focusSlotX: 1.5 },
        { screen: 'home', focusPieceId: 'mem-10' },
        MANIFEST,
        save,
      ),
    ).toEqual({ screen: 'home', focusSlotX: 1.5 });

    // Tap targeting a valid piece from another screen -> focuses piece on home
    expect(
      resolveWhisperTapRoute(
        { targetKind: 'piece', pieceId: 'runner-01' },
        { screen: 'home', focusPieceId: 'mem-10' },
        MANIFEST,
        save,
      ),
    ).toEqual({ screen: 'home', focusPieceId: 'runner-01' });

    // Tap with unknown pieceId falls back safely to active piece
    expect(
      resolveWhisperTapRoute(
        { targetKind: 'piece', pieceId: 'nonexistent-piece' },
        { screen: 'home' },
        MANIFEST,
        save,
      ),
    ).toEqual({ screen: 'home', focusPieceId: 'mem-10' });
  });

  it('checks one-shot invite eligibility across supported/unsupported, shown, enabled, and 100% completion states', () => {
    const fresh = createDefaultSaveState('tr');
    expect(shouldOfferWhisperInvite(true, MANIFEST, fresh)).toBe(true);
    expect(shouldOfferWhisperInvite(false, MANIFEST, fresh)).toBe(false);

    const alreadyShown = createDefaultSaveState('tr');
    alreadyShown.settings.whisperPromptShown = true;
    expect(shouldOfferWhisperInvite(true, MANIFEST, alreadyShown)).toBe(false);

    const alreadyEnabled = createDefaultSaveState('tr');
    alreadyEnabled.settings.whispersEnabled = true;
    expect(shouldOfferWhisperInvite(true, MANIFEST, alreadyEnabled)).toBe(false);

    const allDone = createDefaultSaveState('tr');
    for (const entry of [...MANIFEST.pieces, ...(MANIFEST.secrets ?? [])]) {
      allDone.pieces[entry.id] = {
        checksum: entry.checksum,
        solvedTiles: Array.from({ length: entry.tileCount }, (_, i) => i),
        discoveredStories: [],
        completed: true,
        drafts: {},
      };
    }
    expect(shouldOfferWhisperInvite(true, MANIFEST, allDone)).toBe(false);
  });

  it('reflects externally revoked OS permission honestly in Settings and stays silent on background (Review Focus #3)', async () => {
    const store = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
    await store.updateSettings({ whispersEnabled: true, whisperPromptShown: true });
    const fake = createFakeNotificationService({ supported: true, permission: 'denied' });
    const coordinator = createWhisperCoordinator({
      manifest: MANIFEST,
      store,
      notifications: fake.svc,
    });

    const viewState = await coordinator.resolveSettingsViewState();
    expect(viewState).toEqual({ visible: true, on: false, osDenied: true });

    // Android 13-16 external OS revocation returns 'prompt' instead of 'denied' (Review Fix #2)
    fake.setPermission('prompt');
    const androidRevokedState = await coordinator.resolveSettingsViewState();
    expect(androidRevokedState).toEqual({ visible: true, on: false, osDenied: true });

    fake.setPermission('denied');
    await expect(coordinator.syncForBackground(new Date(2026, 11, 31, 14, 0, 0))).resolves.toBeUndefined();
    expect(fake.scheduledBatches).toHaveLength(0);
  });

  it('guards invite accept & settings toggle against rapid double-taps while OS permission dialog is pending (Review Focus #5)', async () => {
    const store = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
    let resolvePerm!: (value: NotificationPermissionState) => void;
    const fake = createFakeNotificationService({
      supported: true,
      permission: 'prompt',
      requestImpl: () =>
        new Promise<NotificationPermissionState>((resolve) => {
          resolvePerm = resolve;
        }),
    });
    const coordinator = createWhisperCoordinator({
      manifest: MANIFEST,
      store,
      notifications: fake.svc,
    });

    const first = coordinator.acceptInvite();
    const second = coordinator.acceptInvite();

    expect(await second).toBe('busy');
    expect(store.getState().settings.whisperPromptShown).toBe(true);
    expect(fake.svc.requestPermission).toHaveBeenCalledTimes(1);

    resolvePerm('granted');
    expect(await first).toBe('granted');
    expect(store.getState().settings.whispersEnabled).toBe(true);
    expect(fake.svc.ensureChannel).toHaveBeenCalledTimes(1);

    // Turning off in settings persists false and cancels pending notifications
    const afterOff = await coordinator.toggleInSettings(true);
    expect(afterOff).toEqual({ enabled: false, osDenied: false });
    expect(store.getState().settings.whispersEnabled).toBe(false);
    expect(fake.svc.cancelAll).toHaveBeenCalledTimes(1);

    // Turning on when OS denies keeps whispersEnabled false and marks osDenied true
    fake.setPermission('denied');
    const deniedFake = createFakeNotificationService({ supported: true, permission: 'denied' });
    const deniedCoord = createWhisperCoordinator({
      manifest: MANIFEST,
      store,
      notifications: deniedFake.svc,
    });
    const afterDenied = await deniedCoord.toggleInSettings(false);
    expect(afterDenied).toEqual({ enabled: false, osDenied: true });
    expect(store.getState().settings.whispersEnabled).toBe(false);
  });

  it('dismissInvite persists whisperPromptShown without enabling whispers, and schedules debug test even when 100% solved', async () => {
    const store = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
    const fake = createFakeNotificationService({ supported: true, permission: 'granted' });
    const coordinator = createWhisperCoordinator({
      manifest: MANIFEST,
      store,
      notifications: fake.svc,
    });

    await coordinator.dismissInvite();
    expect(store.getState().settings.whisperPromptShown).toBe(true);
    expect(store.getState().settings.whispersEnabled).toBe(false);

    // Complete everything, then verify Debug 5s test still schedules ID 1099 cleanly
    await store.completeAllForDebug();
    const fixedNow = new Date(2026, 11, 31, 15, 0, 0);
    const res = await coordinator.scheduleDebugTest(fixedNow);
    expect(res).toBe('scheduled');
    expect(fake.scheduledBatches).toHaveLength(1);
    expect(fake.scheduledBatches[0]!).toHaveLength(1);
    expect(fake.scheduledBatches[0]![0]!.id).toBe(WHISPER_ID_DEBUG);
    expect(fake.scheduledBatches[0]![0]!.at.getTime()).toBe(fixedNow.getTime() + 5000);

    // Normal syncForBackground when enabled schedules WHISPER_ID_FIRST + closing on incomplete save
    const activeStore = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
    await activeStore.updateSettings({ whispersEnabled: true });
    const activeFake = createFakeNotificationService({ supported: true, permission: 'granted' });
    const activeCoord = createWhisperCoordinator({
      manifest: MANIFEST,
      store: activeStore,
      notifications: activeFake.svc,
    });
    await activeCoord.syncForBackground(fixedNow);
    expect(activeFake.scheduledBatches).toHaveLength(1);
    expect(activeFake.scheduledBatches[0]![0]!.id).toBe(WHISPER_ID_FIRST);
  });

  it('preserves Debug 5s whisper when app immediately backgrounds and computes fire time after permission prompt (Review Fixes #3 & #6)', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 31, 15, 0, 0));
      const store = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
      const fake = createFakeNotificationService({
        supported: true,
        permission: 'prompt',
        requestImpl: async () => {
          // Simulate user spending 8 seconds on the OS permission dialog before tapping Allow
          vi.advanceTimersByTime(8000);
          return 'granted';
        },
      });
      const coordinator = createWhisperCoordinator({
        manifest: MANIFEST,
        store,
        notifications: fake.svc,
      });

      const outcome = await coordinator.scheduleDebugTest();
      expect(outcome).toBe('scheduled');
      expect(fake.scheduledBatches).toHaveLength(1);
      // Must be 5s AFTER permission resolved (15:00:08 + 5s = 15:00:13), NOT stale 15:00:05
      expect(fake.scheduledBatches[0]![0]!.at.getTime()).toBe(Date.now() + 5000);

      // Developer presses Home to test background notification -> syncForBackground must NOT wipe ID 1099
      await coordinator.syncForBackground();
      expect(fake.svc.cancelAll).toHaveBeenLastCalledWith({ includeDebug: false });

      // When whispersEnabled is true too, background sync passes includeDebug: false
      await store.updateSettings({ whispersEnabled: true });
      await coordinator.syncForBackground();
      expect(fake.svc.syncWhispers).toHaveBeenLastCalledWith(
        expect.any(Array),
        expect.any(Object),
        { includeDebug: false },
      );

      // Returning to foreground clears everything including debug ID 1099
      await coordinator.clearOnForeground();
      expect(fake.svc.cancelAll).toHaveBeenLastCalledWith();
    } finally {
      vi.useRealTimers();
    }
  });
});
