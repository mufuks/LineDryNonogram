# Line Dry: Nonogram — Master Architecture & Portfolio Walkthrough

## 1. Project Overview

**Line Dry: Nonogram** (short home-screen title: **Line Dry**) is a zero-pressure, meditative mobile nonogram game targeting global Google Play & App Store release (`en` + `tr` + `de`, with automatic phone-locale detection). Players solve thumb-friendly monochrome `10×10` tiles; each completed tile dissolves via a soft rinse wave into warm **Classic Wool (`Klasik Yün` / `Klassische Wolle`, 20 curated hue-shifted yarn codes)** colors and locks into a monumental woven textile (`40×50` to `50×70` / `60×60`) hung on an apartment rooftop clothesline between bent aluminum TV antennas.

- **Phase 1 (`tools/`, `portfolio/`, `viewer/`):** Engine-agnostic, mathematically verified Season 1 puzzle portfolio (**28 pieces — 18 standalone memories + 10 giant living textiles in a symmetric `• ■ •` (`memory → giant → memory`) × 9 cadence crowned by the `#28` `90×60` Stag Wall Tapestry Grand Finale (`24` × `15×15` tiles), with `28/28` hand-painted woven Ghibli `completedArt` WebPs — 299 verified `line_logic` tiles + 10 Balcony Secrets (9 × `15×15` + 1 × `30×30` 90s Color CRT TV finale, 13 verified tiles)**, localized in `en`, `tr`, `de`) and offline authoring/inspection pipeline.
- **Phase 2 (`app/`):** Complete offline-first mobile game runtime built with **Vite + TypeScript + HTML5 Canvas + Web Audio API + Capacitor 8** (Android 16 / `minSdk 24` / `targetSdk 36`, `Auto | TR | EN | DE` with native Android `LineDryNative.getLocale()` bridge + `locales_config.xml`, `< 600dp` phone portrait lock / free tablet orientation, Capacitor 8 `SystemBars` edge-to-edge CSS insets, `393×851` one-handed mobile ergonomics, 4-screen loop, organic wind-rippled hanging textiles, flash-only Soft-Touch + Pure overflow warnings, procedural foley + rooftop breeze, native Haptics, single-source `app/package.json` → `sync-version.mjs` / Android / iOS versioning, checksum-safe offline save state, and web-only PWA precache Service Worker).

---

## 2. Repository Structure

