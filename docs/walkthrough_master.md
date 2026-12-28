# Line Dry: Nonogram — Master Architecture & Portfolio Walkthrough

## 1. Project Overview

**Line Dry: Nonogram** (short home-screen title: **Line Dry**) is a zero-pressure, meditative mobile nonogram game targeting global Google Play & App Store release (`en` + `tr`). Players solve thumb-friendly monochrome `10×10` tiles; each completed tile dissolves via a soft rinse wave into warm **Classic Wool (`Klasik Yün`, 20 curated hue-shifted yarn codes)** colors and locks into a monumental woven textile (`40×50` to `50×70` / `60×60`) hung on an apartment rooftop clothesline between bent aluminum TV antennas.

- **Phase 1 (`tools/`, `portfolio/`, `viewer/`):** Engine-agnostic, mathematically verified Season 1 puzzle portfolio (**18 pieces, 266 verified `line_logic` `10×10` tiles**) and offline authoring/inspection pipeline.
- **Phase 2 (`app/`):** Complete offline-first mobile game runtime built with **Vite + TypeScript + HTML5 Canvas + Web Audio API + Capacitor 7** (`en` + `tr`, `393×851` one-handed mobile ergonomics, 4-screen loop, procedural foley + rooftop breeze, native Haptics, checksum-safe offline save state, and web-only PWA precache Service Worker).

---

## 2. Repository Structure

```text
C:\MUFUKS\Code\LineDryNonogram\
├── .github/workflows/
│   ├── android-apk.yml                                                   # CI: Phase 1/2 verify + Capacitor Android APK/AAB + optional Release
│   └── release-android.yml                                               # Auto-publishes naked .apk to GitHub Releases on v* tags
├── docs/
│   ├── walkthrough_master.md                                             # This master reference
│   ├── mobile_packaging.md                                               # Android (.aab) & iOS (.ipa) Capacitor packaging guide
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
│   ├── palette.py                                                        # Canonical 20-code Classic Wool palette
│   ├── grid_utils.py                                                     # Drawing, shadow, 8-fold symmetry, sunbeam, clues, SHA-256
│   ├── solver.py                                                         # Exact 10x10 bitmask line-logic solver & 5-gate validator
│   ├── build_portfolio.py                                                # Verification CLI (--verify) & dual exporter
│   ├── recipes/
│   │   ├── __init__.py                                                   # Ordered Season 1 loader (orderIndex 1..18)
│   │   ├── runner_01.py                                                  # 40x60 Crimson-Wine Hallway Runner (24 tiles)
│   │   ├── cat_rug_02.py                                                 # 50x70 Afternoon Cat Carpet + Wooden Parlor Floor (35 tiles)
│   │   ├── lace_03.py                                                    # 50x50 8-Fold Parlor Lace Cover (25 tiles)
│   │   ├── folded_rug_04.py                                              # 40x60 Turned-Corner Kilim (24 tiles)
│   │   ├── usak_rug_07.py                                                # 50x60 Sunlit Usak Carpet (30 tiles)
│   │   ├── kanavice_08.py                                                # 40x50 Embroidered Linen Runner (20 tiles)
│   │   ├── quilt_05.py                                                   # 60x60 Grand Patchwork Quilt (36 tiles)
│   │   ├── caput_kilim_09.py                                             # 40x70 Balcony Rag Kilim + Karo Cini Mosaic Floor (28 tiles)
│   │   ├── family_carpet_06.py                                           # 50x70 Upstairs Parlor Carpet — Finale (35 tiles)
│   │   └── memories.py                                                   # Nine 10x10 standalone figured memories (mem-01..09)
│   └── tests/
│       ├── test_palette_and_grid.py
│       ├── test_solver.py
│       ├── test_recipes_part1.py
│       ├── test_recipes_part2.py
│       ├── test_recipes_new.py
│       └── test_portfolio.py
├── portfolio/
│   ├── palette.json                                                      # Canonical 20-code Classic Wool palette export
│   ├── manifest.json                                                     # Ordered Season 1 catalog index (18 pieces / 266 tiles)
│   └── season-01/*.json                                                  # 18 engine-agnostic bilingual piece JSON files
├── viewer/
│   ├── index.html                                                        # Zero-server offline Portfolio Viewer & 10x10 Play-Tester
│   └── portfolio-bundle.js                                               # Auto-generated file:// bundle mirror of portfolio/
└── app/                                                                  # Phase 2 Mobile Game Runtime (Vite + TS + Canvas + Capacitor 7)
    ├── package.json / tsconfig.json / capacitor.config.ts / vite.config.ts
    ├── assets/ (icon-only.png, icon-foreground.png, icon-background.png, splash.png)
    ├── android/                                                          # Capacitor 7 Android project (com.mufuks.linedry, portrait lock, signing)
    ├── index.html / public/manifest.webmanifest / public/icons/* / public/art/*  # Ghibli gouache rooftop, workbench & 6 UI icons (~513 KB)
    └── src/
        ├── main.ts                                                       # Bootstrap, offline Fraunces+Nunito fonts, lifecycle & web-only SW
        ├── types/ (portfolio.ts, save.ts)                                # Strict TS contracts mirroring Phase 1 JSON & SaveStateV1
        ├── data/portfolioLoader.ts                                       # Cached offline JSON loader
        ├── engine/ (nonogram.ts, progression.ts)                         # Pure 10x10 rules, Soft-Touch/Pure, spoiler-free progression
        ├── state/ (persistence.ts, gameStore.ts)                         # Preferences/localStorage adapter & checksum reconciliation
        ├── i18n/strings.ts                                               # Complete EN + TR localization & locale detection
        ├── audio/ (audioEngine.ts, proceduralAudio.ts)                   # Zero-asset Web Audio foley & toggleable rooftop breeze
        ├── platform/ (haptics.ts, lifecycle.ts)                          # Capacitor Haptics, StatusBar, SplashScreen, Android Back
        ├── render/ (textileCanvas.ts, rinseEffect.ts, rooftopScene.ts)   # Pixel textile, diagonal rinse wave, swaying rooftop line
        ├── ui/ (router.ts, overlays.ts, homeScreen.ts, pieceScreen.ts, solveScreen.ts, html.ts, styles/*)
        └── tests/                                                        # 5 Vitest suites (26 tests, including 266-tile Phase 1 contract check)
```

