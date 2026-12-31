# Atelier Pack (One-Time Non-Consumable IAP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (default per workspace rule #15 — inline execution in main session + independent milestone reviewer subagent before final commit) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a single, permanent, zero-server non-consumable IAP (**Atelier Pack / `atelier_pack`**) via `@capgo/native-purchases@^8` that removes all AdMob prompts, unlocks all 9 `15×15` Balcony Secrets immediately, enables ad-free hints and `+1` life continues, and shows an Atelier Supporter badge in the Rooftop Journal.

**Architecture:** Extend `SaveStateV1` with additive `atelierPackOwned?: boolean` cached locally and preserved across progress resets; update pure `engine/progression.ts` and `engine/whispers.ts`; wrap `@capgo/native-purchases@^8` behind an injectable seam (`app/src/platform/purchases.ts`) handling Android Play Billing 7+ (`acknowledgePurchase`, `ALREADY_OWNED` recovery, pending state) and iOS StoreKit 2 (`restorePurchases`, explicit `revocationDate`); coordinate sticky offline-safe entitlement sync and busy locks in `app/src/ui/purchaseCoordinator.ts`; and wire Settings, stacked ad-modal upsells, `SolveScreen`, `HomeScreen`, Rooftop Journal, and startup AdMob/UMP suppression in `main.ts`.

**Tech Stack:** TypeScript 5.7, Vite 6, Vitest 3, Capacitor 8, `@capgo/native-purchases@^8.0.0`, Google Play Billing 7+ (Android 16), StoreKit 2 (Turnkey iOS).

**Spec:** [docs/superpowers/specs/2026-12-31-atelier-pack-iap-design.md](../specs/2026-12-31-atelier-pack-iap-design.md)

## Global Constraints

- **Offline-first & zero servers:** First-party Google Play Billing 7+ & iOS StoreKit 2 via `@capgo/native-purchases@^8.0.0` only; zero third-party SaaS/analytics/receipt backends.
- **Canonical Product ID:** `atelier_pack` (overridable via `VITE_IAP_ATELIER_PACK_ID`); never hardcode currency/price strings in production code — display store-provided `priceString` dynamically.
- **Sticky / false-lockout-proof entitlement:** `'owned'` grants `atelierPackOwned: true`; `'revoked'` (explicit iOS `revocationDate` only) sets `false`; empty `'not_found'` and `'unavailable'` NEVER revoke cached `atelierPackOwned === true`.
- **Android mandatory acknowledgement:** Acknowledge every non-consumable purchase via `acknowledgePurchase({ purchaseToken })` on purchase AND during `syncEntitlements()` / `restorePurchases()` recovery; NEVER call `consumePurchase`.
- **Strict layer isolation (`AGENTS.md`):** `app/src/engine/` imports ZERO modules from `state/`, `i18n/`, `ui/`, `platform/`, or `@capacitor/*`; `app/src/state/` imports ZERO `@capacitor/*` or `@capgo/*` modules.
- **Zero unsolicited pop-ups & mandatory Restore Purchases:** Pack appears only in Settings (+ Restore Purchases), Rooftop Journal (when owned), and as a calm secondary link inside the 3 existing ad modals (stacked via `allowStacking: true`).
- **Debug gating:** `Debug · Toggle Atelier Pack` is strictly gated behind `isDebugBuildEnabled()`.
- **Localization:** Every new UI key added simultaneously across `en`, `tr`, and `de` in `app/src/i18n/strings.ts` (`satisfies`-checked).
- **Molecular commits:** No intermediate micro-commits; single verified molecular Conventional Commit at milestone completion (never `git push`).

## Review Focus

