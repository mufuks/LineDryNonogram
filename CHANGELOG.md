# Changelog

All notable changes to **Line Dry: Nonogram** (`com.cervocraft.linedry` · by **CervoCraft**) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses single-source semantic versioning synced from [`app/package.json`](app/package.json) (`versionCode = major × 10000 + minor × 100 + patch`).

---

## [Unreleased]

### Added
- **CervoCraft Architecture Standard Alignment (`AGENTS.md`, `docs/cervocraft-standard.md`, Android 16 & Hardened CI/CD):** Upgraded Capacitor `7 → 8` (`@capacitor/* ^8.0.0`, `@capacitor-community/admob ^8.0.0`), AGP `8.13.0`, Gradle `8.14.3`, Android 16 (`minSdk 24` / `compileSdk 36` / `targetSdk 36`), Capacitor 8 `SystemBars` CSS safe-area edge-to-edge handling, `android.injected.testOnly=false`, `v1+v2+v3` APK signing, runtime `< 600dp` phone portrait lock / free tablet orientation in `MainActivity.java`, single-source `app/scripts/sync-version.mjs` (`version:sync` / `version:check`), least-privilege Android CI job separation (`contents: read` / `contents: write`), `timeout-minutes`, 4/4 secret validation, `trap` keystore cleanup, `apksigner`/`jarsigner`/`testOnly` verification, and `release-android.yml` `.apk` + `.aab` publishing.
- **CervoCraft Studio Identity & Portable Brand Kit (`com.cervocraft.linedry`):** Migrated package identifier to `com.cervocraft.linedry`, created canonical `docs/brand/` studio masters and zero-dependency `app/src/brand/cervoCraft.ts`, and added cold-launch studio bumper, `by CervoCraft` topbar signature, Settings terracotta seal colophon, and branded `docs/privacy.html`.
- **Sticky-Clue Solve Zoom (`1× / 1.6×`):** Added 2-finger pinch/pan zoom with 55ms pinch safety buffer and sticky row/column clue tracks for comfortable solving on large `15×15` boards.
- **Google Play Store Launch Kit (`docs/store/`):** Unified Studio Ghibli `1024×500` Feature Graphic, `512×512` hi-res icon, trilingual (`TR / EN / DE`) store listing copy, Data Safety & IARC guide, operator checklist, and 15 spoiler-free `1080×1920` Play Store phone screenshots showcasing both Ghibli illustrations and completed Classic Wool Pixel Weave.
- **Google AdMob UMP GDPR Consent & Privacy Policy:** Integrated `@capacitor-community/admob` consent flow (`requestConsentInfo` → `showConsentForm` → `Settings → Ad Privacy Options`), deferred ad preloading until after the launch intro, standalone trilingual [`docs/privacy.html`](docs/privacy.html), [`docs/app-ads.txt`](docs/app-ads.txt) template, and in-app Privacy Policy link.
- **Pure-Visual 4.35s Launch Intro Cinema:** One-shot Studio Ghibli opening sequence zooming smoothly from woven kilim fibers onto the live rooftop clothesline while the morning robin flies onto Pole `#0` with a `0px`-jump dissolve (tap-to-skip, `reducedMotion`-safe, WebView `rAF` failsafes).
- **Live Rooftop Micro-Animations, Flawless Badges & Rooftop Journal:** Distant gliding swallows, copper weathervane yaw/tremble, breathing Edison lamp halo, swaying wind chime, hopping morning robin, Season 1 Homecoming Robin on Pole `#10`, zero-mistake `✦ Flawless` (`Kusursuz` / `Makellos`) badges, and the clickable **Rooftop Journal** modal.
- **11/11 Unique Rooftop Poles & Debug-Only Solve All:** Added Pole `#9` copper wind chime and Pole `#10` sunset birdhouse end-post, plus `FLAG_DEBUGGABLE`-gated Debug Tools (stripped from signed release builds).
- **Grid-Scaled Mistake Hearts:** Balanced per-tile mistake allowances by puzzle grid size (`3` hearts on `10×10`, `4` on `10×15`/`15×10`, `5` on `15×15`).
- **28/28 Hand-Painted Ghibli Illustrations & Grand Finale (`#28`):** Added `90×60` Stag Wall Tapestry Grand Finale (`24 × 15×15` tiles) in its own dedicated bay, hand-painted watercolor `completedArt` across all 28 Season 1 pieces with Pixel Weave ↔ Illustration toggle, symmetric `• ■ •` clothesline ordering, and late rectangular `10×15` / `15×10` memories.
- **Turnkey iOS / App Store Readiness (Zero-Cost Until ADP):** Installed `@capacitor/ios@^7`, added iOS WKWebView config (`contentInset: 'never'`, `scrollEnabled: false`, `allowsLinkPreview: false`, `-webkit-touch-callout: none`), Apple's `PrivacyInfo.xcprivacy` template (`UserDefaults` `CA92.1`, `NSPrivacyTracking = false`), idempotent `app/scripts/configure-ios.mjs` patcher (portrait-only iPhone, single-source SemVer, `en/tr/de` locales, `ITSAppUsesNonExemptEncryption = false`, AdMob `GADApplicationIdentifier` + 45 `SKAdNetworkItems`, App-target-only Release signing), and manual-dispatch `.github/workflows/ios-build.yml` (`macos-15` free Simulator build + signed TestFlight `.ipa` path).
- **Repository Documentation Suite:** Added root `README.md`, `CHANGELOG.md`, and `SECURITY.md`.