```text
C:\MUFUKS\Code\LineDryNonogram\
├── README.md                                                             # Studio showcase, architecture overview & developer quick start
├── AGENTS.md                                                             # AI agent architecture boundaries, verification & CervoCraft rules
├── CHANGELOG.md                                                          # Release & milestone changelog
├── SECURITY.md                                                           # Offline-first security posture & responsible disclosure policy
├── .github/workflows/
│   ├── android-apk.yml                                                   # CI: Phase 1/2 verify, SemVer check, hardened signed APK/AAB & Release
│   ├── ios-build.yml                                                     # Manual macOS CI: zero-cost Simulator verify or signed TestFlight IPA
│   └── release-android.yml                                               # Thin caller: v* tags & manual dispatch -> signed APK + Google Play AAB
├── docs/
│   ├── brand/                                                            # Portable CervoCraft 1024×1024 logos, terracotta seal & 16:9 Play banner
│   ├── cervocraft-standard.md                                            # Shared CervoCraft multi-app architecture, CI/CD & release standard
│   ├── walkthrough_master.md                                             # This master reference
│   ├── mobile_packaging.md                                               # Android (.aab) & iOS (.ipa) Capacitor packaging guide
│   ├── privacy.html                                                      # Standalone trilingual (TR/EN/DE) Privacy Policy for GitHub Pages
│   ├── app-ads.txt                                                       # Google AdMob app-ads.txt publisher verification template
│   ├── store/
│   │   ├── store_listing.md                                              # Trilingual Google Play copy, Data Safety & IARC launch kit
│   │   ├── feature-graphic-1024x500.png                                  # Official 1024x500 Google Play Feature Graphic
│   │   └── screenshots/{tr,en,de}/                                       # 1080x1920 framed Google Play showcase screenshots
│   ├── reviews/
│   │   ├── phase02_cleancode_overcode_review.md
│   │   └── v040_clean_code_solid_review.md                               # 34/34 Clean Code & SOLID audit register (all Resolved)
│   └── superpowers/
│       ├── specs/
│       │   ├── 2026-12-28-line-dry-portfolio-design.md
│       │   ├── 2026-12-28-season-01-pixel-art-overhaul-and-expansion-design.md
│       │   └── 2026-12-28-line-dry-phase-02-mobile-game-design.md
│       └── plans/
│           ├── 2026-12-28-line-dry-season-01-portfolio.md
│           ├── 2026-12-28-season-01-pixel-art-overhaul-and-expansion.md
│           └── 2026-12-28-line-dry-phase-02-mobile-game.md
├── tools/
│   ├── palette.py                                                        # Canonical 20-code Classic Wool palette + TEXTURE_TONE_CODES
│   ├── models.py                                                         # PieceSpec, SUPPORTED_LANGUAGES & stdlib TypedDicts (0 # type: ignore)
│   ├── grid_utils.py                                                     # Drawing, shadow, 8-fold symmetry, sunbeam, (x, y) masks, clues, SHA-256
│   ├── solver.py                                                         # Exact N×N bitmask line-logic solver & 6-gate validator
│   ├── tile_tightener.py                                                 # Acyclic giant empty-line tightener
│   ├── build_portfolio.py                                                # Parameterized CompilationPolicy verifier (--verify) & dual exporter
│   ├── recipes/
│   │   ├── __init__.py                                                   # Ordered Season 1 + 10 Balcony Secrets loader (orderIndex 1..28 + secret-01..10)
│   │   ├── runner_01.py                                                  # 40x60 Crimson-Wine Hallway Runner (24 tiles)
│   │   ├── cat_rug_02.py                                                 # 50x70 Afternoon Cat Carpet + Wooden Parlor Floor (35 tiles)
│   │   ├── lace_03.py                                                    # 50x50 8-Fold Parlor Lace Cover (25 tiles)
│   │   ├── folded_rug_04.py                                              # 40x60 Turned-Corner Kilim (24 tiles)
│   │   ├── usak_rug_07.py                                                # 50x60 Sunlit Usak Carpet (30 tiles)
│   │   ├── kanavice_08.py                                                # 40x50 Embroidered Linen Runner (20 tiles)
│   │   ├── quilt_05.py                                                   # 60x60 Grand Patchwork Quilt (36 tiles)
│   │   ├── caput_kilim_09.py                                             # 40x70 Balcony Rag Kilim + Karo Cini Mosaic Floor (28 tiles)
│   │   ├── family_carpet_06.py                                           # 50x70 Upstairs Parlor Carpet (35 tiles)
│   │   ├── deer_tapestry_10.py                                           # 90x60 Stag Wall Tapestry — Grand Finale (24 × 15x15 tiles + hand-knotted plush wool completedArt)
│   │   ├── memories.py                                                   # Eighteen standalone figured memories (14 × 10x10 + late 10x15 & 15x10)
│   │   └── secrets.py                                                    # Ten balcony parapet secrets (secret-01..09 15x15 + secret-10 30x30 90s Color CRT TV finale)
│   └── tests/
│       ├── test_palette_and_grid.py
│       ├── test_solver.py
│       ├── test_recipes_part1.py
│       ├── test_recipes_part2.py
│       ├── test_recipes_new.py
│       └── test_portfolio.py
├── portfolio/
│   ├── palette.json                                                      # Canonical 20-code Classic Wool palette export
│   ├── manifest.json                                                     # Ordered Season 1 catalog index (28 pieces / 299 tiles + 10 secrets)
│   ├── season-01/*.json                                                  # 28 engine-agnostic trilingual piece JSON files
│   └── secrets/*.json                                                    # 10 engine-agnostic trilingual balcony secret JSON files (9 × 15x15 + 1 × 30x30)
├── viewer/
│   ├── index.html                                                        # Zero-server offline Portfolio Viewer & 10x10 Play-Tester
│   └── portfolio-bundle.js                                               # Auto-generated file:// bundle mirror of portfolio/
└── app/                                                                  # Phase 2 Mobile Game Runtime (Vite + TS + Canvas + Capacitor 8)
    ├── package.json / tsconfig.json / capacitor.config.ts / vite.config.ts
    ├── assets/ (icon-only.png, icon-foreground.png, icon-background.png, splash.png)
    ├── ios-templates/PrivacyInfo.xcprivacy                               # Apple iOS Privacy Manifest (UserDefaults CA92.1, no tracking)
    ├── scripts/ (sync-version.mjs, configure-ios.mjs)                    # Single-source SemVer sync & idempotent iOS Info.plist/pbxproj patcher
    ├── android/                                                          # Capacitor 8 Android 16 project (com.cervocraft.linedry, <600dp portrait, v1-v3 signing)
    ├── index.html / public/manifest.webmanifest / public/icons/* / public/art/*  # Ghibli gouache rooftop, workbench, CervoCraft brand WebPs & 6 UI icons
    └── src/
        ├── main.ts                                                       # Bootstrap, offline Fraunces+Nunito fonts, reactive store sync, lifecycle & web-only SW
        ├── vite-env.d.ts                                                 # Ambient Vite env, __APP_VERSION__ & LineDryNative declarations
        ├── brand/cervoCraft.ts                                           # Zero-dependency portable CervoCraft studio brand kit (NokoNotes-ready)
        ├── types/ (portfolio.ts, save.ts)                                # Strict TS contracts (SUPPORTED_LANGUAGES, LocalizedText, PieceCategory, SaveStateV1)
        ├── data/portfolioLoader.ts                                       # Normalized, cached offline JSON loader
        ├── engine/ (nonogram.ts, progression.ts, drafts.ts, whispers.ts) # Pure N×N rules (PuzzleGrid/TargetBits), spoiler-free progression & quiet local whisper planner (zero state/i18n/platform imports)
        ├── state/ (persistence.ts, gameStore.ts)                         # Pure sanitization, GameStore & checksum reconciliation (zero @capacitor/* imports)
        ├── i18n/ (strings.ts, whisperFormatter.ts)                       # Trilingual EN + TR + DE (satisfies-checked), native locale detection & spoiler-free whisper copy
        ├── audio/ (audioEngine.ts, proceduralAudio.ts, musicEngine.ts, audioUtils.ts, generativeMusicBackend.ts, audioFileMusicBackend.ts)
        ├── platform/ (storage.ts, haptics.ts, lifecycle.ts, notifications.ts, purchases.ts, rewardedAds.ts) # Capacitor Preferences/Haptics/StatusBar/Splash/LocalNotifications/NativePurchases/AdMob behind injectable seams
        ├── render/ (colorUtils.ts, monochromeSprite.ts, textileCanvas.ts, rinseEffect.ts, rooftopAssets.ts, rooftopCarouselPhysics.ts, rooftopScene.ts)
        ├── ui/ (router.ts, navigation.ts, whisperCoordinator.ts, purchaseCoordinator.ts, overlays.ts, pieceDisplay.ts, solveLayout.ts, boardPointerController.ts, homeScreen.ts, pieceScreen.ts, solveScreen.ts, html.ts, styles/{tokens,app,base,home,piece-solve,overlays}.css)
        └── tests/                                                        # 17 Vitest suites (incl. 299-tile + 10-secret contract, B&W-to-color sprite helpers, zoom, Rooftop Whispers, Atelier Pack IAP, platform services, Android 16/CI & iOS config)
```

