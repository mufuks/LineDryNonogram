# Balcony Secrets (`12×12`) — Design Document

**Date:** 2026-12-29  
**Target Version:** `v0.4.0` (`Line Dry: Nonogram`)  
**Status:** Implemented — Verified on `12×12` & Ghibli Rooftop Props

---

## 1. Overview & Goals
Add **9 hidden, rewarded-ad unlocked `12×12` bonus puzzles** ("Balkon Sırları" / "Balcony Secrets" / "Balkongeheimnisse") nestled directly along the Mediterranean stone balcony parapet of `HomeScreen`.

- **Player-initiated positive monetization:** Unlike emergency ads (out of lives / extra hint), Balcony Secrets reward curiosity with genuinely detailed **144-pixel (`12×12`)** keepsake pixel art, unlocked **permanently** after watching 1 short rewarded ad.
- **Zero zoom, consistent rules:** Each secret is a single **`12×12`** nonogram (`4 | 4 | 4` bold dividers, `23–26px` cells on `360–393px` phones — comfortably playable zoom-free), sharing the exact same **3 hearts** (`MAX_TILE_MISTAKES = 3`) and **1 free hint** (`MAX_FREE_TILE_HINTS = 1`) loop.
- **Zero clutter to Season 1 progression:** Season 1's `28` main pieces (`276` tiles) and 28-dot navigation bar remain 100% pure and completable without ads. Balcony Secrets live in a separate `✦ 0/9` collection counter.

---

## 2. Placement & Discovery Loop ("Silüet → Yaklaşınca Uyanma → Renkli Sergi")

### Exact Parapet Coordinates
Season 1 repeats a `2 memories + 1 giant textile` cadence 9 times (`slots 0..26`, plus epilogue memory `#28` at `slot 27`). Poles sit at `[-0.82, 2.5, 5.5, 8.5, 11.5, 14.5, 17.5, 20.5, 23.5, 26.5, 27.82]`.

The **9 Balcony Secrets** sit on top of the flat sunlit stone coping (`parapetTopY`) at the exact midpoints between each pair of memories:

`slotX = [0.5, 3.5, 6.5, 9.5, 12.5, 15.5, 18.5, 21.5, 24.5]`

- Every secret sits directly underneath open sky between two high-hanging `10×10` memories.
- Every secret stays `1.0–2.0` slots (`152–304px`) clear of every rooftop pole base and completely above `.home-nav-bar` (which rests on the vertical front wall face below the coping lip).

### Three Visual & Interaction States on the Parapet
1. **Locked Silhouette (Default):**
   - Rendered cleanly from the secret's own `12×12` `solveMask` as a muted **sepia-watercolor silhouette** sitting on the stone coping with a grounded contact shadow (blending naturally into the Ghibli rooftop when scrolled far away).
   - **Proximity Awakening:** When the player scrolls within **`|screenX - centerScreenX| <= 125px`**, the silhouette gently awakens with a soft warm golden rim-glow and 2–3 slow drifting sunlit sparkles — signaling interactivity without any intrusive `"AD!"` badge.
   - **Tap Action:** Opens a hand-painted Ghibli **Unlock Secret Modal** showing the silhouette preview, mysterious title (`"Taş Duvardaki Silüet #1"`), `12×12 · 3 Kalp` tag, and two buttons: `Reklam İzle · Gizli Hatırayı Aç` (1 rewarded ad → permanently saved in `unlockedSecrets` → immediately launches `SolveScreen`) or `Şimdilik Bırak`.
2. **Unlocked / In Progress (Ad Already Watched):**
   - Permanently unlocked — never asks for an ad again.
   - Displays on the parapet with a warm ochre stitched outline; tapping opens `SolveScreen` directly to resume the saved `12×12` draft & hearts.
3. **Solved & Rinsed (Permanent Rooftop Decoration):**
   - Plays the full `12×12` water-rinse color wave + opens a **"Balkon Sırrı Uyandı"** ceremony postcard revealing the real name, full-color `12×12` artwork, and `Kenar Künyesi` micro-story.
   - Back on `HomeScreen`, the silhouette on the stone wall **permanently transforms into the full-color `12×12` keepsake** resting on the parapet. Tapping a solved keepsake opens a clean Keepsake Postcard modal with a `12×12 Tekrar Çöz` (Replay) button.

---

## 3. The 9 Curated `12×12` Balcony Keepsakes (Zero-Guess Line-Logic Verified)
All 9 artworks use the canonical 20-color **Classic Wool** palette (`tools/palette.py`), are designed at `12×12` (`144` cells) with recognizable silhouettes, and must pass `tools/solver.py` (`solve_tile_line_logic` with `MAX_LINE_LENGTH = 16`, 100% zero-guess unique solution):

| # | ID | Slot | TR Title | EN Title | DE Title |
|---|---|---|---|---|---|
| 1 | `secret-01` | `0.5` | Kuru Lavanta Testisi | Dried Lavender Pitcher | Getrockneter Lavendelkrug |
| 2 | `secret-02` | `3.5` | Uyuyan Tekir | Curled Rooftop Cat | Schlafende Dachkatze |
| 3 | `secret-03` | `6.5` | Nazar Boncuğu | Blue Evil-Eye Charm | Nazar-Amulett |
| 4 | `secret-04` | `9.5` | Bakır Cezve | Copper Coffee Pot | Kupfer-Cezve |
| 5 | `secret-05` | `12.5` | Kâğıt Gemi | Folded Paper Boat | Papierboot |
| 6 | `secret-06` | `15.5` | Balkon Feneri | Brass Balcony Lantern | Balkonlaterne |
| 7 | `secret-07` | `18.5` | Çiçekli Çaydanlık | Enamel Teapot | Emaille-Teekanne |
| 8 | `secret-08` | `21.5` | Eski Kutu Radyo | Vintage Tabletop Radio | Altes Tischradio |
| 9 | `secret-09` | `24.5` | Boyalı Kuş Evi | Painted Birdhouse | Kleines Vogelhaus |

