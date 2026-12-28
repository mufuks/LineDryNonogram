# Line Dry: Nonogram — Season 1 Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (default per User Rule 15, with independent `research` subagent review at each Milestone gate before committing) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify the complete 180-puzzle Season 1 portfolio for **Line Dry: Nonogram** (6 monumental `40×60`–`60×60` living woven textiles + 6 `10×10` figured memories), exported as engine-agnostic bilingual JSON plus a zero-server local Portfolio Viewer & `10×10` Play-Tester inside `C:\MUFUKS\Code\LineDryNonogram`.

**Architecture:** Deterministic Python 3.12 recipes generate `colorGrid` and decoupled `solveMask` matrices for each piece. A strict line-logic nonogram solver gate verifies every single `10×10` tile for 100% no-guess solvability, healthy fill density, zero cutout fills, and zero exact-duplicate tiles within a piece before writing clean static JSON packs (`portfolio/`) and a `file://`-loadable JS bundle (`viewer/portfolio-bundle.js`) consumed by a dependency-free `viewer/index.html`.

**Tech Stack:** Python 3.12 (standard library only: `unittest`, `json`, `hashlib`, `pathlib`, `dataclasses`), vanilla HTML5 / CSS / Canvas / ES6 JS (zero external runtime or CDN dependencies).

**Spec:** `docs/superpowers/specs/2026-12-28-line-dry-portfolio-design.md`

## Global Constraints

- App Title: `Line Dry: Nonogram` (short label: `Line Dry`), workspace root `C:\MUFUKS\Code\LineDryNonogram`.
- Tile dimensions: Every playable puzzle tile is strictly `10×10` (`tileSize = 10`).
- Solver gate: Every `10×10` tile MUST be 100% solved by pure row/column line-logic intersection alone (`solverTier = "line_logic"`, zero guessing or backtracking) and match `solveMask` bit-for-bit.
- Fill density: Every `10×10` tile MUST contain `22` to `78` filled cells (`22%–78%`).
- Uniqueness per piece: Zero exact-duplicate `10×10` `solveMask` grids within any single piece; mirrored or rotated counterparts across opposite sides of symmetric textiles are allowed.
- Palette: Locked Classic Wool (`Klasik Yün`) 14-code palette (`B, D, R, P, W, w, G, g, S, C, c, F, f, X`) + monochrome solve tones (`#232629`, `#e3dccd`, `#f5f0e6`).
- Language: English in all code, filenames, schema keys, tests, and docs; bilingual (`en` and `tr`) piece titles, subtitles, `hemTicket`, and `storyDetails`; Turkish UI labels in `viewer/index.html`.
- Dependencies: Python 3.12 stdlib only; `viewer/index.html` opens directly via `file://` with zero server and zero CDN dependency.
- Git discipline (User Rule 0): Local molecular commits at verified Milestone gates only; never `git push`.

## Review Focus

1. **Ambiguous switching-component `10×10` grid (`1 0 / 0 1`)**: Admits multiple solutions despite clean clues — `solve_tile_line_logic` MUST return `solved=False` with the exact unsolved cell coordinates (pinned in Task 2 `test_solver_rejects_ambiguous_switching_component`).
2. **All-zero outer edge line (`[0]` clue)** on fringe margins or `family-carpet-06`'s `6×6` pillar cutout: Solver MUST propagate `[0]` rows/columns cleanly to all-empty without stalling, while still enforcing `22%–78%` tile density (pinned in Task 2 `test_solver_handles_all_zero_edge_lines`).
3. **Cutout (`X`) cell marked `'1'` in `solveMask`**: Invalidates bare floor/cutout margin — `validate_piece` MUST reject any coordinate where `colorGrid[r][c] == 'X'` and `solveMask[r][c] == '1'` (pinned in Task 2 `test_validate_piece_rejects_filled_cutout_cell`).
4. **Out-of-range `storyDetails[*].tiles` or unsynced `isStoryTile` flag**: Misaligned story highlights break the viewer and game triggers — `validate_piece` MUST reject invalid tile indices and verify `isStoryTile` matches `storyDetails` union (pinned in Task 2 `test_validate_piece_checks_story_detail_tile_bounds`).
5. **Zero-server `file://` loading & drag-paint edge cases in `viewer/index.html`**: Direct `file://` load must work without CORS errors, releasing pointer outside the `10×10` grid must end drag cleanly, and puzzle completion must ignore `X` cross-marks on empty cells (pinned in Task 6 verification checks and browser inspection in Task 7).