1. **Unacknowledged Android purchase recovery:** A `'PURCHASED'` transaction with `isAcknowledged: false` (e.g., app crashed before ack) MUST be acknowledged automatically by `syncEntitlements()` and `restorePurchases()` so Google Play never auto-refunds after 3 days (pinned in Task 2).
2. **Offline / empty `getPurchases()` false lockout:** Neither `'unavailable'` nor `'not_found'` (empty list from offline cache / multi-account switch / sideloaded APK) may ever revoke cached `atelierPackOwned: true` (pinned in Task 3).
3. **`ITEM_ALREADY_OWNED` recovery on Buy tap:** Tapping Buy when Google Play already owns `atelier_pack` must fall back to `getPurchases()` (acknowledging if needed) and resolve `'purchased'` cleanly (pinned in Task 2).
4. **Startup AdMob/UMP race on `prefers-reduced-motion` or frame-1 intro skip:** `waitForInitialSync(timeoutMs)` bounds startup sync wait (`2000 ms`) inside `triggerAdsPreloadOnce()` so reinstalled owners skip AdMob/UMP even if the intro ends immediately, without hanging offline launches (pinned in Task 3).
5. **Atelier Pack opening all 9 secrets without hijacking Season 1 whispers or losing entitlement on progress reset:** `planRooftopWhispers` stays on `rooftop_bundle` for unstarted Season 1 piece `#1` when `atelierPackOwned: true`, and `resetAllProgress({ includeSecrets: true })` preserves `atelierPackOwned: true` (pinned in Task 1).

---

### Task 1: Persistence, Store & Pure Engine Entitlement Rules

**Files:**
- Modify: `app/src/types/save.ts:27-35`
- Modify: `app/src/state/persistence.ts:255-315`
- Modify: `app/src/state/gameStore.ts:340-445`
- Modify: `app/src/engine/progression.ts:95-110`
- Modify: `app/src/engine/whispers.ts:130-175`
- Test: `app/src/tests/persistence.test.ts`, `app/src/tests/progression.test.ts`, `app/src/tests/whispers.test.ts`

**Interfaces:**
- Consumes: `SaveStateV1`, `loadSaveState`, `saveStateNow`, `GameStore`, `getSecretAccessState`, `planRooftopWhispers`.
- Produces:
  - `SaveStateV1.atelierPackOwned?: boolean`
  - `GameStore.setAtelierPackOwned(owned: boolean): Promise<void>`
  - `getSecretAccessState(save, secretId)` returning `'active'` for unsolved secrets when `save.atelierPackOwned === true`
  - `planRooftopWhispers` Priority 4 gating in-season secrets on explicit `save.unlockedSecrets?.includes(s.id)` while Priority 3 still catches any drafted secret for Atelier Pack owners.

- [ ] **Step 1: Write failing unit tests across `persistence.test.ts`, `progression.test.ts`, and `whispers.test.ts`**

1. In `app/src/tests/persistence.test.ts`:
   - Legacy `v0.4.0` save loads with `atelierPackOwned` undefined.
   - `store.setAtelierPackOwned(true)` persists and round-trips through `loadSaveState`.
   - **Review Focus #5:** Both `store.resetAllProgress()` AND `store.resetAllProgress({ includeSecrets: true, resetWhisperPrompt: true })` preserve `atelierPackOwned: true`.
   - `store.setAtelierPackOwned(false)` clears `atelierPackOwned` cleanly.
2. In `app/src/tests/progression.test.ts`:
   - With `save.atelierPackOwned = true`, `getSecretAccessState(save, 'secret-01')` returns `'active'` (even when `unlockedSecrets` is empty) and returns `'completed'` once `secret-01` is solved.
3. In `app/src/tests/whispers.test.ts`:
   - **Review Focus #5:** Fresh save with `atelierPackOwned: true` (on Season 1 piece `#1`, zero secret drafts) plans `rooftop_bundle` (NOT `balcony_secret`).
   - Save with `atelierPackOwned: true` AND a non-blank draft on `secret-01` plans `workbench_draft` targeting `secret-01`.
   - Save with `atelierPackOwned: true` AND Season 1 100% completed (unsolved secrets remaining) plans `balcony_secret`.

- [ ] **Step 2: Run tests to verify RED**

Run from `app/`: `npx vitest run src/tests/persistence.test.ts src/tests/progression.test.ts src/tests/whispers.test.ts`
Expected: FAIL (`setAtelierPackOwned` missing, `getSecretAccessState` returns `'locked'`).

- [ ] **Step 3: Implement schema, store, progression, and whisper updates**

1. `app/src/types/save.ts`: Add `atelierPackOwned?: boolean;` to `SaveStateV1`.
2. `app/src/state/persistence.ts`: In `loadSaveState`, include `...(obj.atelierPackOwned === true ? { atelierPackOwned: true } : {})`.
3. `app/src/state/gameStore.ts`:
   - Add `async setAtelierPackOwned(owned: boolean): Promise<void>` (idempotent guard on `Boolean(this.state.atelierPackOwned) === owned`, emits and awaits `enqueueImmediateSave()`).
   - Preserve `...(this.state.atelierPackOwned ? { atelierPackOwned: true } : {})` in both branches of `resetAllProgress()`.