---

## 4. Technical Architecture (Minimal, Backwards-Compatible)

### Data & Portfolio Schema
- Add optional `secrets?: ManifestSecretEntry[]` (and `totalSecrets?: number`) to `portfolio/manifest.json` (`ManifestData`), storing the 9 JSONs in `portfolio/secrets/secret-01.json`..`secret-09.json` with `kind: 'secret'`, `dimensions.tileSize = 12`, `width = 12`, `height = 12`, and `slotPosition` (`0.5`, `3.5`, ...).
- Extend `tools/build_portfolio.py` and `tools/recipes/` to validate and compile all 9 `12×12` secrets through `solve_tile_line_logic` alongside the existing 28 Season 1 pieces.

### Engine Generalization (`N×N` Support in `nonogram.ts`)
- Keep `GRID_SIZE = 10` as default while parameterizing `Grid10` (aliased to `NonogramGrid = CellState[][]`) and `TargetBits` so all engine helpers infer `size = grid.length` / `tile.rowClues.length` (`10` or `12`):
  - `createEmptyGrid(size = 10)`
  - `initializeTileGrid(tile, settings)`
  - `extractTargetBits(piece, tile)` using `piece.dimensions.tileSize`
  - `applyCellAction`, `applyAutoCrossToCompletedLines`, `evaluateLineStatus`, `evaluateClueSegments`, `isTileSolved`, `computeGentleHint`
  - `serializeGrid(grid)` & `deserializeGrid(raw, expectedSize?)` supporting both `100`-char (`10×10`) and `144`-char (`12×12`) strings safely.
- `evaluateClueSegments` exact backtracking stays well under `0.1ms` on `N = 12` (worst-case `C(9,4) = 126` placements).

### Save State (`SaveStateV1`)
- Add optional `unlockedSecrets?: string[]` to `SaveStateV1` (sanitized in `persistence.ts`, backwards-compatible with existing `v1` saves).
- Secret drafts (`144`-char), `tileMistakes`, `tileHintsUsed`, and `completed` reuse `pieces[secretId]` via `reconcilePieceRecord(piece, existing)` — updating `sanitizeDrafts` to validate against `piece.dimensions.tileSize`.
- `GameStore` adds `unlockSecret(secretId: string)` (immediate save).

### UI & Rendering
- **`RooftopScene` (`rooftopScene.ts`):**
  - Draws the 9 parapet keepsakes in `draw()` right after poles and before foreground dust motes, anchored on `parapetTopY` (`~38–44px` tall pixel-crisp silhouette/colored canvas with soft stone contact shadow).
  - Proximity glow factor `proximity = clamp(1 - |screenX - centerScreenX| / 135, 0, 1)` drives subtle golden halo + drifting star glints as the player glides near.
  - `hitTest` checks parapet keepsake rects alongside hanging textile slots (`onSecretTap(secretId)` callback).
- **`HomeScreen` (`homeScreen.ts`):**
  - Displays a compact, unobtrusive **`✦ 0/9`** Ghibli parchment badge tucked in the top-left of `.home-stage-wrap` (keeping the `360px` topbar completely uncrowded).
  - Preloads secret JSONs alongside unlocked pieces so silhouettes & solved art render seamlessly.
- **`SolveScreen` (`solveScreen.ts`) & `rinseEffect.ts`:**
  - Generalizes `10` → `gridSize` (`this.tile.rowClues.length`) across CSS grid template (`repeat(N, 1fr)`), sizing (`Math.floor((availW - rowGutter) / gridSize)`), pointer mapping, and `playTileRinseWave`.
  - Bold section dividers adapt cleanly: `c === 4` / `r === 4` for `10×10` (`5|5`), and `c === 3 || c === 7` / `r === 3 || r === 7` for `12×12` (`4|4|4`).
  - Back navigation from a secret returns directly to `HomeScreen` centered cleanly near its `slotPosition`.
- **`overlays.ts`:**
  - `openSecretUnlockModal` (silüet önizleme + `Reklam İzle · Gizli Hatırayı Aç` + `Şimdilik Bırak`, reusing the `busy`-safe `overlayStack` and `'ad'` audio pause reason).
  - `openSecretInspectModal` (for solved secrets: colorful art + `Kenar Künyesi` + `12×12 Tekrar Çöz` button).

---

## 5. Verification Plan
- **Python Solver Gate:** All 9 `12×12` secrets pass `solve_tile_line_logic` (`solved === true`, `100%` line-logic guess-free, no empty border strips, crisp pixel art preview rendered & visually verified).
- **Vitest Unit Tests:** `12×12` engine tests (`applyCellAction`, `evaluateClueSegments`, `serialize/deserialize`, `computeGentleHint`), `unlockedSecrets` persistence round-trip, and `portfolioContract` validation of all 9 secrets + 28 main pieces.
- **Live Mobile Verification (`360×640` & `393×851`, `TR/EN/DE`):** Rooftop silhouette awakening on glide, rewarded ad unlock, `12×12` zoomless playability & margins, rinse reveal, and parapet transformation from silhouette to full-color keepsake.
