# Line Dry: Nonogram — Rooftop Whispers (Local Notifications) Design

**Date:** 2026-12-31  
**Status:** Draft — Pending User Approval  
**Studio / Package:** CervoCraft · `com.cervocraft.linedry`

---

## 1. Intent & Why

Players who genuinely enjoy **Line Dry: Nonogram** often get busy with everyday life and forget the app for days or weeks. Because the game is intentionally zero-pressure (no streaks, no countdowns, no energy timers), it currently offers zero gentle nudges to bring forgetful players back to the sunlit rooftop.

**Rooftop Whispers ("Çatıdan Fısıltı")** adds a quiet, strictly on-device, guilt-free local reminder mechanism that checks in softly only after days of inactivity, reflects the player's actual embroidery/rug progress without ever spoiling hidden memories or secrets, and goes completely silent if ignored.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Gently remind absent players using at most **2 scheduled local whispers** (**+3 days** and **+10 days**) pinned to a calm evening hour (**19:00 local time**), then go completely silent until they return.
- Personalize whisper copy from local `SaveStateV1` progress (unfinished workbench draft, in-progress giant textile with solved/total count, waiting memory, or unawakened balcony secret) while **strictly respecting Line Dry's 3-stage spoiler-free rules**.
- Invite opt-in **once** via a calm, dismissible card right after the player hangs their first piece (`#1`), paired with a permanent toggle in **Settings**.
- Work 100% offline across **Android 16** (`targetSdk 36`) and **Turnkey iOS** (ephemeral CocoaPods build), keeping zero servers, zero accounts, and zero Play Data Safety / GDPR tracking changes.
- Respect all three supported languages (`tr`, `en`, `de` + `Auto`), immediately refreshing scheduled whispers when language, settings, or progress changes.

### Non-Goals
- No user-configurable daily schedule or custom time picker (explicitly out of scope for v1; fixed quiet-evening 19:00 cadence only).
- No remote push notifications (Firebase/FCM, APNs backend, marketing broadcasts).
- No web/PWA Push API or browser `Notification` prompts (native mobile only; web stays cleanly no-op with UI hidden).

### Anti-Goals (Failure Modes to Actively Prevent)
- **Zero Guilt / FOMO Copy:** Never use streak pressure, urgency, loss framing, or nagging counts ("You missed 3 days!", "Come back before...").
- **Never Prompt on Cold Launch:** Never request `POST_NOTIFICATIONS` / iOS notification permission during startup (which already plays the CervoCraft + kilim→robin intro and Google UMP GDPR consent).
- **Never Claim `SCHEDULE_EXACT_ALARM`:** Google Play restricts `SCHEDULE_EXACT_ALARM` on Android 14+ to alarm/calendar core apps; Line Dry must strictly use inexact delivery and guard against Gradle manifest-merger injection.
- **Never Leak Spoilers:** Unsolved standalone memories (`kind: 'memory'`) and unsolved Balcony Secrets (`kind: 'secret'`) must never reveal their real titles in a notification.
- **Never Nag After Silence or Completion:** Never fire a 3rd whisper without a player visit; never schedule any whisper once all Season 1 pieces (28) AND all Balcony Secrets (9) are complete.

---

## 3. Architectural Constraints

- **Strict Layer Boundaries (`AGENTS.md`):**
  - `app/src/engine/` must remain 100% pure (zero imports from `state/`, `i18n/`, `ui/`, or `@capacitor/*`).
  - `app/src/state/` must have zero `@capacitor/*` imports.
  - `app/src/platform/` wraps native Capacitor plugins behind injectable test seams (matching `haptics.ts`, `lifecycle.ts`, `rewardedAds.ts`).
- **Capacitor 8 + Android 16 (`minSdk 24`, `compileSdk 36`, `targetSdk 36`):**
  - Committed Android shell in `app/android/`; ProGuard already keeps `com.capacitorjs.**`, `@PluginMethod`, and `com.cervocraft.linedry.**`.
  - Android requires a monochrome alpha-mask small status-bar icon (`ic_stat_linedry.xml`) and a dedicated NotificationChannel (`rooftop_whispers`).
- **Turnkey Ephemeral iOS (`app/ios/`):**
  - `app/ios/` is generated in CI via `npx cap add ios --packagemanager CocoaPods` and patched by `app/scripts/configure-ios.mjs`. No committed iOS native source edits may be assumed.
