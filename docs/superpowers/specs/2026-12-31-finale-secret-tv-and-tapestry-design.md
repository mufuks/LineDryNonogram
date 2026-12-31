# Design Spec — Rooftop Finale Craft Polish: Woven Stag Tapestry (`#28`) & 1990s Color CRT TV Balcony Secret (`secret-10`)

- **Date:** 2026-12-31
- **Project:** Line Dry: Nonogram (`com.cervocraft.linedry` · CervoCraft)
- **Status:** Ready for User Approval (Builder Check Completed)
- **Scope:** Two-part capstone upgrade for Season 1's rooftop finale gallery bay (`slot 27.80`):
  1. Tactile hand-knotted plush wool carpet upgrade for `#28` Stag Wall Tapestry (`deer-tapestry-10.webp`) — **already produced & visually approved**.
  2. New 10th Balcony Secret (`secret-10`): a 4-tile (`2×2` × `15×15` = `30×30`) **1990s Turkish Color CRT Television** (*90'lar Renkli Televizyon*) resting on the stone parapet directly beneath `#28`, featuring a signature **black-and-white → color TV** reveal as tiles are solved.

---

## 1. Intent & Why

Season 1 ends in a dedicated twin-pole gallery bay featuring `#28` Stag Wall Tapestry (*Geyikli Duvar Halısı*), the most recognizable Turkish household nostalgia artifact in the game. Previously:
- `#28`'s completed illustration read like a smooth digital storybook drawing inside a geometric border rather than a real woven wool carpet (unlike `usak-rug-07.webp` and `family-carpet-06.webp`).
- The parapet directly beneath `#28` (`slot 27.80`) sat empty, leaving an opportunity for an unforgettable warm 1990s heirloom pairing: the iconic *Geyikli Duvar Halısı* on the wall above, and a lace-doily-draped **1990s Color CRT TV** resting beneath it.
- Making `secret-10` our first `2×2` (`4 × 15×15`) Balcony Secret with a progressive **black-and-white → color broadcast** transformation captures the warm Turkish 80s–90s memory of switching from black-and-white TV to color TV, while rewarding players who complete Season 1 (`28/28`) with a heartfelt free finale keepsake (without breaking Atelier Pack's instant-access promise or early ad-unlock discovery).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **G1 (Tapestry Realism — Completed Art Asset):** Replace `#28`'s flat digital finish in `app/public/art/pieces/deer-tapestry-10.webp` (`900×600` RGBA WebP) with authentic hand-knotted plush Anatolian wool carpet pile, stitched selvedge edges, vibrant wool colors, and clean halo-free transparent cream wool fringe tassels while preserving exact `90×60` tile alignment.
- **G2 (90s Color CRT TV Finale Secret):** Add `secret-10` (`30×30`, `2×2` × `15×15`, `slot_position = 27.8`) with:
  - Approved Ghibli-gouache isolated parapet/completed illustration (`app/public/art/secrets/secret-10.png`, RGBA).
  - Compact-antenna `30×30` Classic Wool pixel art with crocheted white lace doily (*dantel örtü*), 7 crisp vintage color bars, twin circular rotary dials, glowing red standby LED, horizontal speaker slats, and stubby walnut feet.
  - All 4 `15×15` tiles strictly passing all 6 exact bitmask `line_logic` gates in `tools/solver.py` (`min_fill=25`, `max_fill=78`, zero guessing).
  - 4 localized tile-mapped `storyDetails` (`en`/`tr`/`de`) and a nostalgic 90s `hemTicket`.
- **G3 (Progressive Black-and-White → Color Reveal):**
  - On the **Rooftop parapet (`RooftopScene`)**, once unlocked (`active`), `secret-10` appears as a vintage **black-and-white CRT TV** (`0/4`), and as each `15×15` quadrant is solved (`1/4 → 2/4 → 3/4 → 4/4`), that exact quadrant awakens into full warm 90s color until the completed `4/4` TV glows in full color.
  - On the **Workbench (`PieceScreen`)**, while `secret-10` is incomplete (`0/4`–`3/4`), the canvas renders the same seamless **vintage B&W painted TV illustration → full-color painted TV illustration** quadrant-by-quadrant reveal (identical to `RooftopScene`, zero nonogram pixel spoiler, zero mixed-medium seam mismatch), with draft/recommended markers overlaid on unsolved tiles. Solving each tile still plays its full-color `15×15` pixel-art rinse wave inside `SolveScreen`, and upon `4/4` completion `PieceScreen` supports toggling between full-color painted illustration and seamless `30×30` full-color pixel art plus Watch Rinse timelapse.
- **G4 (Dual Unlock Rule — Season 1 Gift + Standard Early Access):**
  - `secret-10` automatically unlocks for free once `#28` (`deer-tapestry-10`) / Season 1 is completed (`isSeasonComplete === true`).
  - Before Season 1 is complete, players can also unlock all 4 tiles permanently via **1 rewarded video ad** OR immediately via **Atelier Pack** (`atelierPackOwned === true`), identical to `secret-01..09`.
- **G5 (General Multi-Tile Secret Architecture):** All UI/routing/rendering changes are capability-driven (`entry.tileCount > 1`, `entry.unlockWithSeasonComplete`, `entry.revealStyle === 'bw_to_color'`), with zero hardcoded `'secret-10'` checks in screens or engine modules.

### Non-Goals
- Do NOT alter Season 1 clothesline piece/tile totals (`28` pieces, `299` tiles remain unchanged; secrets remain separate from `totalPieces` / `totalTiles`).
- Do NOT change save schema version (`SaveStateV1` already stores `pieces[id].solvedTiles`, `perfectTiles`, `discoveredStories`, `drafts`, `completed`, and `unlockedSecrets[]` identically for multi-tile and single-tile pieces).
- Do NOT alter the single-tile flow of `secret-01..09` (`tileCount === 1` keeps direct tap → solve → rooftop flow and `openSecretInspect` modal).
- Do NOT add external Python dependencies to `tools/` (pure Python 3.10+ stdlib only) or new npm runtime packages to `app/`.

### Anti-Goals
- **Nonogram Spoiler Leak:** Unsolved tiles on `PieceScreen` MUST NOT show the monochrome pixel-grid solution (which would reveal exact filled cells); they must use the soft B&W painted illustration (`secret-10.png`) veiled behind the tile hit grid.
- **Premature Completion Ceremony:** Solving tile 1/4, 2/4, or 3/4 of `secret-10` MUST NOT fire `openPieceHang` or mark the secret completed.
- **Cross-Platform Grayscale Failure:** Do NOT depend on `CanvasRenderingContext2D.filter = 'grayscale(100%)'` (inconsistent on older iOS WKWebView / Android WebViews); generate the cached monochrome offscreen canvas via explicit pixel-level luminance conversion (`ImageData`).
- **Parapet Overlap:** The enlarged `secret-10` TV prop must sit cleanly on `parapetTopY` without overlapping `#28` Stag Wall Tapestry's bottom fringe on `393×851` mobile viewports.

---

## 3. Architectural Constraints

- **Layer Boundaries (`AGENTS.md`):**
  - `app/src/engine/` remains pure TypeScript (zero imports from `state/`, `i18n/`, `ui/`, or `@capacitor/*`).
  - `app/src/state/` remains pure TypeScript (zero `@capacitor/*` imports).
  - `tools/` remains pure Python standard library (zero Pillow or external pip imports; Pillow may only be used for one-off offline asset processing outside `tools/`).
- **Portfolio Single Source of Truth:** `python tools/build_portfolio.py` compiles `portfolio/manifest.json`, `portfolio/secrets/secret-10.json`, and `viewer/portfolio-bundle.js`. Checksums and dimensions must pass `python tools/build_portfolio.py --verify` and `app/src/tests/portfolioContract.test.ts`.
- **Localization Contract:** Every string key in `app/src/i18n/strings.ts` is `satisfies`-typechecked across `en`, `tr`, and `de`.
- **Offline-First & Respectful Monetization:** Zero forced ads; Atelier Pack continues to unlock all 10 Balcony Secrets immediately (including `secret-10`) without ads; Debug tools stay gated behind `isDebugBuildEnabled()`.
- **Vitest Environment:** Pure Node (`vitest`); UI logic tests target pure engine/helper/coordinator modules.

---

## 4. Approaches Considered

### Approach A (Selected) — Generalize `PieceScreen` & Data-Driven Multi-Tile Secrets (`tileCount > 1`)
- Keep `secret-10` as a standard `kind: 'secret'` entry with `dimensions: 30×30`, `tileCount: 4`, `completedArt: 'art/secrets/secret-10.png'`, `unlockWithSeasonComplete: true`, and `revealStyle: 'bw_to_color'`.
- Route any unlocked or completed secret with `tileCount > 1` into the existing **`PieceScreen`** workbench (which already provides free tile order, zoom toggle, 4 story pills, stitched hem ticket, Art/Pixel toggle, Watch Rinse timelapse, and per-tile replay), while `tileCount === 1` secrets keep their fast single-tile flow.
- **Why selected:** Reuses ~95% of battle-tested `PieceScreen`, `GameStore`, `RooftopJournal`, `Whispers`, and `Atelier Pack` infrastructure; avoids bloating `overlays.ts`; gives the 90s TV the full cozy oak-workbench craft ritual; and scales cleanly if future seasons add more multi-tile secrets.
- **Tradeoff:** Updates `getSecretAccessState` callers across engine/UI/tests to supply `manifest` (or season completion context), adjusts `PieceScreen` back-navigation and `SolveScreen` completion guards for `kind === 'secret' && tileCount > 1`, and updates hardcoded `"9"` / `"15×15"` copy across `strings.ts`, tests, and docs.

### Approach B (Rejected) — Custom `2×2` Secret Picker Overlay Inside `overlays.ts`
- Keep `PieceScreen` strictly for `memory`/`giant_textile` and build a standalone `2×2` mini-grid modal inside `overlays.ts`.
- **Why rejected:** Duplicates 250–300+ lines of tile grid, draft indicators, story details, Art/Pixel switching, hem ticket, and rinse timelapse inside an already large `overlays.ts`, and cramps a 4-tile capstone into a small dialog instead of the warm workbench screen.

---

## 5. Detailed Design

### 5.1 Item 1 — `#28` Stag Wall Tapestry (`deer-tapestry-10.webp`)
- **Asset:** `app/public/art/pieces/deer-tapestry-10.webp` — already generated, alpha-extracted, visually inspected (3× fringe zoom over sky & parchment), and approved by user (`900×600` RGBA WebP, 227 KB).
- **Verification:** Confirm `app/dist/` and Android synced assets receive the updated file during `npm run build` and `npm run cap:sync`.

### 5.2 Phase 1 — `secret-10` Puzzle Recipe, Schema & Compiler (`tools/`)

#### 5.2.1 Recipe & Metadata (`tools/recipes/secrets.py`)
Add `s10` (`secret-10`) to `build_balcony_secrets()` (now returning 10 secrets):
- `id`: `"secret-10"`
- `season`: `1`
- `order_index`: `10`
- `slot_position`: `27.8` (matches `finaleCenterSlot = 27.80` in `app/src/render/rooftopAssets.ts`)
- `kind`: `"secret"`, `category`: `"secret"`
- `completed_art`: `"art/secrets/secret-10.png"`
- `unlock_with_season_complete`: `True`
- `reveal_style`: `"bw_to_color"`
- `color_grid`: `30×30` Classic Wool palette grid based on the approved compact-antenna `v3` CRT TV composition (4-row chrome V-antennas, shaded-edge scalloped ivory crocheted lace doily, rounded walnut cabinet, 7 crisp vintage color bars, twin circular rotary dials, glowing red standby LED, horizontal speaker slats, stubby walnut feet). Canonical approved `v3` baseline grid (`len(row) == 30` for all 30 rows, baseline `empty_codes = {"P", "W", "b", "w"}`, already verified 4/4 `line_logic`-solvable with quadrant fills `[40.9%, 50.7%, 64.9%, 79.1%]` — only ~3 cells in the bottom-right quadrant need light adjustment to bring it under `78.0%` without altering the silhouette):
  ```python
  BASELINE_TV_GRID = [
      "XXXXXXXXXbXXXXXXXXXXbXXXXXXXXX",  # 00
      "XXXXXXXXXXDXXXXXXXXDXXXXXXXXXX",  # 01
      "XXXXXXXXXXXbXXXXXXbXXXXXXXXXXX",  # 02
      "XXXXXXXXXXXXdDDDDdXXXXXXXXXXXX",  # 03
      "XXXXddddwwwwdDDDDdwwwwddddXXXX",  # 04
      "XXddFFFwWWwWWwWWwWWwWWwFFFddXX",  # 05
      "XdFFFFwWWWWwWWWWWWwWWWWwFFFFdX",  # 06
      "XdFFdDwWWwFFwWWWWwFFwWWwDdFFdX",  # 07
      "XdFDDDDDDDDDwWWWWwDDDDDDDddFdX",  # 08
      "XdFDbWGGGbbSSSPPRRRBbDdGoGdFdX",  # 09
      "XdFDWWGGGbbSSSPPRRRBBDdoWodFdX",  # 10
      "XdFDWWGGGbbSSSPPRRRBBDdGoGdFdX",  # 11
      "XdFDWWGGGbbSSSPPRRRBBDddddDFdX",  # 12
      "XdFDWWGGGbbSSSPPRRRBBDdGoGdFdX",  # 13
      "XdFDWWGGGbbSSSPPRRRBBDdoWodFdX",  # 14
      "XdFDWWGGGbbSSSPPRRRBBDdGoGdFdX",  # 15
      "XdFDWWGGGbbSSSPPRRRBBDddRdDFdX",  # 16
      "XdFDWWGGGbbSSSPPRRRBBDddddDFdX",  # 17
      "XdFDWWGGGbbSSSPPRRRBBDdFFFdFdX",  # 18
      "XdFDWWGGGbbSSSPPRRRBBDdDDDdFdX",  # 19
      "XdFDWWGGGbbSSSPPRRRBBDdFFFdFdX",  # 20
      "XdFDwwGGGbbSSSPPRRRBBDdDDDdFdX",  # 21
      "XdFDbwwGGbbSSSPPRRRBbDdFFFdFdX",  # 22
      "XdFDDDDDDDDDDDDDDDDDDDdddddFdX",  # 23
      "XdFFFFFFFFFFFFFFFFFFFFFFFFFFdX",  # 24
      "XdFFFFFFFooooooooooFFFFFFFFFdX",  # 25
      "XXdffffffffffffffffffffffffdXX",  # 26
      "XXXddddddddddddddddddddddddXXX",  # 27
      "XXXXddFFdXXXXXXXXXXXXdFFddXXXX",  # 28
      "XXXXXdddXXXXXXXXXXXXXXdddXXXXX",  # 29
  ]
  # Baseline empty_codes = {"P", "W", "b", "w"}
  ```
- `solve_mask`: derived via `derive_solve_mask_from_empty` (tuning ~3–6 minor cells in bottom-right quadrant — e.g. softening speaker slats or lower walnut bevel highlight using `'w'`/`'b'` — so all 4 `15×15` tiles strictly satisfy `25%–78%` fill and pass all 6 `tools/solver.py` pure `line_logic` gates while keeping the exact approved `v3` silhouette).
- **Localized Metadata (Proposed copy — builder/user may polish wording):**
  - `title`:
    - `en`: `"90s Color TV"`
    - `tr`: `"90'lar Renkli Televizyon"`
    - `de`: `"90er-Farbfernseher"`
  - `subtitle`:
    - `en`: `"Lace doily, rabbit ears & evening test bars"`
    - `tr`: `"Üstünde dantel örtüsü, camında renk çubukları"`
    - `de`: `"Häkeldeckchen, Zimmerantenne & Farbbalken"`
  - `hem_ticket`:
    - `en`: `"The night color television arrived in the parlor, everyone sat beneath the stag tapestry just watching the test bars glow."`
    - `tr`: `"Salona ilk renkli televizyon geldiği akşam, geyikli halının altında herkes büyülenmiş gibi yayın renklerini izlemişti."`
    - `de`: `"Am Abend, als der erste Farbfernseher ins Wohnzimmer kam, saßen alle unter dem Hirschteppich und staunten über die Farbbalken."`
- **4 Tile-Mapped `story_details` (tiles `[0]`, `[1]`, `[2]`, `[3]`):**
  - Tile `0` (`tx=0, ty=0`, Top-Left): **Crocheted Doily & Left Antenna** (*Tığ İşi Dantel & Anten* / *Häkeldeckchen & Antenne*) — ivory scalloped lace draped over the walnut bezel with the left rabbit ear tilted for reception.
  - Tile `1` (`tx=1, ty=0`, Top-Right): **Channel Dials & Right Antenna** (*Kanal Düğmeleri & Sağ Anten* / *Drehregler & Rechte Antenne*) — twin click-stop rotary knobs and the matching rabbit-ear rod catching the evening broadcast.
  - Tile `2` (`tx=0, ty=1`, Bottom-Left): **Warm Color Broadcast Bars** (*Renkli Yayın Çubukları* / *Bunte Testbild-Balken*) — the curved glass tube coming alive in ochre, sage, rose, and madder red after years of black-and-white.
  - Tile `3` (`tx=1, ty=1`, Bottom-Right): **Standby Light & Speaker Grille** (*Kırmızı Işık & Hoparlör* / *Standby-Licht & Lautsprecher*) — a tiny glowing red power lamp above warm slatted speaker bars and stubby walnut feet.

#### 5.2.2 Compiler & Payload Fields (`tools/solver.py`, `tools/build_portfolio.py`)
- Add optional fields on `PieceSpec` (`tools/solver.py`):
  - `unlock_with_season_complete: bool = False`
  - `reveal_style: str | None = None`
  (Note: `completed_art: str | None = None` already exists on `PieceSpec` — confirm and reuse it!)
- Emit optional camelCase JSON keys **only when set/truthy** in both compiled piece JSON (`secret-10.json`) and `manifest.json` entry (`_build_manifest_entry`):
  - `"completedArt": "art/secrets/secret-10.png"`
  - `"unlockWithSeasonComplete": true`
  - `"revealStyle": "bw_to_color"`
- Keep `SECRET_PIECE_POLICY` (`tile_size=15`, `min_fill=25`, `max_fill=78`) intact; update CLI summary printout in `tools/build_portfolio.py` so it no longer prints hardcoded `"15x15 secrets"` inaccurately (e.g., `"+ 10 secrets (13 tiles) passed line_logic gate."` or `"+ {totalSecrets} secrets passed line_logic gate."`).
- Update `tools/tests/` assertions that currently expect `9` secrets or `15×15` only for every secret.

### 5.3 Asset Pipeline — `secret-10.png`
- **Approved Source Artifacts (Session Brain Directory):**
  - Raw approved Studio Ghibli gouache TV illustration: `C:\Users\ufuk.soylemez\.gemini\antigravity\brain\27288505-84d6-4625-ae23-1fa69c1de231\secret_10_tv_mockup_1798724107683.jpg`
  - Pre-extracted clean RGBA cutout (`512×512`, ~6% margin, white exterior flood-filled with edge feathering while preserving opaque ivory lace doily & glass reflection): `C:\Users\ufuk.soylemez\.gemini\antigravity\brain\27288505-84d6-4625-ae23-1fa69c1de231\scratch\secret-10-tv-cutout.png`
- **Target Asset:** Copy/optimize the `512×512` RGBA PNG to `app/public/art/secrets/secret-10.png` (crisp at 2x DPR on both `RooftopScene` ~104px parapet draw size and `PieceScreen` ~300px workbench view, zero white edge halo).
- Keep the existing `app/public/art/secrets/secret-01.png..secret-09.png` untouched.

### 5.4 Phase 2 — TypeScript Types, Engine & Unlock Rules

#### 5.4.1 Portfolio Types (`app/src/types/portfolio.ts`)
Add optional fields to both `ManifestPieceEntry` and `PieceData`:
```ts
unlockWithSeasonComplete?: boolean;
revealStyle?: 'bw_to_color';
```

#### 5.4.2 Progression & Unlock Logic (`app/src/engine/progression.ts`)
Update `getSecretAccessState`:
```ts
export function getSecretAccessState(
  save: SaveStateV1,
  secretId: string,
  manifest?: ManifestData,
): PieceAccessState
```
*(Builder note: keeping `manifest` optional preserves clean call sites, or making a single consistent signature `getSecretAccessState(save, secretId, manifest)` and passing `manifest` at every app call site guarantees `unlockWithSeasonComplete` is NEVER accidentally skipped! Prefer **requiring** `manifest` — or checking every call site in `app/src/` and tests so no runtime path can omit it!)*
Resolution order:
1. If `save.pieces[secretId]?.completed` → `'completed'`.
2. If `save.atelierPackOwned === true` → `'active'`.
3. If `save.unlockedSecrets?.includes(secretId)` → `'active'`.
4. Defensive progress check: if `save.pieces[secretId]` has `solvedTiles.length > 0 || Object.keys(drafts).length > 0` → `'active'` (ensures in-progress progress is never locked out).
5. Season-completion gift check: if `manifest` is provided, look up `entry = manifest.secrets?.find(s => s.id === secretId)`. If `entry?.unlockWithSeasonComplete === true` and `computeSeasonSummary(manifest, save).isSeasonComplete` → `'active'`.
6. Otherwise → `'locked'`.

**Journal & Story Stats (`computeRooftopJournalStats`):**
- `completedPieces / totalPieces` (`28`) and `solvedTiles / totalTiles` (`299`) continue iterating ONLY `manifest.pieces`.
- `solvedSecrets / totalSecrets` automatically becomes `X / 10`.
- `perfectSecrets` continues using `isPiecePerfect(secret, save.pieces[secret.id])`, which checks `completed && perfectTiles.length >= secret.tileCount` (so `secret-10` counts as a flawless secret only when all 4 tiles are solved with 0 mistakes!).
- **Design Decision (Builder/Author Call — confirmable by user):** `discoveredStories / totalStories` in `RooftopJournal` continues tracking Season 1 textiles (`manifest.pieces`), so Season 1's existing story counter doesn't break or require loading secret JSONs inside `openRooftopJournal`, while `secret-10`'s 4 story pills live joyfully on `secret-10`'s own `PieceScreen`!

#### 5.4.3 Rooftop Whispers (`app/src/engine/whispers.ts`)
- Pass `manifest` to every `getSecretAccessState(save, secret.id, manifest)` call.
- Priority 3 (active draft on non-giant): already iterates `orderedSecrets` and checks `hasActiveUnsolvedDraft(save.pieces[secret.id], secret.tileCount)` — works seamlessly for 4-tile `secret-10`.
- Priority 4 (engaged secret or post-Season-1 fallback):
  1. First, check for any **engaged** active unsolved secret: `(save.unlockedSecrets?.includes(s.id) || (save.pieces[s.id]?.solvedTiles.length ?? 0) > 0) && getSecretAccessState(save, s.id, manifest) === 'active'`. This guarantees a player who solved `1/4` tiles of `secret-10` via Atelier Pack or Season 1 gift still gets a gentle balcony secret whisper if they drift away, while keeping the guard preventing Atelier Pack's blanket secret access from hijacking Season 1 piece `#1` when the player hasn't touched any secret yet.
  2. Next, when `season.isSeasonComplete && !allSecretsSolved` **(Author Call — confirmable by user)**: prefer the first **already-`'active'`** unsolved secret (`orderedSecrets.find((s) => getSecretAccessState(save, s.id, manifest) === 'active')`) before falling back to the first locked unsolved secret (`orderedSecrets.find((s) => getSecretAccessState(save, s.id, manifest) !== 'completed')`).
     - For free players finishing Season 1 (`28/28`), this warmly points right to their newly auto-unlocked free finale gift (`secret-10` at `slot 27.8`) rather than an ad-locked secret; once `secret-10` is solved, it falls back to `secret-01`.
     - For Atelier Pack owners (all 10 secrets `'active'`), it preserves lowest-order progression starting at `secret-01`.
     - Update `app/src/tests/whispers.test.ts` to assert both cases explicitly.

### 5.5 Phase 2 — Rooftop Parapet Rendering (`RooftopAssetStore` & `RooftopScene`)

#### 5.5.1 Pixel-Level Vintage B&W Cache (`app/src/render/rooftopAssets.ts`)
Add `private readonly secretMonochromes = new Map<string, HTMLCanvasElement>()` and:
```ts
getSecretMonochromeCanvas(secretId: string, sprite: HTMLImageElement): HTMLCanvasElement
```
- Creates an offscreen canvas sized `220×220` (crisp at 2x DPR for ~104px parapet draw size), draws `sprite` with `imageSmoothingQuality = 'high'`, reads `ImageData`, converts every non-transparent pixel using BT.601 luminance `l = Math.round(0.299 * r + 0.587 * g + 0.114 * b)` with a warm vintage CRT tube tint `(l, l, Math.round(l * 0.96))`, preserves original alpha `a`, and caches it (cleared when sprite reloads or `destroy()` runs).
- Zero reliance on `ctx.filter`; works identically on Android WebView, iOS WKWebView, and desktop browsers.

#### 5.5.2 Enlarged Parapet Prop & Quadrant B&W → Color Reveal (`app/src/render/rooftopScene.ts`)
In `drawBalconySecrets`:
- Base size: `basePropSize = Math.round(Math.min(82, Math.max(66, this.height * 0.148)))`.
- Per-secret size:
  - Single-tile secret (`secret.tileCount <= 1`): `propSize = basePropSize`.
  - Multi-tile secret (`secret.tileCount > 1`): `propSize = Math.round(Math.min(104, basePropSize * 1.28))`.
- Grounding: `drawY = Math.round(parapetTopY - propSize * 0.9375)` (keeps the TV feet resting cleanly on the stone coping with ~20+ px clearance below `#28` Stag Wall Tapestry's fringe).
- Visibility cull margin: widen from `90` to `120` px so the larger prop never pops in late.
- Access check: pass `this.manifest` to `getSecretAccessState(this.save, secret.id, this.manifest)`.
- Rendering states for `secret.revealStyle === 'bw_to_color'`:
  - **`locked`:** Standard warm pulsing golden silhouette (`getSecretSilhouetteCanvas`), glowing aura + sparkles on proximity (consistent with `#1..#9`).
  - **`active` (`0..3` solved tiles):**
    1. Draw soft warm golden pulsing aura behind the TV (`glowStrength = 0.55 + 0.35 * pulse`) + floating sparkles (same active visual cue as other unlocked secrets).
    2. Draw the cached vintage **black-and-white CRT TV** (`getSecretMonochromeCanvas(secret.id, sprite)`) at `(drawX, drawY, propSize, propSize)`.
    3. Read `solvedTiles = this.save?.pieces[secret.id]?.solvedTiles ?? []`. For each solved tile index `idx`, compute `tx = idx % tileCols`, `ty = Math.floor(idx / tileCols)`, `qx = drawX + tx * (propSize / tileCols)`, `qy = drawY + ty * (propSize / tileRows)`, `qw = propSize / tileCols`, `qh = propSize / tileRows`: clip to `(qx, qy, qw, qh)` and draw the full-color `sprite` at `(drawX, drawY, propSize, propSize)`.
    4. Result: `0/4` = pure vintage B&W TV; `1/4..3/4` = exact solved quadrants bloom into warm 90s color right on the rooftop stone parapet!
  - **`completed` (`4/4`):** Draw full vibrant 90s Color CRT TV `sprite` cleanly (zero aura/sparkles).

### 5.6 Phase 2 — Workbench (`PieceScreen`), Home, Solve & Overlays

#### 5.6.1 `HomeScreen` (`app/src/ui/homeScreen.ts`)
- Pass `this.ctx.manifest` to every `getSecretAccessState(save, secret.id, this.ctx.manifest)` call.
- `handleSecretTap(secretId)`:
  - Determine `isMultiTile = entry.tileCount > 1`.
  - If `access === 'active'`:
    - `isMultiTile` → `navigate({ screen: 'piece', pieceId: secretId })`.
    - single-tile → `navigate({ screen: 'solve', pieceId: secretId, tileIndex: 0, isReplay: false })`.
  - If `access === 'completed'`:
    - `isMultiTile` → `navigate({ screen: 'piece', pieceId: secretId })`.
    - single-tile → existing `openSecretInspect` modal.
  - If `access === 'locked'`:
    - Call `openSecretUnlock` passing `tileCount: entry.tileCount`, `dimsLabel: formatGridDims(entry.dimensions.width, entry.dimensions.height)`, `unlockWithSeasonComplete: Boolean(entry.unlockWithSeasonComplete)`.
    - On `onRewarded` (calls `store.unlockSecret(entry.id)`) or `onAtelierUnlocked`: navigate to `{ screen: 'piece', pieceId: entry.id }` if `isMultiTile`, else `{ screen: 'solve', pieceId: entry.id, tileIndex: 0, isReplay: false }`.
- Secret aria-label in `syncProgressChrome`: use `formatGridDims(secret.dimensions.width, secret.dimensions.height)` (e.g., `30×30` instead of hardcoded `tileSize || 15`).

#### 5.6.2 `PieceScreen` (`app/src/ui/pieceScreen.ts`)
- Back button (`#btn-piece-back`): if `piece.kind === 'secret'`, navigate to `{ screen: 'home', focusSlotX: piece.slotPosition }`; else `{ screen: 'home', focusPieceId: piece.id }`.
- Canvas scaling (`renderCanvasOnly`):
  - For a `30×30` multi-tile secret (`!isMemory`), existing `Math.max(3, Math.min(7, Math.floor(wellInnerW / width)))` naturally yields `scale = 7` (`210×210 px`) — let's allow `Math.min(10, ...)` for small multi-tile grids (`width <= 45`) so `30×30` fills the oak workbench handsomely (`~270–300 px` at `1×` and `~450 px` zoomed, never tiny!).
- **B&W → Color Workbench Rendering (`piece.revealStyle === 'bw_to_color'`) — Author Call (matches approved B&W→Color mockup, zero mixed-medium seam mismatch & zero nonogram spoiler):**
  - Always load `piece.completedArt` (`ensureCompletedArtLoaded`) immediately when `piece.revealStyle === 'bw_to_color' && piece.completedArt` (even before `isCompleted`).
  - **In-progress (`!isCompleted` and `timelapseCount === null`) with `artImg` loaded:**
    1. Render at DPR-scaled canvas size (`dispW * dpr × dispH * dpr`, `canvas.classList.add('smooth-art')`), clearing to transparent over the warm workbench background.
    2. Draw the cached pixel-level **vintage B&W painted TV** (`createMonochromeSpriteCanvas(artImg)`) across the full canvas as the base layer.
    3. For every tile `tile` in `solvedSet`: clip to its quadrant `(tile.tx * cellW, tile.ty * cellH, cellW, cellH)` and draw full-color `artImg` cleanly across the full canvas rect so solved quadrants bloom seamlessly from B&W into full 90s color with **zero seam misalignment** and **zero pixel-solution spoiler**!
    4. Draw subtle warm tile seam dividers (`rgba(116, 92, 68, 0.26)`), standard draft corner markers (`DRAFT_MARKER`) on unsolved tiles in `draftSet`, recommended tile highlight border (`#a83c2c` / `#d49e46`), and active story/selected-tile golden frame (`highlightedSet`) on solved quadrants.
    5. Fallback while `artImg` is still loading: existing `renderTextileCanvas` (raw cloth for unsolved, pixel art for solved).
  - **Completed (`isCompleted` and `timelapseCount === null`):**
    - `!preferPixelArt && artImg`: renders full-color `secret-10.png` illustration (identical to completed giant textiles, with story/selected tile gold highlight).
    - `preferPixelArt`: renders seamless full-color `30×30` pixel art via `renderTextileCanvas(..., { transparentCutout: true })` so the retro TV pixel art floats cleanly over the oak workbench without beige box corners!
  - **Watch Rinse Timelapse (`timelapseCount !== null`):**
    - Uses `renderTextileCanvas(..., { transparentCutout: true })` stepping `0 → 4` tiles (or seamless B&W → color stepping), preserving instant joyful replay!
  - Note: solving each individual `15×15` tile inside `SolveScreen` always plays its full-color `15×15` pixel-art rinse wave before returning to `PieceScreen`.

#### 5.6.3 `pieceDisplay.ts`, `navigation.ts`, `solveScreen.ts`, `overlays.ts`
- **`app/src/ui/pieceDisplay.ts`:**
  - Pass `manifest` to `getSecretAccessState(save, entry.id, manifest)`.
  - For an incomplete (`locked` or `active`) multi-tile secret (`entry.tileCount > 1`):
    - `title`: `t(lang, 'secretSilhouetteTitle', { order: entry.orderIndex })` (spoiler-free until `4/4` completion!)
    - `subtitle`:
      - If `active`: show progress subtitle, e.g., `t(lang, 'activeGiantSubtitle', { width, height, solved, total })` (or with stories when `totalStoryGroups` provided) — reuses existing clean format `30×30 · 2/4 squares`!
      - If `locked`: `t(lang, 'secretMultiSilhouetteSubtitle', { dims: '30×30', total: 4 })`.
  - Once `completed`: reveals true `entry.title[lang]`, `entry.subtitle[lang]`, `showRealArtwork: true`, `showHemTicket: true`.
- **`app/src/ui/navigation.ts`:**
  - In `resolveSolveBackRoute` & `resolvePostRinseBackRoute`:
    - If `entry.kind === 'secret' && entry.tileCount > 1`, return `{ screen: 'piece', pieceId }`.
    - If `entry.kind === 'secret' && entry.tileCount <= 1`, return `{ screen: 'home', focusSlotX: entry.slotPosition }`.
- **`app/src/ui/solveScreen.ts`:**
  - `tileSub`: when `piece.kind === 'secret' && piece.tiles.length > 1`, format as `${t(lang, 'tileCoord', { col: tile.tx + 1, row: tile.ty + 1 })} · ${formatGridDims(cols, rows)}` (identical to `giant_textile`).
  - `finishPostRinse`:
    - Fire `openStoryDiscovery` whenever `outcome.newlyDiscoveredStories.length > 0 && piece.tiles.length > 1` (works for both `giant_textile` and multi-tile `secret`!).
    - Fire `openPieceHang` ONLY when `outcome.pieceJustCompleted || (piece.tiles.length === 1 && !this.isReplay)`.
    - When `openPieceHang` completes for `piece.kind === 'secret'`, navigate to `{ screen: 'home', focusSlotX: piece.slotPosition }` so the player sees their newly awakened full-color 90s TV sitting on the parapet right beneath `#28` Stag Wall Tapestry!
  - `renderPostRinseToolbar`: when `piece.tiles.length > 1` and not completed, already offers "Next Square" + "Back to Textile" (`resolvePostRinseBackRoute` → `PieceScreen`)! Verify `isSingleTile` flag in `openOutOfLivesPrompt` uses `this.piece.tiles.length === 1` rather than `kind === 'secret'`.
- **`app/src/ui/overlays.ts`:**
  - `SecretUnlockOptions`: add optional `tileCount?: number`, `dimsLabel?: string`, `unlockWithSeasonComplete?: boolean`.
  - `openSecretUnlockModal`:
    - When `(options.tileCount ?? 1) > 1`:
      - Subtitle uses dedicated multi-tile copy (`secretUnlockMultiBody` when `unlockWithSeasonComplete` is true & `canWatchAd`: mentions watching 1 short ad permanently unlocks all 4 squares — OR completing `#28` unlocks it automatically for free!).
      - Ad button label uses `btnWatchAdSecretMulti` (`Watch Ad · Unlock {dims}` / `Reklam İzle · {dims} Aç`).
      - When `!canWatchAd` and `unlockWithSeasonComplete`: mentions Season 1 completion unlocks it for free even in web preview!
  - `renderSecretRevealStage`: change `Math.max(6, Math.floor(108 / maxDim))` → `Math.max(3, Math.floor(108 / maxDim))` so `30×30` renders at `90×90 px` cleanly beside `secret-reveal-ghibli` in `openPieceHangModal`!

### 5.7 Localization (`app/src/i18n/strings.ts`) & Docs
- Update all 3 locales (`en`, `tr`, `de`):
  - Update `"9"` Balcony Secrets references in `atelierPackSettingsDesc`, `atelierPackActiveDesc`, `atelierPackPerkSecrets` to reflect **10 Balcony Secrets** (e.g., `"All 10 Balcony Secrets..."` / `"10 Balkon Sırrı..."` / `"Alle 10 Balkon-Geheimnisse..."` — and remove `"15×15"` from `atelierPackPerkSecrets` so it accurately covers both the nine `15×15` secrets and the `30×30` finale secret!).
  - Add new multi-tile secret keys (`secretMultiSilhouetteSubtitle`, `secretUnlockMultiBody`, `secretUnlockMultiNoAdBody`, `btnWatchAdSecretMulti`).
- Update `docs/store/store_listing.md` (mention 10 Balcony Secrets where 9 was listed) and `docs/walkthrough_master.md` (reflect `10` Balcony Secrets including the `30×30` 90s Color CRT TV finale + upgraded woven Stag Wall Tapestry, and mark Section 8 backlog items complete).

---

## 6. What's Left to the Builder

- Exact minor cell-level tuning of the approved `v3` `30×30` CRT TV color grid & `empty_codes` (preserving the exact compact 4-row antenna, scalloped crocheted lace doily, 7 color bars, twin circular dials, red LED, speaker slats, and stubby feet silhouette) so all 4 `15×15` tiles strictly pass all 6 `tools/solver.py` pure `line_logic` gates (`25%–78%` fill, zero guessing).
- Exporting the approved `secret_10_tv_mockup_1798724107683.jpg` to cleanly alpha-masked `512×512` RGBA `app/public/art/secrets/secret-10.png` (verifying zero white edge halo on both sky and stone parapet).
- Extracting the shared warm-grayscale `ImageData` helper (e.g. `createMonochromeSpriteCanvas`) so `RooftopAssetStore` and `PieceScreen` reuse one clean utility without duplication.
- Comprehensive Phase 1 (`tools/tests/`) and Phase 2 (`app/src/tests/`) test updates and new unit tests covering:
  - `secret-10` 4-tile `line_logic` compilation and manifest contract (`totalSecrets: 10`, `tileCount: 4`, `slotPosition: 27.8`, `unlockWithSeasonComplete: true`, `revealStyle: 'bw_to_color'`, `completedArt`).
  - `getSecretAccessState` dual-unlock matrix (locked before `#28`, auto-active after `#28`, early active via ad `unlockedSecrets`, early active via `atelierPackOwned`, active when partial progress exists, completed at `4/4`).
  - `navigation.ts` multi-tile secret back-routing (`SolveScreen` ↔ `PieceScreen` ↔ `HomeScreen(focusSlotX: 27.8)`).
  - `whispers.ts` handling of in-progress and Season-1-unlocked `secret-10` without hijacking Season 1 piece `#1`.
  - `pieceDisplay.ts` spoiler-free multi-tile progress metadata vs completed reveal.
- Full verification gates (`python tools/build_portfolio.py`, `--verify`, `unittest`, `npm run version:check`, `typecheck`, `test`, `build`, `cap:sync`).
