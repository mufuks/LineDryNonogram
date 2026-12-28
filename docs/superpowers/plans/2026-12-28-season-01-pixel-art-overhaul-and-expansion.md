# Season 1 Pixel-Art Overhaul & Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (default inline execution + milestone-end independent review per project rules) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Elevate all 12 existing Season 1 pieces to authentic handcrafted pixel-art quality with a 20-color Classic Wool palette, and expand Season 1 with 6 new pieces (3 giant textiles + 3 memories) before the finale, producing 18 verified pieces and 257 strictly line-logic solvable `10×10` tiles.

**Architecture:** Extend `tools/palette.py` backward-compatibly (14 → 20 codes) and add pixel-art symmetry/shadow helpers in `tools/grid_utils.py`. Rebuild each existing recipe and author three new recipes (`usak_rug_07.py`, `kanavice_08.py`, `caput_kilim_09.py`) plus three new memories in `memories.py`, validating every single tile through `tools/solver.py` AND inspecting rendered full-color, monochrome, and 2× zoomed PNG previews pixel-by-pixel before completing each milestone.

**Tech Stack:** Python 3.12 (stdlib only, including `zlib`/`struct` PNG renderer for visual inspection), `unittest`, vanilla HTML/Canvas/JS (`viewer/index.html` + `viewer/portfolio-bundle.js`).

**Spec:** `docs/superpowers/specs/2026-12-28-season-01-pixel-art-overhaul-and-expansion-design.md`

## Global Constraints

- Exact Tier-1 pure `line_logic` solvability (`100/100` cells deduced with zero guessing/backtracking) on all `257` `10×10` tiles.
- Exact fill density `22% <= fill <= 78%` on every `10×10` tile; zero exact duplicate `10×10` `solveMask` tiles within any single piece; zero `'X'` cutout cells marked `'1'` in `solveMask`.
- All 14 original Classic Wool palette codes (`B, D, R, P, W, w, G, g, S, C, c, F, f, X`) keep their exact hex values; `schemaVersion` remains `"1.0.0"`.
- All 12 existing piece IDs (`runner-01`, `cat-rug-02`, `lace-03`, `folded-rug-04`, `quilt-05`, `family-carpet-06`, `mem-01..06`) keep exact IDs and `portfolio/season-01/<id>.json` filenames.
- Alternating `giant_textile` (odd `orderIndex`) and `memory` (even `orderIndex`) across `1..18`, with `family-carpet-06` (`17`) and `mem-06` (`18`) preserved as the Season 1 finale.
- Zero external Python or JS runtime dependencies; English code/identifiers/schema, bilingual `en` + `tr` player-facing metadata, Turkish UI in `viewer/index.html`.
- Mandatory ruthless visual pixel-art critique on rendered PNG previews (full color, monochrome `solveMask`, and zoomed living-detail/memory crops) before closing each milestone.

## Review Focus

1. **Monochrome collapse on light-ground textiles (`kanavice-08`)**: Because `kanavice-08` has an ivory linen (`W`/`w`) ground, inverted `dark_keys` (embroidery/hemstitch/scissors as `'1'`, linen as `'0'`) must preserve `22%–78%` density and readable monochrome shapes on every tile including corners.
2. **Sunbeam color-shift breaking `solveMask` continuity (`usak-rug-07`)**: Shifting `R→P`, `r→R`, `B→b`, `G→g` inside the diagonal afternoon sunbeam must keep `solveMask` coherent across the beam edge (no accidental 50/50 ambiguity or density spike/drop across sunlit tiles).
3. **Concentric yarn-shift boundary on `lace-03`**: The rose yarn shift must follow a genuine circular outer-rim arc while strictly keeping rose/ochre pixels (`P, R, r, G, o`) inside tiles `(3,3)–(4,4)` (`x >= 30`, `y >= 30`) so story-tile invariants and visual craftsmanship both hold.
4. **Zero-box border preservation on `cat-rug-02` & `runner-01`**: Reading glasses and slippers must sit organically over intact borders with soft shadow codes (`d`/`r`/`s`) instead of erasing rectangular chunks out of the carpet border, while still keeping tile `line_logic` solvable.
5. **Viewer `viewer/index.html` integrity & 20-color rendering**: Line 1 corruption (`mevcutları elden geçirip yeni d<!DOCTYPE html>`) must be cleaned, and `viewer/index.html` must render all 20 palette codes and 18 Season 1 pieces / 257 tiles with zero JS console errors.