---

## 3. Season 1 Portfolio Summary (18 Pieces, 266 Verified `10×10` Tiles)

Nine giant living textiles with distinct color moods, weave craft, and floor-escaping asymmetrical framing alternate with nine standalone `10×10` figured memories, culminating in the family's own upstairs parlor carpet (`17`) and closing the shop shutter (`18`):

| Order | ID | Kind | Size | Tiles | Fill % (min / avg / max) | Ground & Living Details / Subject |
|------:|----|------|------|------:|--------------------------|-----------------------------------|
| 1 | `runner-01` | Giant | `40×60` | 24 | 31% / 41.2% / 47% | **Crimson-Wine field**; angled sage house slipper `(0,0)`; organic iron burn + stitched curtain patch `(3,4)–(3,5)` |
| 2 | `mem-01` | Memory | `10×10` | 1 | 34% | Notched open-air summer cinema ticket stub with perforation |
| 3 | `cat-rug-02` | Giant | `50×70` | 35 | 26% / 44.5% / 70% | **Indigo diamond-weave field + extended warm oak parlor floorboards**; sleeping ginger tabby cat `(2,3)–(3,4)`; floor reading glasses `(0,6)–(1,6)` & rolled crimson yarn cat toy with trailing thread `(2,6)–(4,6)` |
| 4 | `mem-02` | Memory | `10×10` | 1 | 42% | Tilted rooftop TV antenna & perched red-breasted songbird |
| 5 | `lace-03` | Giant | `50×50` | 25 | 31% / 49.8% / 68% | **8-fold symmetric ivory filet lace** on dark parlor table; organic outer-rim scalloped rose yarn shift + ochre knot; handled teacup, hook & thimble, folded napkin, wound rose yarn ball |
| 6 | `mem-03` | Memory | `10×10` | 1 | 32% | Pinched-waist Turkish tulip tea glass on saucer with curling steam |
| 7 | `folded-rug-04` | Giant | `40×60` | 24 | 34% / 49.3% / 68% | **Anatolian flat-weave kilim**; dog-eared folded corner showing airy reverse weave `(0,4)–(1,5)`, wooden floorboards, antique iron key & centered wax-sealed envelope |
| 8 | `mem-04` | Memory | `10×10` | 1 | 44% | Sealed yellowed envelope with symmetrical 45° V-flap & centered crimson wax seal |
| 9 | `usak-rug-07` | Giant | `50×60` | 30 | 38% / 48.0% / 68% | **Sunlit madder-crimson Star-Uşak**; diagonal afternoon window sunbeam panes with mullion shadow, broken tea ring `(3,3)`, frayed vertical warp fringe `(0,5)` |
| 10 | `mem-07` | Memory | `10×10` | 1 | 34% | Horizontal chamfered cotton laundry tag with brass safety pin |
| 11 | `kanavice-08` | Giant | `40×50` | 20 | 25% / 33.2% / 44% | **Bright natural ivory linen**; cross-stitch (*kanaviçe*) spiral rose & olive-leaf garland, diagonal vintage steel scissors `(1,3), (0,4)–(1,4)`, unfinished rose with silver needle `(3,0)` |
| 12 | `mem-08` | Memory | `10×10` | 1 | 41% | Wooden embroidery hoop with brass screw, tucked threaded needle & rosebud |
| 13 | `quilt-05` | Giant | `60×60` | 36 | 37% / 47.4% / 66% | **Multi-tone indigo/pine/wine patchwork** with 1px stitched seams; 34 classic blocks; child's embroidered apartment `(3,3)`; hourglass wooden thread spool & two buttons `(0,5)` |
| 14 | `mem-05` | Memory | `10×10` | 1 | 36% | Fair-Isle knit child's mitten with protruding thumb & attached ribbed ochre cuff |
| 15 | `caput-kilim-09` | Giant | `40×70` | 28 | 25% / 40.6% / 52% | **Sage & ochre rag kilim + extended Anatolian balcony `karo çini` mosaic floor**; two twin-jaw wooden clothespins `(1,0)–(2,0)`; blue enamel watering can `(0,6)–(1,6)` & blooming terracotta geranium pot with fallen crimson petals `(3,5), (2,6)–(3,6)` |
| 16 | `mem-09` | Memory | `10×10` | 1 | 34% | Tapered terracotta flowerpot with sage leaves & crimson geranium bloom |
| 17 | `family-carpet-06` | Giant | `50×70` | 35 | 30% / 42.1% / 72% | **Royal heirloom indigo & wine-border carpet** *(Season 1 Climax)*; `6×6` concrete-pillar cutout with hand-whipped overlock binding `(4,0)`; naturally staggered pair of parked house slippers `(3,6)–(4,6)` |
| 18 | `mem-06` | Memory | `10×10` | 1 | 37% | Half-pulled corrugated metal shop shutter & detached iron key with fluttering crimson ribbon *(Finale)* |

