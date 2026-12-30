# CervoCraft Studio Brand Identity & Package Migration Design

Date: 2026-12-30
Workspace: `C:\MUFUKS\Code\LineDryNonogram`
Studio Brand: **CervoCraft** (`cervocraft@gmail.com` · *Indie App & Game Studio*)
App Title: **Line Dry: Nonogram** (short home-screen label: **Line Dry**)
Target Package / Bundle ID: **`com.cervocraft.linedry`** (migrated from `com.mufuks.linedry`)
Reuse Target: Portable brand kit designed for drop-in reuse in **NokoNotes** and future CervoCraft apps

---

## 1. Intent & The Why

All upcoming apps and games (starting with **Line Dry: Nonogram** and next **NokoNotes**) will be published under the unified indie studio brand **CervoCraft** (`cervocraft@gmail.com`).

Until now, Line Dry has carried placeholder personal identifiers (`com.mufuks.linedry`, `mufuks` in Privacy Policy & store docs) and zero in-app studio branding. Because Google Play permanently locks `applicationId` on the first upload, migrating to `com.cervocraft.linedry` and establishing a cohesive, portable CervoCraft visual identity now ensures:
1. Players immediately recognize Line Dry as a **CervoCraft** creation without disrupting its calm Studio Ghibli rooftop atmosphere.
2. The exact same vector emblems, palette tokens, and studio signature components can be copied directly into **NokoNotes** with zero Line Dry dependencies.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Portable CervoCraft Brand Kit (NokoNotes-ready, Nano Banana Master Art):**
  - Author a self-contained, zero-dependency TypeScript module at `app/src/brand/cervoCraft.ts` exporting canonical color tokens, studio constants (`CervoCraft`, `cervocraft@gmail.com`, `INDIE APPS & GAMES`, `INDIE STUDIO`), and typed asset paths/markup builders pointing to the bundled Nano Banana WebP brand emblems.
  - Bundle ultra-lightweight alpha-transparent WebP runtime assets under `app/public/art/brand/` (`cervocraft-monogram-ink-gold.webp`, `cervocraft-monogram-ink.webp`, `cervocraft-seal-terracotta.webp`, ~10–35 KB each at crisp `256–384px` Retina resolution) for zero-halo rendering on parchment/cream surfaces.
  - Export full-resolution publication master assets under `docs/brand/` (`cervocraft-monogram-forest.png`, `cervocraft-monogram-terracotta.png`, `cervocraft-monogram-cream.png`, `cervocraft-monogram-ink-gold.png`, `cervocraft-monogram-ink.png`, `cervocraft-seal-terracotta.png`, `cervocraft-play-banner.png`, plus `docs/brand/cervocraft-identity-sheet.jpg` and `docs/brand/README.md`) ready for Google Play Developer Profile uploads (`512×512` / `4096×2304`), `docs/privacy.html`, and direct reuse in **NokoNotes**.