---

### Task 1: Expand Classic Wool Palette (20 Codes), Add Pixel-Art Helpers & Fix `viewer/index.html`

**Files:**
- Modify: `tools/palette.py`
- Modify: `tools/grid_utils.py`
- Modify: `viewer/index.html:1`
- Test: `tools/tests/test_palette_and_grid.py`

**Interfaces:**
- Produces:
  - `PALETTE` with 20 codes (`B, D, R, P, W, w, G, g, S, C, c, F, f, X` + `r, b, s, o, t, d`) in `tools/palette.py`
  - `stamp_with_shadow(grid: list[list[str]], x: int, y: int, rows: list[str], shadow_code: str = "d", shadow_offset: tuple[int, int] = (1, 1), transparent: str = ".", skip_shadow_on: set[str] | None = None) -> None` in `tools/grid_utils.py`
  - `set_8fold(grid: list[list[str]], cx: float, cy: float, dx: int, dy: int, code: str) -> None` in `tools/grid_utils.py`
  - `apply_sunbeam_map(grid: list[list[str]], mask_fn: Callable[[int, int], bool], remap: dict[str, str]) -> None` in `tools/grid_utils.py`

- [ ] **Step 1: Update `tools/tests/test_palette_and_grid.py` with failing tests for 20 palette codes and new pixel-art helpers**
  - Update `test_palette_has_all_14_classic_wool_codes` → `test_palette_has_all_20_classic_wool_codes` asserting all 14 original hexes remain exact plus the 6 new hexes (`r: #6e221b`, `b: #4a647a`, `s: #354942`, `o: #a67028`, `t: #c49576`, `d: #3a2d28`).
  - Add `test_pixel_art_helpers_shadow_8fold_and_sunbeam` testing `stamp_with_shadow` (skips `'X'`), `set_8fold` (exact 8-way symmetry on even-sized grid), and `apply_sunbeam_map`.
- [ ] **Step 2: Run test suite to verify RED**
  - Run: `python -m unittest tools.tests.test_palette_and_grid -v`
  - Expected: FAIL (`r, b, s, o, t, d` missing and new helper imports missing).
- [ ] **Step 3: Implement 20-code `PALETTE` in `tools/palette.py`, helpers in `tools/grid_utils.py`, and fix line 1 of `viewer/index.html`**
- [ ] **Step 4: Run test suite to verify GREEN**
  - Run: `python -m unittest tools.tests.test_palette_and_grid tools.tests.test_solver -v`
  - Expected: PASS (0 failures).

---

### Task 2: Overhaul & Expand All 9 Figured `10×10` Memories (`mem-01..09`)

**Files:**
- Modify: `tools/recipes/memories.py`
- Test: `tools/tests/test_recipes_part1.py`

**Interfaces:**
- Consumes: 20-code `PALETTE`, `derive_solve_mask`, `PieceSpec`
- Produces: `build_memories() -> list[PieceSpec]` returning 9 memories (`mem-01`..`mem-09`) with `order_index` `[2, 4, 6, 8, 10, 12, 14, 16, 18]` (note `mem-05` at `14`, `mem-06` at `18`, `mem-07` at `10`, `mem-08` at `12`, `mem-09` at `16`).