---

## 4. Nonogram Verification Gates (`tools/solver.py`)

Every `10×10` tile MUST pass all five automated checks before `build_portfolio.py` writes outputs:
1. **Exact Tier-1 Line-Logic Solvability (`line_logic`)**: Iterative single-row and single-column bitmask intersection must deduce 100/100 cells with zero guessing or backtracking.
2. **Exact Target Match**: Deduced grid must match `solveMask` bit-for-bit.
3. **Healthy Fill Density**: Strict non-rounded check `22% <= fill <= 78%` per `10×10` tile (`[0]` outer margin/cutout lines allowed).
4. **Zero Exact Duplicate Tiles Within a Piece**: Every `10×10` tile inside a piece has a unique exact `solveMask` (mirror/rotated symmetry across opposite sides of a carpet is allowed).
5. **Cutout & Story Metadata Integrity**: No `'X'` cutout cell may be `'1'` in `solveMask`; all `storyDetails[*].tiles` indices must be valid non-boolean ints in range and sync to `tiles[*].isStoryTile`.

---

## 5. Build, Verify & Inspect Commands

Run from `C:\MUFUKS\Code\LineDryNonogram` (Python 3.12+, zero external pip packages):

```powershell
# Verify all 266 tiles in memory (dry-run, writes no files)
python tools/build_portfolio.py --verify

# Build and export portfolio/*.json + viewer/portfolio-bundle.js
python tools/build_portfolio.py

# Run complete unit & end-to-end test suite
python -m unittest discover -s tools/tests -v
```

To visually inspect all 18 pieces, toggle `Kare Kare` / `Siyah Çözüm` / `Tam Renkli`, highlight story details, watch rinse timelapses, or play-test any of the 266 `10×10` tiles, open directly in any browser (no server needed):

```text
file:///C:/MUFUKS/Code/LineDryNonogram/viewer/index.html
```

---

## 6. Phase 2 Mobile Game Runtime (`app/`)