4. `app/src/engine/progression.ts`: In `getSecretAccessState`, return `'active'` if `save.atelierPackOwned === true || save.unlockedSecrets?.includes(secretId)`.
5. `app/src/engine/whispers.ts`: In Priority 4, check `(save.unlockedSecrets?.includes(s.id) ?? false) && getSecretAccessState(save, s.id) === 'active'` so in-season secrets only trigger Priority 4 if explicitly engaged, while Priority 3 (`workbench_draft`) still checks `getSecretAccessState(save, secret.id) === 'active'` and post-Season-1 Priority 4 still checks `getSecretAccessState(save, s.id) !== 'completed'`.

- [ ] **Step 4: Run tests and typecheck to verify GREEN**

Run from `app/`: `npx vitest run src/tests/persistence.test.ts src/tests/progression.test.ts src/tests/whispers.test.ts` and `npm run typecheck`
Expected: PASS (0 errors).

---

### Task 2: `@capgo/native-purchases@^8`, Android 16 Billing/ProGuard Config & `platform/purchases.ts` Seam

**Files:**
- Modify: `app/package.json` & `app/package-lock.json` (install `@capgo/native-purchases@^8.0.0`)
- Modify: `app/android/app/src/main/AndroidManifest.xml`
- Modify: `app/android/app/proguard-rules.pro`
- Create: `app/src/platform/purchases.ts`
- Modify: `app/src/tests/platformServices.test.ts`
- Modify: `app/src/tests/androidReleaseConfig.test.ts`

**Interfaces:**
- Consumes: `Capacitor` (`@capacitor/core`); `NativePurchases`, `PURCHASE_TYPE` (`@capgo/native-purchases`).
- Produces from `app/src/platform/purchases.ts`:
  - `DEFAULT_ATELIER_PACK_PRODUCT_ID = 'atelier_pack'`
  - `AtelierProductInfo = { productId: string; title?: string; priceString?: string; currencyCode?: string }`
  - `PurchaseOutcome = 'purchased' | 'pending' | 'cancelled' | 'unavailable'`
  - `RestoreOutcome = 'restored' | 'not_found' | 'unavailable'`
  - `EntitlementSyncOutcome = 'owned' | 'revoked' | 'not_found' | 'unavailable'`
  - `NativePurchasesBridge` (injectable test seam matching exact installed `@capgo/native-purchases` v8 methods)
  - `PurchaseService`:
    - `isSupported(): boolean`
    - `getCachedProduct(): AtelierProductInfo | null`
    - `fetchProduct(): Promise<AtelierProductInfo | null>`
    - `purchaseAtelierPack(): Promise<PurchaseOutcome>`
    - `restorePurchases(): Promise<RestoreOutcome>`
    - `syncEntitlements(): Promise<EntitlementSyncOutcome>`
  - `createPurchaseService(env?: PurchaseEnv): PurchaseService`

- [ ] **Step 1: Install `@capgo/native-purchases@^8.0.0` and inspect exact v8 TypeScript definitions & Android package namespace**

Run from `app/`: `npm install @capgo/native-purchases@^8.0.0` and `npm run version:check`.
Read `app/node_modules/@capgo/native-purchases/dist/esm/definitions.d.ts` and check `app/node_modules/@capgo/native-purchases/android/src/main/` to verify exact method signatures (`getProduct`, `purchaseProduct`, `acknowledgePurchase`, `restorePurchases`, `getPurchases`), field names (`purchaseState`, `isAcknowledged`, `purchaseToken`, `revocationDate`, `priceString`), and exact Java/Kotlin package name for ProGuard!

- [ ] **Step 2: Write failing tests in `platformServices.test.ts` and `androidReleaseConfig.test.ts`**

