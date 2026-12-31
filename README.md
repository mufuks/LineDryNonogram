<div align="center">

<img src="docs/store/feature-graphic-1024x500.png" alt="Line Dry: Nonogram — Rooftop Clothesline Key Art" width="100%" />

# Line Dry: Nonogram

**A warm, zero-pressure, offline-first mobile nonogram game where monochrome logic squares rinse into Classic Wool Anatolian rugs, keepsakes, and hand-painted illustrations on a sunlit rooftop clothesline.**

![Version](https://img.shields.io/badge/version-0.4.0-a83c2c?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Android%20(API%2036)%20%7C%20iOS%20Ready%20%7C%20Web%20PWA-587166?style=flat-square)
![Languages](https://img.shields.io/badge/languages-EN%20%7C%20TR%20%7C%20DE-b27a2a?style=flat-square)
![Puzzles](https://img.shields.io/badge/Season%201-28%20Pieces%20%C2%B7%20299%20Tiles%20%C2%B7%2010%20Secrets-4a3425?style=flat-square)
![Logic](https://img.shields.io/badge/logic-100%25%20Line--Logic%20Verified-587166?style=flat-square)

[Features](#highlights) • [Screenshots](#visual-showcase) • [Architecture](#architecture--repository-layout) • [Quick Start](#quick-start) • [Mobile Builds](#mobile-builds-android--turnkey-ios) • [Docs](#documentation--launch-kit)

</div>

---

## Visual Showcase

<p align="center">
  <img src="docs/store/screenshots/en/01_rooftop_cat_rug.png" alt="Sunlit Rooftop Clothesline (Illustration Mode)" width="19%" />
  <img src="docs/store/screenshots/en/02_solve_15x15.png" alt="Thumb-Friendly 15x15 Nonogram Workbench" width="19%" />
  <img src="docs/store/screenshots/en/03_piece_pixel_weave.png" alt="Completed Classic Wool Pixel Weave Inspect" width="19%" />
  <img src="docs/store/screenshots/en/04_rooftop_pixel_secrets.png" alt="Pixel Weave Rooftop & Awakened Balcony Secrets" width="19%" />
  <img src="docs/store/screenshots/en/05_rooftop_journal.png" alt="Rooftop Journal & Flawless Badges" width="19%" />
</p>

---

## Highlights

- **100% Pure Logic — Zero Guessing:** Every single puzzle in Season 1 (**28 pieces / 299 tiles** + **10 Balcony Secrets: nine `15×15` keepsakes & a `30×30` 90s Color TV finale**) is mathematically verified by an exact bitmask `line_logic` solver with zero bifurcation or ambiguity.
- **Giant Living Textiles & Figured Keepsakes:** Solve 18 standalone memories (`10×10`, `10×15`, `15×10`) and 10 monumental multi-tile rugs, runners, kilims, lace covers, and quilts (`40×50` to `90×60`) arranged in a symmetric `• ■ •` rooftop cadence — each solved tile dissolves via a rinse wave into a curated 20-code **Classic Wool** yarn palette.
- **Pixel Weave ↔ Hand-Painted Illustration:** Toggle completed pieces anytime on both the Rooftop Clothesline and Piece Inspect screen between stitched Classic Wool pixel art and matching Studio Ghibli watercolor illustrations (`28/28`).
- **10 Hidden Balcony Secrets:** Discover silhouette keepsakes resting along the sunlit stone parapet wall — crowned by a 4-part `30×30` 1990s Color CRT TV beneath the Stag Wall Tapestry that transitions from black-and-white to full color as each square is solved.
- **Living Studio Ghibli Rooftop:** 11 unique rooftop clothesline poles with subtle micro-animations (gliding swallows, copper weathervane yaw, Edison lamp breathing glow, swaying wind chime, hopping morning robin, and Season 1 Homecoming Robin) plus a pure-visual 4.35s one-shot launch intro cinema.
- **Built for One-Handed Mobile Play:** Live drag stroke-length counter, instant per-clue dimming, optional auto-cross, repeat-mistake guard, 1 free lantern hint per tile, and board-scaled hearts (`3` on `10×10`, `4` on `10×15`/`15×10`, `5` on `15×15`).
- **Flawless (`✦`) Badges & Rooftop Journal:** Earn golden Flawless stitch badges for zero-mistake solves (upgradeable via Replay) and track full Season 1 progress in the Rooftop Journal.
- **Dual-Mood Acoustic Soundtrack & Tactile Foley:** Switch between Calm and Lively rooftop melodies paired with procedural wool-stitch, rinse-water, breeze, and native haptic feedback.
- **Trilingual & Offline-First:** Full `Auto | English | Türkçe | Deutsch` localization (with native Android per-app locale bridge), local-only save state, zero accounts, and respectful optional AdMob rewarded ads with Google UMP GDPR consent.

---

## Architecture & Repository Layout

Line Dry is split cleanly into an **engine-agnostic Python puzzle compiler (Phase 1)** and a **zero-framework TypeScript/Canvas/Capacitor 8 mobile runtime (Phase 2)**:

```text
LineDryNonogram/
├── tools/                        # Phase 1: zero-dependency Python exact line_logic compiler & verifier
│   ├── build_portfolio.py        # Builds & verifies Season 1 + Balcony Secrets (SHA-256 checksums)
│   ├── solver.py                 # Exact N×N bitmask line-logic solver & 6-gate quality validator
│   ├── recipes/                  # Parametric pixel-art recipes (28 pieces + 10 balcony secrets)
│   └── tests/                    # 37 Python unit & portfolio integrity tests
├── portfolio/                    # Generated engine-agnostic JSON catalog (manifest, palette, pieces, secrets)
├── viewer/                       # Zero-server offline HTML portfolio viewer & play-tester (viewer/index.html)
├── app/                          # Phase 2: Vite 6 + TypeScript 5 + Canvas + Web Audio + Capacitor 8 runtime
│   ├── src/
│   │   ├── brand/                # Portable zero-dependency CervoCraft studio brand kit (NokoNotes-ready)
│   │   ├── engine/               # Pure nonogram rules, draft solver, progression & Rooftop Journal stats
│   │   ├── render/               # Canvas rooftop carousel physics, textile weave, rinse wave & launch intro
│   │   ├── ui/                   # Home, Piece, Solve screens, modals, Launch Intro & modular CSS
│   │   ├── audio/                # Dual-mood acoustic music engine + Web Audio procedural foley
│   │   ├── platform/             # Storage, Haptics, Lifecycle, Debug bridge & AdMob UMP rewarded ads
│   │   ├── i18n/                 # Complete EN / TR / DE string dictionary & device locale resolver
│   │   └── tests/                # Vitest unit, brand, contract & Android 16 / CI / iOS release-config tests
│   ├── ios-templates/            # Apple PrivacyInfo.xcprivacy manifest template (UserDefaults CA92.1)
│   ├── scripts/                  # Single-source SemVer sync (sync-version.mjs) & iOS Info.plist/pbxproj patcher
│   ├── public/                   # Ghibli art assets, CervoCraft brand WebPs, acoustic MP3s, PWA manifest & icons
│   └── android/                  # Capacitor 8 Android 16 project (com.cervocraft.linedry, <600dp portrait, v1-v3 signing)
├── docs/
│   ├── brand/                    # Canonical CervoCraft 1024×1024 studio logos, terracotta seal & 16:9 Play banner
│   ├── cervocraft-standard.md    # Shared CervoCraft multi-app architecture, branding, SemVer & CI/CD standard
│   ├── walkthrough_master.md     # Full architecture, rendering & data-contract walkthrough
│   ├── mobile_packaging.md       # Android (.apk / .aab) & iOS (Simulator / TestFlight .ipa) packaging guide
│   ├── privacy.html              # Standalone trilingual (TR / EN / DE) Privacy Policy (GitHub Pages ready)
│   ├── app-ads.txt               # AdMob app-ads.txt verification template
│   └── store/                    # Google Play Launch Kit (copy, Data Safety, 1024×500 banner, 15 screenshots)
├── AGENTS.md                     # AI agent operating rules, architecture boundaries & verification gates
└── .github/workflows/
    ├── android-apk.yml           # Hardened CI: Python + TS + SemVer check + signed APK/AAB & Release job
    ├── ios-build.yml             # Manual CI (macos-15): zero-cost iOS Simulator verify or signed TestFlight IPA
    └── release-android.yml       # Thin caller: v* tags & manual dispatch -> signed APK + Google Play AAB
```

---

## Quick Start

### Prerequisites

- **Node.js** `20+` and **npm**
- **Python** `3.10+` (standard library only — zero pip packages required for Phase 1)
- *(Optional, for Android builds)* **JDK 21** & **Android SDK**

### 1. Run the Game Locally (Web / Mobile Viewport)

```bash
cd app
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` (best previewed in mobile portrait `393×851` emulation).

### 2. Run Full Verification Suites (180 Automated Tests)

```bash
# Phase 1 — Verify all 28 pieces (299 tiles) + 10 secrets (13 tiles) are 100% pure line-logic solvable
python tools/build_portfolio.py --verify
python -m unittest discover -s tools/tests -v

# Phase 2 — SemVer sync check, TypeScript typecheck, 143 Vitest tests, and production bundle
cd app
npm run version:check
npm run typecheck
npm run test
npm run build
```

### 3. Open the Offline Portfolio Inspector

Open [`viewer/index.html`](viewer/index.html) directly in any browser (no dev server required) to inspect pixel masks, Classic Wool weaves, Ghibli illustrations, story traces, and play-test any tile or secret directly.

---

## Mobile Builds (Android & Turnkey iOS)

Both Android and iOS derive version numbers from a single source in [`app/package.json`](app/package.json) (`npm run version:sync` / `version:check`, `versionCode = major × 10000 + minor × 100 + patch`).

```bash
cd app
npm run cap:sync
cd android
./gradlew assembleDebug        # Debug APK (includes Settings → Debug Tools)
./gradlew bundleRelease        # Signed Play Store AAB (requires keystore env vars; Debug Tools stripped)
```

- **iOS (Mac-Free Cloud CI):** Trigger `.github/workflows/ios-build.yml` manually (`macos-15`) for either a **zero-cost unsigned Simulator compile check** (no Apple Developer Program required) or a **signed App Store `.ipa` + TestFlight upload** once Apple signing secrets are configured.
- For full Android/iOS signing, AdMob production IDs, and store setup, see [`docs/mobile_packaging.md`](docs/mobile_packaging.md) and [`docs/store/store_listing.md`](docs/store/store_listing.md).

---

## Documentation & Launch Kit

| Document | Purpose |
|---|---|
| [`docs/cervocraft-standard.md`](docs/cervocraft-standard.md) | Shared CervoCraft studio architecture, branding, SemVer, Android 16, iOS & CI/CD standard |
| [`docs/walkthrough_master.md`](docs/walkthrough_master.md) | Master architecture, portfolio contract, physics & audio overview |
| [`docs/mobile_packaging.md`](docs/mobile_packaging.md) | Capacitor 8 Android 16 / iOS build, keystore signing & CI pipeline guide |
| [`docs/store/store_listing.md`](docs/store/store_listing.md) | Trilingual Google Play listing copy, Data Safety, IARC & launch checklist |
| [`docs/privacy.html`](docs/privacy.html) | Trilingual Privacy Policy (`https://mufuks.github.io/LineDryNonogram/privacy.html`) |
| [`AGENTS.md`](AGENTS.md) | AI agent operating rules, architecture boundaries & verification gates |
| [`CHANGELOG.md`](CHANGELOG.md) | Release and milestone history |
| [`SECURITY.md`](SECURITY.md) | Offline-first security posture, AdMob UMP privacy & vulnerability reporting |

---

## License & Copyright

All rights reserved — © CervoCraft (`cervocraft@gmail.com`). Source code, original puzzle recipes, artwork, and audio assets in this repository are proprietary unless explicitly licensed otherwise.