---

## Milestone 1: Core Palette, Grid Utilities & Exact `10×10` Line-Logic Solver

### Task 1: Workspace Setup, Canonical Classic Wool Palette & Grid Helpers

**Files:**
- Create: `.gitignore`
- Create: `tools/__init__.py`
- Create: `tools/palette.py`
- Create: `tools/grid_utils.py`
- Test: `tools/tests/__init__.py`
- Test: `tools/tests/test_palette_and_grid.py`

**Interfaces:**
- Consumes: Spec Section 5 (exact 14 palette hex codes + monochrome colors).
- Produces:
  - `tools/palette.py`:
    - `PALETTE: dict[str, dict[str, str]]` (keys `B, D, R, P, W, w, G, g, S, C, c, F, f, X`, each with `name`, `hex`, `role`)
    - `MONOCHROME_SURFACE: dict[str, str]` (`filled`, `empty`, `ground`, `cutout`)
    - `export_palette_payload() -> dict`
    - `validate_color_grid(color_grid: list[str]) -> list[str]` (returns list of error messages; empty if valid)
  - `tools/grid_utils.py`:
    - `make_blank(width: int, height: int, fill: str = "B") -> list[list[str]]`
    - `fill_rect(grid: list[list[str]], x: int, y: int, w: int, h: int, code: str) -> None`
    - `set_px(grid: list[list[str]], x: int, y: int, code: str) -> None`
    - `draw_line(grid: list[list[str]], x0: int, y0: int, x1: int, y1: int, code: str) -> None`
    - `stamp_ascii(grid: list[list[str]], x: int, y: int, rows: list[str], transparent: str = ".") -> None`
    - `to_strings(grid: list[list[str]]) -> list[str]`
    - `derive_solve_mask(color_grid: list[str], dark_keys: set[str], overrides: dict[tuple[int, int], str] | None = None) -> list[str]`
    - `compute_line_clues(bits: list[int]) -> list[int]`
    - `slice_tile_bits(solve_mask: list[str], tx: int, ty: int, tile_size: int = 10) -> list[list[int]]`
    - `compute_checksum(color_grid: list[str], solve_mask: list[str]) -> str` (returns `"sha256:<hex>"`)

- [ ] **Step 1: Initialize local git repo and `.gitignore`**

Run in `C:\MUFUKS\Code\LineDryNonogram`: `git init` and write `.gitignore` excluding `__pycache__/`, `*.pyc`, `.pytest_cache/`, `.DS_Store`, `Thumbs.db`.

- [ ] **Step 2: Write failing tests in `tools/tests/test_palette_and_grid.py`**

```python
import unittest
from tools.palette import PALETTE, MONOCHROME_SURFACE, export_palette_payload, validate_color_grid
from tools.grid_utils import (
    make_blank, fill_rect, stamp_ascii, to_strings,
    derive_solve_mask, compute_line_clues, slice_tile_bits, compute_checksum,
)

class TestPaletteAndGrid(unittest.TestCase):
    def test_palette_has_all_14_classic_wool_codes(self):
        expected = {"B", "D", "R", "P", "W", "w", "G", "g", "S", "C", "c", "F", "f", "X"}
        self.assertEqual(set(PALETTE.keys()), expected)
        self.assertEqual(PALETTE["B"]["hex"], "#283d4f")
        self.assertEqual(PALETTE["R"]["hex"], "#a83c2c")
        self.assertEqual(MONOCHROME_SURFACE["filled"], "#232629")

    def test_validate_color_grid_flags_unknown_code_and_ragged_rows(self):
        self.assertEqual(validate_color_grid(["BRW", "XFf"]), [])
        errs = validate_color_grid(["BRZ", "BR"])
        self.assertGreaterEqual(len(errs), 2)

    def test_derive_solve_mask_forces_cutout_zero_and_applies_overrides(self):
        cg = ["BRX", "WGB"]
        mask = derive_solve_mask(cg, {"R", "W"}, overrides={(2, 1): "1"})
        self.assertEqual(mask, ["010", "101"])

    def test_compute_line_clues_and_slice_tile(self):
        self.assertEqual(compute_line_clues([0, 0, 0, 0, 0]), [0])
        self.assertEqual(compute_line_clues([1, 1, 0, 1, 0, 1, 1, 1]), [2, 1, 3])
        mask = ["10" * 10 for _ in range(20)]
        tile = slice_tile_bits(mask, tx=1, ty=1, tile_size=10)
        self.assertEqual(len(tile), 10)
        self.assertEqual(tile[0], [1, 0] * 5)

    def test_checksum_deterministic_with_sha256_prefix(self):
        c1 = compute_checksum(["BR", "WG"], ["10", "01"])
        c2 = compute_checksum(["BR", "WG"], ["10", "01"])
        self.assertTrue(c1.startswith("sha256:"))
        self.assertEqual(c1, c2)
```

