# Rooftop Whispers (Local Notifications) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (default per workspace rule #15 — inline execution in main session + independent milestone reviewer subagent before final commit) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add guilt-free, spoiler-safe, strictly on-device local reminder notifications ("Rooftop Whispers / Çatıdan Fısıltı") for Android 16 and Turnkey iOS using `@capacitor/local-notifications@^8`.

**Architecture:** A pure scheduling engine (`app/src/engine/whispers.ts`) computes up to 2 quiet-evening (19:00 local time) whispers at `+3d` and `+10d` from `ManifestData + SaveStateV1`; a trilingual formatter (`app/src/i18n/whisperFormatter.ts`) renders spoiler-safe localized copy; an injectable Capacitor 8 seam (`app/src/platform/notifications.ts`) manages permissions, Android channel, inexact scheduling, cleanup, and tap deep-links; and `overlays.ts` / `homeScreen.ts` / `solveScreen.ts` / `main.ts` wire the one-shot post-first-piece opt-in card, Settings toggle, debug test trigger, and foreground/background sync.

**Tech Stack:** TypeScript 5.7, Vite 6, Vitest 3, Capacitor 8 (`@capacitor/local-notifications@^8.0.0`), Android 16 (`compileSdk 36` / `targetSdk 36`), Turnkey iOS (CocoaPods).

**Spec:** [docs/superpowers/specs/2026-12-31-rooftop-whispers-design.md](../specs/2026-12-31-rooftop-whispers-design.md)

## Global Constraints

- **Offline-first & zero servers:** 100% local on-device scheduling via `@capacitor/local-notifications@^8.0.0`; no FCM/APNs backend, no telemetry, no Data Safety changes.
- **Strict layer isolation (`AGENTS.md`):** `app/src/engine/` imports ZERO modules from `state/`, `i18n/`, `ui/`, or `@capacitor/*`; `app/src/state/` imports ZERO `@capacitor/*` modules; native plugins live strictly behind injectable seams in `app/src/platform/`.
- **Anti-nag & cadence:** Maximum 2 whispers per absence — ID `1001` at local calendar date `+3` days `19:00:00`, ID `1002` at `+10` days `19:00:00`; debug test uses ID `1099`. Zero whispers once all 28 Season 1 pieces AND all 9 Balcony Secrets are complete.
- **Spoiler protection:** Active giant textile titles may be shown; unsolved `memory` titles and unsolved `secret` titles must NEVER appear in any notification title or body across `en`, `tr`, `de`.
- **Android 16 & Play policy:** Declare `POST_NOTIFICATIONS` only; strip `SCHEDULE_EXACT_ALARM` via `tools:node="remove"` in `AndroidManifest.xml`; never pass `allowWhileIdle: true`; ship monochrome white vector icon `ic_stat_linedry.xml` tinted `#C86B45`; Android channel `rooftop_whispers` at `importance: 3` (`DEFAULT`).
- **Debug gating:** `Debug · Test Whisper (5s)` and `resetWhisperPrompt` behavior are strictly gated behind `isDebugBuildEnabled()`.
- **Localization:** Every new UI/notification key added simultaneously to `en`, `tr`, and `de` in `app/src/i18n/strings.ts` (`satisfies`-checked).
- **Molecular commits:** Do not create intermediate micro-commits per task; commit as a single verified molecular milestone commit once all tasks, full test/build verification, and independent milestone review pass (never `git push`).

## Review Focus

1. **Stale/blank drafts (`'0'.repeat(100)`) or solved tile indices in `record.drafts`:** Must NOT trigger `giant_draft` or `workbench_draft` — only an unsolved tile with at least one marked cell (`/[12]/`) counts as an active draft (pinned in Task 2).
2. **Cold-start notification tap arriving before router mount or during launch intro:** Must buffer the tap target and focus that `pieceId` / `focusSlotX` on `HomeScreen` without throwing or losing the target to default `activePieceId`, while warm taps never interrupt an active `SolveScreen` or `PieceScreen` for the same `pieceId` (pinned in Task 3 & Task 4).
3. **OS permission revoked externally after user enabled whispers:** `onBackground` scheduling must silently no-op without throwing, and opening Settings must check live `checkPermission()` and render the toggle OFF with the calm OS-denied hint (pinned in Task 3 & Task 4).
4. **Gradle manifest merger injecting `SCHEDULE_EXACT_ALARM` from plugin AAR:** `AndroidManifest.xml` must declare `xmlns:tools` + `<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />`, verified by `androidReleaseConfig.test.ts` (pinned in Task 3).
5. **Rapid double-tap on invite card / Settings toggle or `HomeScreen` unmount within 450 ms:** Busy lock prevents overlapping OS permission prompts, and `HomeScreen.unmount()` clears the 450 ms settle timeout so the invite modal can never appear over `SolveScreen` or `PieceScreen` (pinned in Task 4).

