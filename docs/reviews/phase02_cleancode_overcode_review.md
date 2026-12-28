# Phase 2 Clean Code, Overcode (YAGNI) & Pre-Release Versioning Review

- **Date:** 2026-12-28
- **Commit Reviewed:** `e739278` (`master`)
- **Scope:** `app/src/**`, `app/package.json`, `app/android/app/build.gradle`, `.github/workflows/**`
- **Graph Metrics (`codebase-memory-mcp`):** 21 TypeScript files, 2 CSS files, 333 AST nodes, 1,175 edges, 0 circular dependencies, cluster cohesion `0.70–0.95`.
- **Bundle Footprint:** `114.99 kB` JS (`33.48 kB` gzip) + `29.99 kB` CSS (`5.94 kB` gzip).

---

## Executive Verdict

The architecture is genuinely lean for a cross-platform mobile game: zero heavy frontend framework, pure functional puzzle engine (`engine/`), clean offline storage adapter (`state/`), and strong module boundaries (`0.70–0.95` Leiden cluster cohesion).

However, rapid iterative polishing across milestones left **three real categories of debt**:
1. **Hot-path redundancy & micro-inefficiencies** (60 FPS repeated sorting in `RooftopScene`, full-grid DOM re-querying during drags in `SolveScreen`, full-screen DOM teardown in `PieceScreen`).
2. **Copy-paste / boilerplate overcode** (`ProceduralAudioEngine` 435 lines of repeated Web Audio envelope wiring; duplicated row/col checks, cloth-weave loops, and draft-key regexes; dead unused symbols/strings).
3. **Disconnected versioning (`1.0.0`)** duplicated between `app/package.json` and `app/android/app/build.gradle` before actual store launch.

---

## Findings & Technical Debt Log

### A. Performance & Clean-Code Hotspots

