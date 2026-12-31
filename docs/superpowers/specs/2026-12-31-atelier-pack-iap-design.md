# Line Dry: Nonogram — Atelier Pack (One-Time Non-Consumable IAP) Design

**Date:** 2026-12-31  
**Status:** Draft — Pending User Approval  
**Studio / Package:** CervoCraft · `com.cervocraft.linedry`  
**Canonical Product ID:** `atelier_pack` *(Non-Consumable, Android Play Billing & iOS StoreKit 2)*

---

## 1. Intent & Why

**Line Dry: Nonogram** intentionally avoids forced interstitials, banners, countdown timers, and pay-to-win consumables. Because the puzzles are 100% pure logic and forgiving (3–5 hearts + 1 free hint per square), experienced players rarely watch rewarded ads — capping AdMob LTV very low while leaving ad-averse cozy puzzle fans with no clean way to remove all ad prompts and support **CervoCraft**.

The **Atelier Pack ("Atölye Paketi")** is a single, permanent, one-time purchase (`non-consumable`) that removes every ad prompt from the app, immediately opens all 9 `15×15` Balcony Secrets without ads, grants ad-free hints and `+1` life continues, and awards a quiet **"✦ Atelier Supporter"** seal in the Rooftop Journal — all while keeping the app 100% offline-first and zero-server.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Offer one clear, permanent non-consumable IAP (`atelier_pack`, env-overridable via `VITE_IAP_ATELIER_PACK_ID`) using **`@capgo/native-purchases@^8`** (Google Play Billing 7+ on Android, StoreKit 2 on iOS) with zero 3rd-party SaaS/backend SDKs.
- Fetch live localized pricing (`priceString`, e.g., `₺79,99`, `$2.99`, `€2,99`) directly from Google Play / App Store — never hardcoding currency or amounts in code.
- Provide full, respectful offline resilience: cache `atelierPackOwned: boolean` in `SaveStateV1` so paying players never lose access offline, while silently syncing with Google Play / StoreKit 2 on launch & foreground (including Android's mandatory **`acknowledgePurchase`** so Google Play never auto-refunds after 3 days).
- Provide a visible **"Restore Purchases"** button in Settings and the Atelier Pack modal (mandatory for Apple App Store Review and helpful for device switches).
- Transform all ad touchpoints seamlessly when `atelierPackOwned === true`:
  1. Never initialize or preload Google AdMob (and skip UMP ad consent when owned before intro finishes).
  2. Unlock all 9 `15×15` Balcony Secrets immediately (`getSecretAccessState` returns `'active'` for unsolved secrets).
  3. Allow ad-free unlimited gentle lantern hints in `SolveScreen` (clean `✦` badge instead of `▶` ad badge).
  4. Replace `"Watch Ad · +1 Life"` in Out-of-Lives modal with ad-free `"Continue · +1 Life"` (preserving the integrity of 0-mistake **Flawless ✦** badges).
  5. Display a golden stitched **`✦ Atelier Supporter`** badge in the Rooftop Journal.
- Surface the pack **only** in calm, natural places: Settings card + a single quiet link at the bottom of the 3 existing ad modals (`Secret Unlock`, `Out of Lives`, `Extra Hint`) when unowned.

### Non-Goals
- No subscriptions, battle passes, consumables (coins/gems/heart packs), or timed discount countdowns.
- No cosmetic rooftop themes, alternate clothespins, or extra art assets in v1.0 (kept strictly focused on the core ad-free + 9 secrets + supporter seal experience).
- No custom backend receipt-verification server or third-party billing SaaS (e.g. RevenueCat).
- No web/PWA Stripe or browser checkout (hidden cleanly on production web; debug toggle + simulated purchase preview available in dev/debug builds).

### Anti-Goals (Failure Modes to Actively Prevent)
- **Zero Unsolicited Paywalls / Pop-ups:** Never interrupt gameplay or launch with a promotional "Buy Atelier Pack!" pop-up.
- **Never Auto-Refund on Android:** Every Android non-consumable purchase must be acknowledged (`acknowledgePurchase`) immediately on purchase **and** recovered automatically during `syncEntitlements` if an unacknowledged purchase is found after a crash. Never call `consumePurchase` on `atelier_pack`.
- **Never Lock Out Offline Paying Players:** Any network error, Play Billing disconnected state, or StoreKit timeout during `syncEntitlements` must NEVER revoke cached `atelierPackOwned === true`.
- **Never Break Flawless (`✦`) Integrity:** Using ad-free `+1 Life` recovery after hitting `maxMistakes` keeps `mistakes > 0`, so Flawless badges still strictly require 0 mistakes.
- **Never Spoil Whisper Priority:** Having all 9 Balcony Secrets open via Atelier Pack must NOT hijack Rooftop Whispers Priority 4 (`balcony_secret`) while the player is still on an unstarted Season 1 piece and has never tapped or drafted a secret.

---

## 3. Pricing Strategy (Store Console — Not Hardcoded)

Prices are managed solely in **Google Play Console** and **App Store Connect** (editable anytime without app updates) and displayed dynamically via `getProduct()`:
- **Recommended Global Baseline (US / EU / DE):** **$2.99** / **€2.99** (classic "cup of coffee" cozy indie nonogram sweet spot; below $2.99 leaves revenue on the table with negligible conversion lift, above $4.99 adds friction for a new studio).
- **Recommended Turkey PPP Price:** **₺69,99 – ₺79,99** (strong local impulse-support threshold vs raw FX conversion).
- **Store Commission:** Enroll **CervoCraft** in both Google Play's and Apple's **15% Small Business / Reduced Service Fee Program** (for < $1M/year studios) before launch.

---

## 4. Architectural Constraints

- **Strict Layer Boundaries (`AGENTS.md`):**
  - `app/src/engine/` remains 100% pure (zero imports from `state/`, `i18n/`, `ui/`, `platform/`, or `@capacitor/*`).
  - `app/src/state/` has zero `@capacitor/*` imports.
  - `app/src/platform/purchases.ts` follows the injectable `env` seam pattern of `rewardedAds.ts` and `notifications.ts`.
- **Android 16 (`minSdk 24`, `compileSdk 36`, `targetSdk 36`) & R8:**
  - Declare `<uses-permission android:name="com.android.vending.BILLING" />` in `AndroidManifest.xml`.
  - Keep `@capgo/native-purchases` plugin classes in `app/android/app/proguard-rules.pro`.
- **Turnkey Ephemeral iOS (`app/ios/`):**
  - `@capgo/native-purchases` links via CocoaPods automatically on `npx cap add ios --packagemanager CocoaPods && npx cap sync ios`; uses Apple StoreKit 2 (no extra `Info.plist` usage strings or Privacy Manifest Required Reason APIs beyond existing `UserDefaults CA92.1`).
- **Debug Isolation:**
  - `Debug · Toggle Atelier Pack (ON / OFF)` in Settings is strictly gated behind `isDebugBuildEnabled()`.

---

## 5. Approaches Considered & Chosen Approach

| Approach | Summary | Tradeoffs | Verdict |
|---|---|---|---|
| **A. `@capgo/native-purchases@^8` + `platform/purchases.ts` Seam** | First-party Capacitor 8 plugin wrapping Google Play Billing 7+ & iOS StoreKit 2 directly behind an injectable TS seam, cached locally in `SaveStateV1`. | Zero 3rd-party backend/SaaS/tracking; works identically on Android 16 and ephemeral iOS; requires explicit Android `acknowledgePurchase` & ProGuard keep rule. | **Chosen** |
| **B. RevenueCat (`@revenuecat/purchases-capacitor`)** | Third-party cloud subscription/IAP SDK with managed analytics & receipt validation. | Free up to $2.5k MTR, but introduces external SDK, API keys, and cloud user/purchase telemetry conflicting with Line Dry's zero-server privacy posture. | Rejected |
| **C. Custom Native Billing Bridge (Java + injected Swift)** | Hand-written Play Billing in `MainActivity.java` + script-injected StoreKit 2 Swift bridge in ephemeral `app/ios/`. | Zero npm plugin, but fragile ephemeral iOS code injection and high maintenance risk for Play Billing reconnect/ack/pending state machines. | Rejected |

---

## 6. Product & UX Specification

### 6.1 Discovery Points (Zero Unsolicited Pop-Ups)

1. **Settings Sheet (`openSettingsSheet`):**
   - Rendered when `ctx.purchases.isSupported()` is `true` (native mobile + dev/debug preview; hidden on production web).
   - Placed as a calm parchment-accented card right above the **How to Play / Reset** action stack:
     ```text
     +-------------------------------------------+
     | ✦ Atölye Paketi (Reklamsız)               |
     | 9 Balkon Sırrı açık, reklamsız ipucu ve   |
     | can desteği. Tek seferlik satın alma.     |
     | [   Atölye Paketini Aç · ₺79,99 (sage)  ] |
     |          Satın Alımı Geri Yükle           |
     +-------------------------------------------+
     ```
   - When `atelierPackOwned === true`:
     ```text
     +-------------------------------------------+
     | ✦ Atölye Paketi Aktif                     |
     | Tüm 9 Balkon Sırrı açık ve reklamlar      |
     | kapalı. CervoCraft’ı desteklediğin için   |
     | teşekkürler!                              |
     +-------------------------------------------+
     ```
   - **Restore Purchases:** Always accessible when unowned (both inside the Settings card and inside the Atelier Pack modal); clicking shows calm inline status (`Restoring…` → `Atelier Pack restored!` or `No previous purchase found.` or `Could not reach the store right now.`).
   - **Ad Privacy Options:** Hidden in Settings whenever `atelierPackOwned === true`.

2. **Quiet Secondary Option on Existing Ad Modals (`openSecretUnlock`, `openOutOfLives`, `openHintAd`):**
   - Shown only when `!save.atelierPackOwned && ctx.purchases.isSupported()`.
   - Placed cleanly below the primary/secondary buttons as a calm terracotta/gold stitched link button (`✦ Atölye Paketi · Reklamsız` — appending `· {price}` when store price is loaded).
   - Clicking opens the **Atelier Pack Modal** (`openAtelierPackModal`) **stacked on top** (`allowStacking: true`) of the underlying ad modal:
     - If the user cancels/dismisses the Atelier Pack modal, the underlying ad modal remains intact (crucial for `openOutOfLives`, where `SolveScreen` is in `phase === 'failed'` and must never be left modal-less).
     - If purchased or restored from **Secret Unlock** → closes both modals and unlocks & opens that exact `15×15` Balcony Secret immediately.
     - If purchased or restored from **Hint Ad** → closes both modals and applies the gentle lantern hint on the active square immediately.
     - If purchased or restored from **Out of Lives** → closes both modals and restores `+1` life immediately so the player keeps solving seamlessly.

3. **Atelier Pack Detail Modal (`openAtelierPackModal`):**
   ```text
   +-------------------------------------------+
   |            ~ ghibli crest svg ~           |
   |          [ CervoCraft seal / ✦ ]          |
   |         TEK SEFERLİK · REKLAMSIZ          |
   |               Atölye Paketi               |
   |                                           |
   |  ✦ 9 Gizli 15×15 Balkon Sırrı anında açık |
   |  ✦ Sınırsız reklamsız fener ipucu         |
   |  ✦ Reklamsız +1 can ile kaldığın yerden   |
   |  ✦ Çatı Defteri’nde Atölye Destekçisi izi |
   |                                           |
   |  [   Tek Seferlik Aç · ₺79,99 (accent)  ] |
   |  [         Satın Alımı Geri Yükle       ] |
   |  [             Şimdi değil              ] |
   +-------------------------------------------+
   ```
   - Supports optional live price refresh when opened (never blocks rendering if offline; gracefully falls back to price-less label `"Tek Seferlik Aç"` and shows friendly store-unavailable error if user taps Buy while offline).
   - Guards against double-taps (`busy` lock while store sheet is active) and disables sibling buttons while purchasing/restoring.

4. **Rooftop Journal (`openRooftopJournalModal`):**
   - When `save.atelierPackOwned === true`, displays a golden stitched supporter pill **`✦ Atölye Destekçisi`** beneath the journal title.

### 6.2 Gameplay Behavior When `atelierPackOwned === true`

| Touchpoint | Free Player | Atelier Pack Owner |
|---|---|---|
| **AdMob SDK / UMP GDPR** | Preloaded after launch intro completes | **Skipped entirely** (zero AdMob init, zero ad network requests) |
| **9 Balcony Secrets (`15×15`)** | Silhouette locked → `openSecretUnlock` ad modal | **All 9 `'active'` immediately** — tapping any unsolved secret launches its `15×15` puzzle directly |
| **SolveScreen Hint Button** | Badge `1` → then `▶` ad badge → `openHintAd` | Golden **`✦`** badge — tapping always applies a gentle hint immediately with zero ad prompt |
| **SolveScreen Out of Lives** | `"Watch Ad · +1 Life"` + Restart + Back | **`"Continue · +1 Life"`** (instant, ad-free) + Restart + Back (`mistakes` stays `maxMistakes - 1`, so Flawless `✦` remains 0-mistake only) |
| **Rooftop Journal** | Standard stats | Standard stats + golden **`✦ Atölye Destekçisi`** badge |
| **Rooftop Whispers Priority 4** | Fires `balcony_secret` for ad-unlocked secrets or after Season 1 | Fires `balcony_secret` only for secrets the player explicitly started/unlocked or after Season 1 (so Season 1 piece `#1` isn't eclipsed by secrets) |

### 6.3 Purchase Lifecycle, Sticky Offline Safety & Store Sync

- **Startup Timing (`main.ts`):**
  1. Immediately on bootstrap (in parallel with rendering `HomeScreen` and running the 5.35s launch intro), start `const startupSyncPromise = purchaseCoordinator.syncEntitlements()` and `void purchases.fetchProduct()`.
  2. If `syncEntitlements()` confirms ownership (including acknowledging any pending unacknowledged Android purchase!), immediately persist `store.setAtelierPackOwned(true)`.
  3. When `LaunchIntro` finishes (or is immediately skipped / `prefers-reduced-motion: reduce`), `triggerAdsPreloadOnce()` awaits `startupSyncPromise` with a short bounded timeout (`2000 ms`) before checking `if (store.getState().atelierPackOwned) return;` — guaranteeing reinstalled Atelier Pack owners skip AdMob & UMP completely even if they tap to skip the intro on frame 1!
- **Foreground Sync:** On `onForeground`, if not already busy, call `void purchaseCoordinator.syncEntitlements()` silently to pick up newly completed pending payments (e.g. Google Play Ask-to-Buy / slow cash payments) or explicit iOS revocations.
- **Sticky / Additive-First Entitlement Policy (False-Lockout-Proof):**
  - Because `getPurchases()` reads local store caches on both Android Play Billing 7+ and iOS StoreKit 2 and can return an empty list `[]` during offline cache clears, multi-account Google Play switches, signed-out App Store sessions, or direct GitHub APK sideloads, an **empty purchase list NEVER revokes cached `atelierPackOwned === true`**.
  - `syncEntitlements()` returns `'owned' | 'revoked' | 'not_found' | 'unavailable'`:
    - `'owned'` → `store.setAtelierPackOwned(true)` (auto-restores seamlessly on reinstall / new phone).
    - `'revoked'` *(only when iOS StoreKit 2 explicitly surfaces a `revocationDate` on the transaction)* → `store.setAtelierPackOwned(false)`.
    - `'not_found'` (empty list) or `'unavailable'` (offline, billing disconnected, or plugin error) → **keep existing cached `store.getState().atelierPackOwned` untouched!**
- **Reactive Mid-Puzzle Sync:** `SolveScreen` updates its hint button badge (`✦` vs `1`/`▶`) reactively via store subscription if `atelierPackOwned` changes while a puzzle is open (e.g., bought via Settings from inside `SolveScreen`).
- **Reset Progress Behavior:**
  - Both normal `Reset Season Progress` AND `Debug · Reset All (+ Secrets)` **ALWAYS preserve `atelierPackOwned`** (a paid entitlement must never be wiped by resetting puzzle progress!). Only the explicit `Debug · Toggle Atelier Pack` button flips it during dev/debug testing.

---

## 7. Architecture, Files & Persistence Contracts

### 7.1 Persistence Schema (`app/src/types/save.ts`, `app/src/state/persistence.ts`, `app/src/state/gameStore.ts`)
- Remains **`schemaVersion: 1`** (additive, backward-compatible with `v0.4.0` saves):
  ```ts
  export interface SaveStateV1 {
    schemaVersion: 1;
    updatedAt: string;
    settings: UserSettings;
    pieces: Record<string, PieceSaveRecord>;
    unlockedSecrets?: string[];
    atelierPackOwned?: boolean;
  }
  ```
- `loadSaveState` sanitizes `atelierPackOwned === true` (omits when false/missing).
- `GameStore` adds `setAtelierPackOwned(owned: boolean): Promise<void>` (idempotent, immediate save) and preserves `atelierPackOwned` in `resetAllProgress()` (both normal and `includeSecrets: true`).

### 7.2 Pure Engine Updates (`app/src/engine/progression.ts`, `app/src/engine/whispers.ts`)
- `getSecretAccessState(save, secretId)`: returns `'completed'` if solved, `'active'` if `save.atelierPackOwned === true || save.unlockedSecrets?.includes(secretId)`, else `'locked'`.
- `whispers.ts` Priority 4 (`balcony_secret`): checks `save.unlockedSecrets?.includes(s.id)` for in-season active secrets (not blanket `atelierPackOwned`) so Atelier Pack owners on Season 1 piece `#1` still receive `rooftop_bundle` unless they started drafting a secret (Priority 3) or finished Season 1!

### 7.3 Injectable Platform Seam (`app/src/platform/purchases.ts`)
- Exports:
  - `DEFAULT_ATELIER_PACK_PRODUCT_ID = 'atelier_pack'`
  - `AtelierProductInfo = { productId: string; title?: string; priceString?: string; currencyCode?: string }`
  - `PurchaseOutcome = 'purchased' | 'pending' | 'cancelled' | 'unavailable'`
  - `RestoreOutcome = 'restored' | 'not_found' | 'unavailable'`
  - `EntitlementSyncOutcome = 'owned' | 'revoked' | 'not_found' | 'unavailable'`
  - `PurchaseService`:
    - `isSupported(): boolean`
    - `getCachedProduct(): AtelierProductInfo | null`
    - `fetchProduct(): Promise<AtelierProductInfo | null>`
    - `purchaseAtelierPack(): Promise<PurchaseOutcome>` (handles purchase + Android `acknowledgePurchase` + `ALREADY_OWNED` recovery via `getPurchases`)
    - `restorePurchases(): Promise<RestoreOutcome>` (calls `restorePurchases()` + `getPurchases()` + acknowledges any unacknowledged Android purchase)
    - `syncEntitlements(): Promise<EntitlementSyncOutcome>` (silent non-interactive `getPurchases()` + auto-acknowledge unacknowledged Android purchases; returns `'owned'` on active valid purchase, `'revoked'` only when explicit `revocationDate` is present, `'not_found'` on clean empty list, and `'unavailable'` on any billing/network error)
  - `createPurchaseService(env?: PurchaseEnv): PurchaseService`
- Dev/web preview (`isNative: false && isDev: true`): returns a lightweight dev preview service with formatted sample price (`"$2.99"`) and simulated purchase/restore so UI flows can be verified locally in Vite dev; production web (`isNative: false && !isDev`) returns an unsupported no-op service (`isSupported() === false`).

### 7.4 Coordinator (`app/src/ui/purchaseCoordinator.ts`)
- Pure, Node-Vitest-testable coordinator (matching `whisperCoordinator.ts` pattern) wrapping `PurchaseService` + `GameStore`:
  - Busy lock preventing concurrent `purchase()` / `restore()` calls.
  - Translates `purchase()` → updates `store.setAtelierPackOwned(true)` on `'purchased'`.
  - Translates `restore()` → updates `store.setAtelierPackOwned(true)` on `'restored'`.
  - Translates `syncEntitlements()` → updates `store.setAtelierPackOwned(true)` on `'owned'`, revokes (`false`) **only** on explicit `'revoked'`, and NEVER mutates cached ownership on `'not_found'` or `'unavailable'`.

### 7.5 Native Android 16, iOS & Store Docs
- **`app/package.json`:** Add `"@capgo/native-purchases": "^8.0.0"` (verify exact installed Capacitor 8 version & Android package name for ProGuard).
- **`app/android/app/src/main/AndroidManifest.xml`:** Add `<uses-permission android:name="com.android.vending.BILLING" />`.
- **`app/android/app/proguard-rules.pro`:** Add keep rule for `@capgo/native-purchases` plugin package + `com.android.billingclient.**`.
- **`docs/privacy.html`:** Add one concise trilingual sentence in Section 1/2 noting optional one-time in-app purchase (**Atelier Pack**) processed directly by Google Play / Apple App Store with zero developer billing servers.
- **`docs/store/store_listing.md` & `docs/walkthrough_master.md`:** Update Play Console checklist with `atelier_pack` Non-Consumable product creation, 15% Small Business Program note, License Testing instructions, and updated `Contains IAP: Yes` metadata.

---

## 8. Verification & Test Plan

1. **Persistence & Progression Tests (`persistence.test.ts`, `progression.test.ts`, `whispers.test.ts`):**
   - Legacy `v0.4.0` save loads with `atelierPackOwned` undefined/false; `setAtelierPackOwned(true)` round-trips cleanly.
   - `resetAllProgress()` and `resetAllProgress({ includeSecrets: true })` BOTH preserve `atelierPackOwned: true`.
   - `getSecretAccessState` returns `'active'` for all 9 unsolved secrets (and `'completed'` for solved ones) when `atelierPackOwned === true`.
   - `planRooftopWhispers` does NOT hijack Season 1 piece `#1` with `balcony_secret` solely because `atelierPackOwned === true`, while still catching drafted secrets (`workbench_draft`) and post-Season-1 secrets (`balcony_secret`).
2. **Purchase Platform Seam Tests (`platformServices.test.ts`):**
   - Production web returns `isSupported() === false` and `'unavailable'` no-ops.
   - Android purchase with `isAcknowledged: false` calls `acknowledgePurchase({ purchaseToken })` and returns `'purchased'` (never `consumePurchase`).
   - Android `syncEntitlements` recovers and acknowledges a previously unacknowledged `'PURCHASED'` transaction after crash.
   - Pending payment (`purchaseState: 'PENDING'`) returns `'pending'` without prematurely granting entitlement.
   - User cancellation maps cleanly to `'cancelled'`; network/billing errors map to `'unavailable'`.
   - `restorePurchases` invokes store restore + `getPurchases` and distinguishes `'restored'` vs `'not_found'` vs `'unavailable'`.
3. **Purchase Coordinator Tests (`purchaseCoordinator.test.ts`):**
   - Concurrent double-tap on `buy()` or `restore()` is busy-locked cleanly.
   - Neither offline `'unavailable'` nor empty `'not_found'` sync EVER revokes cached `atelierPackOwned: true` (sticky false-lockout-proof guarantee).
   - Explicit iOS `'revoked'` sync (with `revocationDate`) updates `atelierPackOwned` to `false`.
4. **Android Release Contract Tests (`androidReleaseConfig.test.ts`):**
   - Assert `com.android.vending.BILLING` permission in `AndroidManifest.xml`.
   - Assert ProGuard keep rules preserve `@capgo/native-purchases` and `com.android.billingclient.**`.
5. **Mandatory Verification Gates:**
   - `npm run version:check`, `npm run typecheck`, `npm test`, `npm run build`, `npm run cap:sync`.

---

## 9. Left to the Builder

- Exact ProGuard package namespace for `@capgo/native-purchases` (inspect installed Android source under `node_modules/@capgo/native-purchases/android/` during implementation and pin exact package in `proguard-rules.pro` and `androidReleaseConfig.test.ts`).
- Exact CSS styling of the Settings Atelier Pack card, Atelier Pack modal benefit bullets, and Rooftop Journal golden supporter badge (matching existing parchment, sage, ochre, and terracotta tokens in `overlays.css`).
- Exact `@capgo/native-purchases` v8 field names (`purchaseToken`, `transactionId`, `purchaseState`, `isAcknowledged`, `priceString`) verified directly against its installed `definitions.d.ts` before writing `platform/purchases.ts`.