---

## 3. Season 1 Portfolio Summary (28 Pieces, 299 Verified `line_logic` Tiles + 10 Balcony Secrets)

Season 1 hangs **each giant living textile symmetrically centered between two figured memories** (`• ■ •` × 9 between poles), culminating in the **Grand Finale Stag Wall Tapestry (`#28`, `90×60` = `24` × `15×15` tiles)** suspended huge in its own dedicated two-pole bay. All **28/28** pieces ship with matching woven Ghibli `completedArt` WebPs (`app/public/art/pieces/*.webp`) with live rooftop & inspection `Pixel ↔ Illustration` toggling:

- **10 Giant Living Textiles (281 tiles, all `<= 1` empty `[0]` row and `<= 1` empty `[0]` col per tile):**
  - `#2 runner-01` (`40×60`, 24 tiles), `#5 cat-rug-02` (`50×70`, 35 tiles), `#8 lace-03` (`50×50`, 25 tiles), `#11 folded-rug-04` (`40×60`, 24 tiles), `#14 usak-rug-07` (`50×60`, 30 tiles), `#17 kanavice-08` (`40×50`, 20 tiles), `#20 quilt-05` (`60×60`, 36 tiles), `#23 caput-kilim-09` (`40×70`, 28 tiles), `#26 family-carpet-06` (`50×70`, 35 tiles), **`#28 deer-tapestry-10` (`90×60`, `24` × `15×15` tiles, `26%–78%`, dedicated two-pole bay)**.
