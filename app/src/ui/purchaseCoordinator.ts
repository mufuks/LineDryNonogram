import type {
  AtelierProductInfo,
  EntitlementSyncOutcome,
  PurchaseOutcome,
  PurchaseService,
  RestoreOutcome,
} from '../platform/purchases';
import type { GameStore } from '../state/gameStore';

export interface PurchaseCoordinator {
  isSupported(): boolean;
  isOwned(): boolean;
  getProduct(): AtelierProductInfo | null;
  refreshProduct(): Promise<AtelierProductInfo | null>;
  startInitialSync(): Promise<EntitlementSyncOutcome>;
  waitForInitialSync(timeoutMs?: number): Promise<void>;
  syncEntitlements(): Promise<EntitlementSyncOutcome>;
  purchase(): Promise<PurchaseOutcome | 'busy'>;
  restore(): Promise<RestoreOutcome | 'busy'>;
  setDebugOwned(owned: boolean): Promise<void>;
}

export function createPurchaseCoordinator(deps: {
  store: GameStore;
  purchases: PurchaseService;
}): PurchaseCoordinator {
  const { store, purchases } = deps;
  let transactionBusy = false;
  let initialSyncPromise: Promise<EntitlementSyncOutcome> | null = null;

  const applyStickySyncOutcome = async (
    outcome: EntitlementSyncOutcome,
  ): Promise<EntitlementSyncOutcome> => {
    if (outcome === 'owned') {
      await store.setAtelierPackOwned(true);
    } else if (outcome === 'revoked') {
      // Only explicit StoreKit 2 revocationDate revokes cached ownership
      await store.setAtelierPackOwned(false);
    }
    // 'not_found' (empty local store cache) and 'unavailable' NEVER revoke cached ownership
    return outcome;
  };

  const syncEntitlements = async (): Promise<EntitlementSyncOutcome> => {
    if (!purchases.isSupported() || transactionBusy) return 'unavailable';
    const outcome = await purchases.syncEntitlements();
    return applyStickySyncOutcome(outcome);
  };

  const startInitialSync = (): Promise<EntitlementSyncOutcome> => {
    if (!initialSyncPromise) {
      initialSyncPromise = syncEntitlements().catch(() => 'unavailable');
    }
    return initialSyncPromise;
  };

  return {
    isSupported: () => purchases.isSupported(),
    isOwned: () => store.getState().atelierPackOwned === true,
    getProduct: () => purchases.getCachedProduct(),
    refreshProduct: () => purchases.fetchProduct(),
    startInitialSync,

    async waitForInitialSync(timeoutMs: number = 2000): Promise<void> {
      const pending = initialSyncPromise;
      if (!pending) return;
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(finish, Math.max(0, timeoutMs));
        void pending.then(finish, finish);
      });
    },

    syncEntitlements,

    async purchase(): Promise<PurchaseOutcome | 'busy'> {
      if (!purchases.isSupported()) return 'unavailable';
      if (transactionBusy) return 'busy';
      transactionBusy = true;
      try {
        const outcome = await purchases.purchaseAtelierPack();
        if (outcome === 'purchased') {
          await store.setAtelierPackOwned(true);
        }
        return outcome;
      } finally {
        transactionBusy = false;
      }
    },

    async restore(): Promise<RestoreOutcome | 'busy'> {
      if (!purchases.isSupported()) return 'unavailable';
      if (transactionBusy) return 'busy';
      transactionBusy = true;
      try {
        const outcome = await purchases.restorePurchases();
        if (outcome === 'restored') {
          await store.setAtelierPackOwned(true);
        }
        return outcome;
      } finally {
        transactionBusy = false;
      }
    },

    async setDebugOwned(owned: boolean): Promise<void> {
      await store.setAtelierPackOwned(owned);
    },
  };
}
