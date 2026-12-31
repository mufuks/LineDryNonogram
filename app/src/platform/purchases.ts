import { Capacitor } from '@capacitor/core';
import {
  NativePurchases,
  PURCHASE_TYPE,
  type Product,
  type Transaction,
} from '@capgo/native-purchases';

export const DEFAULT_ATELIER_PACK_PRODUCT_ID = 'atelier_pack';

export interface AtelierProductInfo {
  productId: string;
  title?: string;
  priceString?: string;
  currencyCode?: string;
}

export type PurchaseOutcome = 'purchased' | 'pending' | 'cancelled' | 'unavailable';
export type RestoreOutcome = 'restored' | 'not_found' | 'unavailable';
export type EntitlementSyncOutcome = 'owned' | 'revoked' | 'not_found' | 'unavailable';

export interface PurchaseService {
  isSupported(): boolean;
  getCachedProduct(): AtelierProductInfo | null;
  fetchProduct(): Promise<AtelierProductInfo | null>;
  purchaseAtelierPack(): Promise<PurchaseOutcome>;
  restorePurchases(): Promise<RestoreOutcome>;
  syncEntitlements(): Promise<EntitlementSyncOutcome>;
}

export type NativeProductSubset = Pick<Product, 'identifier' | 'title' | 'priceString' | 'currencyCode'>;
export type NativeTransactionSubset = Pick<
  Transaction,
  | 'transactionId'
  | 'productIdentifier'
  | 'purchaseDate'
  | 'purchaseState'
  | 'purchaseToken'
  | 'isAcknowledged'
  | 'revocationDate'
  | 'verificationError'
  | 'willCancel'
>;

export interface NativePurchasesBridge {
  isBillingSupported(): Promise<{ isBillingSupported: boolean }>;
  getProduct(options: {
    productIdentifier: string;
    productType?: PURCHASE_TYPE;
  }): Promise<{ product: NativeProductSubset }>;
  purchaseProduct(options: {
    productIdentifier: string;
    productType?: PURCHASE_TYPE;
    quantity?: number;
    isConsumable?: boolean;
    autoAcknowledgePurchases?: boolean;
  }): Promise<NativeTransactionSubset>;
  acknowledgePurchase(options: { purchaseToken: string }): Promise<void>;
  restorePurchases(): Promise<void>;
  getPurchases(options?: {
    productType?: PURCHASE_TYPE;
    onlyCurrentEntitlements?: boolean;
  }): Promise<{ purchases: NativeTransactionSubset[] }>;
}

export interface PurchaseEnv {
  isNative?: boolean;
  platform?: string;
  isDev?: boolean;
  productId?: string;
  plugin?: NativePurchasesBridge;
  timeoutMs?: number;
}

function resolveProductId(env?: PurchaseEnv): string {
  const raw =
    env?.productId ??
    (import.meta.env as Record<string, string | undefined> | undefined)?.VITE_IAP_ATELIER_PACK_ID;
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_ATELIER_PACK_PRODUCT_ID;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('purchase_timeout')), ms);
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

function extractErrorInfo(err: unknown): { code: string; message: string } {
  if (!err || typeof err !== 'object') {
    return { code: '', message: String(err ?? '') };
  }
  const obj = err as { code?: unknown; message?: unknown };
  return {
    code: typeof obj.code === 'string' ? obj.code.toUpperCase() : String(obj.code ?? '').toUpperCase(),
    message: typeof obj.message === 'string' ? obj.message : '',
  };
}

function isCancelledError(err: unknown): boolean {
  const { code, message } = extractErrorInfo(err);
  if (code === 'USER_CANCELED' || code === '1' || code === 'CANCELLED') return true;
  return /cancel/i.test(message);
}

function isAlreadyOwnedError(err: unknown): boolean {
  const { code, message } = extractErrorInfo(err);
  if (code === 'ITEM_ALREADY_OWNED' || code === '7') return true;
  return /already\s+owned/i.test(message);
}

function isPendingError(err: unknown): boolean {
  const { code, message } = extractErrorInfo(err);
  if (code === 'PURCHASE_PENDING') return true;
  return /pending/i.test(message);
}

function isAndroidPending(tx: NativeTransactionSubset, platform: string): boolean {
  if (platform !== 'android') return false;
  // Google Play Billing Purchase.PurchaseState: UNSPECIFIED_STATE = 0, PURCHASED = 1, PENDING = 2
  return tx.purchaseState === '2' || tx.purchaseState === 'PENDING';
}

