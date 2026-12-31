# Rooftop Finale Craft Polish (Woven Stag Tapestry & `secret-10` 90s Color CRT TV) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task inline, followed by one independent whole-diff milestone code review before committing. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the upgraded hand-knotted plush wool `#28` Stag Wall Tapestry (`deer-tapestry-10.webp`, already approved in tree) alongside a new 10th Balcony Secret (`secret-10`: a `30×30` / `4 × 15×15` 1990s Turkish Color CRT TV resting on the stone parapet at `slot 27.80`) with dual unlock (free on Season 1 completion OR early ad / Atelier Pack) and quadrant-by-quadrant black-and-white → color reveal on both the rooftop and workbench.

**Architecture:** Keep `secret-10` data-driven under the existing `kind: 'secret'` schema by adding optional `unlockWithSeasonComplete` and `revealStyle: 'bw_to_color'` fields in Phase 1 (`tools/`) and Phase 2 (`app/src/types/portfolio.ts`). Generalize Phase 2 UI routing by capability (`entry.tileCount > 1` opens in the existing `PieceScreen` workbench while `tileCount === 1` keeps the direct `SolveScreen` flow), backed by a shared pixel-level BT.601 warm-grayscale canvas utility (zero `ctx.filter`) for seamless B&W → color quadrant compositing.

**Tech Stack:** Pure Python 3.10+ stdlib (`tools/`, `unittest`), TypeScript 5, HTML5 Canvas, Vite 6, Vitest, Capacitor 8.

**Spec:** [2026-12-31-finale-secret-tv-and-tapestry-design.md](../specs/2026-12-31-finale-secret-tv-and-tapestry-design.md)

## Global Constraints

- Phase 1 (`tools/`) MUST remain pure Python 3.10+ standard library only (zero Pillow or external pip imports).
- All 4 `15×15` tiles of `secret-10` MUST pass all 6 exact bitmask `line_logic` gates in `tools/solver.py` (`min_fill=25`, `max_fill=78`, zero guessing).
- Season 1 clothesline totals MUST remain unchanged (`28` pieces, `299` tiles); `totalSecrets` becomes `10`.
- Save schema stays `SaveStateV1` (zero migration bump); zero new npm runtime dependencies.
- `app/src/engine/` MUST NOT import from `state/`, `i18n/`, `ui/`, or `@capacitor/*`.
- All new/modified UI strings in `app/src/i18n/strings.ts` MUST be `satisfies`-typechecked across `en`, `tr`, and `de`.
- Monochrome B&W TV rendering MUST use pixel-level `ImageData` BT.601 luminance (never `ctx.filter`).
- Unsolved quadrants on `PieceScreen` MUST NOT leak nonogram pixel cells (render B&W painted `secret-10.png` only).
- Never run `git push`, `git tag`, or merge without explicit user instruction; hold local commits until milestone verification + review finish.

## Review Focus

1. **Premature completion on multi-tile secret (`1/4`–`3/4`):** Solving tile 0, 1, or 2 of `secret-10` MUST open `openStoryDiscovery` (if story found) and return to `PieceScreen` via post-rinse toolbar — NEVER fire `openPieceHang` or mark `completed` before tile 4/4.
2. **Season-1 auto-unlock consistency across every screen:** Completing `#28` (`deer-tapestry-10`) without watching an ad or buying Atelier Pack MUST make `secret-10` `'active'` simultaneously in `RooftopScene`, `HomeScreen` tap/aria, `PieceDisplay`, and `whispers.ts` (never silently `'locked'` because a caller forgot to pass `manifest`).
3. **Partial-progress defensive unlock & Atelier Pack non-hijack in Whispers:** A player who unlocked `secret-10` via Season 1 or Atelier Pack and solved `1/4` tiles (without `unlockedSecrets`) must remain `'active'` and get gentle secret whispers, while an Atelier Pack owner who has NOT started any secret yet must still get Season 1 piece `#1` whispers first.
4. **30×30 reveal modal sizing & Pixel-mode transparent cutout:** `openPieceHangModal` (`renderSecretRevealStage`) MUST scale `30×30` to `90×90 px` (`Math.max(3, Math.floor(108 / maxDim))`) instead of blowing out at `180×180 px`, and `PieceScreen` Pixel mode / timelapse must use `transparentCutout: true` for secrets so no opaque beige corners appear around the TV.
5. **Single-tile secret backwards compatibility:** `secret-01..09` (`tileCount === 1`) MUST keep direct `HomeScreen` → `SolveScreen` → `HomeScreen(focusSlotX)` flow, `openSecretInspect` on completed tap, standard `propSize`, and unchanged unlock modal wording.

