---
description: Line Dry: Nonogram proje mimarisi, Phase 1 Python derleyici, Phase 2 Vite/TS/Canvas + Capacitor 8 Android 16 & Turnkey iOS kuralları, CervoCraft marka/CI standardı
---

# Line Dry: Nonogram — Agent Operating Guide (`CervoCraft`)

This guide defines the architecture boundaries, verification gates, mobile packaging contracts, and studio standards for **Line Dry: Nonogram** (`com.cervocraft.linedry` · **CervoCraft**).

Before major architectural or pipeline work, also read:
- [docs/walkthrough_master.md](docs/walkthrough_master.md) — Complete Phase 1 + Phase 2 architecture walkthrough.
- [docs/cervocraft-standard.md](docs/cervocraft-standard.md) — Shared **CervoCraft** multi-app architecture, branding, SemVer, Android 16, iOS, and CI/CD standard.
- [docs/brand/README.md](docs/brand/README.md) — Canonical CervoCraft studio visual identity and asset inventory.

---

## 1. Product Identity, Privacy & Monetization Posture
- **Studio & Package Identity:** `CervoCraft` · `com.cervocraft.linedry` · `cervocraft@gmail.com`.
- **Product Soul:** Warm, zero-pressure, offline-first mobile nonogram game with Studio Ghibli gouache rooftop aesthetics and mathematically verified pure-logic puzzles (zero guessing).
- **Offline-First & Respectful Ads:**
  - Zero user accounts, zero cloud tracking servers, zero forced interstitial or banner ads.
  - Optional rewarded video ads only (`@capacitor-community/admob@^8`), strictly non-personalized (`npa: true`), `MaxAdContentRating.General`, with Google **UMP** GDPR consent (`requestConsentInfo` → `showConsentForm` → `Settings → Ad Privacy Options`).
  - Never hardcode production AdMob IDs or signing secrets; fall back to Google's official public test IDs locally and inject production values strictly via GitHub Actions Secrets (`env:`).
  - Debug tools must remain strictly gated behind `import.meta.env.DEV || LineDryNative.isDebugBuild()` (`ApplicationInfo.FLAG_DEBUGGABLE`) and completely inaccessible in signed release builds.

---

## 2. Two-Phase Architecture & Strict Layer Boundaries

1. **Phase 1 (`tools/`, `portfolio/`, `viewer/`) — Zero-Dependency Python 3.10+ Compiler:**
   - Pure Python standard library only (zero external `pip` packages).
   - Every puzzle tile in Season 1 (`28` pieces / `299` tiles) and Balcony Secrets (`9` × `15×15`) MUST pass all 6 exact bitmask `line_logic` gates in `tools/solver.py` before export.
   - `portfolio/` JSONs are the single source of truth consumed by both `viewer/index.html` and `app/`.

2. **Phase 2 (`app/`) — Vite 6 + TypeScript 5 + HTML5 Canvas + Web Audio + Capacitor 8:**
   - **Zero UI framework overhead:** Pure TypeScript + HTML5 Canvas + modular CSS (`app/src/ui/styles/`). Do not add React/Vue/Angular unless explicitly requested.
   - **Self-hosted offline fonts:** Fraunces + Nunito via `@fontsource/*` (zero external font network requests).
   - **Layer isolation (Clean Code & SOLID):**
     - `app/src/brand/cervoCraft.ts` — Strictly zero imports (portable drop-in CervoCraft studio module).
     - `app/src/engine/` — Pure nonogram rules, drafts, progression, and Rooftop Journal stats (zero imports from `state/`, `i18n/`, `ui/`, or `@capacitor/*`).
     - `app/src/state/` — Pure sanitization, checksum reconciliation, and `GameStore` (zero `@capacitor/*` imports).
     - `app/src/platform/` — Injectable seams for `@capacitor/preferences`, `@capacitor/haptics`, `@capacitor/app`, `@capacitor/splash-screen`, `@capacitor/status-bar`, and `@capacitor-community/admob`.
     - `app/src/audio/` — `MusicBackend` abstraction (`AudioFileMusicBackend` with `GenerativeMusicBackend` fallback) + procedural Web Audio foley.
   - **Service Worker Rule:** `npm run build` emits `app/dist/sw.js` for web/PWA only; `npm run build:capacitor` (`vite build --mode capacitor`) omits `sw.js`, and `src/main.ts` skips SW registration whenever `Capacitor.isNativePlatform()` is `true`.

---