- **18 Standalone Figured Memories (18 tiles, `32%–48%` fill):**
  - `#1 mem-10` (Wooden Clothespin), `#3 mem-01` (Summer Cinema Ticket), `#4 mem-11` (Olive Soap & Bubbles), `#6 mem-12` (Ball of Ginger Yarn), `#7 mem-03` (Tulip Tea Glass), `#9 mem-13` (Crochet Hook & Spool), `#10 mem-04` (Folded Envelope), `#12 mem-14` (Brass House Key), `#13 mem-07` (Brass Laundry Pin & Tag), `#15 mem-15` (Copper Coffee Pot), `#16 mem-08` (Wooden Embroidery Hoop), `#18 mem-16` (Tailor Scissors), `#19 mem-05` (Striped Mitten), `#21 mem-17` (Mother-of-Pearl Button), `#22 mem-09` (`10×15` Geranium Flowerpot), `#24 mem-18` (`15×10` Enamel Watering Can), `#25 mem-02` (`10×15` Rooftop Antenna & Bird), `#27 mem-19` (`15×10` Knitted House Slipper).

---

## 4. Nonogram Verification Gates (`tools/solver.py`)

Every `10×10` tile MUST pass all six automated checks before `build_portfolio.py` writes outputs:
1. **Exact Tier-1 Line-Logic Solvability (`line_logic`)**: Iterative single-row and single-column bitmask intersection must deduce 100/100 cells with zero guessing or backtracking.
2. **Exact Target Match**: Deduced grid must match `solveMask` bit-for-bit.
3. **Healthy Fill Density**: Strict non-rounded check `22% <= fill <= 78%` per `10×10` tile.
4. **Zero Exact Duplicate Tiles Within a Piece**: Every `10×10` tile inside a piece has a unique exact `solveMask` (mirror/rotated symmetry across opposite sides of a carpet is allowed).
5. **Cutout & Story Metadata Integrity**: No `'X'` cutout cell may be `'1'` in `solveMask`; all `storyDetails[*].tiles` indices must be valid non-boolean ints in range and sync to `tiles[*].isStoryTile`.
6. **Giant Textile Empty-Line Limit (`max_giant_empty_lines = 1`)**: Every `10×10` tile inside a `giant_textile` may have at most **1** completely empty `[0]` row and at most **1** completely empty `[0]` column (standalone `memory` pieces keep natural sky/tabletop margins).

---

## 5. Build, Verify & Inspect Commands

