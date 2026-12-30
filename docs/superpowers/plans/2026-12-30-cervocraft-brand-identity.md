# CervoCraft Studio Brand Identity & Package Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (default per workspace rule 15) to implement this plan task-by-task, followed by a Milestone-end independent `research` code review and live `393×851` browser verification. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate the **CervoCraft** indie studio visual identity (Nano Banana master logos & 16:9 Play banner, portable NokoNotes-ready brand kit, cold-launch studio bumper, stacked topbar signature, Settings terracotta seal colophon + `cervocraft@gmail.com`) and migrate the native package identifier from `com.mufuks.linedry` to `com.cervocraft.linedry` across Android, iOS CI, Privacy Policy, and store docs.

**Architecture:** Place zero-dependency studio constants, palette tokens, and asset/markup builders in `app/src/brand/cervoCraft.ts` backed by ultra-lightweight alpha-transparent WebPs in `app/public/art/brand/` and full-resolution publication PNGs in `docs/brand/`. Extend the deterministic `launchIntroTimeline.ts` kinematics with a zero-flash cream studio bumper (`0–1350ms`) seamlessly dissolving into the kilim→robin cinema, add a vertically stacked `by CervoCraft` topbar signature, replace the Settings footer with the terracotta seal colophon, and atomically migrate `com.mufuks.linedry` → `com.cervocraft.linedry` with updated Vitest release-config guards.

**Tech Stack:** TypeScript 5, Vite 6, HTML5 Canvas, Capacitor 7 (Android + iOS CI), Vitest, Python 3 + Pillow (offline asset export).

**Spec:** `docs/superpowers/specs/2026-12-30-cervocraft-brand-identity-design.md`

## Global Constraints

- Studio name is **`CervoCraft`**, contact email is **`cervocraft@gmail.com`**, sub-brand signature is **`by CervoCraft`** verbatim across `en`, `tr`, `de`.
- Game title remains **`Line Dry`** / **`Line Dry: Nonogram`** across all locales and launcher labels.
- Canonical palette tokens: `deepForest: '#1E352F'`, `warmTerracotta: '#C86B45'`, `goldenOchre: '#D99841'`, `softCream: '#F4EFEB'`, `charcoalEspresso: '#2B2321'`.
- `app/src/brand/cervoCraft.ts` must have **zero** imports from Line Dry's router, store, i18n, or UI modules so it can be copied verbatim into **NokoNotes**.
- Native package / bundle identifier becomes **`com.cervocraft.linedry`** everywhere (Capacitor, Gradle `namespace` + `applicationId`, `MainActivity.java` package & path, `proguard-rules.pro`, `values*/strings.xml`, `.github/workflows/ios-build.yml`, tests, docs); old `com/mufuks` Java folder must be deleted.
- Keep `PRIVACY_POLICY_URL = 'https://mufuks.github.io/LineDryNonogram/privacy.html'` intact until a dedicated CervoCraft GitHub org/domain exists.
- Keep `app/package.json` version at `0.4.0`; do not touch Phase 1 `tools/` or `portfolio/` puzzle content; do not push or merge git branches.

## Review Focus

1. **Zero-flash frame-0 handoff on cold launch:** At `elapsedMs = 0`, `studioBackdropAlpha` must be `1` while `studioContentAlpha` starts at `0`, so the kilim canvas underneath never flashes before the CervoCraft card appears (verified in Task 2 tests).
2. **Reduced motion & suspended WebView failsafe:** With `reducedMotion: true`, zero studio DOM mounts and `onFinish` fires synchronously; with stalled `requestAnimationFrame`, the wall-clock failsafe still removes both `.launch-intro-overlay` and `.launch-intro-studio` cleanly (verified in Task 2 tests).
3. **Narrow mobile viewport (`375px` & `393px`) topbar fit:** Stacked `Line Dry` + `by CervoCraft` must never wrap the right-side progress pill or overflow the `56px` `.topbar` height (verified in Task 3 CSS & live `393×851` browser inspection).
4. **R8 release minification safety after package rename:** `proguard-rules.pro` must keep `com.cervocraft.linedry.**` (not stale `com.mufuks.linedry.**`) and no leftover `com/mufuks` Java directory may remain (verified in Task 4 `androidReleaseConfig.test.ts`).
5. **Offline PWA & Capacitor precache inclusion:** `app/public/art/brand/*.webp` files must exist on disk, copy cleanly into `dist/art/brand/`, and appear in the generated `dist/sw.js` `PRECACHE_URLS` (verified in Task 1 & Task 6).