---

### Task 1: Persistence & Settings Schema (`whispersEnabled`, `whisperPromptShown`)

**Files:**
- Modify: `app/src/types/save.ts:6-14`
- Modify: `app/src/state/persistence.ts:27-37,178-199`
- Modify: `app/src/state/gameStore.ts:388-420`
- Test: `app/src/tests/persistence.test.ts`

**Interfaces:**
- Consumes: `SaveStateV1`, `UserSettings`, `createDefaultSettings`, `sanitizeSettings`, `GameStore.resetAllProgress`
- Produces:
  - `UserSettings.whispersEnabled: boolean` (default `false`)
  - `UserSettings.whisperPromptShown: boolean` (default `false`)
  - `GameStore.resetAllProgress(options?: { includeSecrets?: boolean; resetWhisperPrompt?: boolean }): Promise<void>`

- [ ] **Step 1: Write failing persistence & store tests**

Add a test in `app/src/tests/persistence.test.ts` covering:
```ts
it('defaults whispersEnabled and whisperPromptShown to false for fresh & legacy v0.4.0 saves and preserves them across normal reset', async () => {
  const fresh = createDefaultSaveState('tr');
  expect(fresh.settings.whispersEnabled).toBe(false);
  expect(fresh.settings.whisperPromptShown).toBe(false);

  const legacyRaw = JSON.stringify({
    schemaVersion: 1,
    updatedAt: '2026-12-30T10:00:00.000Z',
    settings: {
      language: 'tr',
      musicEnabled: true,
      musicMood: 'calm',
      soundEnabled: true,
      breezeEnabled: true,
      hapticsEnabled: true,
      autoCross: true,
    },
    pieces: {},
  });
  const migrated = await loadSaveState(createMemoryStorage({ [SAVE_STORAGE_KEY]: legacyRaw }));
  expect(migrated.settings.whispersEnabled).toBe(false);
  expect(migrated.settings.whisperPromptShown).toBe(false);

  const adapter = createMemoryStorage();
  const manifest = JSON.parse(
    fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
  ) as ManifestData;
  const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);
  await store.updateSettings({ whispersEnabled: true, whisperPromptShown: true });

  await store.resetAllProgress();
  expect(store.getState().settings.whispersEnabled).toBe(true);
  expect(store.getState().settings.whisperPromptShown).toBe(true);

  await store.resetAllProgress({ includeSecrets: true, resetWhisperPrompt: true });
  expect(store.getState().settings.whispersEnabled).toBe(true);
  expect(store.getState().settings.whisperPromptShown).toBe(false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run from `app/`: `npx vitest run src/tests/persistence.test.ts`
Expected: FAIL (`whispersEnabled` / `whisperPromptShown` undefined or TS error).

- [ ] **Step 3: Extend `UserSettings`, `persistence.ts`, and `GameStore.resetAllProgress`**

1. In `app/src/types/save.ts`, add `whispersEnabled: boolean;` and `whisperPromptShown: boolean;` to `UserSettings`.
2. In `app/src/state/persistence.ts`:
   - Add `whispersEnabled: false, whisperPromptShown: false` to `createDefaultSettings`.
   - Sanitize both as booleans with fallback to `defaults` in `sanitizeSettings`.
3. In `app/src/state/gameStore.ts`:
   - Update `resetAllProgress(options?: { includeSecrets?: boolean; resetWhisperPrompt?: boolean })`.
   - Compute `const keepSettings = options?.resetWhisperPrompt ? { ...this.state.settings, whisperPromptShown: false } : this.state.settings;` and apply it in both branches.

- [ ] **Step 4: Run persistence tests to verify pass**

Run from `app/`: `npx vitest run src/tests/persistence.test.ts`
Expected: PASS (all persistence tests green).

---

### Task 2: Pure Rooftop Whisper Planner & Trilingual Spoiler-Free Formatter

**Files:**
- Create: `app/src/engine/whispers.ts`
- Modify: `app/src/i18n/strings.ts`
- Create: `app/src/i18n/whisperFormatter.ts`
- Create: `app/src/tests/whispers.test.ts`

**Interfaces:**
- Consumes: `ManifestData`, `ManifestPieceEntry`, `Language` (`types/portfolio.ts`); `SaveStateV1`, `PieceSaveRecord` (`types/save.ts`); `extractDraftTileIndices` (`engine/drafts.ts`); `computeSeasonSummary`, `computeSecretSummary`, `computeUnlockedPieceIds`, `getActivePieceId`, `getOrderedPieces`, `getSecretAccessState` (`engine/progression.ts`); `t` (`i18n/strings.ts`).
- Produces:
  - From `app/src/engine/whispers.ts` (zero imports from `state/`, `i18n/`, `ui/`, `@capacitor/*`):
    - `WHISPER_ID_FIRST = 1001`, `WHISPER_ID_CLOSING = 1002`, `WHISPER_ID_DEBUG = 1099`
    - `WHISPER_FIRST_DELAY_DAYS = 3`, `WHISPER_CLOSING_DELAY_DAYS = 10`, `WHISPER_QUIET_HOUR = 19`
    - `WhisperKind = 'giant_draft' | 'giant_progress' | 'workbench_draft' | 'balcony_secret' | 'rooftop_bundle' | 'closing_breeze'`
    - `WhisperTargetKind = 'piece' | 'secret' | 'rooftop'`
    - `PlannedWhisper`: `{ id: number; at: Date; kind: WhisperKind; targetKind: WhisperTargetKind; pieceId?: string; focusSlotX?: number; solvedCount?: number; totalTiles?: number }`
    - `computeQuietEveningDate(now: Date, daysAhead: number, quietHour?: number): Date`
    - `planRooftopWhispers(manifest: ManifestData, save: SaveStateV1, now?: Date): PlannedWhisper[]`
  - From `app/src/i18n/whisperFormatter.ts`:
    - `FormattedWhisper`: `{ id: number; at: Date; title: string; body: string; targetKind: WhisperTargetKind; pieceId?: string; focusSlotX?: number }`
    - `formatPlannedWhisper(planned: PlannedWhisper, manifest: ManifestData, lang: Language): FormattedWhisper`
    - `formatPlannedWhispers(plannedList: readonly PlannedWhisper[], manifest: ManifestData, lang: Language): FormattedWhisper[]`

- [ ] **Step 1: Write failing unit tests in `app/src/tests/whispers.test.ts`**

Load real `portfolio/manifest.json` and test:
1. `computeQuietEveningDate` pins `+3` and `+10` calendar days to `19:00:00.000` local time across `00:15`, `08:00`, `18:59`, `19:01`, `23:45`, and year rollover (`2026-12-30T23:45:00` → `2027-01-02 19:00` & `2027-01-09 19:00`).
2. Returns `[]` when all 28 Season 1 pieces AND all 9 Balcony Secrets are complete.
3. Priority 1 (`giant_draft`): Active giant (`runner-01`, `#2`) with non-blank unsolved draft (`'1' + '0'.repeat(99)`) → returns `[giant_draft (+3d, id 1001), closing_breeze (+10d, id 1002)]` targeting `runner-01`.
4. **Review Focus #1:** Active giant with ONLY a blank draft (`'0'.repeat(100)`) or a draft key on an already-solved tile does NOT trigger `giant_draft`; falls back to `giant_progress` (if `solvedTiles.length > 0`) or `rooftop_bundle`.
5. Priority 2 (`giant_progress`): Active giant with `solvedTiles: [0, 1, 2]` and no active draft → `giant_progress` with `solvedCount: 3`, `totalTiles: 24`.
6. Priority 3 (`workbench_draft`): Active memory (`mem-10`) or unlocked secret (`secret-01`) with a non-blank draft (`/[12]/`) when active season piece is not a giant with progress → `workbench_draft` with correct `targetKind` (`piece` or `secret`) and `focusSlotX` (for secret).
7. Priority 4 (`balcony_secret`): Either an unlocked unsolved secret exists (when no giant progress / draft) OR Season 1 is 100% complete while secrets remain unsolved → `balcony_secret` with `targetKind: 'secret'` and `focusSlotX` of first unsolved secret (preferring unlocked).
8. Priority 5 (`rooftop_bundle`): Fresh Season 1 save (`mem-10` active, no progress) → `rooftop_bundle` targeting `mem-10`, plus `closing_breeze`.
9. **Spoiler-free assertion across all 3 languages (`tr`, `en`, `de`):** Format `workbench_draft`, `balcony_secret`, `rooftop_bundle`, and `closing_breeze` for unsolved memories and secrets; assert `title` and `body` NEVER contain the real `entry.title[lang]` of any unsolved memory or secret, while `giant_draft` / `giant_progress` DO include the active giant's localized title.
10. **Layer purity check:** Verify `app/src/engine/whispers.ts` contains no imports from `../state/`, `../i18n/`, `../ui/`, or `@capacitor/`.

- [ ] **Step 2: Run test to verify it fails**

Run from `app/`: `npx vitest run src/tests/whispers.test.ts`
Expected: FAIL (cannot resolve `../engine/whispers` and `../i18n/whisperFormatter`).

- [ ] **Step 3: Implement `app/src/engine/whispers.ts`**

- Implement `hasActiveUnsolvedDraft(record: PieceSaveRecord | undefined, tileCount: number): boolean` using `extractDraftTileIndices(record?.drafts, tileCount)`, excluding indices in `record.solvedTiles`, and verifying `/[12]/.test(record.drafts[idx] ?? '')`.
- Implement `computeQuietEveningDate(now: Date, daysAhead: number, quietHour = WHISPER_QUIET_HOUR): Date` via `new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, quietHour, 0, 0, 0)`.
- Implement `planRooftopWhispers(manifest, save, now = new Date())`:
  - Check completion silence (`season.isSeasonComplete && secrets.solvedSecrets >= secrets.totalSecrets` → return `[]`).
  - Resolve the 5-level priority order from Spec §5.2 cleanly using `getActivePieceId`, `computeUnlockedPieceIds`, `getOrderedPieces`, `getSecretAccessState`, and `manifest.secrets` sorted by `orderIndex`.
  - Always return `[firstWhisper (id: 1001, +3d), closingWhisper (id: 1002, +10d, kind: 'closing_breeze', same target)]`.

- [ ] **Step 4: Add trilingual strings to `app/src/i18n/strings.ts` and implement `app/src/i18n/whisperFormatter.ts`**

Add to `EN_STRINGS`, `STRINGS.tr`, and `STRINGS.de` (using the exact warm copy from Spec §5.2, §5.3, §5.4):
- Notification channel: `whisperChannelName`, `whisperChannelDesc`
- Whisper titles & bodies:
  - `whisperGiantDraftTitle`, `whisperGiantDraftBody` (`{title}`)
  - `whisperGiantProgressTitle` (`{title}`), `whisperGiantProgressBody` (`{solved}`, `{total}`)
  - `whisperWorkbenchDraftTitle`, `whisperWorkbenchDraftBody`
  - `whisperSecretTitle`, `whisperSecretBody`
  - `whisperBundleTitle`, `whisperBundleBody`
  - `whisperClosingTitle`, `whisperClosingBody`
- Invite modal & Settings:
  - `whisperInviteKicker`, `whisperInviteTitle`, `whisperInviteBody`, `btnWhisperInviteAccept`, `btnWhisperInviteDecline`, `whisperInviteDeniedNote`
  - `settingWhispers`, `settingWhispersHint`, `settingWhispersOsDeniedHint`
  - `btnDebugTestWhisper`, `debugTestWhisperScheduled`, `debugTestWhisperDenied`

Implement `formatPlannedWhisper` & `formatPlannedWhispers` in `app/src/i18n/whisperFormatter.ts`:
- For `giant_draft` and `giant_progress`, look up the giant entry in `manifest.pieces` (falling back to `rooftop_bundle` copy if missing or not a `giant_textile` so a non-giant title can never leak).
- For `workbench_draft`, `balcony_secret`, `rooftop_bundle`, and `closing_breeze`, strictly use the spoiler-free template keys without interpolating any piece/secret title.

- [ ] **Step 5: Run whisper unit tests to verify pass**

Run from `app/`: `npx vitest run src/tests/whispers.test.ts`
Expected: PASS (all planner, quiet-hours, spoiler, and purity assertions green).

---

### Task 3: Capacitor Local Notifications Plugin, Android 16 Config & Injectable Platform Seam

**Files:**
- Modify: `app/package.json` & `app/package-lock.json` (install `@capacitor/local-notifications@^8.0.0`)
- Modify: `app/capacitor.config.ts`
- Modify: `app/android/app/src/main/AndroidManifest.xml`
- Create: `app/android/app/src/main/res/drawable/ic_stat_linedry.xml`
- Create: `app/src/platform/notifications.ts`
- Modify: `app/src/tests/platformServices.test.ts`
- Modify: `app/src/tests/androidReleaseConfig.test.ts`

**Interfaces:**
- Consumes: `Capacitor`, `PluginListenerHandle` (`@capacitor/core`); `LocalNotifications` (`@capacitor/local-notifications`); `WHISPER_ID_FIRST`, `WHISPER_ID_CLOSING`, `WHISPER_ID_DEBUG`, `WhisperTargetKind` (`engine/whispers.ts`).
- Produces:
  - `WHISPER_CHANNEL_ID = 'rooftop_whispers'`
  - `NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported'`
  - `ScheduledWhisperInput`: `{ id: number; at: Date; title: string; body: string; targetKind: WhisperTargetKind; pieceId?: string; focusSlotX?: number }`
  - `WhisperTapTarget`: `{ targetKind: WhisperTargetKind; pieceId?: string; focusSlotX?: number }`
  - `NotificationChannelMeta`: `{ name: string; description: string }`
  - `NotificationService`:
    - `isSupported(): boolean`
    - `checkPermission(): Promise<NotificationPermissionState>`
    - `requestPermission(): Promise<NotificationPermissionState>`
    - `ensureChannel(meta?: NotificationChannelMeta): Promise<void>`
    - `syncWhispers(items: readonly ScheduledWhisperInput[], channelMeta?: NotificationChannelMeta): Promise<void>`
    - `cancelAll(): Promise<void>`
    - `onNotificationTap(listener: (target: WhisperTapTarget) => void): Promise<() => void>`
  - `createNotificationService(env?: NotificationEnv): NotificationService`

- [ ] **Step 1: Install `@capacitor/local-notifications@^8.0.0`**

Run from `app/`: `npm install @capacitor/local-notifications@^8.0.0`
Verify `app/package.json` contains `"@capacitor/local-notifications": "^8.0.0"` and `npm run version:check` remains green.

- [ ] **Step 2: Write failing tests in `app/src/tests/platformServices.test.ts` and `app/src/tests/androidReleaseConfig.test.ts`**

1. In `app/src/tests/platformServices.test.ts`, add `describe('local notification service seam', ...)`:
   - Web (`isNative: false`) returns `isSupported() === false`, `checkPermission() === 'unsupported'`, `requestPermission() === 'unsupported'`, and safe no-ops for `syncWhispers` / `cancelAll` / `onNotificationTap`.
   - Native (`isNative: true`, `platform: 'android'`) creates channel `rooftop_whispers` (`importance: 3`), cancels managed Line Dry IDs before scheduling, schedules items with `schedule: { at }` and asserts **`allowWhileIdle` is NOT set**, attaches `channelId: 'rooftop_whispers'` and `smallIcon: 'ic_stat_linedry'`, and clears both pending and delivered Line Dry notifications on `cancelAll()`.
   - **Review Focus #3:** When `checkPermissions` returns `{ display: 'denied' }`, `syncWhispers` cancels pending notifications and skips `schedule` without throwing.
   - **Review Focus #2:** `onNotificationTap` parses `notification.extra` (`targetKind`, `pieceId`, `focusSlotX`), dispatches to listener, removes listener cleanly on cleanup, and ignores malformed extras without throwing.
2. In `app/src/tests/androidReleaseConfig.test.ts`, add test:
   - `AndroidManifest.xml` declares `android.permission.POST_NOTIFICATIONS`.
   - **Review Focus #4:** `AndroidManifest.xml` contains `xmlns:tools="http://schemas.android.com/tools"` and strips `SCHEDULE_EXACT_ALARM` via `tools:node="remove"`.
   - `android/app/src/main/res/drawable/ic_stat_linedry.xml` exists and is a monochrome `<vector` drawable.
   - `capacitor.config.ts` declares `LocalNotifications` with `smallIcon: 'ic_stat_linedry'` and `iconColor: '#C86B45'`.

- [ ] **Step 3: Run tests to verify they fail**

Run from `app/`: `npx vitest run src/tests/platformServices.test.ts src/tests/androidReleaseConfig.test.ts`
Expected: FAIL (missing `notifications.ts`, missing manifest/icon/config entries).

- [ ] **Step 4: Implement `app/src/platform/notifications.ts` and configure Android 16 & Capacitor**

1. Create `app/src/platform/notifications.ts`:
   - Define `LocalNotificationsBridge` matching only the `@capacitor/local-notifications` methods used (`checkPermissions`, `requestPermissions`, `createChannel`, `schedule`, `cancel`, `getPending`, `getDeliveredNotifications`, `removeDeliveredNotifications`, `addListener`).
   - Normalize Capacitor permission strings (`'granted'` → `'granted'`, `'denied'` → `'denied'`, `'prompt' | 'prompt-with-rationale'` → `'prompt'`).
   - In `cancelAll()`: cancel known Line Dry IDs (`[1001, 1002, 1099]`) plus any matching pending/delivered Line Dry notifications (`id` in managed set), swallowing plugin errors safely.
   - In `syncWhispers(items, channelMeta)`:
     - Check permission first (`checkPermission()`); if not `'granted'`, call `cancelAll()` and return silently.
     - On Android, call `ensureChannel(channelMeta)` (`id: 'rooftop_whispers'`, `importance: 3`, `visibility: 1`, `lights: false`, `vibration: false`).
     - Cancel previously scheduled managed IDs (`cancelAll()`).
     - Filter to future timestamps (`item.at.getTime() > Date.now()`) and call `plugin.schedule` with **inexact** `schedule: { at: item.at }` (never `allowWhileIdle`), `channelId: WHISPER_CHANNEL_ID`, `smallIcon: 'ic_stat_linedry'`, `iconColor: '#C86B45'`, `autoCancel: true`, and `extra: { targetKind, pieceId, focusSlotX }`.
   - In `onNotificationTap(listener)`: register `localNotificationActionPerformed`, safely validate `extra` payload, dispatch `WhisperTapTarget`, return async cleanup function.
2. Update `app/capacitor.config.ts` to add `LocalNotifications: { smallIcon: 'ic_stat_linedry', iconColor: '#C86B45' }`.
3. Update `app/android/app/src/main/AndroidManifest.xml`:
   - Add `xmlns:tools="http://schemas.android.com/tools"` on `<manifest>`.
   - Add `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`.
   - Add `<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />`.
4. Create `app/android/app/src/main/res/drawable/ic_stat_linedry.xml`:
   - Crisp 24×24dp monochrome white (`#FFFFFFFF`) vector icon depicting a wooden clothespin clipped over a gentle clothesline arc.

- [ ] **Step 5: Run platform & Android release config tests to verify pass**

Run from `app/`: `npx vitest run src/tests/platformServices.test.ts src/tests/androidReleaseConfig.test.ts`
Expected: PASS.

---

### Task 4: Whisper Coordinator, One-Shot Opt-In Card, Settings Toggle, Debug Test Button & Lifecycle Wiring

**Files:**
- Create: `app/src/ui/whisperCoordinator.ts`
- Modify: `app/src/ui/router.ts:30-49`
- Modify: `app/src/ui/overlays.ts`
- Modify: `app/src/ui/styles/overlays.css`
- Modify: `app/src/ui/solveScreen.ts:990-1015`
- Modify: `app/src/ui/homeScreen.ts:15-190`
- Modify: `app/src/main.ts`
- Create: `app/src/tests/whisperLifecycle.test.ts`

**Interfaces:**
- Consumes: `planRooftopWhispers`, `WHISPER_ID_DEBUG` (`engine/whispers.ts`); `formatPlannedWhisper`, `formatPlannedWhispers` (`i18n/whisperFormatter.ts`); `createNotificationService`, `NotificationService`, `WhisperTapTarget` (`platform/notifications.ts`); `isDebugBuildEnabled` (`platform/debugMode.ts`).
- Produces:
  - From `app/src/ui/whisperCoordinator.ts` (zero DOM globals — 100% testable in Node Vitest):
    - `shouldOfferWhisperInvite(notificationsSupported: boolean, manifest: ManifestData, save: SaveStateV1): boolean`
    - `resolveWhisperTapRoute(target: WhisperTapTarget, currentRoute: RouteState, manifest: ManifestData, save: SaveStateV1): RouteState | null`
    - `createWhisperCoordinator(deps: { manifest: ManifestData; store: GameStore; notifications: NotificationService })`:
      - `syncForBackground(now?: Date): Promise<void>`
      - `clearOnForeground(): Promise<void>`
      - `acceptInvite(): Promise<'granted' | 'denied' | 'busy'>` (busy-locked so double-taps never overlap `requestPermission()`; immediately persists `whisperPromptShown: true`)
      - `dismissInvite(): Promise<void>`
      - `toggleInSettings(currentlyOn: boolean): Promise<{ enabled: boolean; osDenied: boolean }>` (busy-locked)
      - `resolveSettingsViewState(): Promise<{ visible: boolean; on: boolean; osDenied: boolean }>` (checks live `checkPermission()`)
      - `scheduleDebugTest(now?: Date): Promise<'scheduled' | 'denied'>` (schedules ID `1099` for `now + 5000 ms`)
  - `AppContext.notifications: NotificationService` & `AppContext.whispers: WhisperCoordinator`
  - `AppSessionState.pendingWhisperInvite: boolean`
  - `OverlayController.openWhisperInvite(): void`

- [ ] **Step 1: Write failing tests in `app/src/tests/whisperLifecycle.test.ts`**

Test in pure Node Vitest (matching existing repo test style — no `jsdom`):
1. **Review Focus #2 (Warm & Cold Tap Routing):** `resolveWhisperTapRoute`:
   - Returns `null` (no interruption) when player is already on `solve` or `piece` for the exact tapped `pieceId`.
   - Returns `{ screen: 'home', focusSlotX }` when `targetKind === 'secret'` and `focusSlotX` is finite.
   - Returns `{ screen: 'home', focusPieceId: pieceId }` when `targetKind === 'piece'` and `pieceId` exists in manifest (falling back to active piece if invalid).
2. **Invite Eligibility (`shouldOfferWhisperInvite`):**
   - True only when `isSupported && !settings.whisperPromptShown && !settings.whispersEnabled && !allCompleted`.
   - False if already shown, already enabled, unsupported (web), or all 28+9 complete.
3. **Review Focus #3 (OS Permission Revoked Externally):**
   - `resolveSettingsViewState()` when `whispersEnabled: true` and `checkPermission()` resolves `'denied'` returns `{ visible: true, on: false, osDenied: true }`.
   - `syncForBackground()` when `whispersEnabled: true` and `checkPermission()` resolves `'denied'` safely completes with zero thrown errors and never schedules notifications.
4. **Review Focus #5 (Double-Tap Guard on Invite & Settings Toggle):**
   - Calling `acceptInvite()` twice concurrently while `requestPermission()` is pending calls `requestPermission()` strictly once, returns `'busy'` for the second call, persists `whisperPromptShown: true` immediately, and sets `whispersEnabled: true` on `'granted'`.
   - Calling `dismissInvite()` sets `whisperPromptShown: true` and keeps `whispersEnabled: false`.
   - `toggleInSettings(false)` handles `'denied'` by returning `{ enabled: false, osDenied: true }` and keeping `whispersEnabled: false`; `toggleInSettings(true)` persists `whispersEnabled: false` and calls `cancelAll()`.
5. **Debug Test Helper:**
   - `scheduleDebugTest(fixedNow)` schedules ID `1099` for `fixedNow + 5000 ms` even when Season 1 + secrets are 100% solved (falling back to `rooftop_bundle` copy).

- [ ] **Step 2: Run test to verify it fails**

Run from `app/`: `npx vitest run src/tests/whisperLifecycle.test.ts`
Expected: FAIL (cannot resolve `../ui/whisperCoordinator`).

- [ ] **Step 3: Implement `app/src/ui/whisperCoordinator.ts` and extend `AppContext` (`app/src/ui/router.ts`)**

- Implement `shouldOfferWhisperInvite`, `resolveWhisperTapRoute`, and `createWhisperCoordinator` in `app/src/ui/whisperCoordinator.ts`.
- In `app/src/ui/router.ts`, add `notifications: NotificationService` and `whispers: WhisperCoordinator` to `AppContext`, and `pendingWhisperInvite: boolean` to `AppSessionState`.

- [ ] **Step 4: Add `openWhisperInvite`, Settings row, and Debug 5s test button in `app/src/ui/overlays.ts` & `overlays.css`**

1. Add `openWhisperInvite()` to `OverlayController`:
   - Uses `mountOverlay(stack, { centered: true, canClose: () => !busy, onClose: ... })`.
   - Renders `.ceremony-card` matching existing modals: `ghibliCrestSvg()`, clothespin emblem (`./art/props/clothespin.png`), kicker, title, calm body copy, status line (`#whisper-invite-status`), primary sage Accept button (`#btn-whisper-accept`), secondary Decline button (`#btn-whisper-decline`).
   - Accept invokes `ctx.whispers.acceptInvite()` (closes on `'granted'`, displays `whisperInviteDeniedNote` if `'denied'`); Decline / backdrop / Escape invokes `ctx.whispers.dismissInvite()` and closes.
2. In `openSettingsSheet`:
   - When `ctx.notifications.isSupported()` is `true`, render the **Rooftop Whispers** `.setting-row` directly below `#toggle-autocross` with `#toggle-whispers` and hidden `#setting-whispers-os-denied` hint paragraph.
   - On open/render, call `void ctx.whispers.resolveSettingsViewState().then(...)` (guarded by `!overlay.isClosed()`) to reflect live OS-revoked state honestly in `#toggle-whispers` and `#setting-whispers-os-denied`.
   - Clicking `#toggle-whispers` calls `ctx.whispers.toggleInSettings(visuallyOn)` and syncs controls in place.
   - Inside `showDebugTools`:
     - When `ctx.notifications.isSupported()`, add `#btn-debug-test-whisper` (`Debug · Test Whisper (5s)`) invoking `ctx.whispers.scheduleDebugTest()`.
     - Update `#btn-debug-reset-all` to pass `{ includeSecrets: true, resetWhisperPrompt: true }` and call `void ctx.notifications.cancelAll()`.
3. Add minimal styling in `app/src/ui/styles/overlays.css` for `.whisper-invite-emblem` (centered clothespin icon matching `.modal-hint-emblem`) and `.setting-hint-warn` (subtle muted terracotta hint for OS-denied state).

- [ ] **Step 5: Wire trigger in `solveScreen.ts`, 450 ms settle in `homeScreen.ts`, and lifecycle/deep-link in `main.ts`**

1. In `app/src/ui/solveScreen.ts` (`openPieceHang` `onHang` callback, non-secret branch):
   - Before calling `this.ctx.navigate({ screen: 'home', focusPieceId: nextFocus })`, check `shouldOfferWhisperInvite(this.ctx.notifications.isSupported(), this.ctx.manifest, this.ctx.store.getState())`; if true, set `this.ctx.session.pendingWhisperInvite = true`.
2. In `app/src/ui/homeScreen.ts`:
   - Add `private whisperInviteTimer: ReturnType<typeof setTimeout> | null = null;`.
   - At end of `mount()`, if `this.ctx.session.pendingWhisperInvite`, clear it immediately (`false`) and schedule a `450 ms` timer that checks `this.mounted && !this.ctx.hasActiveOverlay() && shouldOfferWhisperInvite(...)` before calling `this.ctx.modals.openWhisperInvite()`.
   - **Review Focus #5:** Clear `this.whisperInviteTimer` inside `unmount()` so navigating away within 450 ms can never open the modal over another screen.
3. In `app/src/main.ts`:
   - Instantiate `const notifications = createNotificationService();` and `const whispers = createWhisperCoordinator({ manifest, store, notifications });` and pass both into `ctx` (with `session: { seasonBannerDismissed: false, preferPixelArt: false, pendingWhisperInvite: false }`).
   - Register `notifications.onNotificationTap((target) => { ... })` before first navigation: if router hasn't mounted yet, store `pendingColdTapTarget`; once mounted, apply `resolveWhisperTapRoute(target, router.getRoute(), manifest, store.getState())`.
   - Clear stale delivered/pending whispers on launch (`void whispers.clearOnForeground()`).
   - Use `pendingColdTapTarget` if present for initial `HomeScreen` focus (`focusPieceId` / `focusSlotX`), otherwise `getActivePieceId(manifest, initialSave)`.
   - In `store.subscribe`: if `whispersEnabled` flips from `true` to `false`, immediately call `void notifications.cancelAll()`.
   - In `initPlatformLifecycle`:
     - `onBackground`: `void whispers.syncForBackground();` alongside audio pause and `store.flush()`.
     - `onForeground`: `void whispers.clearOnForeground();` alongside audio resume and locale check.

- [ ] **Step 6: Run lifecycle & full Vitest suite**

Run from `app/`: `npx vitest run`
Expected: PASS (all existing + new suites green).

---

### Task 5: Documentation, Capacitor Sync & Full Verification Gate

**Files:**
- Modify: `docs/privacy.html` (EN, TR, DE Section 1)
- Modify: `docs/walkthrough_master.md`
- Sync: `app/android/` via `npm run cap:sync`

- [ ] **Step 1: Update `docs/privacy.html` and `docs/walkthrough_master.md`**

- In `docs/privacy.html` (EN, TR, DE Section 1): add one concise sentence confirming optional local reminder notifications ("Rooftop Whispers / Çatıdan Fısıltılar / Dach-Flüstern") are scheduled strictly on-device with zero servers, push tokens, or tracking.
- In `docs/walkthrough_master.md`: note `@capacitor/local-notifications`, `engine/whispers.ts`, `platform/notifications.ts`, and Rooftop Whispers under Phase 2.

- [ ] **Step 2: Run full mandatory verification suite + Capacitor Android sync**

Run from repo root & `app/`:
```powershell
Set-Location C:\MUFUKS\Code\LineDryNonogram\app
npm run version:check
npm run typecheck
npm test
npm run build
npm run cap:sync
```
Expected:
- `version:check`: OK
- `typecheck`: 0 errors
- `npm test`: All suites & tests PASS (0 failures)
- `npm run build`: Clean Vite build + 39 portfolio JSONs + `dist/sw.js`
- `npm run cap:sync`: Clean Capacitor build (`--mode capacitor`, no `sw.js`) + `@capacitor/local-notifications` synced into `app/android/`.

- [ ] **Step 3: Independent Milestone Review (pre-commit gate)**

Dispatch a fresh `research` reviewer subagent to audit the complete git diff against `docs/superpowers/specs/2026-12-31-rooftop-whispers-design.md`, `AGENTS.md`, and all 5 Review Focus items. Resolve any findings, re-verify, and confirm readiness for a single molecular Conventional Commit (`feat: add guilt-free local Rooftop Whispers notifications`) without pushing.