function isTransactionOwned(tx: NativeTransactionSubset, platform: string): boolean {
  if (tx.verificationError) return false;
  if (tx.revocationDate) return false;
  if (platform === 'android') {
    return tx.purchaseState === '1' || tx.purchaseState === 'PURCHASED';
  }
  return true;
}

function createNoopPurchaseService(): PurchaseService {
  return {
    isSupported: () => false,
    getCachedProduct: () => null,
    fetchProduct: async () => null,
    purchaseAtelierPack: async () => 'unavailable',
    restorePurchases: async () => 'unavailable',
    syncEntitlements: async () => 'unavailable',
  };
}

function createDevWebPurchaseService(productId: string): PurchaseService {
  let cachedProduct: AtelierProductInfo = {
    productId,
    title: 'Atelier Pack',
    priceString: '$2.99',
    currencyCode: 'USD',
  };
  let devOwned = false;
  return {
    isSupported: () => true,
    getCachedProduct: () => cachedProduct,
    fetchProduct: async () => cachedProduct,
    purchaseAtelierPack: async () => {
      devOwned = true;
      return 'purchased';
    },
    restorePurchases: async () => (devOwned ? 'restored' : 'not_found'),
    syncEntitlements: async () => (devOwned ? 'owned' : 'not_found'),
  };
}