---

### Task 1: Portable CervoCraft Brand Kit (`docs/brand/`, `app/public/art/brand/`, `app/src/brand/cervoCraft.ts`)

**Files:**
- Create: `docs/brand/cervocraft-identity-sheet.jpg`
- Create: `docs/brand/cervocraft-monogram-forest.png` (`1024×1024`)
- Create: `docs/brand/cervocraft-monogram-terracotta.png` (`1024×1024`)
- Create: `docs/brand/cervocraft-monogram-cream.png` (`1024×1024`)
- Create: `docs/brand/cervocraft-monogram-ink-gold.png` (`1024×1024` RGBA)
- Create: `docs/brand/cervocraft-monogram-ink.png` (`1024×1024` RGBA)
- Create: `docs/brand/cervocraft-seal-terracotta.png` (`1024×1024` RGBA)
- Create: `docs/brand/cervocraft-play-banner.png` (`1344×756` 16:9)
- Create: `docs/brand/README.md` (NokoNotes & Google Play reuse guide)
- Create: `app/public/art/brand/cervocraft-monogram-ink-gold.webp` (`256×256` RGBA WebP)
- Create: `app/public/art/brand/cervocraft-monogram-ink.webp` (`256×256` RGBA WebP)
- Create: `app/public/art/brand/cervocraft-seal-terracotta.webp` (`256×256` RGBA WebP)
- Create: `app/src/brand/cervoCraft.ts`
- Test: `app/src/tests/cervoCraftBrand.test.ts`

**Interfaces:**
- Produces in `app/src/brand/cervoCraft.ts`:
  - `CERVOCRAFT_BRAND`: `{ name: 'CervoCraft', tagline: 'INDIE APPS & GAMES', sealTagline: 'INDIE STUDIO', byline: 'by CervoCraft', email: 'cervocraft@gmail.com', mailtoHref: 'mailto:cervocraft@gmail.com' }`
  - `CERVOCRAFT_PALETTE`: `{ deepForest: '#1E352F', warmTerracotta: '#C86B45', goldenOchre: '#D99841', softCream: '#F4EFEB', charcoalEspresso: '#2B2321' }`
  - `CERVOCRAFT_ASSETS`: `{ monogramInkGold: './art/brand/cervocraft-monogram-ink-gold.webp', monogramInk: './art/brand/cervocraft-monogram-ink.webp', sealTerracotta: './art/brand/cervocraft-seal-terracotta.webp' }`
  - `type CervoCraftMonogramVariant = 'ink-gold' | 'ink'`
  - `cervoCraftMonogramImg(options?: { variant?: CervoCraftMonogramVariant; size?: number; className?: string; eager?: boolean }): string`
  - `cervoCraftSealImg(options?: { size?: number; className?: string }): string`

- [ ] **Step 1: Export processed Nano Banana master PNGs into `docs/brand/` and compact `256×256` transparent WebPs into `app/public/art/brand/`**

Copy the verified alpha-processed masters from the session's `scratch/brand-masters/` and the uploaded reference sheet to `docs/brand/`, and write `256×256` crisp WebP runtime assets (`quality=92, method=6`) into `app/public/art/brand/`. Author `docs/brand/README.md` with exact copy instructions for **NokoNotes** and Google Play Developer Console (`512×512` icon & `4096×2304` 16:9 header).

- [ ] **Step 2: Write the failing test `app/src/tests/cervoCraftBrand.test.ts`**