1. In `app/src/tests/platformServices.test.ts`, add `describe('in-app purchase service seam (Atelier Pack)', ...)`:
   - Production web (`isNative: false, isDev: false`) returns `isSupported() === false`, `fetchProduct() === null`, `purchaseAtelierPack() === 'unavailable'`, `restorePurchases() === 'unavailable'`, `syncEntitlements() === 'unavailable'`.
   - Dev web (`isNative: false, isDev: true`) returns `isSupported() === true` and sample product price (`$2.99`) with simulated purchase/restore.
   - Native Android purchase with `isAcknowledged: false` calls `acknowledgePurchase({ purchaseToken })` (never `consumePurchase`) and returns `'purchased'`.
   - Native Android pending payment (`purchaseState: 'PENDING'` / `'2'`) returns `'pending'` without calling `acknowledgePurchase`.
   - **Review Focus #3 (`ITEM_ALREADY_OWNED` recovery):** `purchaseProduct` rejecting with `'ITEM_ALREADY_OWNED'` / code `'7'` queries `getPurchases()`, acknowledges if unacknowledged, and returns `'purchased'`.
   - User cancel error (`USER_CANCELED` / `cancelled`) returns `'cancelled'`; network/billing error returns `'unavailable'`.
   - **Review Focus #1 (unacknowledged Android crash recovery):** `syncEntitlements()` finding `productIdentifier: 'atelier_pack'` with `isAcknowledged: false` calls `acknowledgePurchase` and returns `'owned'`.
   - `syncEntitlements()` returns `'not_found'` on empty `purchases: []`, `'unavailable'` on billing error, and `'revoked'` only when a transaction explicitly carries a `revocationDate`.
   - `restorePurchases()` calls `plugin.restorePurchases()` + `getPurchases()`, acknowledges unacknowledged Android purchase, and returns `'restored'` / `'not_found'` / `'unavailable'`.
2. In `app/src/tests/androidReleaseConfig.test.ts`:
   - Assert `AndroidManifest.xml` declares `com.android.vending.BILLING`.
   - Assert `proguard-rules.pro` keeps both the exact `@capgo/native-purchases` Android plugin package and `com.android.billingclient.**`.

- [ ] **Step 3: Run tests to verify RED**

Run from `app/`: `npx vitest run src/tests/platformServices.test.ts src/tests/androidReleaseConfig.test.ts`
Expected: FAIL (missing `purchases.ts`, missing manifest permission & ProGuard rules).

- [ ] **Step 4: Implement `app/src/platform/purchases.ts`, update `AndroidManifest.xml` and `proguard-rules.pro`**

1. Implement `createPurchaseService(env?)` in `app/src/platform/purchases.ts` using exact verified v8 signatures from Step 1 (with timeouts, `acknowledgePurchase` helper, `isOwnedTransaction` + `isRevokedTransaction` parsers, `ALREADY_OWNED` & `USER_CANCELED` error classification, and dev web preview service).
2. Add `<uses-permission android:name="com.android.vending.BILLING" />` to `app/android/app/src/main/AndroidManifest.xml`.
3. Add ProGuard keep rules for `@capgo/native-purchases` Android package + `com.android.billingclient.**` to `app/android/app/proguard-rules.pro`.

- [ ] **Step 5: Run platform & Android release config tests to verify GREEN**

Run from `app/`: `npx vitest run src/tests/platformServices.test.ts src/tests/androidReleaseConfig.test.ts` and `npm run typecheck`
Expected: PASS (0 errors).

---

### Task 3: Trilingual Strings & Pure Purchase Coordinator

**Files:**
- Modify: `app/src/i18n/strings.ts`
- Create: `app/src/ui/purchaseCoordinator.ts`
- Create: `app/src/tests/purchaseCoordinator.test.ts`

**Interfaces:**
- Consumes: `PurchaseService`, `PurchaseOutcome`, `RestoreOutcome`, `EntitlementSyncOutcome`, `AtelierProductInfo` (`platform/purchases.ts`); `GameStore` (`state/gameStore.ts`); `Language` (`types/portfolio.ts`); `t` (`i18n/strings.ts`).
- Produces from `app/src/ui/purchaseCoordinator.ts` (zero DOM globals — 100% Node Vitest testable):
  - `PurchaseCoordinator`:
    - `isSupported(): boolean`
    - `isOwned(): boolean`
    - `getProduct(): AtelierProductInfo | null`
    - `refreshProduct(): Promise<AtelierProductInfo | null>`
    - `startInitialSync(): Promise<EntitlementSyncOutcome>` (memoized single startup sync promise)
    - `waitForInitialSync(timeoutMs?: number): Promise<void>` (bounded wait used by `triggerAdsPreloadOnce()`!)
    - `syncEntitlements(): Promise<EntitlementSyncOutcome>` (sticky policy!)
    - `purchase(): Promise<PurchaseOutcome | 'busy'>` (busy-locked)
    - `restore(): Promise<RestoreOutcome | 'busy'>` (busy-locked)
    - `setDebugOwned(owned: boolean): Promise<void>`
  - `createPurchaseCoordinator(deps: { store: GameStore; purchases: PurchaseService }): PurchaseCoordinator`