---

### Task 1: Phase 1 Schema Extensions, `secret-10` 30×30 Recipe, `secret-10.png` Asset & Portfolio Build

**Files:**
- Modify: `tools/models.py`
- Modify: `tools/solver.py`
- Modify: `tools/build_portfolio.py`
- Modify: `tools/recipes/secrets.py`
- Create: `app/public/art/secrets/secret-10.png` (from approved `scratch/secret-10-tv-cutout.png`)
- Regenerate: `portfolio/manifest.json`, `portfolio/secrets/secret-10.json`, `viewer/portfolio-bundle.js`
- Test: `tools/tests/test_portfolio.py`

**Interfaces:**
- Produces:
  - `PieceSpec.unlock_with_season_complete: bool = False` and `PieceSpec.reveal_style: str | None = None` in `tools/models.py`.
  - Optional JSON keys `unlockWithSeasonComplete?: true`, `revealStyle?: "bw_to_color"`, `completedArt?: "art/secrets/secret-10.png"` in compiled piece JSON and `manifest.json` entries.
  - `portfolio/secrets/secret-10.json` (`30×30`, `4` `line_logic` tiles, `slotPosition: 27.8`, `4` localized `storyDetails`) and `app/public/art/secrets/secret-10.png` (`512×512` RGBA PNG).

- [ ] **Step 1: Write failing Phase 1 test in `tools/tests/test_portfolio.py`**
  Add `test_balcony_secrets_include_10_verified_keepsakes_with_30x30_tv_finale` asserting:
  - `summary["totalSecrets"] == 10` and `len(manifest["secrets"]) == 10`.
  - `secret-01..09` remain `15×15`, `tileCount == 1`, without `unlockWithSeasonComplete`/`revealStyle`.
  - `secret-10` has `orderIndex == 10`, `slotPosition == 27.8`, `dimensions == 30×30` (`tileCols=2, tileRows=2, tileSize=15`), `tileCount == 4`, `storyTileCount == 4`, `completedArt == "art/secrets/secret-10.png"`, `unlockWithSeasonComplete is True`, `revealStyle == "bw_to_color"`, all 4 tiles pass `solverTier == "line_logic"` with `25 <= fillPercent <= 78`, and `storyDetails` has 4 localized entries covering `[0]`, `[1]`, `[2]`, `[3]`.

- [ ] **Step 2: Run test to verify RED**
  Run: `python -m unittest tools.tests.test_portfolio -v`
  Expected: FAIL (`totalSecrets` is `9`, not `10`).

- [ ] **Step 3: Extend `tools/models.py`, `tools/solver.py`, and `tools/build_portfolio.py`**
  - Add `unlockWithSeasonComplete: NotRequired[bool]` and `revealStyle: NotRequired[str]` to `CompiledPieceDict` and `ManifestEntryDict`, plus `unlock_with_season_complete: bool = False` and `reveal_style: str | None = None` to `PieceSpec`.
  - Emit `unlockWithSeasonComplete` (only when `True`) and `revealStyle` (only when not `None`) in `validate_and_compile_piece()` (`tools/solver.py`) and `_build_manifest_entry()` (`tools/build_portfolio.py`).
  - Update CLI summary line in `tools/build_portfolio.py` so it counts secret tiles accurately (`+ {totalSecrets} secrets ({secretTiles} tiles) passed line_logic gate.`).