### Changed
- Completed Waves 0–3 Clean Code & SOLID architecture audit (`34/34` findings resolved; modularized CSS, audio backends, carousel physics, overlay controllers, and Open-Closed Season config).
- Improved physical perspective on `mem-10` Wooden Clothespin and `caput-kilim-09` artwork.

---

## [0.4.0] — 2026-12-29

### Added
- **9 Hidden `15×15` Balcony Secrets (`secret-01`..`secret-09`):** Discoverable parapet wall silhouettes unlocked via optional rewarded ads, verified by the exact `line_logic` solver, with bespoke hand-painted Ghibli parapet sprites.
- **Expanded Rooftop Poles:** Added 5 additional hand-painted Ghibli clothesline poles (`pole-wood-post`, `pole-iron-pipe`, `pole-timber-prop`, `pole-weathervane`, `pole-lamp-post`).
- **Calm & Lively Rooftop Music Selector:** Added dual-mood acoustic soundtrack selector (`Terrace_at_Noon.mp3` and `Paper_Planes_at_Dawn.mp3`) alongside procedural fallback.

---

## [0.3.1] — 2026-12-29

### Fixed & Polished
- Added repeat-mistake guard so tapping an already-errored cell never drains extra hearts.
- Refined hint targeting, optional `autoCross` behavior, and visual row/column guide strip.
- Resolved pre-release QA audit findings (`QA-01`..`QA-19`), grounded rooftop poles, added hold-to-glide arrowhead navigation, floating solve toolbar, and 1 free hint + rewarded ad modal.

---

## [0.3.0] — 2026-12-29

### Added
- Per-tile lives system with optional AdMob rewarded extra-life recovery.
- Immediate per-clue segment dimming upon valid run completion (without waiting for manual `×` marks).
- Hybrid thematic rooftop music engine (`AudioFileMusicBackend` + generative Web Audio fallback) and simplified Settings sheet.

---

## [0.2.3] — 2026-12-28

### Changed
- Restyled menus, sheets, and controls in the warm Studio Ghibli watercolor atelier aesthetic with offline `Fraunces` & `Nunito` typography.

---

## [0.2.2] — 2026-12-28

### Added
- Full **German (`de`)** localization across the Season 1 portfolio, UI strings, and Android `locales_config.xml`.

---

## [0.2.1] — 2026-12-28

### Added
- `Auto | TR | EN` device locale detection with custom Android `LineDryNative.getLocale()` Capacitor bridge.

---

## [0.2.0] — 2026-12-28

### Added
- Expanded Season 1 portfolio to **28 handcrafted pieces** with giant empty-line quality gate, wind-rippled clothesline canvas, and refined soft-check feedback.

---

## [0.1.1] — 2026-12-28

### Fixed
- Preserved Capacitor bridge classes under Android R8 minification and resolved Android splash-screen handoff hang.

---

## [0.1.0] — 2026-12-28

### Added
- Initial **Line Dry: Nonogram** Phase 1 exact `line_logic` portfolio compiler, offline portfolio viewer, Phase 2 Vite + TypeScript + Canvas mobile game runtime, Capacitor 7 Android project, Studio Ghibli app icons, and GitHub Actions APK/AAB CI workflows.
