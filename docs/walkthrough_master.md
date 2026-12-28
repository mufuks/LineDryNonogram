# Line Dry: Nonogram — Master Architecture & Portfolio Walkthrough

## 1. Project Overview

**Line Dry: Nonogram** (short home-screen title: **Line Dry**) is a zero-pressure, meditative mobile nonogram game targeting global Google Play & App Store release (`en` + `tr`). Players solve thumb-friendly monochrome `10×10` tiles; each completed tile dissolves via a soft rinse wave into warm **Classic Wool (`Klasik Yün`)** colors and locks into a monumental woven textile (`40×60` to `50×70` / `60×60`) hung on an apartment rooftop clothesline between bent aluminum TV antennas.

Phase 1 (this repository) delivers the **engine-agnostic, mathematically verified Season 1 puzzle portfolio** and authoring pipeline so any future mobile runtime (PWA/Capacitor, Flutter, Unity, Godot) can consume verified static JSON directly without risking unsolvable puzzles.

---

## 2. Repository Structure

```text
C:\MUFUKS\Code\LineDryNonogram\
├── docs/
│   ├── walkthrough_master.md                           # This master reference
│   └── superpowers/
│       ├── specs/2026-12-28-line-dry-portfolio-design.md
│       └── plans/2026-12-28-line-dry-season-01-portfolio.md
├── tools/
│   ├── palette.py                                      # Canonical 14-code Classic Wool palette
│   ├── grid_utils.py                                   # Drawing primitives, solveMask derivation, clues, SHA-256
│   ├── solver.py                                       # Exact 10x10 bitmask line-logic solver & 5-gate validator
│   ├── build_portfolio.py                              # Verification CLI (--verify) & dual exporter
│   ├── recipes/
│   │   ├── __init__.py                                 # Ordered Season 1 loader (orderIndex 1..12)
│   │   ├── runner_01.py                                # 40x60 Hallway Runner (24 tiles)
│   │   ├── cat_rug_02.py                               # 50x60 Afternoon Cat Carpet (30 tiles)
│   │   ├── lace_03.py                                  # 50x50 Parlor Lace Cover (25 tiles)
│   │   ├── folded_rug_04.py                            # 40x60 Turned-Corner Kilim (24 tiles)
│   │   ├── quilt_05.py                                 # 60x60 Grand Patchwork Quilt (36 tiles)
│   │   ├── family_carpet_06.py                         # 50x70 Upstairs Parlor Carpet (35 tiles)
│   │   └── memories.py                                 # Six 10x10 standalone figured memories (mem-01..06)
│   └── tests/
│       ├── test_palette_and_grid.py
│       ├── test_solver.py
│       ├── test_recipes_part1.py
│       ├── test_recipes_part2.py
│       └── test_portfolio.py
├── portfolio/
│   ├── palette.json                                    # Canonical Classic Wool palette export
│   ├── manifest.json                                   # Ordered Season 1 catalog index & checksums
│   └── season-01/*.json                                # 12 engine-agnostic bilingual piece JSON files
└── viewer/
    ├── index.html                                      # Zero-server offline Portfolio Viewer & 10x10 Play-Tester
    └── portfolio-bundle.js                             # Auto-generated file:// bundle mirror of portfolio/
```

---

## 3. Season 1 Portfolio Summary (180 Verified `10×10` Tiles)

Giant living textiles alternate with short standalone `10×10` memories. Each giant piece pairs calming woven rhythm with lived-in floor/home details so multi-evening carpets never feel repetitive:

| Order | ID | Kind | Size | Tiles | Fill % (min / avg / max) | Living Details / Subject |
|------:|----|------|------|------:|--------------------------|--------------------------|
| 1 | `runner-01` | Giant | `40×60` | 24 | 28% / 51.0% / 71% | Kicked knitted slipper `(0,0)`; iron burn + striped curtain patch `(3,4)–(3,5)` |
| 2 | `mem-01` | Memory | `10×10` | 1 | 30% | Open-air summer cinema ticket stub |
| 3 | `cat-rug-02` | Giant | `50×60` | 30 | 32% / 56.6% / 77% | Curled sleeping ginger tabby cat `(2,3)–(3,4)`; dropped reading glasses `(0,5)–(1,5)` |
| 4 | `mem-02` | Memory | `10×10` | 1 | 42% | Bent rooftop TV antenna & songbird |
| 5 | `lace-03` | Giant | `50×50` | 25 | 37% / 53.7% / 68% | Cream-to-rose yarn shift + ochre knot `(3,3)–(4,4)`; 4 tabletop props (teacup saucer, crochet hook & thimble, linen napkin, rose yarn spool) |
| 6 | `mem-03` | Memory | `10×10` | 1 | 44% | Tulip tea glass on saucer with steam |
| 7 | `folded-rug-04` | Giant | `40×60` | 24 | 36% / 54.7% / 70% | Dog-eared folded corner `(0,4)–(1,5)` exposing warm floorboards, iron cellar key & yellowed envelope |
| 8 | `mem-04` | Memory | `10×10` | 1 | 39% | Sealed yellowed envelope with red corner stamp |
| 9 | `quilt-05` | Giant | `60×60` | 36 | 29% / 41.7% / 73% | 34 distinct geometric patchwork blocks; child's embroidered apartment `(3,3)`; thread spool & buttons `(0,5)` |
| 10 | `mem-05` | Memory | `10×10` | 1 | 46% | Single striped wool child's mitten |
| 11 | `family-carpet-06` | Giant | `50×70` | 35 | 37% / 54.2% / 76% | `6×6` concrete-pillar corner cutout with overlock binding `(4,0)`; parked pair of house slippers `(3,6)–(4,6)` |
| 12 | `mem-06` | Memory | `10×10` | 1 | 37% | Half-pulled corrugated shop shutter & ribbon-tied key |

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
# Verify all 180 tiles in memory (dry-run, writes no files)
python tools/build_portfolio.py --verify

# Build and export portfolio/*.json + viewer/portfolio-bundle.js
python tools/build_portfolio.py

# Run complete unit & end-to-end test suite
python -m unittest discover -s tools/tests -v
```

To visually inspect carpets, toggle `Kare Kare` / `Siyah Çözüm` / `Tam Renkli`, highlight story details, watch rinse timelapses, or play-test any of the 180 `10×10` tiles, open directly in any browser (no server needed):

```text
file:///C:/MUFUKS/Code/LineDryNonogram/viewer/index.html
```

---

## 6. Authoring Season 2 & Engine Integration

- **Adding a new piece**: Add a recipe returning `PieceSpec` under `tools/recipes/`, register it in `load_season_01_specs()` (or a new season loader), use non-10-divisible border/field repeat periods (such as `6`, `7`, `11`, `12` px) to prevent duplicate `10×10` tiles, and run `python tools/build_portfolio.py --verify` until every tile passes `line_logic`.
- **Consuming from a mobile runtime (Flutter / PWA / Unity / Godot)**: Read `portfolio/palette.json` and `portfolio/manifest.json`, then load each `portfolio/season-01/<id>.json`. Use `solveMask` and precomputed `tiles[*].rowClues`/`colClues` for gameplay, `colorGrid` for the post-rinse reveal, and `checksum` to guard player save states across content updates.