- [ ] **Step 1: Write failing tests in `app/src/tests/purchaseCoordinator.test.ts`**

Test:
1. **Review Focus #2 (Sticky false-lockout-proof guarantee):** When `atelierPackOwned` is `true`, neither `'not_found'` (empty store list) nor `'unavailable'` (offline error) revokes `atelierPackOwned`; `'owned'` upgrades `false → true`; explicit `'revoked'` (iOS `revocationDate`) sets `false`.
2. **Busy lock on `purchase()` & `restore()`:** Concurrent second calls while the first is awaiting store response return `'busy'` and invoke the underlying plugin strictly once; successful `'purchased'` / `'restored'` sets `store.getState().atelierPackOwned === true`; `'pending'` / `'cancelled'` / `'unavailable'` keep `false`.
3. **Review Focus #4 (Bounded `waitForInitialSync`):**
   - Resolves immediately when startup sync finishes fast (granting `atelierPackOwned: true` before AdMob init).
   - Resolves cleanly after `timeoutMs` (e.g. `2000 ms` with fake timers) if store sync stalls offline, without throwing or blocking startup!
4. **Trilingual copy completeness:** Verify all new Atelier Pack string keys render cleanly in `en`, `tr`, and `de` with placeholder interpolation (`{price}`).

- [ ] **Step 2: Run test to verify RED**

Run from `app/`: `npx vitest run src/tests/purchaseCoordinator.test.ts`
Expected: FAIL (cannot resolve `../ui/purchaseCoordinator`).

- [ ] **Step 3: Add trilingual strings to `app/src/i18n/strings.ts` and implement `app/src/ui/purchaseCoordinator.ts`**

Add to `EN_STRINGS`, `STRINGS.tr`, and `STRINGS.de`:
- `atelierPackKicker`, `atelierPackTitle`, `atelierPackSettingsTitle`, `atelierPackSettingsDesc`, `atelierPackActiveTitle`, `atelierPackActiveDesc`
- `atelierPackPerkSecrets`, `atelierPackPerkHints`, `atelierPackPerkLives`, `atelierPackPerkSupporter`
- `btnAtelierUnlock`, `btnAtelierUnlockWithPrice` (`{price}`), `btnAtelierLinkShort`, `btnAtelierLinkWithPrice` (`{price}`)
- `btnRestorePurchases`, `atelierPurchasing`, `atelierRestoring`, `atelierPurchaseSuccess`, `atelierPurchasePending`, `atelierPurchaseCancelled`, `atelierPurchaseUnavailable`, `atelierRestoreSuccess`, `atelierRestoreNotFound`, `atelierRestoreUnavailable`
- `btnAtelierExtraLife`, `atelierExtraLifeGranted`, `atelierHintGranted`, `outOfLivesBodyAtelier`, `outOfLivesBodySingleAtelier`, `outOfLivesBodySecretAtelier`
- `journalSupporterBadge`
- `btnDebugToggleAtelierOn`, `btnDebugToggleAtelierOff`

Implement `createPurchaseCoordinator` in `app/src/ui/purchaseCoordinator.ts`.

- [ ] **Step 4: Run coordinator tests and typecheck to verify GREEN**

Run from `app/`: `npx vitest run src/tests/purchaseCoordinator.test.ts` and `npm run typecheck`
Expected: PASS (0 errors).

---

### Task 4: UI Integration — Settings Card, Stacked Atelier Modal, Ad Modals, SolveScreen, HomeScreen, Rooftop Journal & Startup AdMob Gating

**Files:**
- Modify: `app/src/ui/router.ts`
- Modify: `app/src/ui/overlays.ts`
- Modify: `app/src/ui/styles/overlays.css`
- Modify: `app/src/ui/solveScreen.ts`
- Modify: `app/src/ui/homeScreen.ts`
- Modify: `app/src/main.ts`
- Modify: `app/src/vite-env.d.ts` (declare optional `VITE_IAP_ATELIER_PACK_ID`)