- **Debug Isolation:**
  - Any quick-test notification trigger in Settings must be strictly gated behind `isDebugBuildEnabled()` (`import.meta.env.DEV || LineDryNative.isDebugBuild()`).

---

## 4. Approaches Considered & Chosen Approach

| Approach | Summary | Tradeoffs | Verdict |
|---|---|---|---|
| **A. `@capacitor/local-notifications@^8` + Pure Contextual Planner** | Official Capacitor 8 plugin behind `platform/notifications.ts` seam + pure `engine/whispers.ts` scheduler + Android channel/monochrome icon + one-shot opt-in card & Settings toggle. | Adds 1 official Capacitor plugin (`^8.0.0`); works identically on Android 16 and ephemeral iOS with zero custom native Java/Swift bridges; pure scheduling logic 100% unit-testable in Vitest; survives device reboot. | **Chosen** |
| **B. Custom Native Bridge (Android `WorkManager` + iOS `UNUserNotificationCenter`)** | Extend `LineDryNative` in `MainActivity.java` with `WorkManager` and inject Swift bridge into ephemeral `app/ios/` via `configure-ios.mjs`. | Zero npm deps and strong Doze resilience on Android, but fragile script-injected Swift code for ephemeral iOS and high dual-platform maintenance overhead. | Rejected |
| **C. Minimal Generic Whispers (No Context / No Deep-Link)** | Use `@capacitor/local-notifications@^8` with 2 static generic strings and plain launch without reading active draft/rug/secret state. | Slightly less logic, but loses the warm personal craft feel (e.g., referencing the player's half-rinsed giant rug or unfinished square). | Rejected |

---

## 5. Product & UX Specification

### 5.1 Cadence, Quiet Hours & Anti-Nag Rules
- **Trigger Point:** Whenever the app enters the background (`onBackground` in `main.ts`), if `settings.whispersEnabled === true` and OS notification permission is granted:
  1. Cancel any previously scheduled Line Dry whispers.
  2. Compute the whisper plan from `(manifest, save, now)`.
  3. Schedule up to **2** local notifications:
     - **Whisper #1 (`id: 1001`):** Local calendar date of `now` + **3 days**, at **19:00:00** local time.
     - **Whisper #2 (`id: 1002`, closing):** Local calendar date of `now` + **10 days**, at **19:00:00** local time.
- **Foreground Reset:** Whenever the app starts (`bootstrap`) or returns to foreground (`onForeground`), cancel any pending Line Dry whispers and clear delivered Line Dry notifications so the player never sees stale nudges after returning.
- **Quiet Evening Anchor:** Pinning to `19:00` local time guarantees that playing late at night (e.g., 01:30) never schedules a middle-of-the-night notification; the whisper lands in a calm early evening window.
- **Anti-Nag Hard Stop:** Only IDs `1001` and `1002` are ever scheduled per session. If the player ignores both, **no 3rd notification exists** until they voluntarily open the app again.
- **Natural Completion Silence:** When `computeSeasonSummary(manifest, save).isSeasonComplete` is `true` **AND** `computeSecretSummary(manifest, save).solvedSecrets >= totalSecrets`, the planner returns `[]` (cancels any pending whispers, schedules nothing).
- **Language / Settings Sync:**
  - Toggling `whispersEnabled` OFF immediately cancels all pending whispers.
  - Changing language (`Auto | TR | EN | DE`) or OS locale change on foreground updates the active language; next background (or immediate reschedule if enabling) emits copy in the resolved language.

### 5.2 Contextual Whisper Priority & Spoiler Rules (`engine/whispers.ts`)

The pure planner inspects `manifest` and `save` and selects the single best **Whisper #1 (`+3d`)** descriptor plus the calm **Whisper #2 (`+10d`)** closing descriptor:

| Priority | Condition | Descriptor `kind` | Payload / Metadata | Spoiler Check |
|---|---|---|---|---|
| 1 | Active season piece (`getActivePieceId`) is a `giant_textile`, `!completed`, and has `>= 1` unsolved draft in `record.drafts` | `giant_draft` | `pieceId`, `solvedCount`, `totalTiles` | Safe — giant title is already revealed while active (`pieceDisplay.ts`) |
| 2 | Active season piece is a `giant_textile`, `!completed`, and `solvedTiles.length > 0` | `giant_progress` | `pieceId`, `solvedCount`, `totalTiles` | Safe — giant title & counts are visible while active |
| 3 | Any unlocked, incomplete non-giant (`memory` or unlocked `secret`) has `>= 1` unsolved draft in `record.drafts` | `workbench_draft` | `pieceId` (or `focusSlotX` if secret) | **Spoiler-free** — omits piece/secret title |
| 4 | Any Balcony Secret is unlocked (`unlockedSecrets`) and `!completed`, **OR** Season 1 is complete and `>= 1` Balcony Secret remains unsolved | `balcony_secret` | `pieceId` + `focusSlotX` of first unsolved secret (preferring unlocked) | **Spoiler-free** — never reveals secret title |
| 5 | Otherwise (e.g., active unstarted memory or unstarted giant bundle while Season 1 is incomplete) | `rooftop_bundle` | `pieceId: activePieceId` | **Spoiler-free** — never reveals memory title |

- **Whisper #2 (`+10d`, `closing_breeze`):** Always uses a soft, non-repetitive closing message referencing the rooftop sun/breeze and carries the same focus target (`pieceId` / `focusSlotX`) as Whisper #1.

#### Trilingual Copy Tone (All 3 Locales — `tr`, `en`, `de`)

- **`giant_draft`:**
  - TR: *"Çalışma masasında yarım bir kare"* — *"{title} dokumasında yarım kalan bir kare seni bekliyor."*
  - EN: *"A half-woven square awaits"* — *"A square on {title} is still waiting on the workbench."*
  - DE: *"Ein halbes Feld wartet"* — *"Auf dem Arbeitstisch wartet noch ein Feld von {title}."*
- **`giant_progress`:**
  - TR: *"{title} rüzgârda sallanıyor"* — *"{solved}/{total} kare durulandı — canın istediğinde devam edebilirsin."*
  - EN: *"{title} sways in the breeze"* — *"{solved}/{total} squares rinsed — pick up whenever you like."*
  - DE: *"{title} wiegt sich im Wind"* — *"{solved}/{total} Felder gespült — mach weiter, wann immer du magst."*
- **`workbench_draft`:**
  - TR: *"Masada yarım bir kare bekliyor"* — *"Bıraktığın yerden birkaç dingin dakikada devam edebilirsin."*
  - EN: *"A square rests on the table"* — *"Pick up right where you left off whenever you have a quiet moment."*
  - DE: *"Ein Feld ruht auf dem Tisch"* — *"Mach genau dort weiter, wo du aufgehört hast, wann immer du Zeit hast."*
- **`balcony_secret`:**
  - TR: *"Taş duvarda sessiz bir sır"* — *"Balkon duvarında hâlâ renklenmeyi bekleyen bir sır var."*
  - EN: *"A quiet secret on the parapet"* — *"A balcony keepsake on the stone wall is still waiting for its colors."*
  - DE: *"Ein stilles Balkongeheimnis"* — *"Auf der Steinbrüstung wartet noch ein Geheimnis auf seine Farben."*
- **`rooftop_bundle`:**
  - TR: *"Çatı ipinde bekleyen bir bohça"* — *"Rüzgâr hafifçe esiyor — istersen bir kare durulayalım."*
  - EN: *"A bundle waits on the line"* — *"A gentle breeze crosses the rooftop — feel like rinsing a square?"*
  - DE: *"Ein Bündel wartet auf der Leine"* — *"Eine sanfte Brise weht übers Dach — Lust auf ein ruhiges Feld?"*
- **`closing_breeze` (+10d):**
  - TR: *"Çatı güneşi hâlâ burada"* — *"Ne zaman kısa bir mola istersen mandallar ve yünler yerinde bekliyor."*
  - EN: *"The rooftop sun is still here"* — *"Whenever you feel like a quiet pause, the clothespins and wool are right where you left them."*
  - DE: *"Die Dachsonne wartet noch"* — *"Wann immer dir nach einer ruhigen Pause ist, warten Wäscheklammern und Wolle auf dich."*

### 5.3 One-Shot Opt-In Invite Card (After Hanging First Piece)

- **Exact Trigger Moment:**
  - In `solveScreen.ts` (`openPieceHang`'s `onHang` callback), when the player hangs a completed Season 1 piece (e.g. `#1 Wooden Clothespin` for new players, or the next completed piece for existing players upgrading from `v0.4.0`):
    - If `ctx.notifications.isSupported()` **AND** `!settings.whisperPromptShown` **AND** `!settings.whispersEnabled` **AND** the game is not 100% completed (season + secrets), set `ctx.session.pendingWhisperInvite = true` before navigating to `HomeScreen`.
  - When `HomeScreen` mounts and sees `ctx.session.pendingWhisperInvite === true`:
    - Consume the flag (`ctx.session.pendingWhisperInvite = false`).
    - Wait ~450 ms (timer cleaned up on `HomeScreen.unmount()`) so the rooftop transition settles cleanly, then if `!ctx.hasActiveOverlay()`, open `ctx.modals.openWhisperInvite()`.
- **Visual Sketch (Matches Existing `.ceremony-card` Style):**
  ```text
  +-----------------------------------------+
  |          ~ ghibli crest svg ~           |
  |             [ clothespin ]              |
  |          ÇATIDAN HAFİF FISILTI          |
  |      Arada Usulca Haber Vereyim mi?     |
  |                                         |
  |   Günler araya girerse birkaç günde     |
  |   bir tek bir nazik fısıltı bırakırım.  |
  |   Baskı yok, istediğin zaman kapat.     |
  |                                         |
  |   [    Olur, arada fısılda (sage)    ]  |
  |   [         Şimdi değil              ]  |
  +-----------------------------------------+
  ```
- **Button Behavior:**
  - **"Olur, arada fısılda" (Accept):**
    1. Immediately persist `whisperPromptShown: true` (so even if the OS dialog is dismissed or app backgrounds, it never re-prompts).
    2. Call `await ctx.notifications.requestPermission()`.
    3. If `'granted'` → persist `whispersEnabled: true`, ensure Android channel exists, close card.
    4. If `'denied'` → keep `whispersEnabled: false`, show brief gentle inline status or close cleanly (player can re-enable later in OS Settings + App Settings).
  - **"Şimdi değil" / Backdrop / Back / Escape (Dismiss):**
    - Persist `whisperPromptShown: true`, keep `whispersEnabled: false`, close card. Never shown again.

### 5.4 Settings Screen Integration

- Shown **only** when `ctx.notifications.isSupported()` is `true` (native Android/iOS; hidden on web/PWA so web users never see a dead switch).
- Placed directly below **Auto-Cross Finished Lines** (`#toggle-autocross`) in `openSettingsSheet`:
  ```text
  +-----------------------------------------+
  | Çatıdan Fısıltılar               [ ON ] |
  | Günler geçerse arada tek bir nazik      |
  | hatırlatma.                             |
  | (If OS denied: Bildirim izni telefon    |
  |  ayarlarından kapalı.)                  |
  +-----------------------------------------+
  ```
- **Toggle Behavior:**
  - When Settings opens, asynchronously check `ctx.notifications.checkPermission()`. If `settings.whispersEnabled` was `true` previously but the user later revoked permission in Android/iOS OS Settings (`'denied'`), display the switch as OFF and show the inline OS-denied hint so Settings never misrepresents live OS state.
  - Turning **OFF**: persists `whispersEnabled: false`, calls `notifications.cancelAll()` immediately.
  - Turning **ON**: calls `notifications.requestPermission()`:
    - If `'granted'`: persists `whispersEnabled: true, whisperPromptShown: true`, creates channel if needed.
    - If `'denied'`: keeps `whispersEnabled: false`, reveals inline OS-denied hint text under the row (never crashes, never loops OS prompts).
- **Debug Build Tooling (`isDebugBuildEnabled()` only):**
  - Adds a button inside `.debug-tools-box`: **`Debug · Test Whisper (5s)`** — requests permission if needed and schedules the real contextual Whisper #1 (with ID `1099`) for `now + 5s` so device testing of icon, channel, localization, and tap deep-link takes 5 seconds instead of 3 days.
  - `Debug · Reset All (+ Secrets)` resets `whisperPromptShown: false` alongside progress (while keeping normal user `Reset Season Progress` preserving `settings` intact) so developers can re-verify the one-shot opt-in flow easily.

### 5.5 Notification Tap Behavior (Deep-Link)

- Each scheduled whisper includes `extra: { targetKind: 'piece' | 'secret' | 'rooftop', pieceId?: string, focusSlotX?: number }`.
- `platform/notifications.ts` listens to `localNotificationActionPerformed`:
  - **Warm tap (app already running):** If the player is already on `SolveScreen` or `PieceScreen` for that exact `pieceId`, leave them undisturbed so in-progress play is never interrupted. Otherwise navigate to `{ screen: 'home', focusPieceId }` (or `{ screen: 'home', focusSlotX }` for a balcony secret).
  - **Cold tap (app launched via notification):** Store pending tap target if received before router is ready; once `HomeScreen` mounts (after launch intro dissolves), focus that exact `pieceId` or `focusSlotX` instead of default `activePieceId`.

---

## 6. Architecture, Files & Persistence Contracts

### 6.1 Persistence Schema (`app/src/types/save.ts`, `app/src/state/persistence.ts`)
- Remains **`schemaVersion: 1`** (fully backward-compatible additive fields on `UserSettings`):
  ```ts
  export interface UserSettings {
    language: LanguagePreference;
    musicEnabled: boolean;
    musicMood: MusicMood;
    soundEnabled: boolean;
    breezeEnabled: boolean;
    hapticsEnabled: boolean;
    autoCross: boolean;
    whispersEnabled: boolean;      // default: false
    whisperPromptShown: boolean;   // default: false
  }
  ```
- Existing `v0.4.0` saves sanitize missing booleans cleanly to `false` via `sanitizeSettings()`.

### 6.2 Pure Planner Module (`app/src/engine/whispers.ts`)
- **Zero imports** from `state/`, `i18n/`, `ui/`, or `@capacitor/*`.
- Exports:
  - `WHISPER_ID_FIRST = 1001`, `WHISPER_ID_CLOSING = 1002`, `WHISPER_ID_DEBUG = 1099`
  - `WHISPER_FIRST_DELAY_DAYS = 3`, `WHISPER_CLOSING_DELAY_DAYS = 10`, `WHISPER_QUIET_HOUR = 19`
  - `WhisperKind = 'giant_draft' | 'giant_progress' | 'workbench_draft' | 'balcony_secret' | 'rooftop_bundle' | 'closing_breeze'`
  - `PlannedWhisper`: `{ id: number; at: Date; kind: WhisperKind; targetKind: 'piece' | 'secret' | 'rooftop'; pieceId?: string; focusSlotX?: number; solvedCount?: number; totalTiles?: number }`
  - `computeQuietEveningDate(now: Date, daysAhead: number, quietHour?: number): Date`
  - `planRooftopWhispers(manifest: ManifestData, save: SaveStateV1, now?: Date): PlannedWhisper[]`

### 6.3 Platform Seam (`app/src/platform/notifications.ts`)
- Follows `haptics.ts` / `rewardedAds.ts` injectable `env` pattern (`isNative`, `platform`, `plugin`).
- Exports `NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported'`.
- Exports `ScheduledWhisperInput`, `WhisperTapTarget`, and `NotificationService`:
  - `isSupported(): boolean`
  - `checkPermission(): Promise<NotificationPermissionState>`
  - `requestPermission(): Promise<NotificationPermissionState>`
  - `ensureChannel(): Promise<void>` (Android `rooftop_whispers` channel, `importance: 3` — visible in drawer/lockscreen with no intrusive heads-up banner; localized channel name/description)
  - `syncWhispers(items: readonly ScheduledWhisperInput[]): Promise<void>` (cancels Line Dry IDs first, then schedules provided items using inexact `schedule: { at }` without `allowWhileIdle`)
  - `cancelAll(): Promise<void>` (cancels pending + clears delivered Line Dry notifications)
  - `onNotificationTap(listener: (target: WhisperTapTarget) => void): Promise<() => void>`

### 6.4 Native Android 16 & Turnkey iOS Configuration
- **`app/package.json`:** Add `"@capacitor/local-notifications": "^8.0.0"`.
- **`app/capacitor.config.ts`:** Add `LocalNotifications` plugin block:
  ```ts
  LocalNotifications: {
    smallIcon: 'ic_stat_linedry',
    iconColor: '#C86B45',
  },
  ```
- **`app/android/app/src/main/AndroidManifest.xml`:**
  - Add `xmlns:tools="http://schemas.android.com/tools"` on `<manifest>`.
  - Add `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`.
  - Explicitly add `<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />` so neither the app nor merged plugin manifests can ever ship `SCHEDULE_EXACT_ALARM` to Google Play.
- **`app/android/app/src/main/res/drawable/ic_stat_linedry.xml`:**
  - Clean 24×24dp monochrome white vector silhouette of a wooden clothespin hanging on a line (Android tints it with `#C86B45`).
- **iOS (`app/scripts/configure-ios.mjs` & `ios-templates/PrivacyInfo.xcprivacy`):**
  - `@capacitor/local-notifications` uses Apple's standard `UNUserNotificationCenter` (requires no `Info.plist` usage string and adds no Privacy Manifest Required Reason API beyond existing `UserDefaults CA92.1`). `npx cap add ios --packagemanager CocoaPods` links it automatically in CI.
- **Documentation Updates:**
  - `docs/privacy.html`: Add one concise sentence in Section 1 (trilingual EN/TR/DE) noting that optional Rooftop Whisper reminders are scheduled strictly locally on-device with zero servers or tracking.
  - `docs/walkthrough_master.md`: Document Rooftop Whispers under Phase 2.

---

## 7. Verification & Test Plan

1. **Pure Planner Unit Tests (`app/src/tests/whispers.test.ts`):**
   - Quiet evening anchor across edge times (00:15, 08:00, 18:59, 19:01, 23:45, month/year rollover, DST boundaries).
   - All 5 contextual priority branches (`giant_draft`, `giant_progress`, `workbench_draft`, `balcony_secret`, `rooftop_bundle`) + `closing_breeze`.
   - Strict spoiler assertions: unsolved memory titles and unsolved secret titles never appear in rendered trilingual notification strings (`tr`, `en`, `de`).
   - Completion silence: Season 1 complete with unsolved secrets → schedules `balcony_secret`; Season 1 + all 9 secrets complete → returns `[]`.
   - Anti-nag invariant: always returns `0` or `2` whispers (`id: 1001`, `id: 1002`), never more.
2. **Platform Seam Tests (`app/src/tests/platformServices.test.ts`):**
   - Web/non-native returns `isSupported() === false` and safe no-ops.
   - Native mock verifies `ensureChannel` (`rooftop_whispers`, `importance: 3`), `cancel` before `schedule`, inexact schedule (never passes `allowWhileIdle: true`), permission grant/deny paths, and `localNotificationActionPerformed` tap dispatch + cleanup.
3. **Persistence & Store Tests (`app/src/tests/persistence.test.ts`):**
   - Legacy `v0.4.0` save migrates cleanly with `whispersEnabled: false, whisperPromptShown: false`.
   - `resetAllProgress()` preserves `whispersEnabled` and `whisperPromptShown`; debug reset with `resetWhisperPrompt: true` clears `whisperPromptShown`.
4. **Android Release Contract Tests (`app/src/tests/androidReleaseConfig.test.ts`):**
   - Assert `POST_NOTIFICATIONS` declared in `AndroidManifest.xml`.
   - Assert `SCHEDULE_EXACT_ALARM` has `tools:node="remove"` (never granted).
   - Assert `ic_stat_linedry.xml` exists and `capacitor.config.ts` binds `smallIcon: 'ic_stat_linedry'`.
5. **Mandatory Gates:**
   - `npm run version:check`, `npm run typecheck`, `npm test`, `npm run build`, `npm run cap:sync`.

---

## 8. Left to the Builder

- Exact SVG path geometry of `ic_stat_linedry.xml` (must be a clean 24×24dp monochrome clothespin/line silhouette, solid white paths on transparent canvas).
- Exact CSS spacing/icon presentation inside the one-shot `.ceremony-card` invite modal and OS-denied inline hint in `overlays.css` (consistent with existing warm parchment & terracotta tokens).
- Internal helper decomposition for rendering localized whisper copy from `PlannedWhisper` + `ManifestData` (keeping `engine/whispers.ts` strictly `i18n`-free, with text formatting living in `ui/` or `i18n/`).