Assert:
- `CERVOCRAFT_BRAND` contains exact studio name (`CervoCraft`), email (`cervocraft@gmail.com`), `mailtoHref` (`mailto:cervocraft@gmail.com`), `byline` (`by CervoCraft`), and `tagline` (`INDIE APPS & GAMES`).
- `CERVOCRAFT_PALETTE` exposes all 5 exact hex colors (`#1E352F`, `#C86B45`, `#D99841`, `#F4EFEB`, `#2B2321`).
- `cervoCraftMonogramImg({ variant: 'ink-gold', size: 88, eager: true })` and `cervoCraftSealImg({ size: 70 })` return safe decorative `<img>` markup (`alt=""`, `aria-hidden="true"`, matching `./art/brand/*.webp` `src`, explicit `width`/`height`).
- All 3 `app/public/art/brand/*.webp` files and all 7 `docs/brand/cervocraft-*.png` masters exist on disk with non-trivial byte sizes (`> 3_000` bytes).
- `app/src/brand/cervoCraft.ts` source contains zero relative `../` imports (enforcing 100% NokoNotes portability).

- [ ] **Step 3: Run test to verify it fails**

Run: `Set-Location app; npx vitest run src/tests/cervoCraftBrand.test.ts`
Expected: FAIL because `app/src/brand/cervoCraft.ts` does not exist yet.

- [ ] **Step 4: Implement `app/src/brand/cervoCraft.ts`**

Implement the zero-dependency brand kit exports cleanly with strict TypeScript types and self-contained attribute escaping.

- [ ] **Step 5: Run test to verify it passes**

Run: `Set-Location app; npx vitest run src/tests/cervoCraftBrand.test.ts`
Expected: PASS.

---

### Task 2: Cold-Launch CervoCraft Studio Bumper (`launchIntroTimeline.ts` + `launchIntro.ts` + `overlays.css`)

**Files:**
- Modify: `app/src/render/launchIntroTimeline.ts`
- Modify: `app/src/ui/launchIntro.ts`
- Modify: `app/src/ui/styles/overlays.css:376-394`
- Test: `app/src/tests/launchIntro.test.ts`

**Interfaces:**
- Consumes: `CERVOCRAFT_BRAND`, `cervoCraftMonogramImg` from `../brand/cervoCraft`
- Produces in `app/src/render/launchIntroTimeline.ts`:
  - `LAUNCH_INTRO_DURATION_MS = 5350`
  - `LaunchIntroFrameState` extended with:
    - `readonly studioBackdropAlpha: number` (`1` on `0–950ms`, eases `1 → 0` on `950–1350ms`)
    - `readonly studioContentAlpha: number` (eases `0 → 1` on `0–320ms`, holds `1` on `320–900ms`, eases `1 → 0` on `900–1250ms`)
    - `readonly studioContentScale: number` (eases `0.97 → 1.0` on `0–320ms`, stays `1.0` thereafter)

- [ ] **Step 1: Update `app/src/tests/launchIntro.test.ts` with failing tests for the studio bumper timeline and zero-flash DOM lifecycle**

Update timeline expectations:
- At `t = 0`: `studioBackdropAlpha === 1`, `studioContentAlpha === 0`, `studioContentScale === 0.97`, `cameraZoom >= 4.0`, `robinState === 'perched_kilim'`, `overlayAlpha === 1`.
- At `t = 600`: `studioBackdropAlpha === 1`, `studioContentAlpha === 1`, `studioContentScale === 1`.
- At `t = 1125` (mid crossfade): `studioBackdropAlpha` in `(0, 1)`, `studioContentAlpha < studioBackdropAlpha`, `cameraZoom` still `>= 4.0`.
- At `t = 1550` (kilim beat): `studioBackdropAlpha === 0`, `studioContentAlpha === 0`, `cameraZoom >= 4.0`.
- At `t = 2500` (mid pull-back): `cameraZoom` strictly between `1.1` and `4.0`, `robinState === 'perched_kilim'`.
- At `t = 3820` (mid flight): `cameraZoom === 1`, `robinState === 'flying'`, upward arc toward antenna.
- At `t = 4650` (landed hold): `robinState === 'landed'`, exact antenna perch coordinates, `overlayAlpha === 1`.
- At `t = LAUNCH_INTRO_DURATION_MS`: `overlayAlpha === 0`, `done === true`.
- Verify `mountLaunchIntro` mounts the studio bumper child inside overlay, handles `reducedMotion: true` with 0 DOM mounted, handles early skip and suspended-rAF wall-clock failsafe cleanly.