**Interfaces:**
- Consumes: `PurchaseService`, `createPurchaseService` (`platform/purchases.ts`); `PurchaseCoordinator`, `createPurchaseCoordinator` (`ui/purchaseCoordinator.ts`).
- Produces:
  - `AppContext.purchases: PurchaseCoordinator`
  - `OverlayController.openAtelierPack(options?: { stacked?: boolean; onUnlocked?: () => void }): void`
  - Updated `OutOfLivesOptions` (`atelierPackOwned?: boolean`, `onAtelierContinue?: () => void`, `onAtelierUnlocked?: () => void`), `HintAdOptions` (`onAtelierUnlocked?: () => void`), `SecretUnlockOptions` (`onAtelierUnlocked?: () => void`).

- [ ] **Step 1: Update `router.ts` & `vite-env.d.ts`**

- Add `purchases: PurchaseCoordinator;` to `AppContext` in `app/src/ui/router.ts`.
- Add `readonly VITE_IAP_ATELIER_PACK_ID?: string;` to `ImportMetaEnv` in `app/src/vite-env.d.ts`.

- [ ] **Step 2: Implement Atelier Pack modal, Settings card, Rooftop Journal badge, and quiet ad-modal upsells in `app/src/ui/overlays.ts` & `overlays.css`**

1. **`openAtelierPackModal(ctx, stack, options)`:**
   - Uses `mountOverlay(stack, { centered: true, allowStacking: Boolean(options?.stacked), canClose: () => !busy })`.
   - Renders `.ceremony-card` with `ghibliCrestSvg()`, CervoCraft terracotta seal (`cervoCraftSealImg({ size: 62 })`), kicker, title, 4 stitched perk rows, inline status (`#atelier-modal-status`), primary Buy button (updated live if `refreshProduct()` returns a `priceString` while modal is open!), Restore Purchases link button, and Decline/Close button.
   - On `'purchased'` or `'restored'`: plays `ctx.audio.playStoryDiscover()` + `ctx.haptics.success()`, closes modal, invokes `options?.onUnlocked?.()`.
2. **`openSettingsSheet`:**
   - Hide `Ad Privacy Options` whenever `ctx.purchases.isOwned()` is `true`.
   - When `ctx.purchases.isSupported()`, render `.atelier-settings-card` above the action buttons:
     - If owned: active warm-gold badge (`atelierPackActiveTitle` + `atelierPackActiveDesc`).
     - If unowned: card with Buy/Details button (live price if cached + async refresh), plus inline **Restore Purchases** button & status text.
   - In `showDebugTools`: add `#btn-debug-toggle-atelier` toggling `ctx.purchases.setDebugOwned(!ctx.purchases.isOwned())` and refreshing Settings in place.
3. **`openRooftopJournalModal`:**
   - When `save.atelierPackOwned === true`, render golden `.perfect-stitch-badge.supporter-badge` (`✦ ${t(lang, 'journalSupporterBadge')}`) beneath the title.
4. **3 Ad Modals (`openOutOfLivesModal`, `openHintAdModal`, `openSecretUnlockModal`):**
   - `openOutOfLivesModal`:
     - When `options.atelierPackOwned === true`: render ad-free sage button `btnAtelierExtraLife` calling `options.onAtelierContinue?.()` directly (with `outOfLivesBody*Atelier` copy — zero mention of ads!).
     - When `!options.atelierPackOwned && ctx.purchases.isSupported()`: render subtle `.atelier-upsell-link` at bottom opening `openAtelierPackModal(..., { stacked: true, onUnlocked: () => { dismissWith('rewarded'); } })` so cancelling leaves `openOutOfLivesModal` intact and buying closes both and grants `+1` life!
   - `openHintAdModal` & `openSecretUnlockModal`:
     - When `!ctx.purchases.isOwned() && ctx.purchases.isSupported()`: render subtle `.atelier-upsell-link` opening `openAtelierPackModal(..., { stacked: true, onUnlocked: () => { close(true); options.onAtelierUnlocked?.(); } })`.
5. **CSS (`app/src/ui/styles/overlays.css`):** Add minimal styles for `.atelier-settings-card`, `.atelier-perks-list`, `.atelier-upsell-link`, `.atelier-restore-btn`, and `.supporter-badge` matching existing warm parchment/ochre/terracotta tokens.