- [ ] **Step 1: Update `test_recipes_part1.py` for 9 memories with exact IDs and `order_index` sequence**
  - Assert IDs `["mem-01", "mem-02", "mem-03", "mem-04", "mem-07", "mem-08", "mem-05", "mem-09", "mem-06"]` and `order_index` `[2, 4, 6, 8, 10, 12, 14, 16, 18]` (sorted by `order_index`), each passing `validate_and_compile_piece()` with zero errors.
  - Add anti-blob assertion: verify `mem-05` (mitten) has at least one row with multiple clue runs (stripes/thumb separation in monochrome!) and `mem-01` (ticket) has notched symmetry.
- [ ] **Step 2: Run test to verify RED**
  - Run: `python -m unittest tools.tests.test_recipes_part1.TestRecipesPart1.test_nine_standalone_memories_pass_all_gates -v`
  - Expected: FAIL (`len(specs) == 6 != 9`).
- [ ] **Step 3: Hand-craft all 9 `10×10` memories in `tools/recipes/memories.py`**
  - Redesign `mem-01`..`mem-06` and create `mem-07` (brass safety pin & paper laundry tag), `mem-08` (wooden embroidery hoop with rosebud), `mem-09` (terracotta pot with crimson geranium), ensuring crystal-clear dual color + monochrome silhouettes.
- [ ] **Step 4: Run tests to verify GREEN + Ruthless Visual Inspection**
  - Run: `python -m unittest tools.tests.test_recipes_part1 -v`
  - Render zoomed `memories_9_sheet.png` (color + monochrome side-by-side) to scratch and visually inspect every pixel; rework any flawed memory until all 9 are iconic.

---

### Task 3: Pixel-Art Overhaul of Existing Giant Textiles Batch 1 (`runner-01`, `cat-rug-02`, `lace-03`, `folded-rug-04`)

**Files:**
- Modify: `tools/recipes/runner_01.py`
- Modify: `tools/recipes/cat_rug_02.py`
- Modify: `tools/recipes/lace_03.py`
- Modify: `tools/recipes/folded_rug_04.py`
- Test: `tools/tests/test_recipes_part1.py`, `tools/tests/test_recipes_part2.py`

**Interfaces:**
- Consumes: 20-code `PALETTE`, `grid_utils` helpers (`stamp_with_shadow`, `set_8fold`, etc.), `PieceSpec`
- Produces:
  - `build_runner_01() -> PieceSpec` (`40×60`, `order_index=1`, story tiles `{0, 19, 23}`, distinct madder-wine `r`/`R` field)
  - `build_cat_rug_02() -> PieceSpec` (`50×60`, `order_index=3`, story tiles `{17, 18, 22, 23, 25, 26}`, intact border under shadow-cast reading glasses)
  - `build_lace_03() -> PieceSpec` (`50×50`, `order_index=5`, story tiles `{0, 4, 18, 19, 20, 23, 24}`, 8-fold symmetric base lace + concentric rose arc strictly within `x>=30, y>=30`, non-solid-blob corner props in monochrome)
  - `build_folded_rug_04() -> PieceSpec` (`40×60`, `order_index=7`, story tiles `{16, 17, 20, 21}`, non-checkerboard reverse fold + separated iron key and tilted envelope)

- [ ] **Step 1: Add regression craft assertions to `test_recipes_part1.py` and `test_recipes_part2.py` (RED)**
  - `runner-01`: assert crimson-wine primary field (`R`/`r` outnumbers `B` in interior field cols 12..27, rows 14..45), plus scorch never leaks to col 29.
  - `cat-rug-02`: assert warm contour `d` used in cat sprite (not harsh pure `D` interior bands) and intact border motif continuity around glasses (no `15×7` flat `'B'` box erased at `(3,50)`).
  - `lace-03`: assert corner props at `(0,0)` and `(0,4)` are NOT solid monochrome filled discs/squares (contain interior `'0'` cutouts in `solveMask` for teacup interior / folded napkin crease!), and rose shift pixels stay in `x >= 30, y >= 30`.
  - `folded-rug-04`: assert key cells do not touch plank seam `'f'` along shaft, and folded underside uses `t`/`w`/`g` without strict `101` diagonal zebra noise across the entire flap.