- [ ] **Step 2: Run `launchIntro.test.ts` to verify it fails**

Run: `Set-Location app; npx vitest run src/tests/launchIntro.test.ts`
Expected: FAIL on missing `studioBackdropAlpha` / old `4350` duration.

- [ ] **Step 3: Update `app/src/render/launchIntroTimeline.ts`, `app/src/ui/launchIntro.ts`, and `app/src/ui/styles/overlays.css`**

- In `launchIntroTimeline.ts`: add `STUDIO_FADE_IN_END_MS = 320`, `STUDIO_CONTENT_OUT_START_MS = 900`, `STUDIO_CONTENT_OUT_END_MS = 1250`, `STUDIO_BACKDROP_OUT_START_MS = 950`, `STUDIO_BACKDROP_OUT_END_MS = 1350`; shift kilim/robin milestones by `+1000ms` (`HOLD_ZOOM_END_MS = 1750`, `PULLBACK_END_MS = 3250`, `CROUCH_START_MS = 3150`, `FLIGHT_START_MS = 3350`, `FLIGHT_END_MS = 4300`, `SETTLE_END_MS = 4520`, `OVERLAY_FADE_START_MS = 4800`, `LAUNCH_INTRO_DURATION_MS = 5350`).
- In `launchIntro.ts`: create `.launch-intro-studio` + `.launch-intro-studio-inner` inside `overlay` above `canvas` containing `cervoCraftMonogramImg({ variant: 'ink-gold', size: 88, className: 'launch-intro-studio-logo', eager: true })`, `<span class="launch-intro-studio-name">${CERVOCRAFT_BRAND.name}</span>`, `<span class="launch-intro-studio-tagline">${CERVOCRAFT_BRAND.tagline}</span>`, and a subtle terracotta accent hairline. Shift `chromeRaw` window to `(elapsedMs - 2350) / 900`. Drive `studioCard.style.opacity` from `frame.studioBackdropAlpha`, `studioCard.style.display = frame.studioBackdropAlpha <= 0.005 ? 'none' : ''`, and `studioInner.style.opacity`/`transform` from `frame.studioContentAlpha`/`studioContentScale`. Ensure `startGuardTimer` starts frame 0 cleanly (or wait up to 200ms) while keeping `.launch-intro-studio` visibly opaque from mount so there is zero frame-0 flash even before rAF's first tick!
- In `overlays.css`: style `.launch-intro-studio` (`position: absolute; inset: 0; background: radial-gradient(circle at 50% 42%, #f7f3ee 0%, #efe9dd 100%); display: flex; align-items: center; justify-content: center; pointer-events: none; will-change: opacity;`), `.launch-intro-studio-inner`, `.launch-intro-studio-logo`, `.launch-intro-studio-name` (`Fraunces`), `.launch-intro-studio-tagline` (`Nunito` tracked uppercase), and `.launch-intro-studio-rule`.

- [ ] **Step 4: Run `launchIntro.test.ts` to verify it passes**

Run: `Set-Location app; npx vitest run src/tests/launchIntro.test.ts`
Expected: PASS.

---

### Task 3: HomeScreen Stacked Topbar Signature & Settings Terracotta Seal Colophon

**Files:**
- Modify: `app/src/i18n/strings.ts`
- Modify: `app/src/ui/homeScreen.ts:66-72,480-485`
- Modify: `app/src/ui/styles/base.css:186-210,432-448`
- Modify: `app/src/ui/overlays.ts:1-15,315-330`
- Modify: `app/src/ui/styles/overlays.css:218-256`

**Interfaces:**
- Consumes: `CERVOCRAFT_BRAND`, `cervoCraftSealImg` from `../brand/cervoCraft`
- Produces: Localized `btnContactSupport` key in `app/src/i18n/strings.ts` (`en`: `'Contact CervoCraft Support'`, `tr`: `'CervoCraft Destek İletişim'`, `de`: `'CervoCraft Support kontaktieren'`).

- [ ] **Step 1: Add `btnContactSupport` to `EN_STRINGS`, `tr`, and `de` in `app/src/i18n/strings.ts`**