Run from `C:\MUFUKS\Code\LineDryNonogram` (Python 3.12+, zero external pip packages):

```powershell
# Verify all 299 tiles + 10 Balcony Secrets (13 tiles) in memory (dry-run, writes no files)
python tools/build_portfolio.py --verify

# Build and export portfolio/*.json + viewer/portfolio-bundle.js
python tools/build_portfolio.py

# Run complete unit & end-to-end test suite (36 tests)
python -m unittest discover -s tools/tests -v
```

To visually inspect all 28 pieces, toggle `Kare Kare` / `Siyah Çözüm` / `Tam Renkli`, highlight story details, watch rinse timelapses, or play-test any of the 299 tiles or 10 Balcony Secrets (13 tiles), open directly in any browser (no server needed):

```text
file:///C:/MUFUKS/Code/LineDryNonogram/viewer/index.html
```

---

## 6. Phase 2 Mobile Game Runtime (`app/`)

Built with zero UI framework overhead (~38 kB gzipped JS + self-hosted offline **Fraunces** & **Nunito** `latin`/`latin-ext` WOFF2 typography + Studio Ghibli-inspired gouache rooftop, varied rooftop poles, sunlit workbench, seamless watercolor paper & honey-oak wood trim UI textures, hand-inked clothesline crest SVG, and 6 craft UI icon assets) on **Vite 6 + TypeScript 5 + HTML5 Canvas + Web Audio + Capacitor 8**, reading Phase 1's `portfolio/` directly as the single source of truth:

- **4-Screen Meditative Loop (`393×851` portrait primary, safe-area aware):**
  1. **Rooftop Clothesline (`HomeScreen`):** Panoramic hand-painted Anatolian rooftop gouache backdrop with seamless horizontal pan & afternoon-to-dusk glaze, varied rooftop poles, strip-sliced organic cloth wind ripple (`drawFlutteringCloth`) with pinned top hem and billowing skirt, wooden clothespins, twine-tied locked linen bundles (`#2..#28`), 28 rhythmic `• ■ •` pagination dots (giant textiles centered between two memories per bay + `#28` Stag Wall Tapestry hung huge in its own two-pole bay), live rooftop `Piksel Dokuma ↔ İllüstrasyon` toggle (`completedArt`), sequential unlock (`orderIndex 1..28`), and 3-stage spoiler-free titles/subtitles.
  2. **Textile Overview (`PieceScreen`):** Rug-first compact layout on sunlit oak & linen workbench backdrop (`flex: 1 1 auto` textile well), seamless Classic Wool stitching across solved tiles, raw-cloth unsolved tiles with recommended next-tile corner frame, true `1×`/`1.65×` zoom, free tile solve order, single-row horizontally scrollable `storyDetails` pills + ochre pulse, stitched `hemTicket` revealed on completion, and Rinse Replay timelapse. Unsolved `10×10` memories jump straight into the solver; completed memories open a framed keepsake card.
  3. **One-Handed Solver (`SolveScreen`):** Sunlit workbench framing with transparent single-row floating controls revealing bottom workbench details, live corner textile minimap, generous zebra-tinted cells with woven inner seams & 5×5 dividers, immediate per-segment clue dimming (no waiting for `×` marks), axis-locked drag painting with unclamped edge-row/col support, floating stroke-length counter pill, crosshair highlighting, **Grid-Scaled Lives system** (hand-inked Ghibli terracotta hearts scaled to board area — **3 hearts** on `10×10`, **4 hearts** on `10×15`/`15×10`, **5 hearts** on `15×15`; wrong Fill/Cross costs 1 life with terracotta flash + persisted mistake count even across blank-board exits and reloads; running out of lives opens the Restart/Back/Watch-Ad `+1` life modal wired to `@capacitor-community/admob` rewarded video ads with Google official test IDs by default and `ADMOB_APP_ID` / `ADMOB_REWARDED_UNIT_ID` CI secrets for production; optional auto-cross on completed & `[0]` lines), two-tap safe Clear, and **1 free `Hint` per tile** (persisted via `tileHintsUsed`, then AdMob rewarded video ad for `+1` hint).
  4. **Rinse Wave & Hang Ceremony:** Diagonal water-sheen dissolve into Classic Wool colors, spoiler-safe zoomed Story Discovery sheet with woven wool texture, and swaying Piece Hang modal revealing the full `hemTicket` quote.