- [ ] **Step 4: Add `secret-10` 30×30 90s Color CRT TV recipe to `tools/recipes/secrets.py` and export `app/public/art/secrets/secret-10.png`**
  - Start from the spec's canonical `BASELINE_TV_GRID` and `empty_codes = {"P", "W", "b", "w"}`; apply minimal visual-preserving bottom-right accent adjustment (~3–6 cells using `'w'`/`'b'` on speaker/lower bevel highlight) so all 4 tiles satisfy `25% <= fill <= 78%` and pass all 6 `line_logic` gates.
  - Attach the 4 localized `story_details` (`en`/`tr`/`de`) and localized `title`, `subtitle`, `hem_ticket` from spec Section 5.2.1.
  - Copy/optimize approved `scratch/secret-10-tv-cutout.png` (`512×512` RGBA PNG) to `app/public/art/secrets/secret-10.png`.
  - Run `python tools/build_portfolio.py` to regenerate `portfolio/` and `viewer/portfolio-bundle.js`.

- [ ] **Step 5: Verify GREEN**
  Run: `python tools/build_portfolio.py --verify; python -m unittest discover -s tools/tests -v`
  Expected: PASS (`28 pieces, 299/299 tiles + 10 secrets (13 tiles) passed line_logic gate`, all Python unit tests green).

---

### Task 2: Phase 2 Portfolio Types, Dual-Unlock Progression, Navigation & Contract Tests

**Files:**
- Modify: `app/src/types/portfolio.ts`
- Modify: `app/src/engine/progression.ts`
- Modify: `app/src/ui/navigation.ts`
- Test: `app/src/tests/portfolioContract.test.ts`, `app/src/tests/progression.test.ts`, `app/src/tests/wave2ExtractedModules.test.ts`

**Interfaces:**
- Consumes: `portfolio/manifest.json` & `portfolio/secrets/secret-10.json` from Task 1.
- Produces:
  - `ManifestPieceEntry` & `PieceData` optional fields `unlockWithSeasonComplete?: boolean` and `revealStyle?: 'bw_to_color'`.
  - `getSecretAccessState(save: SaveStateV1, secretId: string, manifest?: ManifestData): PieceAccessState` in `app/src/engine/progression.ts`.
  - `resolveSolveBackRoute` / `resolvePostRinseBackRoute` in `app/src/ui/navigation.ts` returning `{ screen: 'piece', pieceId }` when `entry.kind === 'secret' && entry.tileCount > 1`.

- [ ] **Step 1: Write failing Phase 2 unit tests (RED)**
  - `portfolioContract.test.ts`: assert `manifest.totalSecrets === 10`, `manifest.secrets.length === 10`, verify every tile of every secret against `extractTargetBits` + `computeLineClues`, verify `secret-01..09` are `15×15` (`1` tile) and `secret-10` is `30×30` (`4` tiles, `slotPosition: 27.8`, `completedArt: 'art/secrets/secret-10.png'`, `unlockWithSeasonComplete: true`, `revealStyle: 'bw_to_color'`, PNG exists).
  - `progression.test.ts`: test `getSecretAccessState` dual-unlock matrix (locked before `#28`, auto-active once Season 1 is complete, early active via `unlockedSecrets`, early active via `atelierPackOwned`, defensive active when partial `solvedTiles` or `drafts` exist, completed at `4/4`, and `perfectSecrets` requiring all 4 tiles flawless).
  - `wave2ExtractedModules.test.ts`: test `resolveSolveBackRoute` and `resolvePostRinseBackRoute` return `{ screen: 'piece', pieceId: 'secret-10' }` for multi-tile secret vs `{ screen: 'home', focusSlotX }` for single-tile secret.

- [ ] **Step 2: Run targeted Vitest suites to verify RED**
  Run: `cd app; npx vitest run src/tests/portfolioContract.test.ts src/tests/progression.test.ts src/tests/wave2ExtractedModules.test.ts`
  Expected: FAIL on new assertions.

- [ ] **Step 3: Implement changes in `portfolio.ts`, `progression.ts`, and `navigation.ts`**
  - Add `unlockWithSeasonComplete?: boolean` and `revealStyle?: 'bw_to_color'` to `ManifestPieceEntry` and `PieceData`.
  - Update `getSecretAccessState(save, secretId, manifest)` in `progression.ts` with exact 6-step precedence from spec Section 5.4.2.
  - Update `resolveSolveBackRoute` and `resolvePostRinseBackRoute` in `navigation.ts` to route `entry.kind === 'secret' && entry.tileCount > 1` to `{ screen: 'piece', pieceId }`.