Add the `aria-label` string for the `mailto:cervocraft@gmail.com` link across all 3 languages (checked automatically by `satisfies Record<Language, Record<StringKey, string>>`).

- [ ] **Step 2: Add stacked `.brand-lockup` (`Line Dry` + `by CervoCraft`) in `app/src/ui/homeScreen.ts` and `app/src/ui/styles/base.css`**

Wrap `#home-brand` inside `.brand-lockup` with `<span class="brand-studio-byline" id="home-studio-byline">${escapeHtml(CERVOCRAFT_BRAND.byline)}</span>`. Style `.brand-lockup` cleanly inside the 56px topbar (`font-size: 19px` on `.brand-wordmark`, `17.5px` at `<= 375px`, `9.5px` muted `.brand-studio-byline`) so horizontal width never expands.

- [ ] **Step 3: Add `.settings-studio-colophon` (Terracotta Seal + `Line Dry · by CervoCraft` + `cervocraft@gmail.com` + `v0.4.0`) in `app/src/ui/overlays.ts` and `app/src/ui/styles/overlays.css`**

Replace the bottom legal/version footer in `openSettingsSheet` with `.settings-studio-colophon`:
- `cervoCraftSealImg({ size: 68, className: 'settings-studio-seal' })`
- `<p class="settings-studio-signature"><strong>${escapeHtml(t(lang, 'appName'))}</strong> <span>· ${escapeHtml(CERVOCRAFT_BRAND.byline)}</span></p>`
- `.settings-legal-links`: `Privacy Policy` link · `<a class="settings-legal-link" href="${CERVOCRAFT_BRAND.mailtoHref}" aria-label="${escapeHtml(t(lang, 'btnContactSupport'))}">${escapeHtml(CERVOCRAFT_BRAND.email)}</a>` · conditional `Ad Privacy Options` button.
- `<p class="settings-version">v${escapeHtml(version)}</p>`

- [ ] **Step 4: Run typecheck and Vitest suite**

Run: `Set-Location app; npm run typecheck; npm test`
Expected: 0 TypeScript errors, all tests PASS.

---

### Task 4: Native Package Migration (`com.mufuks.linedry` → `com.cervocraft.linedry`)

**Files:**
- Modify: `app/capacitor.config.ts:4`
- Modify: `app/android/app/build.gradle:26,29`
- Create: `app/android/app/src/main/java/com/cervocraft/linedry/MainActivity.java`
- Delete: `app/android/app/src/main/java/com/mufuks/linedry/MainActivity.java` (and empty `com/mufuks` tree)
- Modify: `app/android/app/proguard-rules.pro:3`
- Modify: `app/android/app/src/main/res/values/strings.xml:5-6`
- Modify: `app/android/app/src/main/res/values-tr/strings.xml:5-6`
- Modify: `app/android/app/src/main/res/values-de/strings.xml:5-6`
- Modify: `.github/workflows/ios-build.yml:170`
- Test: `app/src/tests/androidReleaseConfig.test.ts`

- [ ] **Step 1: Update `app/src/tests/androidReleaseConfig.test.ts` with failing package-migration assertions**

Assert:
- `capacitor.config.ts` declares `appId: 'com.cervocraft.linedry'`.
- `build.gradle` declares `namespace "com.cervocraft.linedry"` and `applicationId "com.cervocraft.linedry"`.
- `proguard-rules.pro` keeps `com.cervocraft.linedry.**` and does not reference `com.mufuks.linedry`.
- `android/app/src/main/java/com/cervocraft/linedry/MainActivity.java` exists with `package com.cervocraft.linedry;`, and `android/app/src/main/java/com/mufuks` does not exist.
- `values/strings.xml`, `values-tr/strings.xml`, and `values-de/strings.xml` all use `com.cervocraft.linedry` for `package_name` and `custom_url_scheme`.
- `.github/workflows/ios-build.yml` uses `com.cervocraft.linedry` for `provisioningProfiles`.

- [ ] **Step 2: Run `androidReleaseConfig.test.ts` to verify it fails**