- [ ] **Step 2: Run tests to verify RED**
  - Run: `python -m unittest tools.tests.test_recipes_part1 tools.tests.test_recipes_part2 -v`
  - Expected: FAIL on the new craft assertions.
- [ ] **Step 3: Overhaul `runner_01.py`, `cat_rug_02.py`, `lace_03.py`, and `folded_rug_04.py`**
- [ ] **Step 4: Run tests to verify GREEN + Ruthless Visual Inspection**
  - Run: `python -m unittest tools.tests.test_recipes_part1 tools.tests.test_recipes_part2 -v`
  - Render full-size (color + mono) AND 2× zoomed living-detail crops for all 4 textiles; visually inspect every PNG and ruthlessly fix any pixel-art flaw before moving on.

---

### Task 4: Author 3 Brand-New Season 1 Giant Textiles (`usak-rug-07`, `kanavice-08`, `caput-kilim-09`)

**Files:**
- Create: `tools/recipes/usak_rug_07.py`
- Create: `tools/recipes/kanavice_08.py`
- Create: `tools/recipes/caput_kilim_09.py`
- Create: `tools/tests/test_recipes_new.py`

**Interfaces:**
- Consumes: 20-code `PALETTE`, `grid_utils` helpers (`apply_sunbeam_map`, `stamp_with_shadow`), `PieceSpec`
- Produces:
  - `build_usak_rug_07() -> PieceSpec` (`50×60`, 30 tiles, `order_index=9`, category `"carpet"`)
  - `build_kanavice_08() -> PieceSpec` (`40×50`, 20 tiles, `order_index=11`, category `"embroidery"`)
  - `build_caput_kilim_09() -> PieceSpec` (`40×60`, 24 tiles, `order_index=15`, category `"kilim"`)

- [ ] **Step 1: Write failing tests in `tools/tests/test_recipes_new.py`**
  - Verify dimensions, IDs, `order_index`, categories, non-empty bilingual metadata, story detail tile alignment, and `validate_and_compile_piece()` zero-error pass for all 3 pieces.
  - Pin Review Focus items:
    - `usak-rug-07`: verify crimson field (`R`/`r`) with sunlit shifted pixels (`P`/`g`) and unraveled bottom-left `'X'` fringe variation.
    - `kanavice-08`: verify bright ivory linen majority (`W`/`w`) in `colorGrid` while `solveMask` stays strictly within `22%–78%` on all 20 tiles.
    - `caput-kilim-09`: verify sage/ochre majority (`S`/`s`/`G`/`o`), top clothespins (`F`/`b`), and terracotta/crimson geranium corner (`C`/`t`/`R`/`S`).
- [ ] **Step 2: Run test to verify RED**
  - Run: `python -m unittest tools.tests.test_recipes_new -v`
  - Expected: FAIL (`ModuleNotFoundError` for the 3 new recipe modules).
- [ ] **Step 3: Author `usak_rug_07.py`, `kanavice_08.py`, and `caput_kilim_09.py`**
- [ ] **Step 4: Run tests to verify GREEN + Ruthless Visual Inspection**
  - Run: `python -m unittest tools.tests.test_recipes_new -v`
  - Render full-size (color + mono) AND 2× zoomed living-detail crops for all 3 new textiles; visually inspect every PNG and refine until crisp, balanced, and unmistakably distinct.

---

### Task 5: Overhaul `quilt-05` & Season 1 Finale `family-carpet-06`

**Files:**
- Modify: `tools/recipes/quilt_05.py`
- Modify: `tools/recipes/family_carpet_06.py`
- Test: `tools/tests/test_recipes_part2.py`

**Interfaces:**
- Consumes: 20-code `PALETTE`, `grid_utils` helpers, `PieceSpec`
- Produces:
  - `build_quilt_05() -> PieceSpec` (`60×60`, 36 tiles, `order_index=13`, story tiles `{21, 30}`)
  - `build_family_carpet_06() -> PieceSpec` (`50×70`, 35 tiles, `order_index=17`, story tiles `{4, 33, 34}`)