- [ ] **Step 4: Run tests to verify GREEN**
  Run: `cd app; npx vitest run src/tests/portfolioContract.test.ts src/tests/progression.test.ts src/tests/wave2ExtractedModules.test.ts`
  Expected: PASS.

---

### Task 3: Rooftop Whispers, Localization (`en`/`tr`/`de`) & Piece Display Metadata

**Files:**
- Modify: `app/src/engine/whispers.ts`
- Modify: `app/src/i18n/strings.ts`
- Modify: `app/src/ui/pieceDisplay.ts`
- Test: `app/src/tests/whispers.test.ts`, `app/src/tests/progression.test.ts`

**Interfaces:**
- Consumes: `getSecretAccessState(save, secretId, manifest)` from Task 2.
- Produces:
  - Updated `selectPrimaryWhisper` / `planRooftopWhispers` handling Season-1-unlocked & partially-solved multi-tile secrets.
  - New `en`/`tr`/`de` string keys: `secretMultiSilhouetteSubtitle`, `secretUnlockMultiBody`, `secretUnlockMultiNoAdBody`, `btnWatchAdSecretMulti`, plus updated 10-secret Atelier Pack copy.
  - Updated `getDisplayMetadata` returning spoiler-free multi-tile secret title/progress before completion and full reveal after completion.

- [ ] **Step 1: Write failing tests (RED)**
  - `whispers.test.ts`:
    - Free player finishes Season 1 (`28/28`, 0 ad-unlocked secrets) with `secret-10` (`unlockWithSeasonComplete: true`) → plans whisper for `secret-10` (`slotPosition: 27.8`), NOT locked `secret-01`; once `secret-10` is completed, falls back to `secret-01`.
    - Atelier Pack owner finishes Season 1 (`28/28`, all secrets active) → still sweeps lowest-order `secret-01`.
    - Player with `1/4` solved tiles on `secret-10` (via Atelier Pack without `unlockedSecrets`) → Priority 4 picks `secret-10` (engaged secret) while an unstarted Atelier Pack owner still gets Season 1 piece `#1`.
  - `progression.test.ts` (or dedicated display test): assert `getDisplayMetadata` for `secret-10` returns spoiler-free `"Balcony Secret #10"` + `30×30 · 2/4 squares` when active with 2 solved tiles, locked multi-tile subtitle when locked, and `"90s Color TV"` + `showHemTicket: true` when completed.

- [ ] **Step 2: Run tests to verify RED**
  Run: `cd app; npx vitest run src/tests/whispers.test.ts src/tests/progression.test.ts`
  Expected: FAIL on new assertions.

- [ ] **Step 3: Implement updates in `strings.ts`, `whispers.ts`, and `pieceDisplay.ts`**
  - Add new keys and update `"9"` → `"10"` Atelier Pack copy across `en`, `tr`, and `de` in `strings.ts`.
  - Update `whispers.ts` to pass `manifest` to every `getSecretAccessState` call, detect engaged partial-progress secrets (`solvedTiles.length > 0`), and prefer active secrets before locked ones when `season.isSeasonComplete && !allSecretsSolved`.
  - Update `pieceDisplay.ts` to pass `manifest` to `getSecretAccessState` and format locked/active multi-tile secret subtitles cleanly.

- [ ] **Step 4: Run tests + typecheck to verify GREEN**
  Run: `cd app; npm run typecheck; npx vitest run src/tests/whispers.test.ts src/tests/progression.test.ts`
  Expected: PASS (0 TS errors, all tests green).

---

### Task 4: Shared Pixel-Level Monochrome Helper & Rooftop Parapet B&W → Color Reveal

**Files:**
- Create: `app/src/render/monochromeSprite.ts`
- Modify: `app/src/render/rooftopAssets.ts`
- Modify: `app/src/render/rooftopScene.ts`
- Test: `app/src/tests/monochromeSprite.test.ts`

