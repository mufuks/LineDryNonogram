# Line Dry: Nonogram — Phase 2 Mobile Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` (default per global execution policy: inline implementation in the main session with independent `research` subagent review at each Milestone gate before molecular commits). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete, offline-first, zero-pressure mobile runtime for **Line Dry: Nonogram** (`en` + `tr`, 18 pieces / 266 verified `10×10` tiles) under `app/` using Vite, TypeScript, HTML5 Canvas, Web Audio, and Capacitor.

**Architecture:** Vanilla TypeScript application with strict separation between pure puzzle/progression/persistence modules (`src/engine/`, `src/state/`), procedural audio/haptics/platform adapters (`src/audio/`, `src/platform/`), pixel-crisp HTML5 Canvas renderers (`src/render/`), and 4 portrait-mobile UI screens (`src/ui/`). Phase 1's `portfolio/` directory stays untouched as the single source of truth; Vite serves it live in dev and bundles it alongside a web-only precache Service Worker into `app/dist/` for both PWA and Capacitor packaging.

**Tech Stack:** TypeScript 5.x, Vite 6.x, Vitest 3.x, HTML5 Canvas 2D, Web Audio API, Capacitor 7 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/preferences`, `@capacitor/status-bar`, `@capacitor/splash-screen`).

**Spec:** [2026-12-28-line-dry-phase-02-mobile-game-design.md](file:///c:/MUFUKS/Code/LineDryNonogram/docs/superpowers/specs/2026-12-28-line-dry-phase-02-mobile-game-design.md)

---

## Global Constraints

- **Phase 1 untouched:** Never modify `tools/`, `portfolio/`, or `viewer/`; `python tools/build_portfolio.py --verify` and `python -m unittest discover -s tools/tests -v` must stay green.
- **Single source of truth:** Do not commit duplicate copies of `portfolio/*.json` inside `app/`; Vite must serve `../portfolio` in dev and copy + verify all 20 files into `app/dist/portfolio/` on build.
- **Language convention:** All code, filenames, types, CSS classes, storage keys, and comments in **English**; player-facing copy strictly bilingual **`en` + `tr`** via `app/src/i18n/strings.ts` and Phase 1 JSON fields.
- **100% offline-first:** Zero CDN links, zero external fonts, zero remote network fetches, zero analytics/ads/IAP SDKs.
- **Mobile ergonomics:** Primary viewport **`393×851`** portrait with `viewport-fit=cover`, `env(safe-area-inset-*)`, min `44–48px` controls (`52px` Fill/Cross toggle), `touch-action: none` on canvases, centered `max-width: 460px` stage on wide desktop screens.
- **Zero-pressure & no-spoiler discipline:** Zero timers, hearts, fail modals, red flashes, or buzzers; `'X'` cutouts and Classic Wool colors stay hidden in monochrome until solved; locked/unsolved titles & subtitles obey the 3-stage spoiler-gating rules.
- **Capacitor boundary:** Install JS plugins + `@capacitor/cli` + `capacitor.config.ts` and write `docs/mobile_packaging.md`; do **not** generate/commit `app/android/` or `app/ios/`.
- **Molecular commits & push guard:** One verified conventional commit per Milestone after green tests + independent `research` Milestone review; never run `git push` or merge into main branches.

## Review Focus

1. **`[0]` empty-line clues on fresh tiles (`mem-01`, `family-carpet-06` cutouts):** In Soft-Touch with `autoCross: true`, `[0]` lines pre-cross silently on tile open without triggering false completion; in Pure mode, `[0]` clues must NOT appear pre-dimmed on a blank grid (dim only once all 10 cells are marked `×`). → Pinned in Task 2 (`nonogram.test.ts`).
2. **Axis-locked drag integrity & Soft-Touch stroke interruption:** Dragging locks to the anchor's row or column on the first step, never overwrites opposite-state cells (`■` skips `×`; `×` skips `■`), immediately halts the stroke on the first Soft-Touch rejection so dragging across 4 empty cells never cascades 4 thuds, and releases cleanly on `pointercancel` / `blur`. → Pinned in Task 2 (`nonogram.test.ts`) and verified live in Task 7.
3. **Checksum mismatch & corrupt storage safety:** When a future content patch changes `piece.checksum`, `completed: true` pieces stay completed (never re-locking later pieces), in-progress pieces retain in-bounds `solvedTiles` while clearing only stale `drafts`, and malformed storage JSON falls back cleanly to default `SaveStateV1`. → Pinned in Task 3 (`persistence.test.ts`).
4. **3-stage spoiler-free metadata & replay isolation:** Locked pieces never leak `title`/`subtitle`; unlocked unfinished giant textiles hide `subtitle` (living details); unsolved `10×10` memories hide both `title` and `subtitle` until rinsed; replaying an already-solved tile never revokes `solvedTiles` or `completed`. → Pinned in Task 3 (`progression.test.ts`).
5. **Service Worker vs. Capacitor WebView collision & precache completeness:** `dist/sw.js` must precache all built assets and all 20 `portfolio/*.json` files keyed to build + manifest checksum hash, and `main.ts` must strictly guard SW registration with `!Capacitor.isNativePlatform()` in production only. → Pinned in Task 1 (`portfolioContract.test.ts`) + Task 6 (`main.ts`) + Task 7 build/browser check.

---

## File Structure

- `.gitignore` — ignore `app/node_modules/` and `app/dist/`
- `app/package.json`, `app/tsconfig.json`, `app/capacitor.config.ts`, `app/vite.config.ts`, `app/index.html` — runtime build, Vite portfolio sync & SW plugins, Capacitor config
- `app/public/manifest.webmanifest`, `app/public/icons/icon.svg`, `app/public/icons/icon-192.png`, `app/public/icons/icon-512.png` — PWA metadata & Classic Wool app icons
- `app/src/types/portfolio.ts`, `app/src/types/save.ts` — strict contracts for Phase 1 JSON and `SaveStateV1`
- `app/src/data/portfolioLoader.ts` — cached offline JSON fetcher & validator
- `app/src/engine/nonogram.ts` — pure `10×10` nonogram solver rules, Soft-Touch/Pure transitions, auto-cross, drag stroke helper, hint, serialization
- `app/src/engine/progression.ts` — sequential unlock derivation, 3-stage spoiler-free metadata, story-group discovery, next-tile picker, season summary
- `app/src/state/persistence.ts`, `app/src/state/gameStore.ts` — Capacitor Preferences / `localStorage` adapter, checksum reconciliation, reactive store & debounced draft flush
- `app/src/i18n/strings.ts` — complete `en` + `tr` UI strings and locale detection
- `app/src/audio/audioEngine.ts`, `app/src/audio/proceduralAudio.ts` — swappable audio interface + zero-asset Web Audio foley & breeze synthesizer
- `app/src/platform/haptics.ts`, `app/src/platform/lifecycle.ts` — Capacitor Haptics + web fallback, Android Back button, background pause/flush, StatusBar/SplashScreen
- `app/src/render/textileCanvas.ts`, `app/src/render/rinseEffect.ts`, `app/src/render/rooftopScene.ts` — crisp pixel textile, diagonal rinse wave, and animated rooftop clothesline Canvas renderers
- `app/src/ui/styles/tokens.css`, `app/src/ui/styles/app.css` — Classic Wool tokens, mobile safe-area layout, sheets & transitions
- `app/src/ui/router.ts`, `app/src/ui/homeScreen.ts`, `app/src/ui/pieceScreen.ts`, `app/src/ui/solveScreen.ts`, `app/src/ui/overlays.ts`, `app/src/main.ts` — 4-screen mobile loop, overlays, bootstrap
- `app/src/tests/*.test.ts` — Vitest unit & contract test suites
- `docs/mobile_packaging.md` & `docs/walkthrough_master.md` — Android/iOS Capacitor store packaging guide & updated master walkthrough

---

## Milestone 1: App Scaffold, Core Nonogram Engine, Progression & Checksum-Safe Persistence

### Task 1: Vite + TypeScript + Capacitor Scaffold, Portfolio Sync Plugin & Contract Types

**Files:**
- Modify: `.gitignore`
- Create: `app/package.json`, `app/tsconfig.json`, `app/capacitor.config.ts`, `app/vite.config.ts`, `app/index.html`
- Create: `app/public/manifest.webmanifest`, `app/public/icons/icon.svg`, `app/public/icons/icon-192.png`, `app/public/icons/icon-512.png`
- Create: `app/src/types/portfolio.ts`, `app/src/types/save.ts`, `app/src/data/portfolioLoader.ts`
- Test: `app/src/tests/portfolioContract.test.ts`

**Interfaces:**
- Produces (`app/src/types/portfolio.ts`):
  - `export type Language = 'en' | 'tr';`
  - `export interface BilingualText { en: string; tr: string; }`
  - `export interface PaletteColor { name: string; hex: string; role: string; }`
  - `export interface MonochromeSurface { filled: string; empty: string; ground: string; cutout: string; }`
  - `export interface PaletteData { schemaVersion: string; id: string; name: BilingualText; colors: Record<string, PaletteColor>; monochromeSurface: MonochromeSurface; }`
  - `export interface Dimensions { width: number; height: number; tileCols: number; tileRows: number; tileSize: number; }`
  - `export interface ManifestPieceEntry { id: string; orderIndex: number; kind: 'giant_textile' | 'memory'; category: string; title: BilingualText; subtitle: BilingualText; dimensions: Dimensions; tileCount: number; storyTileCount: number; file: string; checksum: string; }`
  - `export interface ManifestData { schemaVersion: string; appTitle: string; shortTitle: string; season: number; totalPieces: number; totalTiles: number; paletteFile: string; pieces: ManifestPieceEntry[]; }`
  - `export interface StoryDetail { label: BilingualText; description: BilingualText; tiles: number[]; }`
  - `export interface TileData { index: number; tx: number; ty: number; rowClues: number[][]; colClues: number[][]; fillPercent: number; solverTier: string; isStoryTile: boolean; }`
  - `export interface PieceData { schemaVersion: string; id: string; season: number; orderIndex: number; kind: 'giant_textile' | 'memory'; category: string; title: BilingualText; subtitle: BilingualText; hemTicket: BilingualText; storyDetails: StoryDetail[]; dimensions: Dimensions; colorGrid: string[]; solveMask: string[]; tiles: TileData[]; checksum: string; }`
- Produces (`app/src/types/save.ts`):
  - `export type SolveMode = 'soft' | 'pure';`
  - `export interface UserSettings { language: Language; soundEnabled: boolean; breezeEnabled: boolean; hapticsEnabled: boolean; solveMode: SolveMode; autoCross: boolean; }`
  - `export interface PieceSaveRecord { checksum: string; solvedTiles: number[]; discoveredStories: number[]; completed: boolean; completedAt?: string; drafts: Record<number, string>; }`
  - `export interface SaveStateV1 { schemaVersion: 1; updatedAt: string; settings: UserSettings; pieces: Record<string, PieceSaveRecord>; }`
  - `export type RouteState = { screen: 'home'; focusPieceId?: string } | { screen: 'piece'; pieceId: string; highlightTileIndex?: number } | { screen: 'solve'; pieceId: string; tileIndex: number; isReplay: boolean };`
- Produces (`app/src/data/portfolioLoader.ts`):
  - `export class PortfolioLoader { constructor(fetcher?: typeof fetch, baseUrl?: string); loadPalette(): Promise<PaletteData>; loadManifest(): Promise<ManifestData>; loadPiece(fileOrId: string): Promise<PieceData>; getCachedPiece(id: string): PieceData | undefined; }`

- [ ] **Step 1: Update `.gitignore` and scaffold `app/` project config + dependencies**
  - Append `app/node_modules/` and `app/dist/` to `.gitignore`.
  - Create `app/package.json` with scripts `dev` (`vite`), `build` (`tsc --noEmit && vite build`), `preview` (`vite preview`), `test` (`vitest run`), `typecheck` (`tsc --noEmit`), and dependencies `@capacitor/core`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/preferences`, `@capacitor/status-bar`, `@capacitor/splash-screen` plus devDependencies `vite`, `typescript`, `vitest`, `@capacitor/cli`.
  - Run `npm install` inside `app/` to generate `app/package-lock.json`.
  - Create `app/tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`, `target: "ES2022"`, `moduleResolution: "Bundler"`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`).
  - Create `app/capacitor.config.ts` (`appId: 'com.linedry.nonogram'`, `appName: 'Line Dry'`, `webDir: 'dist'`, `SplashScreen` background `#efe9dd`, `StatusBar` light/overlay config).
  - Create `app/index.html` (`viewport-fit=cover`, `#efe9dd` theme-color, `manifest.webmanifest`, `#app` root) and `app/public/manifest.webmanifest` + Classic Wool woven icon assets (`icon.svg`, `icon-192.png`, `icon-512.png`).

- [ ] **Step 2: Implement `app/vite.config.ts` with `syncPortfolioPlugin` and `offlineServiceWorkerPlugin`**
  - `syncPortfolioPlugin`: in `configureServer`, map `/portfolio/*` requests directly to `path.resolve(__dirname, '../portfolio')` (with path-traversal guard); in `closeBundle`, copy `palette.json`, `manifest.json`, and all `manifest.pieces[*].file` entries into `dist/portfolio/`, throwing a build error if any referenced file is missing or `manifest.totalPieces !== manifest.pieces.length`.
  - `offlineServiceWorkerPlugin`: in `closeBundle` (after portfolio copy), scan all emitted files in `dist/` (including `index.html`, hashed assets, `manifest.webmanifest`, `icons/*`, and all 20 `portfolio/*.json` files), compute a deterministic SHA-256 cache name `line-dry-cache-<shortHash>` from file list + `manifest.json` checksums, and emit `dist/sw.js` implementing install-precache, activate-purge of old `line-dry-cache-*` buckets, and cache-first same-origin fetch fallback.

- [ ] **Step 3: Write the failing portfolio contract test (`app/src/tests/portfolioContract.test.ts`)**

```ts
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PortfolioLoader } from '../data/portfolioLoader';

describe('Phase 1 portfolio contract', () => {
  it('loads palette (20 colors), manifest (18 pieces / 266 tiles), and all piece JSONs', async () => {
    const portfolioRoot = path.resolve(__dirname, '../../../portfolio');
    const mockFetch = (async (input: RequestInfo | URL) => {
      const rel = String(input).replace(/^\/?portfolio\//, '');
      const raw = fs.readFileSync(path.join(portfolioRoot, rel), 'utf-8');
      return new Response(raw, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const loader = new PortfolioLoader(mockFetch, '/portfolio');
    const palette = await loader.loadPalette();
    const manifest = await loader.loadManifest();

    expect(Object.keys(palette.colors)).toHaveLength(20);
    expect(palette.monochromeSurface.filled).toBe('#232629');
    expect(manifest.totalPieces).toBe(18);
    expect(manifest.totalTiles).toBe(266);

    let tileSum = 0;
    for (const entry of manifest.pieces) {
      const piece = await loader.loadPiece(entry.file);
      expect(piece.id).toBe(entry.id);
      expect(piece.checksum).toBe(entry.checksum);
      expect(piece.tiles).toHaveLength(entry.tileCount);
      expect(piece.colorGrid).toHaveLength(piece.dimensions.height);
      expect(piece.solveMask).toHaveLength(piece.dimensions.height);
      tileSum += piece.tiles.length;
    }
    expect(tileSum).toBe(266);
  });
});
```

- [ ] **Step 4: Run test to verify it fails**
  - Run: `Set-Location app; npm test -- portfolioContract`
  - Expected: FAIL because `portfolioLoader.ts` / types do not exist yet.

- [ ] **Step 5: Implement `app/src/types/portfolio.ts`, `app/src/types/save.ts`, and `app/src/data/portfolioLoader.ts`**
  - Define all interfaces listed in **Interfaces** above.
  - Implement `PortfolioLoader` with in-memory Promise/data caching for `palette`, `manifest`, and pieces by both `file` and `id`, throwing descriptive errors on non-OK HTTP responses.

- [ ] **Step 6: Run test to verify it passes**
  - Run: `Set-Location app; npm test -- portfolioContract`
  - Expected: PASS (all 18 Phase 1 pieces and 266 tiles verified).

---

### Task 2: Pure `10×10` Nonogram Engine (`app/src/engine/nonogram.ts`)

**Files:**
- Create: `app/src/engine/nonogram.ts`
- Test: `app/src/tests/nonogram.test.ts`

**Interfaces:**
- Consumes: `PieceData`, `TileData` (`src/types/portfolio.ts`), `SolveMode`, `UserSettings` (`src/types/save.ts`)
- Produces (`app/src/engine/nonogram.ts`):
  - `export type CellState = 0 | 1 | 2;` (`0` = empty, `1` = filled, `2` = crossed `×`)
  - `export type Grid10 = CellState[][];` (10×10)
  - `export type TargetBits10 = boolean[][];` (10×10)
  - `export type DragAction = 'fill' | 'cross' | 'erase_fill' | 'erase_cross';`
  - `export interface LineStatus { rowsComplete: boolean[]; colsComplete: boolean[]; }`
  - `export interface CellApplyResult { grid: Grid10; changed: boolean; rejected: boolean; haltDrag: boolean; autoCrossedCells: Array<{ r: number; c: number }>; completedRows: number[]; completedCols: number[]; solved: boolean; }`
  - `export interface HintResult { r: number; c: number; targetState: 0 | 1; }`
  - `export function createEmptyGrid(): Grid10`
  - `export function cloneGrid(grid: Grid10): Grid10`
  - `export function extractTargetBits(piece: PieceData, tile: TileData): TargetBits10`
  - `export function computeLineClues(filledBits: boolean[]): number[]`
  - `export function initializeTileGrid(tile: TileData, settings: Pick<UserSettings, 'solveMode' | 'autoCross'>): Grid10`
  - `export function evaluateLineStatus(grid: Grid10, targetBits: TargetBits10, tile: TileData, solveMode: SolveMode): LineStatus`
  - `export function resolveDragAction(currentCell: CellState, tool: 'fill' | 'cross'): DragAction`
  - `export function applyCellAction(grid: Grid10, targetBits: TargetBits10, tile: TileData, r: number, c: number, action: DragAction, settings: Pick<UserSettings, 'solveMode' | 'autoCross'>): CellApplyResult`
  - `export function isTileSolved(grid: Grid10, targetBits: TargetBits10): boolean`
  - `export function findSoftCheckConflicts(grid: Grid10, targetBits: TargetBits10): Array<{ r: number; c: number }>`
  - `export function computeGentleHint(grid: Grid10, targetBits: TargetBits10): HintResult | null`
  - `export function serializeGrid(grid: Grid10): string` (100-char `'0'|'1'|'2'`)
  - `export function deserializeGrid(raw: string): Grid10 | null`

- [ ] **Step 1: Write failing unit tests in `app/src/tests/nonogram.test.ts`**
  - Test `computeLineClues`: empty row → `[0]`; runs `[1,1,0,1,1,1]` → `[2, 3]`; full row → `[10]`.
  - Test `[0]` empty-line handling *(Review Focus #1)*:
    - In Soft-Touch with `autoCross: true`, `initializeTileGrid` pre-crosses all 10 cells of any `[0]` row or column with `2`, and `evaluateLineStatus` marks that line complete without triggering `isTileSolved`.
    - In Pure mode (`solveMode: 'pure'`), `initializeTileGrid` leaves `[0]` rows untouched (`0`), and `evaluateLineStatus` returns `false` for a blank `[0]` row until all 10 cells are marked `2` (`×`).
  - Test Soft-Touch wrong taps & stroke interruption *(Review Focus #2)*:
    - `applyCellAction` with `'fill'` on a target `false` cell returns `rejected: true`, `haltDrag: true`, `changed: true`, and sets cell to `2` (`×`).
    - `applyCellAction` with `'cross'` on a target `true` cell returns `rejected: true`, `haltDrag: true`, `changed: false`, and leaves cell as `0` (never auto-fills).
    - Drag protection: `'fill'` on a cell that is already `2` (`×`) returns `changed: false, rejected: false`; `'cross'` on a cell that is already `1` (`■`) returns `changed: false, rejected: false`.
  - Test auto-cross on line completion: placing the final `true` cell of a row in Soft-Touch (`autoCross: true`) fills all remaining empty `0` cells in that row with `2`, reports them in `autoCrossedCells`, and lists the row in `completedRows`.
  - Test Pure mode win condition & Soft Check: setting all `true` cells to `1` solves the tile even if `false` cells remain `0`; placing an extra `1` on a `false` cell does not solve, and `findSoftCheckConflicts` returns that exact coordinate.
  - Test `computeGentleHint`: clears a wrong `1` first (in Pure mode), otherwise selects an unfilled `true` cell prioritizing the line with fewest remaining unsolved `true` cells.
  - Test `serializeGrid` / `deserializeGrid`: exact 100-char round-trip, returns `null` on wrong length or invalid chars.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `Set-Location app; npm test -- nonogram`
  - Expected: FAIL (`nonogram.ts` not found).

- [ ] **Step 3: Implement `app/src/engine/nonogram.ts`**
  - Pure, immutable-style updates (`cloneGrid` before mutating) so Undo snapshots never alias mutable arrays.
  - In `evaluateLineStatus`: in `'soft'` mode, a non-zero line is complete when every `targetBits` cell `true` in that line has `grid === 1` (and no erroneous `1`); a `[0]` line is complete when all cells are `2` (or in soft mode with auto-cross, pre-crossed to `2`). In `'pure'` mode, a non-zero line is complete when `computeLineClues(filledBits)` equals the target clues array; a `[0]` line is complete only when all 10 cells equal `2`.

- [ ] **Step 4: Run test to verify it passes**
  - Run: `Set-Location app; npm test -- nonogram`
  - Expected: PASS (all assertions green).

---

### Task 3: Progression, Spoiler-Free Copy Gating, i18n & Checksum-Safe Persistence

**Files:**
- Create: `app/src/i18n/strings.ts`
- Create: `app/src/engine/progression.ts`
- Create: `app/src/state/persistence.ts`
- Create: `app/src/state/gameStore.ts`
- Test: `app/src/tests/progression.test.ts`
- Test: `app/src/tests/persistence.test.ts`

**Interfaces:**
- Consumes: `ManifestData`, `ManifestPieceEntry`, `PieceData`, `Language` (`src/types/portfolio.ts`), `SaveStateV1`, `PieceSaveRecord`, `UserSettings` (`src/types/save.ts`), `Grid10`, `serializeGrid`, `deserializeGrid` (`src/engine/nonogram.ts`)
- Produces (`app/src/i18n/strings.ts`):
  - `export function detectInitialLanguage(navLang?: string): Language`
  - `export function t(lang: Language, key: StringKey, params?: Record<string, string | number>): string`
- Produces (`app/src/engine/progression.ts`):
  - `export type PieceAccessState = 'locked' | 'active' | 'completed';`
  - `export interface PieceDisplayMetadata { title: string; subtitle: string; showRealArtwork: boolean; showHemTicket: boolean; }`
  - `export interface SeasonSummary { completedPieces: number; totalPieces: number; solvedTiles: number; totalTiles: number; isSeasonComplete: boolean; }`
  - `export function computeUnlockedPieceIds(manifest: ManifestData, save: SaveStateV1): Set<string>`
  - `export function getPieceAccessState(manifest: ManifestData, save: SaveStateV1, pieceId: string): PieceAccessState`
  - `export function getActivePieceId(manifest: ManifestData, save: SaveStateV1): string`
  - `export function getDisplayMetadata(manifest: ManifestData, entry: ManifestPieceEntry, save: SaveStateV1, lang: Language, totalStoryGroups?: number): PieceDisplayMetadata`
  - `export function getNewlyDiscoveredStories(piece: PieceData, solvedTiles: number[], alreadyDiscovered: number[]): number[]`
  - `export function pickNextUnsolvedTile(piece: PieceData, record?: PieceSaveRecord): number | null`
  - `export function computeSeasonSummary(manifest: ManifestData, save: SaveStateV1): SeasonSummary`
- Produces (`app/src/state/persistence.ts`):
  - `export const SAVE_STORAGE_KEY = 'line_dry_save_v1';`
  - `export interface StorageAdapter { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void>; }`
  - `export function createPlatformStorageAdapter(): StorageAdapter`
  - `export function createDefaultSaveState(lang?: Language): SaveStateV1`
  - `export function reconcilePieceRecord(piece: PieceData, existing?: PieceSaveRecord): PieceSaveRecord`
  - `export function loadSaveState(adapter: StorageAdapter, fallbackLang?: Language): Promise<SaveStateV1>`
  - `export function saveStateNow(adapter: StorageAdapter, state: SaveStateV1): Promise<void>`
- Produces (`app/src/state/gameStore.ts`):
  - `export class GameStore`:
    - `constructor(manifest: ManifestData, initialSave: SaveStateV1, adapter: StorageAdapter)`
    - `getState(): SaveStateV1`
    - `subscribe(listener: (state: SaveStateV1) => void): () => void`
    - `ensurePieceReconciled(piece: PieceData): PieceSaveRecord`
    - `saveDraftDebounced(piece: PieceData, tileIndex: number, grid: Grid10): void`
    - `clearDraft(piece: PieceData, tileIndex: number): void`
    - `markTileSolved(piece: PieceData, tileIndex: number, isReplay: boolean): { newlyDiscoveredStories: number[]; pieceJustCompleted: boolean; nextUnlockedPieceId: string | null }`
    - `updateSettings(patch: Partial<UserSettings>): Promise<void>`
    - `resetAllProgress(): Promise<void>`
    - `flush(): Promise<void>`

- [ ] **Step 1: Write failing tests in `app/src/tests/progression.test.ts` and `app/src/tests/persistence.test.ts`**
  - `progression.test.ts`:
    - Fresh save unlocks ONLY `orderIndex === 1` (`runner-01`); `mem-01`..`mem-06` are `'locked'`.
    - Completing `orderIndex === 1` unlocks `orderIndex === 2` (`mem-01`), keeping `orderIndex === 3` locked.
    - 3-stage spoiler gating *(Review Focus #4)*:
      - Locked `family-carpet-06` (`orderIndex: 17`) returns title `"Bekleyen Bohça #17"` (`tr`) / `"Unclaimed Bundle #17"` (`en`), `showRealArtwork: false`, `showHemTicket: false`.
      - Unlocked unfinished `folded-rug-04` returns real `title` (`"Kıvrık Köşeli Kilim"`), masked progress `subtitle` (must NOT contain `"anahtar"` or `"key"`), `showHemTicket: false`.
      - Unlocked unsolved `mem-01` returns `"Ara Hatıra #1"` (`tr`) / `"Memory #1"` (`en`) and waiting subtitle (must NOT contain `"Sinema"` or `"Cinema"`).
      - Completed `folded-rug-04` and completed `mem-01` return real `title`, real `subtitle`, and `showHemTicket: true`.
    - Multi-tile `storyDetails` discovery: for a story group requiring tiles `[33, 34]`, solving only `33` returns `[]`; solving `34` returns `[groupIdx]`; solving again does not re-trigger already discovered index.
    - `pickNextUnsolvedTile`: prioritizes an unsolved tile with a saved draft before picking the lowest unsolved index; returns `null` when piece is complete.
    - Replay isolation *(Review Focus #4)*: calling `store.markTileSolved(piece, 0, true)` on an already-completed piece does NOT mutate `solvedTiles`, `completed`, or `completedAt`.
  - `persistence.test.ts` *(Review Focus #3)*:
    - Round-trip save/load with an in-memory `StorageAdapter`.
    - Checksum match keeps `solvedTiles`, `discoveredStories`, `completed`, and valid 100-char `drafts`, while dropping corrupted draft strings (`length !== 100`).
    - Checksum mismatch on `completed: true` piece preserves `completed: true`, normalizes `solvedTiles` to `[0..tileCount-1]`, clears `drafts`, updates `checksum`.
    - Checksum mismatch on `completed: false` piece preserves in-bounds `solvedTiles` & `discoveredStories`, clears all `drafts`, updates `checksum`.
    - Malformed/truncated JSON in storage recovers cleanly to `createDefaultSaveState()` without throwing.

- [ ] **Step 2: Run tests to verify they fail**
  - Run: `Set-Location app; npm test -- progression persistence`
  - Expected: FAIL (`progression.ts`, `persistence.ts`, `gameStore.ts` missing).

- [ ] **Step 3: Implement `strings.ts`, `progression.ts`, `persistence.ts`, and `gameStore.ts`**
  - `strings.ts`: Complete bilingual `en` + `tr` keys covering all 4 screens, Settings sheet, 3-stage spoiler labels, Story Discovery sheet, Piece Hang ceremony, Season 1 finale banner, and Reset Progress confirmation.
  - `progression.ts`: Pure deterministic functions matching exact interface signatures; compute `memoryOrdinal` (`1..9`) from the ordered list of `kind === 'memory'` entries in `manifest.pieces`.
  - `persistence.ts`: Check `Capacitor.isNativePlatform()` to choose `@capacitor/preferences` vs `window.localStorage` (with `try/catch` safety); implement strict validation & reconciliation rules.
  - `gameStore.ts`: Debounced (`250ms`) save scheduling for draft edits, immediate persistence on tile solve / settings / reset, and explicit `flush()` for `visibilitychange` / Back navigation.

- [ ] **Step 4: Run Milestone 1 full verification gate**
  - Run: `Set-Location app; npm test; npm run typecheck`
  - Expected: All 4 test files (`portfolioContract`, `nonogram`, `progression`, `persistence`) PASS and `tsc --noEmit` exits 0.

- [ ] **Step 5: Milestone 1 Independent Review (`research` subagent) & Molecular Commit 1**
  - Dispatch `research` subagent to audit Milestone 1 files against the spec and Review Focus items 1–4.
  - Fix any reported issues and re-run `npm test` + `npm run typecheck`.
  - Commit Milestone 1 (including the approved design doc and plan):
    ```powershell
    git add .gitignore docs/superpowers/specs/2026-12-28-line-dry-phase-02-mobile-game-design.md docs/superpowers/plans/2026-12-28-line-dry-phase-02-mobile-game.md app/
    git commit -m "feat: scaffold mobile app runtime, nonogram engine, progression, and checksum-safe save"
    ```

---

## Milestone 2: Procedural Audio, Native Haptics, Canvas Renderers & Complete 4-Screen Game Loop

### Task 4: Procedural Web Audio, Haptics Adapter & Native Lifecycle

**Files:**
- Create: `app/src/audio/audioEngine.ts`, `app/src/audio/proceduralAudio.ts`
- Create: `app/src/platform/haptics.ts`, `app/src/platform/lifecycle.ts`
- Test: `app/src/tests/audioAndHaptics.test.ts`

**Interfaces:**
- Consumes: `UserSettings` (`src/types/save.ts`)
- Produces (`app/src/audio/audioEngine.ts`):
  - `export interface AudioEngine { unlock(): void; syncSettings(settings: Pick<UserSettings, 'soundEnabled' | 'breezeEnabled'>): void; setPaused(paused: boolean): void; playFill(): void; playCross(): void; playErase(): void; playSoftReject(): void; playLineComplete(): void; playRinseWave(): void; playStoryDiscover(): void; playPieceHang(): void; dispose(): void; }`
- Produces (`app/src/audio/proceduralAudio.ts`):
  - `export class ProceduralAudioEngine implements AudioEngine`
- Produces (`app/src/platform/haptics.ts`):
  - `export interface HapticsService { setEnabled(enabled: boolean): void; tapLight(): void; softReject(): void; lineComplete(): void; success(): void; }`
  - `export function createHapticsService(initialEnabled: boolean): HapticsService`
- Produces (`app/src/platform/lifecycle.ts`):
  - `export function initPlatformLifecycle(handlers: { onBack: () => boolean; onBackground: () => void; onForeground: () => void }): Promise<() => void>`

- [ ] **Step 1: Write failing unit tests in `app/src/tests/audioAndHaptics.test.ts`**
  - Verify `ProceduralAudioEngine` safely no-ops in environments without `AudioContext` (Node/Vitest) across every method (`unlock`, `syncSettings`, `playFill`, `playRinseWave`, `setPaused`, `dispose`).
  - Verify `ProceduralAudioEngine` with a mocked `AudioContext` creates/resumes context only after `unlock()`, skips sound generation when `soundEnabled === false`, suspends/resumes cleanly on `setPaused(true/false)`, and starts/stops the breeze gain ramp when `breezeEnabled` toggles.
  - Verify `createHapticsService` respects `setEnabled(false)` (does not call `navigator.vibrate`) and safely no-ops when neither Capacitor native nor `navigator.vibrate` is available.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `Set-Location app; npm test -- audioAndHaptics`
  - Expected: FAIL (`proceduralAudio.ts` / `haptics.ts` missing).

- [ ] **Step 3: Implement `audioEngine.ts`, `proceduralAudio.ts`, `haptics.ts`, and `lifecycle.ts`**
  - `proceduralAudio.ts`: Synthesize soft, warm, low-fatigue foley: filtered noise + woody sine dab (`playFill` with ±4% pitch jitter), dry band-pass wood tick (`playCross`), brushed cloth release (`playErase`), quiet 110Hz damped thump (`playSoftReject`), soft harmonic fifth (`playLineComplete`), sweeping filtered pink-noise rinse wave + warm chord shimmer (`playRinseWave`), gentle 2-note chime (`playStoryDiscover`), wooden clothespin snap + flutter + cadence (`playPieceHang`), and ultra-quiet LFO-filtered pink noise (`breeze`).
  - `haptics.ts`: Use `@capacitor/haptics` (`Haptics.impact` / `Haptics.notification`) when `Capacitor.isNativePlatform()`, falling back to short `navigator.vibrate([8..18])` on web browsers.
  - `lifecycle.ts`: Configure `@capacitor/status-bar` (`#efe9dd` background, dark/light text style), hide `@capacitor/splash-screen` once booted, wire `@capacitor/app` `backButton` (`onBack()` returns `true` if handled internally, else `App.minimizeApp()`), and listen to both `document.visibilitychange` and `App.appStateChange` for background flush & audio suspend.

- [ ] **Step 4: Run test to verify it passes**
  - Run: `Set-Location app; npm test -- audioAndHaptics`
  - Expected: PASS.

---

### Task 5: Crisp Pixel-Art Canvas Renderers (`textileCanvas.ts`, `rinseEffect.ts`, `rooftopScene.ts`)

**Files:**
- Create: `app/src/render/textileCanvas.ts`
- Create: `app/src/render/rinseEffect.ts`
- Create: `app/src/render/rooftopScene.ts`

**Interfaces:**
- Consumes: `PaletteData`, `ManifestData`, `PieceData`, `TileData` (`src/types/portfolio.ts`), `SaveStateV1`, `PieceSaveRecord` (`src/types/save.ts`), `PieceAccessState` (`src/engine/progression.ts`)
- Produces (`app/src/render/textileCanvas.ts`):
  - `export function renderTextileCanvas(canvas: HTMLCanvasElement, piece: PieceData, palette: PaletteData, options: { scale: number; solvedTiles: ReadonlySet<number>; draftTiles?: ReadonlySet<number>; highlightedTiles?: ReadonlySet<number>; forceFullColor?: boolean; seamlessIfComplete?: boolean }): void`
  - `export function renderTileColorCanvas(canvas: HTMLCanvasElement, piece: PieceData, tile: TileData, palette: PaletteData, scale: number): void`
  - `export function renderStoryCropCanvas(canvas: HTMLCanvasElement, piece: PieceData, tileIndices: number[], palette: PaletteData, maxDisplayPx: number): void`
- Produces (`app/src/render/rinseEffect.ts`):
  - `export interface RinseAnimationController { skip(): void; cancel(): void; }`
  - `export function playTileRinseWave(canvas: HTMLCanvasElement, piece: PieceData, tile: TileData, palette: PaletteData, options: { durationMs?: number; reducedMotion?: boolean; onComplete: () => void }): RinseAnimationController`
- Produces (`app/src/render/rooftopScene.ts`):
  - `export interface RooftopSlotHit { pieceId: string; x: number; width: number; }`
  - `export class RooftopScene { constructor(canvas: HTMLCanvasElement, manifest: ManifestData, palette: PaletteData); updateState(save: SaveStateV1, loadedPieces: ReadonlyMap<string, PieceData>, focusedPieceId: string): void; scrollToPiece(pieceId: string, instant?: boolean): void; getCenteredPieceId(): string; hitTest(clientX: number, clientY: number): string | null; start(): void; stop(): void; destroy(): void; }`

- [ ] **Step 1: Implement `app/src/render/textileCanvas.ts`**
  - Enforce `ctx.imageSmoothingEnabled = false` and crisp DPR-aware integer pixel scaling.
  - Render solved tiles in full 20-color Classic Wool (`colorGrid`, including `'X'` as `monochromeSurface.cutout`) with **zero internal seam lines between adjacent solved tiles**.
  - Render unsolved tiles in warm raw cloth (`#e8e1d3`) with subtle weave texture ticks, faint `10×10` stitched borders, and a quiet slate corner stitch mark for tiles present in `draftTiles`.
  - Draw a soft ochre glow border on `highlightedTiles` (for discovered `storyDetails` inspection) and implement `renderStoryCropCanvas` computing the tight bounding box of `tileIndices` so the Story Discovery sheet displays a sharp zoomed crop of the cat, slippers, folded corner, or pillar cutout.

- [ ] **Step 2: Implement `app/src/render/rinseEffect.ts`**
  - Animate a diagonal translucent water-sheen crest sweeping from `(-0.2)` to `(2.2)` along `(r + c) / 18` over `950ms` (`requestAnimationFrame`).
  - Behind the wave crest, smoothly crossfade each cell from its monochrome solved state (`filled: #232629` / `empty: #e3dccd`) into its exact `Classic Wool` color (or `cutout: #d2c7b3` for `'X'`), with a subtle ivory-blue water sheen band along the moving crest.
  - Honor `reducedMotion: true` with a gentle `280ms` opacity dissolve; support `skip()` cleanly once `350ms` have elapsed.

- [ ] **Step 3: Implement `app/src/render/rooftopScene.ts`**
  - Render a horizontally pannable panoramic rooftop scene (`18` evenly spaced clothesline slots) with smooth pointer drag + inertia + snap-to-slot focus and mouse-wheel horizontal scroll support for desktop preview.
  - Paint warm sky gradient shifting subtly from morning linen (`#e8dfcf`) through golden afternoon (`#dfcfb5`) to calm dusk slate-peach (`#c9beb4`) toward the finale, distant Anatolian apartment roof silhouettes, concrete rooftop parapet, tilted aluminum TV antennas at line posts, taut catenary cord, wooden clothespins, and gentle sinusoidal sway (`prefers-reduced-motion` static fallback).
  - Cache offscreen miniature canvases per unlocked piece (`completed` in full color; `active` in live hybrid solved-color + raw-cloth unsolved; `locked` as a quiet folded linen bundle silhouette with `#N` paper tag — zero spoilers!).

- [ ] **Step 4: Run typecheck to verify clean Canvas renderer signatures**
  - Run: `Set-Location app; npm run typecheck`
  - Expected: Exit 0.

---

### Task 6: Design System Styles, Router, Overlays, All 4 Screens & Main Bootstrap

**Files:**
- Create: `app/src/ui/styles/tokens.css`, `app/src/ui/styles/app.css`
- Create: `app/src/ui/router.ts`, `app/src/ui/overlays.ts`
- Create: `app/src/ui/homeScreen.ts`, `app/src/ui/pieceScreen.ts`, `app/src/ui/solveScreen.ts`
- Create: `app/src/main.ts`

**Interfaces:**
- Consumes: `PortfolioLoader`, `GameStore`, `AudioEngine`, `HapticsService`, `initPlatformLifecycle`, `nonogram.ts`, `progression.ts`, `strings.ts`, `textileCanvas.ts`, `rinseEffect.ts`, `rooftopScene.ts`
- Produces:
  - `export interface AppContext { loader: PortfolioLoader; palette: PaletteData; manifest: ManifestData; store: GameStore; audio: AudioEngine; haptics: HapticsService; navigate(route: RouteState): void; goBack(): boolean; openSettings(): void; }`
  - `export interface ScreenView { mount(container: HTMLElement): void; unmount(): void; }`

- [ ] **Step 1: Create `app/src/ui/styles/tokens.css` and `app/src/ui/styles/app.css`**
  - Define Classic Wool CSS custom properties (`--bg-linen: #efe9dd`, `--surface: #faf6ee`, `--seam: #d5cab6`, `--ink: #1e242b`, `--muted: #5b636b`, `--slate: #283d4f`, `--madder: #a83c2c`, `--ochre: #d49e46`, `--sage: #566d64`, `--ivory: #f4ede0`).
  - Style mobile-first portrait shell (`100dvh`, `padding-top: env(safe-area-inset-top)`, `padding-bottom: env(safe-area-inset-bottom)`, `overscroll-behavior: none`, `user-select: none`) with graceful centered `max-width: 460px` card frame on wider tablets/desktops.
  - Style calm bottom sheets, oversized `52px` Fill/Cross segmented switch, `48×48px` action buttons, `10×10` nonogram grid with `tabular-nums` clues, 5×5 dividers, crosshair highlight, soft rejection nudge keyframes (`220ms`), and stitched cotton Hem-Ticket cards with serif typography.

- [ ] **Step 2: Implement `app/src/ui/overlays.ts` and `app/src/ui/router.ts`**
  - `overlays.ts`:
    - `openSettingsSheet(ctx)`: Language (`TR`/`EN`), Sound FX toggle, Rooftop Breeze toggle, Haptics toggle, Solving Mode (`Yumuşak Dokunuş` / `Saf Kâğıt-Kalem`), Auto-Cross toggle, and Reset Progress (2-step inline confirmation).
    - `openStoryDiscoverySheet(ctx, piece, storyIndices, onContinue)`: displays `renderStoryCropCanvas` zoomed Classic Wool preview + localized `label` & `description` for newly discovered living details.
    - `openPieceHangModal(ctx, piece, onHang)`: full seamlessly stitched Classic Wool textile swaying beneath clothespins, literary serif `hemTicket` quote, real `title`/`subtitle` reveal (especially rewarding for `10×10` memories!), and `Çatı İpine As / Hang on Line` CTA.
  - `router.ts`: manages active `ScreenView` mounting/unmounting, subtle crossfade transition, Android hardware Back routing (`solve` → `piece` or `home` for unsolved memories; `piece` → `home`; `home` → `false` to minimize app), and draft flushing on every screen transition.

- [ ] **Step 3: Implement `app/src/ui/homeScreen.ts` (Rooftop Clothesline)**
  - Top bar: `Line Dry` wordmark, progress pill (`completed/18 · solvedTiles/266`), Settings button (`44×44px`).
  - Center stage: mounts `RooftopScene`, preloading unlocked piece JSONs lazily so active & completed textiles render in crisp Classic Wool on the line.
  - Bottom thumb card: renders spoiler-safe `getDisplayMetadata()` (`title`, `subtitle`), kind badge, progress bar, and `48px` primary CTA (`Başla`/`Devam Et`/`İncele` — locked pieces show calm disabled lock hint). Unsolved `memory` pieces jump straight to `solve` route; completed memories and all giant textiles open `piece` route.
  - Renders the quiet Season 1 Complete ribbon when `summary.isSeasonComplete === true`.

- [ ] **Step 4: Implement `app/src/ui/pieceScreen.ts` (Textile Overview & Completed Memory Keepsake)**
  - Header: Back to Rooftop, spoiler-safe display `title`, tile progress counter, and `1×` / `1.6×` zoom toggle (for giant textiles).
  - Giant textile stage: interactive `renderTextileCanvas` + aligned `tileCols × tileRows` tap overlay; tapping an unsolved tile opens `solve`; tapping a solved tile shows a calm inline popover with coordinates, linked discovered story note, and `Tekrar Çöz / Replay` (`isReplay: true`); `Sıradaki Kare / Next Tile` CTA jumps to `pickNextUnsolvedTile()`.
  - Story discovery strip: displays `discovered / total` count and clickable golden pills for unlocked `storyDetails` (tapping pulses `highlightedTiles` and shows `label` + `description`).
  - Hem-Ticket dock: locked placeholder while in progress; full serif `hemTicket` + `Durulama Akışını İzle / Watch Rinse Replay` timelapse button once completed.
  - Completed `10×10` memory view: crisp centered enlarged keepsake canvas, `storyDetails` card, full `hemTicket`, and `Tekrar Çöz / Replay`.

- [ ] **Step 5: Implement `app/src/ui/solveScreen.ts` (One-Handed `10×10` Nonogram Solver)**
  - Header (`52px`): Back button, spoiler-safe piece display title + tile coordinate, calm unlimited `İpucu / Hint` button, Settings icon. Zero timers/hearts/error counters.
  - Dynamic `10×10` board sizing (`ResizeObserver` + safe clamp for `393×851` giving `~30px` cells, `~72px` row gutter, `~76px` col header).
  - **Axis-locked pointer drag engine**:
    - `pointerdown`: unlock audio, resolve `DragAction` (right-click forces `'cross'`), set anchor `(r0, c0)`, lock `axis = null`, snapshot undo stack on first change, apply initial cell.
    - `pointermove`: resolve cell under pointer via board bounding rect math (reliable under touch scrolling/zoom); on first neighbor move lock `axis = 'row'` or `'col'`, clamp pointer coordinate strictly to locked row/col, interpolate skipped cells along the locked axis for fast swipes, update floating **stroke-length counter pill** when length ≥ 2, and stop stroke immediately if `result.haltDrag` is true.
    - Global `pointerup` / `pointercancel` / `blur` listeners release drag cleanly.
  - Crosshair highlight on active `(r, c)` + matching row/col clue headers; soft cell nudge CSS class (`220ms`) on Soft-Touch reject; subtle staggered fade on `autoCrossedCells`; `Soft Check` button in Pure mode pulsing conflicting cells for `1.5s`.
  - Bottom thumb toolbar (`52px` Fill/Cross segmented switch + `48×48px` Undo [50-step stroke stack], Clear [undoable], Pure Soft Check) + desktop keyboard (`Space`, `Ctrl+Z`).
  - On tile solved: lock input, play `playRinseWave()` + `haptics.success()`, run `playTileRinseWave()` over the `10×10` canvas (tap-to-skip after `350ms`), persist via `store.markTileSolved()`, show Story Discovery sheet if `newlyDiscoveredStories.length > 0`, then either open `openPieceHangModal()` (if `pieceJustCompleted` or replaying a memory) or present calm post-rinse actions (`Tekstile Dön` / `Sıradaki Kare`).

- [ ] **Step 6: Implement `app/src/main.ts`**
  - Load `palette.json` and `manifest.json`, hydrate `SaveStateV1`, instantiate `GameStore`, `ProceduralAudioEngine`, `HapticsService`, router, and `initPlatformLifecycle`.
  - Register `/sw.js` **strictly** when `import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator` *(Review Focus #5)*.
  - Mount `home` screen centered on `getActivePieceId()`.

- [ ] **Step 7: Run Milestone 2 full verification gate**
  - Run: `Set-Location app; npm test; npm run typecheck; npm run build`
  - Verify `app/dist/portfolio/manifest.json`, `app/dist/portfolio/palette.json`, all 18 `app/dist/portfolio/season-01/*.json`, and `app/dist/sw.js` (asserting `sw.js` contains all 20 portfolio paths and non-empty cache version hash).

- [ ] **Step 8: Milestone 2 Independent Review (`research` subagent) & Molecular Commit 2**
  - Dispatch `research` subagent to audit Milestone 2 (audio/haptics, Canvas renderers, all 4 screens, axis-locked touch drag, rinse wave, SW native guard, spoiler rules).
  - Fix any reported issues and re-run `npm test; npm run typecheck; npm run build`.
  - Commit Milestone 2:
    ```powershell
    git add app/
    git commit -m "feat: implement rooftop clothesline, textile map, 10x10 solver, rinse wave, audio, and haptics"
    ```

---

## Milestone 3: Live `393×851` Mobile Verification, Store Packaging Guide & Walkthrough Sync

### Task 7: Live Mobile Browser Verification (`393×851`) & Polish

**Files:**
- Modify (only if visual/UX defects are discovered during live verification): targeted files under `app/src/`

- [ ] **Step 1: Start local preview server for production build (`app/dist/`)**
  - Run `npm run preview -- --port 4173 --strictPort` inside `app/` as a background daemon (`IsDaemon: true`).

- [ ] **Step 2: Delegate focused `393×851` mobile verification to the `browser` subagent**
  - Inspect `http://localhost:4173/` at `393×851` mobile viewport:
    1. Check console for zero JS/module/network errors.
    2. Verify Rooftop Clothesline renders cleanly with Classic Wool palette, `runner-01` unlocked & focused, locked bundles `#2..#18` spoiler-free.
    3. Open `runner-01` → verify Textile Overview renders cleanly without overflow; tap tile `(0,0)` (slipper story tile) → verify `10×10` Solve screen fits `393×851` with legible clues and oversized thumb controls; exercise Soft-Touch wrong tap, axis-locked drag, Undo, Hint, and complete tile `(0,0)` to verify Rinse Wave + Story Discovery sheet (`Ev Terliği` / `House Slipper`).
    4. Reload page → confirm tile `(0,0)` persists in Classic Wool color on both Textile Overview and Rooftop Clothesline.
    5. Open Settings → switch `TR` ↔ `EN` and verify live localization across UI without reload.
    6. Verify `navigator.serviceWorker.getRegistrations()` shows `/sw.js` active on the preview build and take a clean verification screenshot.
  - Stop the preview daemon once verification finishes.

- [ ] **Step 3: Fix any defects surfaced by browser verification and re-verify**
  - If any layout/overflow/console/interaction defect appeared, fix it, re-run `npm test; npm run typecheck; npm run build`, and confirm the fix.

---

### Task 8: Mobile Packaging Documentation, Master Walkthrough Sync & Full Regression Check

**Files:**
- Create: `docs/mobile_packaging.md`
- Modify: `docs/walkthrough_master.md`

- [ ] **Step 1: Write `docs/mobile_packaging.md`**
  - Document exact Android (Google Play `.aab`) and iOS (App Store `.ipa`) packaging workflows:
    - Prerequisites (Android Studio + JDK 17+ for Android; macOS + Xcode + CocoaPods or GitHub Actions macOS/Codemagic CI for iOS).
    - Bundle ID customization in `app/capacitor.config.ts` (`com.linedry.nonogram`).
    - Exact commands: `cd app && npm run build`, `npx cap add android`, `npx cap add ios`, `npx cap sync`, `@capacitor/assets` icon/splash generation, portrait lock snippets for `AndroidManifest.xml` (`android:screenOrientation="portrait"`) and `Info.plist` (`UIInterfaceOrientationPortrait`), and release signing checklist.

- [ ] **Step 2: Update `docs/walkthrough_master.md`**
  - Add Phase 2 architecture summary, `app/` directory map, dev/test/build/preview commands, offline SW & Capacitor boundary, and verified test counts while preserving all Phase 1 documentation verbatim.

- [ ] **Step 3: Run complete Phase 1 + Phase 2 regression verification**
  - Run from repo root:
    - `python tools/build_portfolio.py --verify`
    - `python -m unittest discover -s tools/tests -v`
    - `Set-Location app; npm test; npm run typecheck; npm run build`
  - Expected: 266/266 Phase 1 tiles PASS, all Python unit tests PASS, all Vitest suites PASS, `tsc --noEmit` exits 0, `vite build` emits complete `dist/portfolio/` + `dist/sw.js`.

- [ ] **Step 4: Milestone 3 Independent Review (`research` subagent) & Molecular Commit 3**
  - Dispatch `research` subagent to audit Milestone 3 deliverables (`docs/mobile_packaging.md`, `docs/walkthrough_master.md`, any Task 7 polish edits, and final spec compliance).
  - Commit Milestone 3:
    ```powershell
    git add docs/mobile_packaging.md docs/walkthrough_master.md app/
    git commit -m "docs: add mobile packaging guide, polish mobile layout, and sync Phase 2 walkthrough"
    ```
