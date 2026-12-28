# Line Dry: Nonogram — Master Architecture & Portfolio Walkthrough

## 1. Project Overview

**Line Dry: Nonogram** (short home-screen title: **Line Dry**) is a zero-pressure, meditative mobile nonogram game targeting global Google Play & App Store release (`en` + `tr`). Players solve thumb-friendly monochrome `10×10` tiles; each completed tile dissolves via a soft rinse wave into warm **Classic Wool (`Klasik Yün`, 20 curated hue-shifted yarn codes)** colors and locks into a monumental woven textile (`40×50` to `50×70` / `60×60`) hung on an apartment rooftop clothesline between bent aluminum TV antennas.

Phase 1 (this repository) delivers the **engine-agnostic, mathematically verified Season 1 puzzle portfolio** (18 pieces, 266 verified `10×10` tiles) and authoring pipeline so any future mobile runtime (PWA/Capacitor, Flutter, Unity, Godot) can consume verified static JSON directly without risking unsolvable puzzles.

---

## 2. Repository Structure

```text
C:\MUFUKS\Code\LineDryNonogram\
├── docs/
│   ├── walkthrough_master.md                                             # This master reference
│   └── superpowers/
│       ├── specs/
│       │   ├── 2026-12-28-line-dry-portfolio-design.md
│       │   └── 2026-12-28-season-01-pixel-art-overhaul-and-expansion-design.md
│       └── plans/
│           ├── 2026-12-28-line-dry-season-01-portfolio.md
│           └── 2026-12-28-season-01-pixel-art-overhaul-and-expansion.md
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
└── viewer/
    ├── index.html                                                        # Zero-server offline Portfolio Viewer & 10x10 Play-Tester
    └── portfolio-bundle.js                                               # Auto-generated file:// bundle mirror of portfolio/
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

## 6. Authoring Season 2 & Engine Integration

- **Adding a new piece**: Add a recipe returning `PieceSpec` under `tools/recipes/`, register it in `load_season_01_specs()` (or a new season loader), use non-10-divisible border/field repeat periods (such as `6`, `7`, `11`, `13` px) and hue-shifted Classic Wool shades (`r, b, s, o, t, d`) to prevent duplicate `10×10` tiles and monochrome blobs, and run `python tools/build_portfolio.py --verify` until every tile passes `line_logic`.
- **Consuming from a mobile runtime (Flutter / PWA / Unity / Godot)**: Read `portfolio/palette.json` (20 Classic Wool codes) and `portfolio/manifest.json`, then load each `portfolio/season-01/<id>.json`. Use `solveMask` and precomputed `tiles[*].rowClues`/`colClues` for gameplay, `colorGrid` for the post-rinse reveal, and `checksum` to guard player save states across content updates.