- [ ] **Step 1: Add failing craft & new `order_index` assertions to `tools/tests/test_recipes_part2.py`**
  - `quilt-05`: assert `order_index == 13`, zero solid 2px `'D'` jail-bar columns/rows between interior quilt blocks (alternating 1px stitched seams!), and tile `30` (spool & buttons) uses `F`/`R`/`W`/`G` cleanly.
  - `family-carpet-06`: assert `order_index == 17`, `6×6` `'X'` pillar cutout at `(44..49, 0..5)` with `G`/`o`/`W` overlock binding, and curved parked slippers across tiles `33, 34` with warm shadow `d`/`s`.
- [ ] **Step 2: Run test to verify RED**
  - Run: `python -m unittest tools.tests.test_recipes_part2 -v`
  - Expected: FAIL (`order_index` mismatch and 2px `'D'` jail-bar seam check fails).
- [ ] **Step 3: Overhaul `quilt_05.py` and `family_carpet_06.py`**
- [ ] **Step 4: Run tests to verify GREEN + Ruthless Visual Inspection**
  - Run: `python -m unittest tools.tests.test_recipes_part2 -v`
  - Render full-size (color + mono) AND 2× zoomed crops (apartment square, thread spool & buttons, pillar cutout, parked slippers); visually inspect and refine.

---

### Task 6: Wire 18-Piece Season 1 Loader, Export Portfolio + Viewer Bundle, Run Full Verification & Docs Sync

**Files:**
- Modify: `tools/recipes/__init__.py`
- Modify: `tools/tests/test_portfolio.py`
- Regenerate: `portfolio/palette.json`, `portfolio/manifest.json`, `portfolio/season-01/*.json` (18 files), `viewer/portfolio-bundle.js`
- Modify: `docs/walkthrough_master.md`

**Interfaces:**
- Consumes: all 9 giant textile builders + `build_memories()`
- Produces: `load_season_01_specs() -> list[PieceSpec]` returning 18 specs ordered `1..18` (`257` total verified `10×10` tiles).

- [ ] **Step 1: Update `tools/tests/test_portfolio.py` for 18 alternating pieces and 257 verified tiles (RED)**
  - Assert `len(specs) == 18`, `order_index == list(range(1, 19))`, `expected_kinds == ["giant_textile", "memory"] * 9`, finale IDs `specs[16].id == "family-carpet-06"` and `specs[17].id == "mem-06"`, `totalTiles == 257`, and `palette.json` exports all 20 color codes.
- [ ] **Step 2: Run test to verify RED**
  - Run: `python -m unittest tools.tests.test_portfolio -v`
  - Expected: FAIL (`12 != 18`, `180 != 257`).
- [ ] **Step 3: Update `tools/recipes/__init__.py` to register `usak_rug_07`, `kanavice_08`, and `caput_kilim_09`**
- [ ] **Step 4: Build portfolio & run complete test suite + dry-run verify**
  - Run: `python tools/build_portfolio.py`
  - Run: `python tools/build_portfolio.py --verify`
  - Run: `python -m unittest discover -s tools/tests -v`
  - Expected: `18 pieces, 257/257 10x10 tiles passed line_logic gate`, all unit tests PASS with 0 failures.
- [ ] **Step 5: Render Final Season 1 Master Contact Sheet & Update `docs/walkthrough_master.md`**
  - Render side-by-side Season 1 thumbnail strip PNG to visually verify color rhythm & silhouette variety across all 18 pieces!
  - Check `viewer/index.html` cleanly loads the 18-piece / 257-tile bundle with zero JS errors.
  - Update `docs/walkthrough_master.md` with the 20-color palette and 18-piece / 257-tile Season 1 catalog table.
- [ ] **Step 6: Independent Final Branch Review (`research` subagent) + Molecular Commit**
  - Dispatch independent reviewer over git diff, spec, and Review Focus; address any Critical/Important findings; commit locally cleanly once 100% green (no `git push`).