- [ ] **Step 3: Run test to verify failure**

Run: `python -m unittest tools/tests/test_palette_and_grid.py -v`
Expected: FAIL (`ModuleNotFoundError: No module named 'tools.palette'`).

- [ ] **Step 4: Implement `tools/palette.py` and `tools/grid_utils.py`**

Implement all exported constants and functions matching the exact signatures above and exact hex codes from Spec Section 5. Note: `derive_solve_mask` always outputs `'0'` for `'X'` unless an explicit override violates it (which Task 2's validator catches!).

- [ ] **Step 5: Run tests to verify pass**

Run: `python -m unittest tools/tests/test_palette_and_grid.py -v`
Expected: PASS (5 tests).

---

### Task 2: Exact `10×10` Line-Logic Nonogram Solver & Piece Verification Gate

**Files:**
- Create: `tools/solver.py`
- Test: `tools/tests/test_solver.py`

**Interfaces:**
- Consumes: `tools/palette.py` (`validate_color_grid`), `tools/grid_utils.py` (`compute_line_clues`, `slice_tile_bits`, `compute_checksum`).
- Produces:
  - `tools/solver.py`:
    - `TileSolveResult` dataclass: `solved: bool`, `deduced: list[list[int]]`, `unsolved_cells: list[tuple[int, int]]`, `iterations: int`, `matches_target: bool`, `fill_percent: int`, `row_clues: list[list[int]]`, `col_clues: list[list[int]]`
    - `solve_tile_line_logic(target_bits: list[list[int]]) -> TileSolveResult`
    - `PieceSpec` dataclass (recipe output contract): `id`, `season`, `order_index`, `kind`, `category`, `title`, `subtitle`, `hem_ticket`, `story_details`, `color_grid`, `solve_mask`
    - `validate_and_compile_piece(spec: PieceSpec, min_fill: int = 22, max_fill: int = 78) -> tuple[dict | None, list[str]]` — enforces all 5 gates (line-logic solvability, exact match, `22%–78%` density, zero exact-duplicate `10×10` `solveMask` tiles within the piece while allowing mirror/rotation, zero filled `'X'` cutout cells, valid `storyDetails` tile bounds & `isStoryTile` sync) and returns `(compiled_json_dict, [])` on pass or `(None, diagnostic_errors)` on failure.

- [ ] **Step 1: Write failing tests in `tools/tests/test_solver.py`**

Include tests pinning Review Focus items #1, #2, #3, #4 plus mirror-vs-duplicate rules:
- `test_solver_solves_unambiguous_10x10_tile`: crisp diamond/border `10×10` solves 100/100 cells with `solved=True, matches_target=True`.
- `test_solver_rejects_ambiguous_switching_component`: `10×10` grid containing an isolated `1 0 / 0 1` ambiguity returns `solved=False` and lists the exact 4 ambiguous coordinates in `unsolved_cells` (Review Focus #1).
- `test_solver_handles_all_zero_edge_lines`: `10×10` tile with row 0 and col 9 completely empty (`[0]` clues) still solves 100/100 cells cleanly (Review Focus #2).
- `test_validate_piece_rejects_filled_cutout_cell`: `PieceSpec` with `'X'` at `(0, 0)` and `'1'` in `solve_mask` returns error mentioning cutout (Review Focus #3).
- `test_validate_piece_rejects_density_out_of_bounds`: tile with `<22` or `>78` filled cells is rejected with tile coordinate diagnostic.
- `test_validate_piece_rejects_exact_duplicate_tile_but_allows_mirror`: `20×10` piece with two byte-identical `10×10` tiles fails; horizontally mirrored `10×10` pair passes.
- `test_validate_piece_checks_story_detail_tile_bounds`: `story_details` pointing to tile index `99` fails; valid index sets `tiles[idx]["isStoryTile"] == True` (Review Focus #4).

- [ ] **Step 2: Run test to verify failure**

Run: `python -m unittest tools/tests/test_solver.py -v`
Expected: FAIL (`ModuleNotFoundError: No module named 'tools.solver'`).

- [ ] **Step 3: Implement `tools/solver.py`**

Algorithm note for `solve_tile_line_logic(target_bits)` (exact & instant for length 10):
- Precompute valid 10-bit integer patterns per clue tuple via simple recursive placement (or cache by `tuple(clue)` over all `0..1023` masks — only 1,024 ints total!).
- Maintain `known_one[r]` and `known_zero[r]` bitmasks per row (and transpose for cols).
- Repeat until convergence: for each line, filter precomputed valid bitmasks consistent with `(mask & known_one) == known_one` and `(mask & known_zero) == 0`; bitwise-AND all consistent masks to get newly deduced 1s, bitwise-OR all consistent masks and invert (masked to 10 bits) to get newly deduced 0s.
- Stop when an entire pass produces no new bits; `solved` is True iff every cell in all 10 rows is known 0 or 1.

- [ ] **Step 4: Run Milestone 1 full test suite**

Run: `python -m unittest discover -s tools/tests -v`
Expected: ALL tests PASS.

- [ ] **Step 5: Milestone 1 Gate — Independent `research` Subagent Review + Molecular Commit**

Dispatch a fresh `research` subagent to audit `tools/palette.py`, `tools/grid_utils.py`, `tools/solver.py`, and tests against Spec Sections 5 & 7. Fix any findings, re-run `python -m unittest discover -s tools/tests -v`, then commit:
```powershell
git add .gitignore docs/ tools/
git commit -m "feat: add Classic Wool palette, grid helpers, and exact 10x10 line-logic solver"
```

---

## Milestone 2: Season 1 Portfolio (6 Living Giant Textiles + 6 Memories = 180 Verified Tiles) & Export Pipeline

### Task 3: Six `10×10` In-Between Figured Memories + First Two Giant Living Textiles (`runner-01`, `cat-rug-02`)

**Files:**
- Create: `tools/recipes/__init__.py`
- Create: `tools/recipes/memories.py` (`build_memories() -> list[PieceSpec]` — `mem-01` through `mem-06`)
- Create: `tools/recipes/runner_01.py` (`build_runner_01() -> PieceSpec` — `40×60`, 24 tiles, iron-burn cotton patch at `(3,4)–(3,5)` + kicked knitted house slipper on `(0,0)`)
- Create: `tools/recipes/cat_rug_02.py` (`build_cat_rug_02() -> PieceSpec` — `50×60`, 30 tiles, curled sleeping ginger tabby cat across `(2,3)–(3,4)` + folded reading glasses at `(0,5)–(1,5)`)
- Test: `tools/tests/test_recipes_part1.py`

**Interfaces:**
- Consumes: `tools/grid_utils.py`, `tools/solver.py` (`PieceSpec`, `validate_and_compile_piece`).
- Produces: `build_memories()`, `build_runner_01()`, `build_cat_rug_02()` — every returned `PieceSpec` passes `validate_and_compile_piece` with zero errors (60 verified `10×10` tiles total in Task 3).

- [ ] **Step 1: Write failing verification test in `tools/tests/test_recipes_part1.py`**

Test that `build_memories()` returns 6 valid `10×10` pieces (`mem-01`..`mem-06` with `order_index` `2, 4, 6, 8, 10, 12`), `build_runner_01()` returns a valid `40×60` (24-tile) piece with `order_index=1` and both story details marked, and `build_cat_rug_02()` returns a valid `50×60` (30-tile) piece with `order_index=3` and both cat & glasses story details marked — all passing `validate_and_compile_piece` with zero errors.

- [ ] **Step 2: Run test to verify failure**

Run: `python -m unittest tools/tests/test_recipes_part1.py -v`
Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Author `memories.py`, `runner_01.py`, and `cat_rug_02.py`**

Key authoring rules from Spec Sections 6 & 7:
- Use non-10-divisible border & field periods (e.g. 6px, 7px, 12px) so adjacent `10×10` border tiles naturally shift and never produce exact duplicates.
- Craft crisp, unmistakable pixel sprites for the 6 memories (cinema ticket, rooftop antenna & bird, tulip tea glass, sealed envelope with stamp, striped mitten, corrugated shop shutter & ribbon key), the kicked slipper + striped iron-burn patch on `runner-01`, and the curled sleeping ginger tabby cat (`C`/`c`/`W`/`D`) + wire reading glasses on `cat-rug-02`.
- Use explicit per-region `solveMask` overrides where needed so the cat, glasses, slipper, and patch silhouette clearly in monochrome AND every single tile satisfies `line_logic` + `22%–78%` density + zero exact duplicates.
- Copy exact bilingual `tr`/`en` hem tickets from Spec Section 6.

- [ ] **Step 4: Run tests and iterate any failing tile diagnostics until 60/60 tiles pass**

Run: `python -m unittest tools/tests/test_recipes_part1.py -v`
Expected: PASS (0 errors across all 60 tiles).

---

### Task 4: Remaining Four Giant Living Textiles (`lace-03`, `folded-rug-04`, `quilt-05`, `family-carpet-06`)

**Files:**
- Create: `tools/recipes/lace_03.py` (`build_lace_03() -> PieceSpec` — `50×50`, 25 tiles, circular scalloped lace + faded-rose yarn shift at `(3,3)–(4,4)` + 4 parlor tabletop corner props: teacup saucer `(0,0)`, crochet hook & thimble `(4,0)`, folded linen napkin corner `(0,4)`, half-used rose yarn spool feeding the pink rim `(4,4)`)
- Create: `tools/recipes/folded_rug_04.py` (`build_folded_rug_04() -> PieceSpec` — `40×60`, 24 tiles, sage/madder/ochre flat-weave kilim + dog-eared folded bottom-left corner `(0,4)–(1,5)` showing pale woven underside, warm wood floorboards `F`/`f`, iron cellar key & yellowed envelope)
- Create: `tools/recipes/quilt_05.py` (`build_quilt_05() -> PieceSpec` — `60×60`, 36 tiles, 18+ distinct geometric `10×10` quilt block motifs with zero exact duplicates + child's embroidered rooftop apartment in `(3,3)` + thread spool & two buttons in `(0,5)`)
- Create: `tools/recipes/family_carpet_06.py` (`build_family_carpet_06() -> PieceSpec` — `50×70`, 35 tiles, double-meander heirloom parlor carpet with triple-nested medallion & finials + `6×6` concrete-pillar corner cutout with thick overlock stitches in `(4,0)` + pair of house slippers parked neatly side by side on bottom-right fringe `(3,6)–(4,6)`)
- Test: `tools/tests/test_recipes_part2.py`

**Interfaces:**
- Consumes: `tools/grid_utils.py`, `tools/solver.py`.
- Produces: `build_lace_03()`, `build_folded_rug_04()`, `build_quilt_05()`, `build_family_carpet_06()` — 120 additional verified `10×10` tiles passing `validate_and_compile_piece`.

- [ ] **Step 1: Write failing verification test in `tools/tests/test_recipes_part2.py`**

Verify dimensions (`50×50`, `40×60`, `60×60`, `50×70`), `order_index` (`5, 7, 9, 11`), `storyDetails` highlight coverage, and zero errors from `validate_and_compile_piece` across all 120 tiles.

- [ ] **Step 2: Run test to verify failure**

Run: `python -m unittest tools/tests/test_recipes_part2.py -v`
Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Author `lace_03.py`, `folded_rug_04.py`, `quilt_05.py`, and `family_carpet_06.py`**

Key authoring rules:
- `lace_03.py`: Keep circular scalloped crochet silhouette intact; populate all 4 outer tabletop corners (`(0,0)` saucer, `(4,0)` crochet hook & thimble, `(0,4)` folded linen napkin corner, `(4,4)` rose yarn spool with trailing thread connecting into the pink lace rows) so every corner tile sits cleanly in `22%–78%`.
- `folded_rug_04.py`: Render a clean diagonal fold line across `(0,4)–(1,5)` with pale reverse-weave triangular flap (`g`/`w`) folded over the kilim, warm wood floorboard planks (`F`/`f`) exposed in the lower-left triangle, and a crisp iron key (`D`/`W`) + yellowed envelope (`g`/`R`) resting on the boards.
- `quilt_05.py`: Author at least 18 distinct `10×10` geometric quilt block functions (pinwheel, 8-point star, log cabin, hourglass, flying geese, chevron, windmill, stepped diamond, woven braid, shoofly, churn dash, bow tie, double-X, nine-patch, sawtooth star, basketweave, diagonal rib, friendship star) rotated/mirrored where appropriate so all 36 `10×10` tiles have strictly distinct `solveMask` strings.
- `family_carpet_06.py`: Ensure all `X` cells in the `6×6` top-right pillar cutout `(44..49, 0..5)` have `solveMask = '0'`, border repeat period is non-10-divisible (e.g. 7px), and the parked pair of slippers on `(3,6)–(4,6)` reads cleanly in both monochrome and Classic Wool color.

- [ ] **Step 4: Run tests and iterate until all 120 tiles pass**

Run: `python -m unittest tools/tests/test_recipes_part2.py -v`
Expected: PASS (0 errors across all 120 tiles).

---

### Task 5: Automated Portfolio Build, Verification Gate & Dual JSON/Bundle Exporter

**Files:**
- Modify: `tools/recipes/__init__.py` (`load_season_01_specs() -> list[PieceSpec]` returning all 12 specs sorted by `order_index`)
- Create: `tools/build_portfolio.py` (CLI `--verify` and default build writing `portfolio/palette.json`, `portfolio/manifest.json`, `portfolio/season-01/*.json`, and `viewer/portfolio-bundle.js`)
- Test: `tools/tests/test_portfolio.py`

**Interfaces:**
- Consumes: `tools/palette.py`, `tools/solver.py`, `tools/recipes/__init__.py`.
- Produces:
  - `portfolio/palette.json`
  - `portfolio/manifest.json` (`schemaVersion`, `appTitle`, `season`, `totalPieces`, `totalTiles`, `paletteFile`, `pieces: [{ id, orderIndex, kind, category, title, subtitle, dimensions, tileCount, file, checksum }]`)
  - `portfolio/season-01/<id>.json` (12 files matching Spec Section 7 exact JSON schema)
  - `viewer/portfolio-bundle.js` (`window.LINE_DRY_PORTFOLIO = { palette, manifest, pieces };`)

- [ ] **Step 1: Write failing end-to-end test in `tools/tests/test_portfolio.py`**

Verify `build_all(output_root, verify_only=False)` compiles all 12 pieces (180 total `10×10` tiles), confirms strict alternating `giant_textile` / `memory` cadence across `orderIndex 1..12`, verifies all 12 JSON files + `manifest.json` + `palette.json` + `viewer/portfolio-bundle.js` exist and parse cleanly, verifies every piece has bilingual `en` & `tr` non-empty text, valid `sha256:` checksum, and `180/180` `line_logic` tiles.

- [ ] **Step 2: Run test to verify failure**

Run: `python -m unittest tools/tests/test_portfolio.py -v`
Expected: FAIL.

- [ ] **Step 3: Implement `tools/recipes/__init__.py` and `tools/build_portfolio.py`**

Support CLI flags:
- `python tools/build_portfolio.py` — verifies all 180 tiles, writes `portfolio/` and `viewer/portfolio-bundle.js`, prints concise summary table (piece ID, size, tile count, min/max/avg fill %, story tiles, `PASS`). Exits non-zero without writing partial output if ANY tile fails.
- `python tools/build_portfolio.py --verify` — runs all gates in memory without modifying files.

- [ ] **Step 4: Run build and full test suite**

Run:
```powershell
python tools/build_portfolio.py
python -m unittest discover -s tools/tests -v
```
Expected: `180/180` verified tiles, all files written cleanly, all unit & end-to-end tests PASS.

- [ ] **Step 5: Milestone 2 Gate — Independent `research` Subagent Review + Molecular Commit**

Dispatch a fresh `research` subagent to review the Season 1 recipes, solver diagnostics, and exported `portfolio/` JSON files against Spec Sections 5, 6, and 7. Fix any findings, re-run `python tools/build_portfolio.py` and `python -m unittest discover -s tools/tests -v`, then commit:
```powershell
git add tools/ portfolio/ viewer/portfolio-bundle.js
git commit -m "feat: generate verified Season 1 portfolio of 6 living textiles and 6 memories"
```

---

## Milestone 3: Zero-Server Offline Portfolio Viewer, Live `10×10` Play-Tester & Walkthrough

### Task 6: Offline Portfolio Viewer & Interactive `10×10` Play-Tester (`viewer/index.html`)

**Files:**
- Create: `viewer/index.html`

**Interfaces:**
- Consumes: `viewer/portfolio-bundle.js` (`window.LINE_DRY_PORTFOLIO = { palette, manifest, pieces }`).
- Produces: Self-contained local browser workbench opening directly via `file:///C:/MUFUKS/Code/LineDryNonogram/viewer/index.html` with zero external CDN requests and zero web server required.

- [ ] **Step 1: Implement `viewer/index.html` with clean embedded CSS + Vanilla Canvas/JS**

Must implement every requirement from Spec Section 8 + Review Focus #5:
- **Season 1 Interleaved Strip**: All 12 pieces (`Halı → Hatıra → ...`) with Classic Wool pixel thumbnails, dimensions, and verified counter (`180/180 doğrulandı`).
- **Monumental Carpet Inspector (Left)**:
  - View modes: `Kare Kare` (interactive click-to-select & toggle rinse), `Siyah Çözüm`, `Tam Renkli` (seamless zero-gap fusion when all tiles rinsed or in `Tam Renkli`).
  - `Hikâye İzlerini Göster` toggle pulsing all `storyDetails[*].tiles` with gold-ochre ring and displaying their Turkish/English story descriptions + bilingual `Kenar Fişi`.
  - `Akışı İzle` animated tile-by-tile rinse timelapse with smooth clean stop on interaction.
- **Live `10×10` Tile Panel (Right)** with two tabs:
  - `İncele`: Precomputed `10×10` nonogram row/column clues, fill %, monochrome vs rinsed wool side-by-side preview, `Tahminsiz Doğrulandı` badge, and quick `Hikâye Karesine Git` jump button.
  - `Oyna`: Full interactive `10×10` monochrome nonogram play-tester with pointer drag paint (`■ Karala` / `× Boş`), global `window` `pointerup`/`pointercancel` listener so drag never sticks when releasing outside the grid (Review Focus #5), `Geri Al` undo stack, satisfied-clue dimming, instant completion detection ignoring `X` cross-marks on empty cells (Review Focus #5), soft rinse animation blooming the tile into full Classic Wool color, and automatically marking that exact tile rinsed on the giant carpet!
- Classic Wool warm daylight theme, responsive layout, minimum `12px` text, crisp `image-rendering: pixelated` canvases, Turkish UI labels.

- [ ] **Step 2: Smoke-test JS syntax & bundle integrity**

Run a quick Python check confirming `viewer/index.html` references `./portfolio-bundle.js`, contains zero external `http://` or `https://` script/link tags (100% offline safe), and has balanced `<script>` blocks.

---

### Task 7: Master Walkthrough Documentation & Live Browser Verification

**Files:**
- Create: `docs/walkthrough_master.md`

**Interfaces:**
- Consumes: Final workspace files, CLI commands, portfolio metrics, and live browser inspection results.

- [ ] **Step 1: Write `docs/walkthrough_master.md` (User Rule 1)**

Document repository architecture, Classic Wool palette, Season 1 catalog summary (180 tiles), exact nonogram solver rules (5 automated gates), how to author and verify a new Season 2 textile recipe, how mobile runtimes consume `portfolio/manifest.json`, and test/build commands.

- [ ] **Step 2: Lightweight live browser verification of `viewer/index.html` (User Rule 12)**

Use the `browser` subagent to open `file:///C:/MUFUKS/Code/LineDryNonogram/viewer/index.html`, verify zero console errors, verify `180/180 doğrulandı` renders, switch across giant textiles (`cat-rug-02`, `lace-03`, `folded-rug-04`, `family-carpet-06`) and a memory (`mem-01`), test `Oyna` mode + `Hikâye İzlerini Göster`, and capture one verification screenshot. Fix any visual or runtime issue immediately.

- [ ] **Step 3: Milestone 3 Gate — Independent `research` Subagent Review + Final Molecular Commit**

Run `python tools/build_portfolio.py --verify` and `python -m unittest discover -s tools/tests -v`. Dispatch a fresh `research` subagent to perform a final whole-branch spec & code quality audit. Fix any findings, re-verify, then commit:
```powershell
git add viewer/index.html docs/walkthrough_master.md
git commit -m "feat: add offline portfolio viewer, 10x10 play-tester, and master walkthrough"
```
