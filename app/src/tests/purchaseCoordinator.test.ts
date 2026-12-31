import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { t } from '../i18n/strings';
import type {
  AtelierProductInfo,
  EntitlementSyncOutcome,
  PurchaseOutcome,
  PurchaseService,
  RestoreOutcome,
} from '../platform/purchases';
import { GameStore } from '../state/gameStore';
import { createDefaultSaveState, type StorageAdapter } from '../state/persistence';
import { SUPPORTED_LANGUAGES, type ManifestData } from '../types/portfolio';
import { createPurchaseCoordinator } from '../ui/purchaseCoordinator';

const PORTFOLIO_ROOT = path.resolve(__dirname, '../../../portfolio');
const MANIFEST = JSON.parse(
  fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
) as ManifestData;

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    async getItem(key) {
      return map.get(key) ?? null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
    async removeItem(key) {
      map.delete(key);
    },
  };
}

function createFakePurchases(options?: {
  supported?: boolean;
  product?: AtelierProductInfo | null;
  purchaseImpl?: () => Promise<PurchaseOutcome>;
  restoreImpl?: () => Promise<RestoreOutcome>;
  syncImpl?: () => Promise<EntitlementSyncOutcome>;
}) {
  const product = options?.product ?? {
    productId: 'atelier_pack',
    title: 'Atelier Pack',
    priceString: '₺79,99',
    currencyCode: 'TRY',
  };
  const svc: PurchaseService = {
    isSupported: vi.fn(() => options?.supported ?? true),
    getCachedProduct: vi.fn(() => product),
    fetchProduct: vi.fn(async () => product),
    purchaseAtelierPack: vi.fn(async () =>
      options?.purchaseImpl ? options.purchaseImpl() : 'purchased',
    ),
    restorePurchases: vi.fn(async () =>
      options?.restoreImpl ? options.restoreImpl() : 'restored',
    ),
    syncEntitlements: vi.fn(async () =>
      options?.syncImpl ? options.syncImpl() : 'not_found',
    ),
  };
  return svc;
}

describe('purchase coordinator (sticky offline-safe entitlement, busy guards & startup sync)', () => {
  it('follows sticky entitlement policy: upgrades on owned, revokes only on explicit revoked, never locks out on not_found or unavailable (Review Focus #2)', async () => {
    const store = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
    let nextSync: EntitlementSyncOutcome = 'owned';
    const svc = createFakePurchases({ syncImpl: async () => nextSync });
    const coord = createPurchaseCoordinator({ store, purchases: svc });

    expect(coord.isOwned()).toBe(false);
    expect(await coord.syncEntitlements()).toBe('owned');
    expect(coord.isOwned()).toBe(true);
    expect(store.getState().atelierPackOwned).toBe(true);

    // Empty store cache ('not_found') must NEVER revoke cached ownership
    nextSync = 'not_found';
    expect(await coord.syncEntitlements()).toBe('not_found');
    expect(coord.isOwned()).toBe(true);

    // Offline/billing error ('unavailable') must NEVER revoke cached ownership
    nextSync = 'unavailable';
    expect(await coord.syncEntitlements()).toBe('unavailable');
    expect(coord.isOwned()).toBe(true);

    // Only explicit iOS revocationDate ('revoked') revokes entitlement
    nextSync = 'revoked';
    expect(await coord.syncEntitlements()).toBe('revoked');
    expect(coord.isOwned()).toBe(false);
    expect(store.getState().atelierPackOwned).toBeUndefined();
  });

  it('guards purchase() and restore() with a busy lock so rapid double-taps never overlap store sheets', async () => {
    const store = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
    let resolveBuy!: (val: PurchaseOutcome) => void;
    const svc = createFakePurchases({
      purchaseImpl: () =>
        new Promise<PurchaseOutcome>((resolve) => {
          resolveBuy = resolve;
        }),
    });
    const coord = createPurchaseCoordinator({ store, purchases: svc });

    const first = coord.purchase();
    const second = coord.purchase();
    const concurrentRestore = coord.restore();
    // onForeground() returning from Play Billing checkout must not race active purchase (Review Fix #2)
    const concurrentSync = coord.syncEntitlements();

    expect(await second).toBe('busy');
    expect(await concurrentRestore).toBe('busy');
    expect(await concurrentSync).toBe('unavailable');
    expect(svc.purchaseAtelierPack).toHaveBeenCalledTimes(1);
    expect(svc.restorePurchases).not.toHaveBeenCalled();
    expect(svc.syncEntitlements).not.toHaveBeenCalled();

    resolveBuy('purchased');
    expect(await first).toBe('purchased');
    expect(coord.isOwned()).toBe(true);

    // Cancelled / pending / unavailable purchases never prematurely grant ownership
    const pendingStore = new GameStore(MANIFEST, createDefaultSaveState('en'), createMemoryStorage());
    const pendingCoord = createPurchaseCoordinator({
      store: pendingStore,
      purchases: createFakePurchases({ purchaseImpl: async () => 'pending' }),
    });
    expect(await pendingCoord.purchase()).toBe('pending');
    expect(pendingCoord.isOwned()).toBe(false);
  });

  it('bounds waitForInitialSync cleanly when startup sync finishes fast or stalls offline (Review Focus #4)', async () => {
    vi.useFakeTimers();
    try {
      // Fast startup sync completes and grants ownership before AdMob init
      const fastStore = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
      const fastCoord = createPurchaseCoordinator({
        store: fastStore,
        purchases: createFakePurchases({ syncImpl: async () => 'owned' }),
      });
      void fastCoord.startInitialSync();
      await fastCoord.waitForInitialSync(2000);
      expect(fastCoord.isOwned()).toBe(true);

      // Stalled offline startup sync resolves cleanly at the 2000ms bound without throwing
      const slowStore = new GameStore(MANIFEST, createDefaultSaveState('tr'), createMemoryStorage());
      const slowCoord = createPurchaseCoordinator({
        store: slowStore,
        purchases: createFakePurchases({
          syncImpl: () => new Promise<EntitlementSyncOutcome>(() => {}),
        }),
      });
      void slowCoord.startInitialSync();
      let settled = false;
      const waitPromise = slowCoord.waitForInitialSync(2000).then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(1999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await waitPromise;
      expect(settled).toBe(true);
      expect(slowCoord.isOwned()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders trilingual Atelier Pack copy cleanly across en, tr, and de with live price interpolation', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(t(lang, 'btnAtelierUnlockWithPrice', { price: '₺79,99' })).toContain('₺79,99');
      expect(t(lang, 'btnAtelierLinkWithPrice', { price: '$2.99' })).toContain('$2.99');
      expect(t(lang, 'journalSupporterBadge').length).toBeGreaterThan(3);
      expect(t(lang, 'btnRestorePurchases').length).toBeGreaterThan(3);
    }
  });

  it('keeps SolveScreen lastSettingsKey format consistent between mount() and renderShell() so drafts never wipe drag strokes (Review Fix #1)', () => {
    const solveSrc = fs.readFileSync(path.resolve(__dirname, '../ui/solveScreen.ts'), 'utf-8');
    expect(solveSrc).toContain('computeSettingsKey(');
    expect(solveSrc).not.toMatch(/this\.lastSettingsKey\s*=\s*`\$\{lang\}:\$\{settings\.autoCross\}`/);
  });
});