- **In-App Studio Presence (Approach A — Full Studio Identity):**
  1. **Cold-Launch Studio Bumper:** Integrate a calm ~1.3s Soft Cream (`#f4efeb` / blended from Android's `#efe9dd` splash) CervoCraft studio card (`[Shield Monogram]` + `CervoCraft` serif wordmark + `INDIE APPS & GAMES` kicker) at the opening of the existing `launchIntro` cinema, cross-dissolving seamlessly into the zoomed woven kilim → camera pull-back → robin flight → live `HomeScreen` (~5.35s total; instant tap/key skip; `reducedMotion` skips completely).
  2. **Home Topbar Sub-Brand Signature:** Add a quiet vertically stacked `by CervoCraft` micro-signature tucked right beneath `Line Dry` in `.topbar-left` (zero horizontal width growth so the progress pill and settings gear remain uncrowded at `375px` and `393px`).
  3. **Settings Studio Colophon:** Render a warm studio footer at the bottom of the Settings sheet featuring the Warm Terracotta circular `CERVOCRAFT • INDIE STUDIO •` seal (`64×64px`), `Line Dry · by CervoCraft` signature, semantic version (`v0.4.0`), clickable `cervocraft@gmail.com` (`mailto:cervocraft@gmail.com`) support link, `Privacy Policy`, and conditional `Ad Privacy Options`.
- **Full Native Package Migration (`com.mufuks.linedry` → `com.cervocraft.linedry`):**
  - Migrate Capacitor config, Android Gradle `namespace` & `applicationId`, Java package directory (`com/cervocraft/linedry/MainActivity.java`), R8 ProGuard keep rule (`-keep class com.cervocraft.linedry.**`), localized Android `strings.xml` (`values`, `values-tr`, `values-de`), iOS CI `ExportOptions.plist`, and automated release config tests (`androidReleaseConfig.test.ts`).
- **Legal, Store & Repo Alignment:**
  - Update `docs/privacy.html` (trilingual EN/TR/DE copy, CervoCraft monogram header & footer, `com.cervocraft.linedry`, `cervocraft@gmail.com` primary contact), `docs/store/store_listing.md`, `docs/app-ads.txt`, `docs/mobile_packaging.md`, `README.md`, `SECURITY.md`, and `docs/walkthrough_master.md`.

### Non-Goals
- **No game rename:** The app name stays **Line Dry** / **Line Dry: Nonogram** across all three locales (`en`, `tr`, `de`) and launcher labels (not renamed to *Kare Karalamaca*).
- **No app icon or gameplay changes:** Existing `app/assets/icon-*.png`, Season 1 puzzles (`tools/`, `portfolio/`), rooftop art, and nonogram mechanics remain untouched.
- **No fabricated custom domain:** Keep `PRIVACY_POLICY_URL` pointing to `https://mufuks.github.io/LineDryNonogram/privacy.html` (where this repository's GitHub Pages currently hosts `docs/privacy.html`) via a single constant until a dedicated CervoCraft GitHub org or custom domain exists.
- **No version bump or git push/merge:** `app/package.json` stays at `0.4.0` during this task.

### Anti-Goals (Failure Conditions)
- Any hard flash or color jump between Android's `#efe9dd` iconless splash screen and the CervoCraft studio bumper.
- Topbar crowding, text truncation, or pill wrapping on `375px` or `393px` portrait viewports.
- Stale `com.mufuks.linedry` references left in Android build files, `proguard-rules.pro` (which would break R8 release APKs), or leftover empty `com/mufuks/` Java packages.
- Coupling `app/src/brand/cervoCraft.ts` to Line Dry's router, i18n, or CSS files (would defeat clean NokoNotes portability).

---

## 3. Approaches Considered

1. **Approach A — Full Studio Identity: Brief Launch Bumper + Stacked Topbar Signature + Settings Seal Colophon *(Chosen)***
   - Dedicated ~1.3s Soft Cream CervoCraft bumper flowing seamlessly into the kilim→robin launch cinema; stacked `by CervoCraft` under `Line Dry` in the topbar; Warm Terracotta circular `CERVOCRAFT • INDIE STUDIO •` seal + `cervocraft@gmail.com` in Settings; portable brand kit + `com.cervocraft.linedry` migration.
   - *Trade-off:* Extends cold-launch cinema from ~4.35s to ~5.35s (still 1-tap skippable and `reducedMotion`-bypassed).
   - *Why chosen:* Matches the native `#efe9dd` splash seamlessly, establishes an unmistakable studio pattern reusable 1:1 in NokoNotes (which has no kilim animation), and preserves all topbar horizontal breathing room.

2. **Approach B — Zero-Added-Time Kilim Watermark + Settings Seal**
   - Keeps total launch duration at 4.35s by floating a translucent CervoCraft mark over the zoomed kilim texture for the first ~1.3s; leaves topbar untouched.
   - *Trade-off:* Fine stag-antler and olive-sprig lines lose contrast over the intricate woven kilim pattern, and NokoNotes cannot reuse the launch-overlay pattern cleanly.

3. **Approach C — Settings & Store Only (Pure Visual Launch)**
   - Leaves launch intro and topbar untouched; places CervoCraft only inside Settings, package ID, and store/privacy docs.
   - *Trade-off:* Most players never see the CervoCraft studio brand unless they open Settings.

---

## 4. Visual Identity Specification (Source of Truth)

Derived directly from the approved **CervoCraft — Expanded Visual Identity System** sheet:

| Token Name | Hex | Role |
|---|---|---|
| `deepForest` | `#1E352F` | Primary studio dark surface, Play Developer banner, forest icon tile |
| `warmTerracotta` | `#C86B45` | Circular studio rubber-stamp seal, warm icon tile, craft accent |
| `goldenOchre` | `#D99841` | Botanical olive-sprig highlight on dark/forest & studio accents |
| `softCream` | `#F4EFEB` | Light icon tile, studio bumper paper surface, dark-theme foreground ink |
| `charcoalEspresso` | `#2B2321` | Primary light-theme wordmark & monogram ink |

### Typography
- **Display Serif (`CervoCraft`):** `Fraunces` (already self-hosted offline in Line Dry; fallback `Georgia, serif` in standalone SVGs and NokoNotes if Fraunces isn't loaded).
- **Clean Sans-Serif (`INDIE APPS & GAMES`, `INDIE STUDIO`):** `Nunito` uppercase with generous letter-spacing (`0.16em–0.2em`).

### Master Brand Assets (`app/public/art/brand/*.webp` + `docs/brand/*.png` + `app/src/brand/cervoCraft.ts`)
All visual marks are derived from the user-approved **CervoCraft — Expanded Visual Identity System** sheet (archived at `docs/brand/cervocraft-identity-sheet.jpg`) and generated at `1024×1024` / `16:9` via **Nano Banana**, with mathematical alpha-channel separation so every transparent emblem has zero edge halo on warm parchment, cream, or dark backgrounds and all shield monogram variants share 100% identical geometry:

1. **Shield Monogram Variants (`1024×1024` PNG masters in `docs/brand/`, `256×256` WebP runtime in `app/public/art/brand/`):**
   - `cervocraft-monogram-forest.png`: Full-bleed Deep Forest `#1E352F` tile with Soft Cream `#F4EFEB` shield/antler/`C` and Golden Ochre `#D99841` olive sprig (Google Play Developer Icon master).
   - `cervocraft-monogram-terracotta.png`: Full-bleed Warm Terracotta `#C86B45` tile with Soft Cream `#F4EFEB` monochrome emblem.
   - `cervocraft-monogram-cream.png`: Full-bleed Soft Cream `#F4EFEB` tile with Charcoal Espresso `#2B2321` monochrome emblem.
   - `cervocraft-monogram-ink-gold.png` / `.webp`: Alpha-transparent Charcoal Espresso `#2B2321` shield/antler/`C` + Golden Ochre `#D99841` olive sprig (used on the Cold-Launch Studio Bumper).
   - `cervocraft-monogram-ink.png` / `.webp`: Alpha-transparent monochrome Charcoal Espresso `#2B2321` emblem (used in sub-brand headers and `docs/privacy.html`).
2. **Circular Studio Seal (`cervocraft-seal-terracotta.png` / `.webp`):**
   - Alpha-transparent Warm Terracotta `#C86B45` circular rubber-stamp seal (`CERVOCRAFT` top arc, `INDIE STUDIO` bottom arc, `•` separators, centered antler + serif `C` + olive sprig inside double rings). Used in the Settings bottom sheet colophon (`68×68px` display from crisp `256×256` WebP).
3. **Google Play Developer Banner (`docs/brand/cervocraft-play-banner.png`):**
   - True `16:9` Deep Forest `#1E352F` Nano Banana banner with muted forest-sage botanical olive corners and centered cream+ochre shield monogram + `CervoCraft` serif wordmark. Exportable cleanly to `4096×2304` for Google Play Developer Profile.

---

## 5. In-App Integration Details

### 5.1 Cold-Launch Studio Bumper (`launchIntroTimeline.ts` + `launchIntro.ts`)
- **Timeline Contract (`LAUNCH_INTRO_DURATION_MS = 5350`):**
  - **Zero-flash frame-0 invariant:** Separate backdrop opacity (`studioBackdropAlpha`) from inner mark opacity (`studioContentAlpha`) and scale (`studioContentScale`) so the warm cream backdrop covers the kilim canvas completely from `t = 0ms` (seamless handoff from native Android `#efe9dd` splash with zero kilim peek):
    - `0–320ms`: `studioBackdropAlpha = 1`; `studioContentAlpha` eases `0 → 1` (smooth cubic) and `studioContentScale` settles `0.97 → 1.0`.
    - `320–900ms`: Calm 580ms hold (`studioBackdropAlpha = 1`, `studioContentAlpha = 1`, `studioContentScale = 1.0`) displaying the centered CervoCraft shield monogram (`ink` with golden ochre sprig, 68px) + `CervoCraft` serif title + `INDIE APPS & GAMES` tracked kicker.
    - `900–1350ms`: Inner lockup fades cleanly ahead (`studioContentAlpha: 1 → 0` over `900–1250ms`) while the cream backdrop dissolves (`studioBackdropAlpha: 1 → 0` over `950–1350ms`), smoothly revealing the zoomed woven kilim (`START_CAMERA_ZOOM = 4.2`) already rendered underneath on the intro canvas.
  - `1750–3250ms`: Camera pull-back (`4.2 → 1.0`) — exact same 1500ms duration and cubic curve as before.
  - `3150–3350ms`: Robin crouch; `3350–4300ms`: Robin flight arc; `4300–4520ms`: Antenna settle bounce; `4800–5350ms`: Overlay crossfade (`overlayAlpha: 1 → 0`) into live `HomeScreen` with zero pixel jump.
  - Chrome reveal (`chromeRaw`) shifts by `+1000ms` (starts at `2350ms`, finishes at `3250ms`) so topbar/footer unveil stays locked to the exact same camera pull-back phase.
- **Rendering Architecture:**
  - Mount the studio bumper as a lightweight positioned DOM child (`.launch-intro-studio`) containing an inner lockup wrapper (`.launch-intro-studio-inner`) inside `.launch-intro-overlay` right above `.launch-intro-canvas`, rendering the crisp transparent `cervocraft-monogram-ink-gold.webp` (`decoding="sync"`, preloaded locally from `./art/brand/cervocraft-monogram-ink-gold.webp`) alongside self-hosted Fraunces (`CervoCraft`) and Nunito (`INDIE APPS & GAMES`).
  - Advantages: Instant offline local WebP + native Fraunces/Nunito sharpness, seamless `#efe9dd` → `#f4efeb` backdrop match with Android's native splash, and identical markup reusable in NokoNotes.
  - Update `studioCard.style.opacity` from `frame.studioBackdropAlpha` and `studioInner.style.opacity` / `studioInner.style.transform` from `frame.studioContentAlpha` / `frame.studioContentScale`, and set `studioCard.style.display = 'none'` once `studioBackdropAlpha <= 0.005` so the canvas underneath has zero compositing overhead during the kilim→robin flight.
  - Tap/pointerdown/key skip and `reducedMotion` skip the entire intro (including studio bumper) immediately, and existing wall-clock failsafes (`LAUNCH_INTRO_DURATION_MS + 500`) remain intact.

### 5.2 HomeScreen Topbar Signature (`homeScreen.ts` + `base.css`)
- Replace bare `<h1 class="brand-wordmark" id="home-brand"></h1>` inside `.topbar-left` with:
  ```html
  <div class="brand-lockup">
    <h1 class="brand-wordmark" id="home-brand"></h1>
    <span class="brand-studio-byline" id="home-studio-byline"></span>
  </div>
  ```
- Styling:
  - `.brand-lockup`: `display: flex; flex-direction: column; align-items: flex-start; line-height: 1.05;`
  - `.brand-wordmark`: `font-size: 19.5px` (17.5px on `<= 375px`), keeps the existing warm woven underline (slightly refined 2px height so the byline sits cleanly 2px below it).
  - `.brand-studio-byline`: `font-family: var(--font-sans); font-size: 9.5px; font-weight: 700; letter-spacing: 0.06em; color: var(--muted); opacity: 0.85; white-space: nowrap;` displaying localized `by CervoCraft` (`en`: `by CervoCraft`, `tr`: `CervoCraft`, `de`: `von CervoCraft` — wait: designer call below!).
  - **Design call on `by CervoCraft` localization:** Keep `"by CervoCraft"` verbatim in English across `en`, `tr`, and `de` as a unified brand signature (matching the brand sheet's `LineDry / Kare Karalamaca · by CervoCraft` for Turkish too), while translating UI action labels (`Support` / `Destek` / `Kontakt`).

### 5.3 Settings Studio Colophon (`overlays.ts` + `overlays.css` + `strings.ts`)
- Replace the plain `<p class="settings-version">` + legal links block at the bottom of the Settings bottom sheet with a calm, stitched studio colophon block (`.settings-studio-colophon`):
  - Centered Warm Terracotta circular seal image (`./art/brand/cervocraft-seal-terracotta.webp`, rendered at `68×68px` from crisp `256×256` WebP via `cervoCraftSealImg()`).
  - Signature line: `Line Dry · by CervoCraft` (serif `Line Dry`, muted `· by CervoCraft`) and version badge `v0.4.0`.
  - Utility links row (`.settings-legal-links`):
    - `Privacy Policy` (`PRIVACY_POLICY_URL`, external link)
    - `·`
    - `cervocraft@gmail.com` (`mailto:cervocraft@gmail.com`, accessible `aria-label` using localized `btnContactSupport`)
    - Conditional `·` + `Ad Privacy Options` (only when `ctx.ads.isPrivacyOptionsRequired()`).

---

## 6. Native Package Migration & Sync (`com.cervocraft.linedry`)

Every active runtime, build, CI, and test reference to `com.mufuks.linedry` must migrate atomically:

| File / Path | Change |
|---|---|
| `app/capacitor.config.ts` | `appId: 'com.cervocraft.linedry'` |
| `app/android/app/build.gradle` | `namespace "com.cervocraft.linedry"` and `applicationId "com.cervocraft.linedry"` |
| `app/android/app/src/main/java/com/cervocraft/linedry/MainActivity.java` | Move from `com/mufuks/linedry/MainActivity.java`, update `package com.cervocraft.linedry;`, remove empty `com/mufuks/` folder |
| `app/android/app/proguard-rules.pro` | `-keep class com.cervocraft.linedry.** { *; }` |
| `app/android/app/src/main/res/values/strings.xml` | `package_name` & `custom_url_scheme` → `com.cervocraft.linedry` |
| `app/android/app/src/main/res/values-tr/strings.xml` | `package_name` & `custom_url_scheme` → `com.cervocraft.linedry` |
| `app/android/app/src/main/res/values-de/strings.xml` | `package_name` & `custom_url_scheme` → `com.cervocraft.linedry` |
| `.github/workflows/ios-build.yml` | `ExportOptions.plist` key `com.mufuks.linedry` → `com.cervocraft.linedry` |
| `app/src/tests/androidReleaseConfig.test.ts` | Verify `com/cervocraft/linedry/MainActivity.java`, `com.cervocraft.linedry` in Gradle, Capacitor config, ProGuard, and all `strings.xml` files |
| `npm run cap:sync` | Regenerates `app/android/app/src/main/assets/capacitor.config.json` & bundled web assets with the new `appId` |

---

## 7. Legal, Store & Documentation Updates

- **`docs/privacy.html`:**
  - Header displays the crisp `brand/cervocraft-monogram-ink.png` monogram (`42×42px`, relative path so GitHub Pages serves it directly from `/docs/brand/`) beside `Line Dry: Nonogram` and subtitle `com.cervocraft.linedry · CervoCraft · Effective Date: December 30, 2026`.
  - Developer name in EN / TR / DE sections updated from `mufuks` → **CervoCraft**.
  - Section 5 (Contact / İletişim / Kontakt) lists **`cervocraft@gmail.com`** (`mailto:cervocraft@gmail.com`) as primary support/privacy email alongside the GitHub repository issues link.
  - Footer updated to `Line Dry: Nonogram · by CervoCraft · cervocraft@gmail.com`.
- **`docs/store/store_listing.md`:** Update package ID (`com.cervocraft.linedry`), Developer Name (`CervoCraft`), Contact Email (`cervocraft@gmail.com`), and note the new `docs/brand/cervocraft-play-banner.png` & `docs/brand/cervocraft-monogram-forest.png` developer profile assets.
- **`docs/app-ads.txt` & `docs/mobile_packaging.md`:** Update `com.mufuks.linedry` → `com.cervocraft.linedry` and developer references to CervoCraft.
- **`README.md`, `SECURITY.md`, `docs/walkthrough_master.md`:** Update package ID, copyright (`© CervoCraft`), security contact (`cervocraft@gmail.com` + GitHub Security Advisories), and architecture file listing (`app/src/brand/cervoCraft.ts`, `docs/brand/`).
- Historical archived specs/plans under `docs/superpowers/*` (from 2026-12-28) are left untouched as historical records.

---

## 8. Verification Plan

1. **Unit & Contract Tests (`app/`):**
   - Add `app/src/tests/cervoCraftBrand.test.ts` verifying palette constants, studio metadata (`CervoCraft`, `cervocraft@gmail.com`), asset markup builders (`cervoCraftMonogramImg`, `cervoCraftSealImg`), on-disk presence & healthy non-empty byte sizes of `app/public/art/brand/*.webp` and `docs/brand/*.png`, and zero Line Dry runtime dependencies.
   - Update `app/src/tests/launchIntro.test.ts` to verify studio bumper fade-in, hold, crossfade into kilim zoom, unchanged kilim→robin→antenna anchor accuracy, instant skip, `reducedMotion`, and failsafe cleanup.
   - Update `app/src/tests/androidReleaseConfig.test.ts` to verify `com.cervocraft.linedry` across `capacitor.config.ts`, `build.gradle`, `proguard-rules.pro`, `MainActivity.java` location/package, and `values*/strings.xml`, plus asserting zero stale `com/mufuks` Java folder.
   - Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run cap:sync`.
2. **Visual Verification (`393×851` mobile viewport):**
   - Start Vite dev server and inspect with Chrome DevTools / browser verification at `393×851`:
     - Verify zero console errors.
     - Capture & inspect Cold-Launch CervoCraft studio bumper (`Debug · Replay Launch Intro`), HomeScreen topbar (`Line Dry` + `by CervoCraft` without squeezing progress pill), and Settings bottom sheet colophon (Terracotta circular seal + `cervocraft@gmail.com`).
     - Visually verify `docs/privacy.html` in browser.

---

## 9. Left to the Builder

- Exact WebP export resolution (`256×256` / `384×384`) and lossless/quality balance for `app/public/art/brand/*.webp` so icons stay crisp on 3x–4x OLED displays while remaining lightweight (~10–35 KB each), plus ensuring `vite.config.ts` precaches `./art/brand/*.webp` in the web/PWA service worker.
- Exact CSS spacing, opacity, and animation easing polish inside `base.css` and `overlays.css`.
- Optional `4096×2304` upscaled PNG copy of `docs/brand/cervocraft-play-banner.png` or `512×512` Google Play developer icon export under `docs/brand/`.