- [ ] **Step 3: Wire `SolveScreen`, `HomeScreen`, and `main.ts`**

1. **`app/src/ui/solveScreen.ts`:**
   - Track `lastAtelierOwned = Boolean(this.ctx.store.getState().atelierPackOwned)` inside `mount()`'s store subscription; call `this.syncHintButtonInPlace()` whenever it changes.
   - `buildHintBadgeHtml()`: if `this.ctx.store.getState().atelierPackOwned` → render `<span class="hint-badge atelier" id="solve-hint-badge" aria-hidden="true">✦</span>` (never `▶` or `0`).
   - `handleHint()`: if `this.ctx.store.getState().atelierPackOwned` → apply hint immediately (`applyResolvedHint(hint, false, true)` showing `atelierHintGranted` toast, zero ad modal!). Otherwise pass `onAtelierUnlocked` to `openHintAd` so purchasing inside the Hint modal immediately applies a fresh hint.
   - `openOutOfLivesPrompt()`: pass `atelierPackOwned`, `onAtelierContinue: () => this.grantExtraLife(true)` (with `atelierExtraLifeGranted` toast), and `onAtelierUnlocked` when unowned!
2. **`app/src/ui/homeScreen.ts`:**
   - In `handleSecretTap()`, pass `onAtelierUnlocked` to `openSecretUnlock` so purchasing Atelier Pack inside Secret Unlock immediately opens that `15×15` secret puzzle (and updates rooftop silhouettes automatically via store subscription!).
3. **`app/src/main.ts`:**
   - Create `const purchaseService = createPurchaseService();` and `const purchases = createPurchaseCoordinator({ store, purchases: purchaseService });`, pass `purchases` into `ctx`.
   - Start `void purchases.startInitialSync();` and `void purchases.refreshProduct();` immediately on bootstrap.
   - In `triggerAdsPreloadOnce()`: await `purchases.waitForInitialSync(2000)`, then check `if (store.getState().atelierPackOwned) return;` before calling `ads.preload()`.
   - In `onForeground`: call `void purchases.syncEntitlements();`.

- [ ] **Step 4: Run full Vitest suite & TypeScript check**

Run from `app/`: `npm run typecheck` and `npm test`
Expected: PASS (all 16 suites, 0 TypeScript errors).

---

### Task 5: Store/Privacy Documentation, `cap:sync`, Full Verification Gate & Independent Milestone Review

**Files:**
- Modify: `docs/privacy.html` (EN, TR, DE)
- Modify: `docs/store/store_listing.md`
- Modify: `docs/walkthrough_master.md`
- Sync: `app/android/` via `npm run cap:sync`

- [ ] **Step 1: Update `docs/privacy.html`, `docs/store/store_listing.md`, and `docs/walkthrough_master.md`**

- `docs/privacy.html`: add concise trilingual note confirming the optional one-time **Atelier Pack** in-app purchase is processed exclusively by Google Play / Apple App Store with zero developer billing servers or payment data stored by CervoCraft.
- `docs/store/store_listing.md`: update `Pricing` to note optional one-time **Atelier Pack** IAP (`atelier_pack`, Non-Consumable), add step-by-step Play Console product creation + **15% Small Business Program** enrollment + License Testing instructions.
- `docs/walkthrough_master.md`: document Atelier Pack (`platform/purchases.ts`, `ui/purchaseCoordinator.ts`, `@capgo/native-purchases@^8`) under Phase 2.

- [ ] **Step 2: Run full mandatory verification suite + Capacitor Android sync**

Run from `app/`:
```powershell
npm run version:check
npm run typecheck
npm test
npm run build
npm run cap:sync
```
Expected: `version:check` OK, `typecheck` 0 errors, `npm test` 100% pass across all suites, `npm run build` clean, `npm run cap:sync` clean (8 Capacitor plugins including `@capgo/native-purchases`).

- [ ] **Step 3: Independent Milestone Review (pre-commit gate)**

Dispatch a fresh `research` senior reviewer subagent against `docs/superpowers/specs/2026-12-31-atelier-pack-iap-design.md`, `AGENTS.md`, and all 5 Review Focus items. Resolve any Critical/Important findings with TDD RED→GREEN fixes, re-run full verification, and report cleanly for local molecular commit approval (never pushing).