Run: `Set-Location app; npx vitest run src/tests/androidReleaseConfig.test.ts`
Expected: FAIL on `com.mufuks.linedry` references.

- [ ] **Step 3: Migrate all Android, Capacitor, and iOS CI package files**

Update `capacitor.config.ts`, `build.gradle`, `proguard-rules.pro`, all three `strings.xml`, `.github/workflows/ios-build.yml`, create `com/cervocraft/linedry/MainActivity.java`, and remove `android/app/src/main/java/com/mufuks`.

- [ ] **Step 4: Run `androidReleaseConfig.test.ts` to verify it passes**

Run: `Set-Location app; npx vitest run src/tests/androidReleaseConfig.test.ts`
Expected: PASS.

---

### Task 5: Privacy Policy, Store Launch Kit & Repository Documentation Updates

**Files:**
- Modify: `docs/privacy.html`
- Modify: `docs/store/store_listing.md`
- Modify: `docs/app-ads.txt`
- Modify: `docs/mobile_packaging.md`
- Modify: `README.md`
- Modify: `SECURITY.md`
- Modify: `docs/walkthrough_master.md`

- [ ] **Step 1: Update `docs/privacy.html`**

Embed `<img src="./brand/cervocraft-monogram-ink.png" alt="CervoCraft" width="44" height="44" />` in the header alongside `Line Dry: Nonogram`, update subtitle to `com.cervocraft.linedry · CervoCraft · Effective Date: December 30, 2026`, replace developer `mufuks` with **CervoCraft** across EN/TR/DE, make **`cervocraft@gmail.com`** (`mailto:cervocraft@gmail.com`) the primary contact alongside GitHub Issues in all 3 languages, and update footer to `Line Dry: Nonogram · by CervoCraft · cervocraft@gmail.com`.

- [ ] **Step 2: Update `docs/store/store_listing.md`, `docs/app-ads.txt`, `docs/mobile_packaging.md`, `README.md`, `SECURITY.md`, and `docs/walkthrough_master.md`**

Update all active `com.mufuks.linedry` references to `com.cervocraft.linedry`, add `CervoCraft` / `cervocraft@gmail.com` developer metadata and `docs/brand/` Play Console asset references (`cervocraft-play-banner.png`, `cervocraft-monogram-forest.png`), update `© MUFUKS` → `© CervoCraft`, and document `app/src/brand/cervoCraft.ts`, `app/public/art/brand/`, and `docs/brand/` in `docs/walkthrough_master.md` (preserving GitHub repo/Pages URLs `https://mufuks.github.io/LineDryNonogram/privacy.html` and `github.com/mufuks/LineDryNonogram`).

---

### Task 6: Full Build, Capacitor Android Sync, Independent Milestone Review & `393×851` Visual Verification

- [ ] **Step 1: Run full Phase 1 + Phase 2 verification, production build (verifying `dist/sw.js` precaches `art/brand/*.webp`), and Capacitor Android sync**

Run:
- `python tools/build_portfolio.py --verify`
- `Set-Location app; npm run typecheck; npm test; npm run build; npm run cap:sync`
Verify:
- `dist/art/brand/` contains all 3 `.webp` files and `dist/sw.js` lists them.
- `app/android/app/src/main/assets/capacitor.config.json` contains `"appId": "com.cervocraft.linedry"`.

- [ ] **Step 2: Dispatch independent `research` Milestone reviewer**

Verify spec compliance, zero stale `com.mufuks.linedry` runtime references, clean NokoNotes portability of `app/src/brand/cervoCraft.ts`, and code quality. Resolve any findings.

- [ ] **Step 3: Live `393×851` mobile visual verification**

Launch Vite dev server (`npm run dev`), inspect via `browser` subagent at `393×851`:
- Check console for zero errors.
- Verify Cold-Launch CervoCraft studio bumper (`Debug · Replay Launch Intro`), HomeScreen topbar (`Line Dry` + `by CervoCraft` without squeezing progress pill), and Settings bottom sheet colophon (Terracotta circular seal + `cervocraft@gmail.com`).
- Stop dev server cleanly afterward.

- [ ] **Step 4: Present summary and ask before committing (or commit single molecular milestone commit once verified)**