**Interfaces:**
- Consumes: `getSecretAccessState(save, secretId, manifest)` and `entry.revealStyle` / `entry.tileCount` from Task 2.
- Produces:
  - `toWarmMonochromeRgba(data: Uint8ClampedArray): void` (pure pixel-buffer BT.601 warm monochrome converter, testable in Node Vitest!) and `createMonochromeSpriteCanvas(sprite: HTMLImageElement, size: number): HTMLCanvasElement` + `computeTileQuadrantRect(tileIndex: number, tileCols: number, tileRows: number, x: number, y: number, w: number, h: number)` in `app/src/render/monochromeSprite.ts`.
  - `RooftopAssetStore.getSecretMonochromeCanvas(secretId: string, sprite: HTMLImageElement): HTMLCanvasElement`.
  - Enlarged `propSize` and quadrant B&W → color reveal in `RooftopScene.drawBalconySecrets`.

- [ ] **Step 1: Write failing unit test in `app/src/tests/monochromeSprite.test.ts` (RED)**
  - Test `toWarmMonochromeRgba` converts saturated color pixels to warm BT.601 grayscale `(l, l, Math.round(l * 0.96))`, preserves exact alpha channel (`0`, `128`, `255`), and skips fully transparent pixels cleanly.
  - Test `computeTileQuadrantRect` maps tile indices `0, 1, 2, 3` on a `2×2` grid to exact TL, TR, BL, BR sub-rectangles.

- [ ] **Step 2: Run test to verify RED**
  Run: `cd app; npx vitest run src/tests/monochromeSprite.test.ts`
  Expected: FAIL (`monochromeSprite.ts` missing).

- [ ] **Step 3: Implement `monochromeSprite.ts`, `rooftopAssets.ts`, and `rooftopScene.ts`**
  - Create `app/src/render/monochromeSprite.ts` exporting `toWarmMonochromeRgba`, `createMonochromeSpriteCanvas`, and `computeTileQuadrantRect`.
  - Add cached `secretMonochromes` map (`220×220`) and `getSecretMonochromeCanvas` to `RooftopAssetStore` (invalidate on reload and `destroy()`).
  - Update `RooftopScene.drawBalconySecrets`: pass `this.manifest` to `getSecretAccessState`; scale `secret.tileCount > 1` to `Math.round(Math.min(104, basePropSize * 1.28))` with `120` px cull margin; render `revealStyle === 'bw_to_color'` when `access === 'active'` as B&W base + quadrant-clipped full-color overlay for solved tiles + warm pulsing aura & sparkles.

- [ ] **Step 4: Run tests + typecheck to verify GREEN**
  Run: `cd app; npm run typecheck; npx vitest run src/tests/monochromeSprite.test.ts`
  Expected: PASS.

---

### Task 5: `HomeScreen`, `PieceScreen` B&W → Color Workbench, `SolveScreen` & `Overlays`

**Files:**
- Modify: `app/src/ui/homeScreen.ts`
- Modify: `app/src/ui/pieceScreen.ts`
- Modify: `app/src/ui/solveScreen.ts`
- Modify: `app/src/ui/overlays.ts`
- Modify: `app/src/ui/navigation.ts` (add pure completion-ceremony helper `shouldTriggerStoryDiscovery` / `shouldTriggerPieceHang` if cleaner for TDD!)
- Test: `app/src/tests/wave2ExtractedModules.test.ts`

**Interfaces:**
- Consumes: `getSecretAccessState`, `createMonochromeSpriteCanvas`, `computeTileQuadrantRect`, new `strings.ts` keys.
- Produces:
  - Pure completion-gate helpers `shouldShowStoryDiscovery(piece, newlyDiscoveredStories)` and `shouldShowPieceHang(piece, pieceJustCompleted, isReplay)` (used by `SolveScreen.finishPostRinse` and unit-tested directly in Node Vitest!).
  - End-to-end multi-tile secret flow across `HomeScreen` → `openSecretUnlock` → `PieceScreen` (B&W → color quadrant workbench) → `SolveScreen` → `openStoryDiscovery` / `openPieceHang` → `HomeScreen(focusSlotX: 27.8)`.