Built with zero UI framework overhead (~32 kB gzipped JS + self-hosted offline **Fraunces** & **Nunito** `latin`/`latin-ext` WOFF2 typography + ~513 KB Studio Ghibli-inspired gouache rooftop, sunlit workbench, and 6 craft UI icon assets) on **Vite 6 + TypeScript 5 + HTML5 Canvas + Web Audio + Capacitor 7**, reading Phase 1's `portfolio/` directly as the single source of truth:

- **4-Screen Meditative Loop (`393×851` portrait primary, safe-area aware):**
  1. **Rooftop Clothesline (`HomeScreen`):** Panoramic hand-painted Anatolian rooftop gouache backdrop with seamless horizontal pan & afternoon-to-dusk glaze, grounded bent aluminum TV antennas with perched songbird, wooden clothespins, twine-tied locked linen bundles (`#2..#18`), live hybrid previews, sequential unlock (`orderIndex 1..18`), and 3-stage spoiler-free titles/subtitles.
  2. **Textile Overview (`PieceScreen`):** Sunlit oak & linen workbench backdrop, seamless Classic Wool stitching across solved tiles, raw-cloth unsolved tiles with draft markers, true `1×`/`1.65×` zoom, free tile solve order, discoverable `storyDetails` pills + ochre pulse, locked/revealed stitched `hemTicket`, and Rinse Replay timelapse. Unsolved `10×10` memories jump straight into the solver; completed memories open a framed keepsake card.
  3. **One-Handed `10×10` Solver (`SolveScreen`):** Sunlit workbench framing, live corner textile minimap, generous zebra-tinted `~31px` cells, per-segment edge-anchored clue dimming, axis-locked drag painting with unclamped edge-row/col support, floating stroke-length counter pill, crosshair highlighting, Soft-Touch default (zero hearts/penalties, gentle nudge + one-time reassuring tip + auto-cross on completed & `[0]` lines) + Pure Paper-and-Pencil toggle (`Soft Check`), 50-step stroke Undo, two-tap safe Clear, and calm unlimited `Hint`.
  4. **Rinse Wave & Hang Ceremony:** Diagonal water-sheen dissolve into Classic Wool colors, spoiler-safe zoomed Story Discovery sheet, and swaying Piece Hang modal revealing the full `hemTicket` quote.
- **Offline & Mobile Packaging:**
  - `app/vite.config.ts` serves `../portfolio/*` live in dev (with path-traversal protection) and copies/verifies all 20 portfolio JSONs into `app/dist/portfolio/` + generates a deterministic precache `app/dist/sw.js` on build.
  - `src/main.ts` registers `./sw.js` **strictly in production web/PWA mode** (`!Capacitor.isNativePlatform()`), keeping native WebViews cleanly on bundled `dist/` assets.
  - Offline save state (`line_dry_save_v1`, `@capacitor/preferences` on native / `localStorage` on web) reconciles `piece.checksum` safely across content updates without losing completed pieces or corrupting drafts.
  - See [docs/mobile_packaging.md](./mobile_packaging.md) for Android (`.aab`) and iOS (`.ipa`) store packaging steps.

### Phase 2 Commands (Node.js 22+)

```powershell
Set-Location C:\MUFUKS\Code\LineDryNonogram\app

# Run all 5 Vitest unit & 266-tile contract test suites
npm test

# Strict TypeScript check + production build (dist/portfolio + dist/sw.js)
npm run build

# Live local development server (reads ../portfolio live)
npm run dev

# Preview production offline build locally
.\node_modules\.bin\vite.cmd preview --host 127.0.0.1 --port 4173 --strictPort
```

---

## 7. Authoring Season 2 & Engine Integration

- **Adding a new piece**: Add a recipe returning `PieceSpec` under `tools/recipes/`, register it in `load_season_01_specs()` (or a new season loader), use non-10-divisible border/field repeat periods (such as `6`, `7`, `11`, `13` px) and hue-shifted Classic Wool shades (`r, b, s, o, t, d`) to prevent duplicate `10×10` tiles and monochrome blobs, and run `python tools/build_portfolio.py --verify` until every tile passes `line_logic`.
- **Automatic Phase 2 consumption**: Run `python tools/build_portfolio.py` to update `portfolio/`; `app/` consumes the updated JSONs automatically in dev and bundles/precaches them cleanly on `npm run build`, while `persistence.ts` safely reconciles updated `checksum` hashes for existing players.