function createNativePurchaseService(productId: string, env?: PurchaseEnv): PurchaseService {
  const platform = env?.platform ?? Capacitor.getPlatform();
  const plugin: NativePurchasesBridge =
    env?.plugin ?? (NativePurchases as unknown as NativePurchasesBridge);
  const timeoutMs = env?.timeoutMs ?? 12000;

  let cachedProduct: AtelierProductInfo | null = null;
  let inFlightProduct: Promise<AtelierProductInfo | null> | null = null;
  // Serialize all native billing calls so Android's shared BillingClient in @capgo/native-purchases is never torn down mid-query
  let nativeQueue: Promise<unknown> = Promise.resolve();
  const enqueueNativeOp = <T>(op: () => Promise<T>): Promise<T> => {
    const next = nativeQueue.then(op, op);
    nativeQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  const ensureAcknowledged = async (tx: NativeTransactionSubset): Promise<void> => {
    if (platform !== 'android') return;
    if (tx.isAcknowledged !== false) return;
    const token = tx.purchaseToken || tx.transactionId;
    if (!token) return;
    try {
      await withTimeout(plugin.acknowledgePurchase({ purchaseToken: token }), timeoutMs);
    } catch {
      // Best-effort: next launch/foreground sync will retry acknowledgement within Play's 3-day window
    }
  };

  const inspectPurchasesInternal = async (
    options?: { skipBillingCheck?: boolean },
  ): Promise<EntitlementSyncOutcome | 'pending'> => {
    try {
      if (!options?.skipBillingCheck) {
        const billing = await withTimeout(plugin.isBillingSupported(), timeoutMs);
        if (billing && billing.isBillingSupported === false) {
          return 'unavailable';
        }
      }
      const { purchases } = await withTimeout(
        plugin.getPurchases({
          productType: PURCHASE_TYPE.INAPP,
          onlyCurrentEntitlements: true,
        }),
        timeoutMs,
      );

      const matching = (purchases ?? []).filter((tx) => tx.productIdentifier === productId);
      let sawPending = false;
      let sawRevoked = false;
      for (const tx of matching) {
        if (tx.revocationDate) {
          sawRevoked = true;
          continue;
        }
        if (isAndroidPending(tx, platform)) {
          sawPending = true;
          continue;
        }
        if (isTransactionOwned(tx, platform)) {
          await ensureAcknowledged(tx);
          return 'owned';
        }
      }
      if (sawPending) return 'pending';
      if (sawRevoked) return 'revoked';

      // On iOS, StoreKit 2 Transaction.currentEntitlements omits revoked transactions;
      // check Transaction.all solely to detect explicit revocationDate (never grant 'owned' from Transaction.all)
      if (platform === 'ios') {
        try {
          const allRes = await withTimeout(
            plugin.getPurchases({
              productType: PURCHASE_TYPE.INAPP,
              onlyCurrentEntitlements: false,
            }),
            timeoutMs,
          );
          const allMatching = (allRes?.purchases ?? []).filter(
            (tx) => tx.productIdentifier === productId,
          );
          if (allMatching.length > 0 && allMatching.every((tx) => Boolean(tx.revocationDate))) {
            return 'revoked';
          }
        } catch {
          // Ignore fallback history lookup failure — sticky policy preserves cached entitlement
        }
      }

      return 'not_found';
    } catch {
      return 'unavailable';
    }
  };

  const toSyncOutcome = (res: EntitlementSyncOutcome | 'pending'): EntitlementSyncOutcome =>
    res === 'pending' ? 'not_found' : res;

  return {
    isSupported: () => true,
    getCachedProduct: () => cachedProduct,
    async fetchProduct(): Promise<AtelierProductInfo | null> {
      if (inFlightProduct) return inFlightProduct;
      inFlightProduct = enqueueNativeOp(async () => {
        try {
          const billing = await withTimeout(plugin.isBillingSupported(), timeoutMs);
          if (billing && billing.isBillingSupported === false) return cachedProduct;
          const { product } = await withTimeout(
            plugin.getProduct({
              productIdentifier: productId,
              productType: PURCHASE_TYPE.INAPP,
            }),
            timeoutMs,
          );
          if (product) {
            cachedProduct = {
              productId: product.identifier || productId,
              ...(product.title ? { title: product.title } : {}),
              ...(product.priceString ? { priceString: product.priceString } : {}),
              ...(product.currencyCode ? { currencyCode: product.currencyCode } : {}),
            };
          }
          return cachedProduct;
        } catch {
          return cachedProduct;
        } finally {
          inFlightProduct = null;
        }
      });
      return inFlightProduct;
    },

    async purchaseAtelierPack(): Promise<PurchaseOutcome> {
      return enqueueNativeOp(async () => {
        try {
          const billing = await withTimeout(plugin.isBillingSupported(), timeoutMs);
          if (billing && billing.isBillingSupported === false) {
            return 'unavailable';
          }
          const tx = await plugin.purchaseProduct({
            productIdentifier: productId,
            productType: PURCHASE_TYPE.INAPP,
            quantity: 1,
            isConsumable: false,
            autoAcknowledgePurchases: true,
          });
          if (!tx) return 'unavailable';
          if (isAndroidPending(tx, platform)) {
            return 'pending';
          }
          if (!isTransactionOwned(tx, platform)) {
            return 'unavailable';
          }
          await ensureAcknowledged(tx);
          return 'purchased';
        } catch (err) {
          if (isCancelledError(err)) return 'cancelled';
          if (isPendingError(err)) return 'pending';
          if (isAlreadyOwnedError(err)) {
            const recovered = await inspectPurchasesInternal({ skipBillingCheck: true });
            if (recovered === 'owned') return 'purchased';
            if (recovered === 'pending') return 'pending';
            return 'unavailable';
          }
          return 'unavailable';
        }
      });
    },

    async restorePurchases(): Promise<RestoreOutcome> {
      return enqueueNativeOp(async () => {
        try {
          const billing = await withTimeout(plugin.isBillingSupported(), timeoutMs);
          if (billing && billing.isBillingSupported === false) {
            return 'unavailable';
          }
          // Omit short query timeout on iOS where AppStore.sync() may present interactive Apple ID sign-in
          if (platform === 'ios') {
            await plugin.restorePurchases();
          } else {
            await withTimeout(plugin.restorePurchases(), timeoutMs);
          }
          const synced = await inspectPurchasesInternal({ skipBillingCheck: true });
          if (synced === 'owned') return 'restored';
          if (synced === 'unavailable') return 'unavailable';
          return 'not_found';
        } catch {
          return 'unavailable';
        }
      });
    },

    async syncEntitlements(): Promise<EntitlementSyncOutcome> {
      return enqueueNativeOp(async () => toSyncOutcome(await inspectPurchasesInternal()));
    },
  };
}

export function createPurchaseService(env?: PurchaseEnv): PurchaseService {
  const productId = resolveProductId(env);
  const isNative = env?.isNative ?? Capacitor.isNativePlatform();
  if (isNative) {
    return createNativePurchaseService(productId, env);
  }
  const isDev = env?.isDev ?? Boolean(import.meta.env?.DEV);
  if (isDev) {
    return createDevWebPurchaseService(productId);
  }
  return createNoopPurchaseService();
}