- [ ] **Step 1: Write failing unit tests in `app/src/tests/wave2ExtractedModules.test.ts` (RED)**
  - Test `shouldShowStoryDiscovery` returns `true` for 4-tile `secret-10` with a newly discovered story, `false` for 1-tile `secret-01` and `memory`.
  - Test `shouldShowPieceHang` returns `false` on tile 1/4 (`pieceJustCompleted: false`) of 4-tile `secret-10` (prevents premature ceremony!), `true` on tile 4/4 (`pieceJustCompleted: true`), and `true` on 1-tile non-replay `secret-01`.
  - Test `computeSecretRevealScale(maxDim)` returns `7` for `15×15` (`105px`) and `3` for `30×30` (`90px`, never `6` / `180px`).

- [ ] **Step 2: Run test to verify RED**
  Run: `cd app; npx vitest run src/tests/wave2ExtractedModules.test.ts`
  Expected: FAIL on missing helpers.

- [ ] **Step 3: Implement helpers and wire `homeScreen.ts`, `pieceScreen.ts`, `solveScreen.ts`, `overlays.ts`**
  - Export `shouldShowStoryDiscovery`, `shouldShowPieceHang`, and `computeSecretRevealScale` from `app/src/ui/navigation.ts` (or `pieceDisplay.ts`) and wire them into `SolveScreen` & `overlays.ts`.
  - `homeScreen.ts`: pass `this.ctx.manifest` to `getSecretAccessState`; route `entry.tileCount > 1` taps (`active`, `completed`, and post-unlock) to `{ screen: 'piece', pieceId: entry.id }`; pass `tileCount`, `dimsLabel`, `unlockWithSeasonComplete` to `openSecretUnlock`; update secret `aria-label` to `formatGridDims(width, height)`.
  - `pieceScreen.ts`: back button returns `{ screen: 'home', focusSlotX: piece.slotPosition }` for `kind === 'secret'`; allow `fitScale` up to `10` when `width <= 45`; cache B&W monochrome canvas for `revealStyle === 'bw_to_color'`; render seamless B&W → Color painted quadrants when incomplete (with warm seam dividers, draft markers, recommended highlight, and active story/selected highlight) and `transparentCutout: true` for secret pixel/timelapse rendering.
  - `solveScreen.ts`: use `piece.tiles.length === 1` for `isSingleTile`, format multi-tile secret `tileSub` with `tileCoord`, wire `shouldShowStoryDiscovery` & `shouldShowPieceHang` in `finishPostRinse`, and ensure `openPieceHang` returns to `{ screen: 'home', focusSlotX: piece.slotPosition }`.
  - `overlays.ts`: extend `SecretUnlockOptions` & `openSecretUnlockModal` for multi-tile + Season-1-gift wording; use `computeSecretRevealScale` in `renderSecretRevealStage`.

- [ ] **Step 4: Run full Vitest suite + typecheck to verify GREEN**
  Run: `cd app; npm run typecheck; npm test`
  Expected: PASS (0 TS errors, all Vitest suites green).

---

### Task 6: Documentation Sync, Full Verification Gates & Independent Milestone Review

**Files:**
- Modify: `docs/store/store_listing.md`
- Modify: `docs/walkthrough_master.md`

- [ ] **Step 1: Update `docs/store/store_listing.md` and `docs/walkthrough_master.md`**
  - Update Balcony Secret counts (`9` → `10`, noting nine `15×15` keepsakes + the `30×30` 90s Color CRT TV finale beneath `#28` Stag Wall Tapestry) and mark both Section 8 backlog items complete in `docs/walkthrough_master.md`.

- [ ] **Step 2: Run full Phase 1 + Phase 2 + Capacitor sync verification**
  Run:
  ```powershell
  python tools/build_portfolio.py --verify
  python -m unittest discover -s tools/tests
  cd app; npm run version:check; npm run typecheck; npm test; npm run build; npm run cap:sync
  ```
  Expected: Every command exits `0` with zero errors/warnings.

- [ ] **Step 3: Dispatch Independent Whole-Diff Milestone Code Reviewer (`research` subagent)**
  - Provide full `git status` + `git diff` scope, spec path, plan path, Review Focus items, and ledger rulings.
  - Re-grade findings; fix any Critical/Important findings via RED→GREEN TDD in one clean pass + re-verify full suite; ledger any deferred Minors.
  - Report final verified results cleanly to the user (holding `git commit` / `git push` until user confirms).