## 3. Localization (`en` / `tr` / `de` + `Auto`)
- UI strings in `app/src/i18n/strings.ts` are `satisfies`-typechecked across all 3 languages (`en`, `tr`, `de`). Every new UI key must be added to all 3 locales simultaneously.
- Android per-app locale support uses `android:localeConfig="@xml/locales_config"` and `LineDryNative.getLocale()` in `MainActivity.java` (registered in `load()` **before** `super.load()`).

---

## 4. Single-Source SemVer Versioning
- Edit **only** `"version"` (`X.Y.Z`) in `app/package.json` and run:
  ```bash
  cd app && npm run version:sync
  ```
- Deterministic build number formula (shared with all CervoCraft apps):
  `versionCode = major * 10000 + minor * 100 + patch` (`minor` and `patch` must be `0..99`).
- `app/scripts/sync-version.mjs` keeps `app/package.json` (`versionCode`), `app/package-lock.json`, and root `README.md` version badge synchronized; `app/android/app/build.gradle` and `app/scripts/configure-ios.mjs` derive Android `versionCode` and iOS `CURRENT_PROJECT_VERSION` using the identical formula.

---

## 5. Android 16 & Turnkey iOS Contracts
- **Committed Native Android Shell (`app/android/`):**
  - Capacitor 8 (`@capacitor/* ^8.0.0`, `@capacitor-community/admob ^8.0.0`), AGP `8.13.0`, Gradle `8.14.3`, Java 21.
  - `minSdkVersion = 24` (Android 7.0+), `compileSdkVersion = 36`, `targetSdkVersion = 36` (Android 16).
  - `gradle.properties`: `android.injected.testOnly=false`.
  - `app/build.gradle`: `enableV1Signing = true`, `enableV2Signing = true`, `enableV3Signing = true`, `minifyEnabled true`, `shrinkResources true` with R8 keep rules in `proguard-rules.pro` (`com.cervocraft.linedry.**`, `@PluginMethod`, `@JavascriptInterface`, AdMob).
  - **Dynamic Orientation Standard:** Never hardcode `android:screenOrientation="portrait"` in `AndroidManifest.xml`. Lock portrait at runtime in `MainActivity.onCreate()` **only** when `smallestScreenWidthDp < 600` (phones), allowing free orientation on tablets/large screens. Always preserve `LineDryNative` inside `load()`.
  - **Edge-to-Edge:** `SystemBars` (`insetsHandling: 'css'`, `initialViewportFitValueHint: 'cover'`) in `capacitor.config.ts` paired with `var(--safe-area-inset-*, env(safe-area-inset-*, 0px))` in `tokens.css`.
- **Turnkey iOS (`app/ios-templates/`, `app/scripts/configure-ios.mjs`, `.github/workflows/ios-build.yml`):**
  - Manual-dispatch only (`workflow_dispatch`, zero macOS runner minutes on push).
  - Capacitor 8 defaults to SPM on fresh projects; always scaffold with `npx cap add ios --packagemanager CocoaPods` so `App.xcworkspace` and `Pods-App.*.xcconfig` stay compatible with `configure-ios.mjs` and GoogleMobileAds.
  - Keep `PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, `UserDefaults` `CA92.1`) bundled into Xcode resources.

---

## 6. CI/CD, Security & Git Rules
- Standard 4 Android release secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` (plus optional `ADMOB_APP_ID`, `ADMOB_REWARDED_UNIT_ID`).
- Never interpolate `${{ secrets.* }}` directly inside `run:` commands; always pass via `env:`.
- `.github/workflows/android-apk.yml` enforces: `build-android` (`permissions: contents: read`, `timeout-minutes: 25`), `publish-github-release` (`permissions: contents: write`, `timeout-minutes: 10`), `workflow_call`, `npm ci`, `npm run version:check`, `npm test`, tag↔`app/package.json` verification, single-step keystore `trap` cleanup, `--no-daemon`, `apksigner verify`, `aapt2` `testOnly` rejection, and `jarsigner -verify` for Google Play `.aab`.
- `.github/workflows/release-android.yml` triggers on `v*` tags and manual dispatch (`build_aab: true`, `require_signing: true`).
- **Git Safety:** Use clean molecular Conventional Commits after verification passes. **Never** run `git push`, `git tag`, or merge into main/master unless explicitly instructed in the current user turn.

---

## 7. Mandatory Verification Commands

```powershell
# Phase 1 (from repo root)
python tools/build_portfolio.py --verify
python -m unittest discover -s tools/tests

# Phase 2 (from app/)
npm run version:check
npm run typecheck
npm test
npm run build
```