| ID | Status | Severity | Area | Finding & Concrete Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| `CC-01` | `[Resolved]` | High | [rooftopScene.ts](../../app/src/render/rooftopScene.ts#L397), [progression.ts](../../app/src/engine/progression.ts#L50) | `RooftopScene.draw()` runs at 60 FPS and calls `getPieceAccessState()` inside the piece loop; `getPieceAccessState()` calls `computeUnlockedPieceIds()` which clones & sorts all 18 manifest pieces on every call (~360–600 sorts/sec). Additionally, `RooftopScene` keeps drawing at 60 FPS even when `reducedMotion` is enabled and scrolling is idle. | Cache `unlockedIds: Set<string>` once inside `updateState()` (or pass optional precomputed set to `getPieceAccessState`). Pause RAF loop when `reducedMotion` is active and physics are settled, waking on interaction/state updates. |
| `CC-02` | `[Resolved]` | High | [solveScreen.ts](../../app/src/ui/solveScreen.ts#L670-L725) | `SolveScreen` is `1,005` lines (largest TS file). On every drag step, `syncCellsAndClues()` and `syncCrosshairAndPill()` each run `querySelectorAll('.nono-cell')` (200 DOM lookups + `dataset` parsing per cell crossed). `renderShell()` is ~190 lines mixing markup, minimap, and listeners. | Cache `cellEls: HTMLElement[][]`, `rowClueEls`, `colClueEls`, and `strokePillEl` once in `renderShell()`. Keep pragmatic single-screen ownership (avoid over-splitting into micro-classes), extracting only pure layout math if needed. |
| `CC-03` | `[Resolved]` | High | [pieceScreen.ts](../../app/src/ui/pieceScreen.ts#L149-L386) | Every click on a story pill or solved tile calls full `this.render()`, tearing down the entire screen DOM and recreating `<canvas>`, which resets `.textile-well` scroll position in `1.6×` zoom mode (subtle UX bug + unnecessary canvas redraws). | Update popover/story bar/canvas in place instead of replacing `this.root.innerHTML` after initial mount, preserving zoom scroll offsets. |
| `CC-04` | `[Resolved]` | Medium | [nonogram.ts](../../app/src/engine/nonogram.ts#L109-L160), [nonogram.ts](../../app/src/engine/nonogram.ts#L259-L304) | `isRowComplete` and `isColComplete` duplicate identical logic. `applyCellAction()` calls `evaluateLineStatus()` (evaluating all 20 lines) both before and after a single-cell mutation (`40` checks instead of `4` for row `r` and col `c`). | Extract a single line-completion helper `isLineComplete(cells, targetBits, clue, mode)` and evaluate only row `r` and col `c` inside `applyCellAction()`. |

### B. Overcode, Boilerplate & Dead Code (YAGNI)

| ID | Status | Severity | Area | Finding & Concrete Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| `OC-01` | `[Resolved]` | Medium | [proceduralAudio.ts](../../app/src/audio/proceduralAudio.ts#L196-L424) | 8 sound methods repeat identical Web Audio oscillator/noise-burst gain-ramp + `attachCleanup` boilerplate across 230+ lines (`435` lines total). | Introduce two focused internal helpers (`scheduleTone` and `scheduleNoiseBurst`) to cut file size by ~40–45% while preserving exact sound envelopes and tests. |
| `OC-02` | `[Resolved]` | Medium | [textileCanvas.ts](../../app/src/render/textileCanvas.ts#L74-L83), [persistence.ts](../../app/src/state/persistence.ts#L86), [progression.ts](../../app/src/engine/progression.ts#L163) | Unbleached cloth weave rendering is copy-pasted in `renderTextileCanvas` and `renderStoryCropCanvas`. Draft numeric-key parsing (`/^\d+$/`) is duplicated across 4 sites (`persistence.ts` ×2, `pieceScreen.ts`, `progression.ts`). | Extract `drawRawClothTile(...)` in `textileCanvas.ts` and `getValidDraftIndices(drafts, tileCount)` in one shared module. |
| `OC-03` | `[Resolved]` | Low-Med | [save.ts](../../app/src/types/save.ts#L32), [strings.ts](../../app/src/i18n/strings.ts#L6-L70), [portfolioLoader.ts](../../app/src/data/portfolioLoader.ts#L82), [app.css](../../app/src/ui/styles/app.css#L628) | Unused/speculative code left from early scaffolding: `RouteState.highlightTileIndex` (0 callers), 4 unused `i18n` keys (`appFullTitle`, `rooftopSubtitle`, `btnSolveTile`, `tilePopoverSolved`), `PortfolioLoader.getCachedPiece()` (test-only; `HomeScreen` duplicates its own `loadedPieces` cache), empty `.clue-done {}` CSS block, discarded cleanup return from `initPlatformLifecycle()`. | Remove dead keys/props and empty CSS block. Keep `AudioEngine` interface (clean test seam) and `dispose()` (lifecycle hygiene). |
| `OC-04` | `[Resolved]` | Low | [app.css](../../app/src/ui/styles/app.css) | `1,331` lines with repeated hardcoded `rgba(58, 45, 40, ...)`, `rgba(184, 170, 146, ...)`, and `rgba(250, 246, 238, ...)` values instead of 3–4 shared frosted/border tokens in `tokens.css`. | Consolidate recurring glass/border colors into `tokens.css` variables (do not split CSS into overly fragmented files). |

### C. Pre-Release Versioning (`0.x.y`) & Single Source of Truth

| ID | Status | Severity | Area | Finding & Concrete Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| `VER-01` | `[Resolved]` | Medium | [package.json](../../app/package.json#L3), [build.gradle](../../app/android/app/build.gradle#L21-L22), [android-apk.yml](../../.github/workflows/android-apk.yml#L140) | App version is hardcoded to `"1.0.0"` in two separate places (`package.json` and `build.gradle`). Before store launch, `1.0.0` implies production release, and manual dual edits risk APK filename vs. Android `versionName` drift or forgotten `versionCode` bumps. | Switch to pre-release SemVer `0.1.0` in `app/package.json` as the **single source of truth**. Read `versionName` directly from `../../package.json` in `app/android/app/build.gradle` and compute monotonic `versionCode = major * 10000 + minor * 100 + patch` (`0.1.0 → 100`, `0.1.1 → 101`, `0.2.0 → 200`, `1.0.0 → 10000`, which cleanly upgrades over existing `versionCode 1` builds). Optionally show `v0.1.0` subtly in Settings footer. |

---

## What NOT to Refactor (Avoid Over-Engineering)

- **Do NOT introduce React/Preact/Vue or state libraries:** The current 115 KB vanilla TS runtime boots instantly offline and has zero dependency churn.
- **Do NOT split `SolveScreen` or `RooftopScene` into a dozen tiny files/classes:** Extracting targeted helpers (`scheduleTone`, `drawRawClothTile`, DOM ref cache) solves 90% of complexity without creating Java-style indirection.
- **Do NOT rewrite `app.css` into CSS-in-JS or Tailwind:** Consolidating a few tokens is plenty.
- **Do NOT touch Phase 1 (`tools/`, `portfolio/`, `viewer/`):** Already verified at `266/266` tiles and completely decoupled.