- **Audio, Music & Trilingual Localization (`en` / `tr` / `de` + `Auto`):**
  - Hybrid thematic music layer (`app/src/audio/musicEngine.ts`) behind `MusicBackend`: active `AudioFileMusicBackend` streaming/looping the original Studio Ghibli × *Alto's Adventure* acoustic soundtrack (`app/public/audio/Terrace_at_Noon.mp3`, full 18 kHz rooftop air + warm 4.6 kHz focus ducking on the Solve screen) with seamless automatic fallback to `GenerativeMusicBackend` (90 BPM E-minor 4-layer procedural soundtrack) if audio decoding ever fails.
  - **Balcony Secrets (`9 × 15×15` + `1 × 30×30` 90s Color CRT TV Finale):** 9 single-tile hand-painted Studio Ghibli keepsakes (`app/public/art/secrets/secret-01.png`..`secret-09.png`) rest on the sunlit stone parapet at exact midpoints between the 9 memory pairs (`slot 0.5..24.5`), crowned by **`secret-10` — 90s Color TV (*90'lar Renkli Televizyon*, `30×30` = `4 × 15×15`, `slot 27.8`)** sitting directly beneath `#28` Stag Wall Tapestry. Multi-tile secrets (`tileCount > 1`) open in the full `PieceScreen` workbench with 4 tile-mapped story details, Art/Pixel toggle, and Rinse Replay, while `revealStyle: 'bw_to_color'` (`app/src/render/monochromeSprite.ts` pixel-level BT.601 warm monochrome, zero `ctx.filter`) transforms the TV quadrant-by-quadrant from black-and-white into full 90s color on both the rooftop parapet and workbench; `secret-10` unlocks automatically for free upon completing Season 1 (`#28`) or early via 1 rewarded ad / Atelier Pack (`✦ 0/10` counter).
  - **CervoCraft Studio Identity & Portable Brand Kit (`com.cervocraft.linedry`):** Zero-dependency `app/src/brand/cervoCraft.ts` + alpha-processed Nano Banana masters (`app/public/art/brand/*.webp` & `docs/brand/*.png`) powering a zero-flash ~1.35s cream **CervoCraft** cold-launch studio bumper flowing seamlessly into the kilim→robin intro (`5.35s` total), stacked `by CervoCraft` topbar signature, and Settings bottom-sheet Warm Terracotta `CERVOCRAFT • INDIE STUDIO •` seal colophon with clickable `cervocraft@gmail.com` support link.
  - **Rooftop Poles, Living Micro-Details, Launch Cinema & Rooftop Journal:** One-shot cold-launch CervoCraft + Ghibli intro (`app/src/render/launchIntroTimeline.ts` + `app/src/ui/launchIntro.ts` + `app/public/art/props/intro-kilim.webp`: zero-flash CervoCraft studio bumper → woven Anatolian kilim close-up → camera pull-back revealing the sunlit rooftop → robin flies in an arc from the kilim onto the left morning TV antenna → seamless dissolve into live `HomeScreen`; tap-to-skip, `reducedMotion`-safe, replayable from Debug Settings, paired with fast Android splash hand-off), **11/11 completely unique Mediterranean poles** (`app/public/art/poles/` — lively hopping/turning morning `antenna-bird` start, 9 distinct interior poles including gently breathing Edison glow on `pole-lamp-post`, breeze-yawing/flipping/trembling rooster on `pole-weathervane`, and breeze-swaying copper `pole-windchime` before `#28`, plus sunset `pole-birdhouse-end` terrace anchor post where the morning robin (`app/public/art/props/robin-homecoming.png`) perches once Season 1 is complete; metal poles bolted onto stone coping, both heavy timber beams wall-clamped to the inner parapet face), distant gliding Ghibli swallows in the upper sky, zero-mistake **Flawless (`✦ Kusursuz`)** tracking (`perfectTiles` on `PieceSaveRecord`, upgradeable via Replay without revoking earned badges), clickable **Rooftop Journal (Çatı Defteri)** atelier statistics modal on the progress/secret pills, clean pot-free `rooftop-panorama.webp`, `28/28` woven Ghibli completed piece artworks (`app/public/art/pieces/*.webp`), organized `app/public/art/{backgrounds,brand,poles,props,pieces,secrets,icons}/` directories, and a debug-only (`vite dev` / Android `ApplicationInfo.FLAG_DEBUGGABLE`, hidden in release APKs & AABs) one-click **"Solve All (28 + 10)"** tool in Settings.
  - **Rooftop Music Mood (`Off | Calm | Lively`):** Single-row zero-shift selector switching smoothly between `Terrace_at_Noon.mp3` (Calm) and `Paper_Planes_at_Dawn.mp3` (Lively) in Settings (`musicMood`), alongside **Wool & Water Sounds** and **Gentle Rooftop Breeze** toggles with automatic pause/resume on backgrounding and AdMob rewarded ads.
  - **Atelier Pack (One-Time Non-Consumable IAP — `atelier_pack`):** Strictly first-party Google Play Billing 7+ & iOS StoreKit 2 via `@capgo/native-purchases@^8` behind `platform/purchases.ts` + `ui/purchaseCoordinator.ts` (zero third-party billing servers; mandatory Android `acknowledgePurchase` & `ITEM_ALREADY_OWNED` recovery; sticky offline-safe entitlement in `SaveStateV1.atelierPackOwned` preserved across all progress resets; bounded startup sync skipping AdMob/UMP completely when owned). Unlocks all 10 Balcony Secrets (including the `30×30` finale TV) immediately, replaces ad-gated hints with unlimited ad-free golden `✦` hints and ad-free `+1` heart continues (preserving 0-mistake Flawless badges), awards a golden **Atelier Supporter** badge in the Rooftop Journal, and includes mandatory **Restore Purchases** + debug-only toggle in Settings.
  - **Rooftop Whispers (Guilt-Free Local Notifications):** Strictly on-device `@capacitor/local-notifications@^8` reminders behind `platform/notifications.ts`, pure `engine/whispers.ts`, `i18n/whisperFormatter.ts`, and `ui/whisperCoordinator.ts` — invited once via a calm modal after hanging the first piece (plus Settings toggle with live OS-revoked detection & Debug 5s test trigger); schedules at most 2 quiet-evening (`19:00` local) whispers at `+3d` (contextual & strictly spoiler-free for unsolved memories/secrets) and `+10d` (soft closing breeze) before going completely silent; cleared on foreground, deep-linked to the active piece/secret on tap, silenced automatically once all 28 pieces + 10 secrets are complete; declares `POST_NOTIFICATIONS` with `SCHEDULE_EXACT_ALARM` explicitly stripped via `tools:node="remove"` and monochrome terracotta-tinted clothespin status icon (`ic_stat_linedry.xml`).
  - Full `en`, `tr`, and `de` UI + Season 1 & Balcony Secrets localization with `Auto` device-locale detection via `LineDryNative.getLocale()` Android bridge.
- **Offline, Release Hardening & Mobile Packaging:**
  - Single-source versioning in `app/package.json` (`0.4.0` / `versionCode: 400`), synced via `npm run version:sync` (`app/scripts/sync-version.mjs`), injected as `__APP_VERSION__` into Settings, and derived identically in `app/android/app/build.gradle` and `app/scripts/configure-ios.mjs` (`versionCode = major*10000 + minor*100 + patch`).
  - Android 16 (`minSdk 24` / `compileSdk 36` / `targetSdk 36`), AGP `8.13.0`, Gradle `8.14.3`, `android.injected.testOnly=false`, `v1+v2+v3` APK signing, runtime `< 600dp` portrait lock in `MainActivity.onCreate()` (free orientation on tablets/large screens), and Capacitor 8 `SystemBars` (`insetsHandling: 'css'`) edge-to-edge safe areas.
  - Android status bar icons darkened (`android:windowLightStatusBar = true` in `styles.xml`) for crisp visibility over cream topbar; Season 1 completion banner is dismissible (`✕`) per session.
  - R8/ProGuard keep rules in `app/android/app/proguard-rules.pro` preserve `@CapacitorPlugin`, `@PluginMethod`, and `@JavascriptInterface` bridge classes; Android 12+ `Theme.SplashScreen` + `launchAutoHide: true` + non-blocking boot timeout prevent release splash hangs (guarded by `androidReleaseConfig.test.ts`).
  - `app/vite.config.ts` serves `../portfolio/*` live in dev (with path-traversal protection) and copies/verifies all 40 portfolio JSONs (Season 1 + 10 Balcony Secrets) into `app/dist/portfolio/` + generates a deterministic precache `app/dist/sw.js` on build.
  - `src/main.ts` registers `./sw.js` **strictly in production web/PWA mode** (`!Capacitor.isNativePlatform()`), keeping native WebViews cleanly on bundled `dist/` assets.
  - Offline save state (`line_dry_save_v1`, `@capacitor/preferences` on native / `localStorage` on web) reconciles `piece.checksum` safely across content updates without losing completed pieces or corrupting drafts.
  - See [docs/mobile_packaging.md](./mobile_packaging.md) for Android (`.aab`) and iOS (`.ipa`) store packaging steps.

### Phase 2 Commands (Node.js 22+)

```powershell
Set-Location C:\MUFUKS\Code\LineDryNonogram\app

# Verify single-source SemVer sync + run all 17 Vitest suites (141 tests)
npm run version:check
npm test

# Strict TypeScript check + production build (dist/portfolio + dist/sw.js)
npm run build

# Build Capacitor assets & sync Android project
npm run cap:sync

# Live local development server (reads ../portfolio live)
npm run dev
```

---

## 7. Authoring Season 2 & Engine Integration

- **Adding a new piece**: Add a recipe returning `PieceSpec` under `tools/recipes/`, register it in `load_season_01_specs()` (or a new season loader), use non-10-divisible border/field repeat periods (such as `6`, `7`, `11`, `13` px) and hue-shifted Classic Wool shades (`r, b, s, o, t, d`) to prevent duplicate `10×10` tiles and monochrome blobs, and run `python tools/build_portfolio.py --verify` until every tile passes `line_logic`.
- **Automatic Phase 2 consumption**: Run `python tools/build_portfolio.py` to update `portfolio/`; `app/` consumes the updated JSONs automatically in dev and bundles/precaches them cleanly on `npm run build`, while `persistence.ts` safely reconciles updated `checksum` hashes for existing players.

---

## 8. Completed Craft Polish Milestones

- **[Resolved] Grand Finale Parapet Secret (`secret-10`, 4 × `15×15` = `30×30`):** Shipped **90s Color TV (*90'lar Renkli Televizyon*)** directly beneath `#28` Stag Wall Tapestry (`slot 27.8`) with dual unlock (free on Season 1 completion or early via ad / Atelier Pack), `PieceScreen` multi-tile workbench flow, 4 localized story details, and quadrant-by-quadrant B&W → color reveal on both rooftop and workbench.
- **[Resolved] Stag Wall Tapestry Illustration Upgrade (`#28`):** Re-wove `app/public/art/pieces/deer-tapestry-10.webp` (`900×600` RGBA) with authentic hand-knotted plush Anatolian wool pile across the entire landscape and border plus cleanly alpha-extracted hand-knotted cream wool fringe tassels.
