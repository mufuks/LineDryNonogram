# Line Dry: Nonogram — v0.3.0 Pre-Release Independent QA Audit

**Date:** 2026-12-29  
**Audited Commit:** `52296b2` (`master`, `v0.3.0`)  
**Methodology:** 3 independent QA personas + live Chrome reproduction (`393×851` & `360×640`, `TR` & `DE`):
1. **First-Time Casual Mobile Playtester** (live Chrome `393×851`, zero-progress fresh run — `0` console errors)
2. **Hardcore Nonogram / Picross QA Auditor** (mechanics, drag/input, clue dimming, touch ergonomics, rooftop physics)
3. **Chaos, Exploit, Edge-Case & i18n Overflow Auditor** (lives/hint exploits, AdMob/Back races, audio races, `TR/EN/DE` & `360×640` layouts) + **Live Chrome Reproducer** (`0` console errors)

---

## P0 — Critical Bugs, Exploits & Ship-Blockers

### `[Resolved]` QA-01: Infinite Lives & Free Hints Exploit via `Clear` and `Out-of-Lives -> Restart / Back`
- **Found by:** Chaos QA + Hardcore QA — **Live Reproduced 100%** (`360×640` & `393×851`)
- **Locations:** `app/src/ui/solveScreen.ts:461-495` (`handleClear`), `solveScreen.ts:469-500` (`restartTileFresh`, `onBack`), `app/src/state/gameStore.ts:190-222` (`clearDraft`)
- **Details:** Double-tapping `Temizle`/`Clear`/`Leeren` (even on a blank/partial board) resets both `mistakes = 0` and `freeHintsUsed = 0` and deletes `tileMistakes` + `tileHintsUsed` from persistence. Similarly, intentionally losing 3 hearts and tapping `Restart` or `Back` wipes `tileHintsUsed`, allowing infinite free hints without ever watching a rewarded ad.
- **Recommended Fix:** Keep `tileHintsUsed` persisted per tile until the tile is actually solved (do not clear it in `handleClear`, `restartTileFresh`, or `onBack`). In `handleClear`, keep `tileMistakes` intact (or only allow `Clear` to clear manual `×` marks / warn clearly without restoring spent hearts).

### `[Resolved]` QA-02: Back Press During Pending Rewarded Ad Corrupts `overlayStack` & Drops Earned Rewards
- **Found by:** Chaos QA
- **Locations:** `app/src/ui/router.ts:76-101` (`goBack`, `closeAllOverlays`), `app/src/ui/overlays.ts:363-366, 456-463`, `app/src/ui/solveScreen.ts:508-511, 620-625`
- **Details:** `router.goBack()` pops the top overlay before invoking it. While `busy === true` (ad loading/showing), `closeByBack`/`close` returns early without re-pushing itself. A 2nd Back press navigates away from `SolveScreen` behind the still-visible modal, leaving an orphaned modal on `PieceScreen`/`HomeScreen` and discarding the player's earned reward because `this.mounted` is `false`.
- **Recommended Fix:** Make overlay close handlers return a boolean (`canClose`) or peek instead of unconditionally popping in `router.goBack()` while an overlay is locked (`busy`).

### `[Resolved]` QA-03: `360px` German (`DE`) Armed Clear Toolbar Collides With `Markieren`
- **Found by:** Chaos QA + Hardcore QA — **Live Reproduced 100%** (`360×640` DE; passes cleanly on `393×851` DE)
- **Locations:** `app/src/ui/styles/app.css:1318-1416`, `app/src/i18n/strings.ts:120-122, 212-214`
- **Details:** Arming `Leeren` → `"Nochmal tippen?"` forces `.tool-switch` to shrink below intrinsic width on `360px` screens, clipping the end of `"Markieren"` behind `#btn-solve-clear` (`Markiere`). Also tight in `TR` (`"Tekrar dokun?"`) on `360px`.
- **Recommended Fix:** Shorten armed confirmation text (`"Sicher?"` / `"Emin misin?"` / `"Sure?"`) or use compact icon+short copy / responsive padding on `<= 375px`, and add `white-space: nowrap` + safe flex shrink rules.

### `[Resolved]` QA-04: Cell-Boundary Axis Lock Causes Instant Perpendicular Heart Loss on Edge Swipes
- **Found by:** Hardcore QA
- **Locations:** `app/src/ui/solveScreen.ts:416-459` (`handlePointerMove`, lines `427-432`)
- **Details:** Drag axis lock uses grid cell delta (`|raw.r - anchorR|` vs `|raw.c - anchorC|`) instead of pixel displacement from `pointerdown`. Touching near the top/bottom edge of a ~29px cell and swiping horizontally crosses into an adjacent row first, locking vertically and deducting 1 heart immediately.
- **Recommended Fix:** Determine `lockedAxis` from pixel delta (`|dx|` vs `|dy|` once movement exceeds a small deadband, e.g., `>= 6–8px`) from the `pointerdown` client coordinates.

### `[Resolved]` QA-05: `Fill` Mode Erases Confirmed-Correct Filled Cells (`erase_fill`) With No Undo
- **Found by:** Hardcore QA
- **Locations:** `app/src/engine/nonogram.ts:185-190, 266-272`
- **Details:** Since wrong fills are blocked by the 3-life guard, every filled cell on the board is 100% verified correct. Starting a `Fill` drag on an existing filled cell (standard Picross habit to extend a run) silently triggers `erase_fill`, deleting confirmed progress with no Undo button and leaving stale auto-`×` marks behind.
- **Recommended Fix:** In `fill` mode, tapping or starting a drag on an already-filled (`1`) cell should lock action to `'fill'` (no-op on `1`, painting subsequent `0` cells) rather than erasing confirmed fills.

### `[Resolved]` QA-06: Rooftop Leaf Hold-to-Glide Has a `155ms–320ms` Tap Dead-Zone
- **Found by:** Hardcore QA
- **Locations:** `app/src/ui/homeScreen.ts:136-171`, `app/src/render/rooftopScene.ts:364-386, 465-475`
- **Details:** Hold activates at `155ms` (`460 px/s`), requiring `165ms` more to pass half a `152px` slot. Any normal press lasting `155–320ms` suppresses `stepPiece(dir)` yet snaps back to the starting piece on release.
- **Recommended Fix:** Raise hold threshold slightly (~`220ms`) OR on hold release, if `Math.round(scrollX / SLOT_SPACING) === startIndex`, commit at least 1 step in `dir` (`stepPiece(dir)`).

---

## P1 — Important Gameplay, UX, Audio & Layout Issues

### `[Resolved]` QA-07: Wrong `Doldur` Tap Leaves Cell Blank — Casual Players Lose All 3 Hearts on the Same Square
- **Found by:** First-Time Casual Playtester (live `393×851`)
- **Locations:** `app/src/ui/solveScreen.ts:326-352, 758-765`
- **Details:** Because wrong cells stay blank (to avoid confusing `Fill` with `×` mode), new players assume their tap missed and tap the exact same blank square again, draining `3 → 2 → 1 → 0` hearts. Similarly, wrong `×` taps only give a tiny horizontal nudge with no clear rejection indicator.
- **Recommended Fix:** Keep the cell visually distinct without placing a permanent manual `×` (e.g., show a brief inline toast `"Bu kare boş olmalı"` on the first mistake, flash a clear soft red border/ripple on both wrong Fill & wrong Cross, and optionally debounce/forgive repeated taps on an identical wrong cell within ~1.5s or show a soft faint dot/ring).

### `[Resolved]` QA-08: Zero Onboarding / Missing `"Nasıl Oynanır?"` Guide & Confusing `"Ara Hatıra #1"` First Level Title
- **Found by:** First-Time Casual Playtester (live `393×851`)
- **Locations:** `app/src/i18n/strings.ts`, `app/src/ui/overlays.ts`, `app/src/ui/solveScreen.ts`
- **Details:**
  - Zero tutorial or `"Nasıl Oynanır?"` (`?`) card exists on `SolveScreen` or in `Ayarlar`.
  - Level #1 is titled `"Ara Hatıra #1"` ("Intermediate Memory #1") before solving, making new players think they skipped a main piece.
  - `OutOfLives` modal body does not clarify that watching the ad keeps current board progress (and mentions `"diğer kareler"` even on single-tile pieces).
  - Single-tile (`1×1`) pieces show a static red square in the top-left corner minimap, looking like a broken color swatch.
- **Recommended Fix:** Add a lightweight `?` / `"Nasıl Oynanır?"` sheet accessible from Settings (and optionally subtle icon/first-run card); rename unsolved memory pieces cleanly (`"Hatıra #1"` / `"İlk Hatıra"` instead of `"Ara Hatıra #1"`); clarify Out-of-Lives copy; hide the corner minimap on `1×1` pieces.

### `[Resolved]` QA-09: Clue Segment Dimming Spoils Hidden Positions on Ambiguous Rows (Design Trade-off)
- **Found by:** Hardcore QA — **Live Observed** (`Flurläufer Feld (4,1)` Row 4 `1 1 1 1` dimmed leftmost `1` while col 0 was empty)
- **Locations:** `app/src/engine/nonogram.ts:151-183` (`evaluateClueSegments`)
- **Details:** Because `evaluateClueSegments` reads `targetLine` directly, filling 1 cell in `[1, 1, 1, 1]` or `[1, 2, 1]` immediately reveals which exact clue index it belongs to (spoiling adjacent empty cells for hardcore players).
- **Recommended Fix:** Decide whether to keep current casual-friendly behavior or upgrade `evaluateClueSegments` to **edge-anchored / logical clue matching** (dimming from left/right ends once bounded by board edges or `×`, or when a run's length uniquely matches).

### `[Resolved]` QA-10: Rewarded Ad Audio Race Conditions & Dropped Reward SFX
- **Found by:** Chaos QA
- **Locations:** `app/src/ui/solveScreen.ts:505-516, 616-628`, `app/src/audio/proceduralAudio.ts:60, 119-136`, `app/src/main.ts:153-159`
- **Details:**
  1. `grantExtraLife()` and `applyResolvedHint()` play SFX *before* `finally { audio.setPaused(false); }`, so all reward/final-rinse SFX are silently dropped.
  2. Single boolean `paused` collides between AdMob and app backgrounding — if an ad resolves/times out while backgrounded, music starts playing in the background.
  3. Rapid `suspend()` followed by `setPaused(false)` can leave `AudioContext` stuck suspended.
- **Recommended Fix:** Replace boolean `paused` with a reason `Set<'lifecycle' | 'ad'>`, await/serialize `suspend`/`resume` transitions, and unpause `'ad'` *before* playing reward SFX (only if `'lifecycle'` is not active).

### `[Resolved]` QA-11: Solve Board Borderline Width (`359/360px`), 5-Clue Column Overflow & Large-Textile Minimap Overlap
- **Found by:** Hardcore QA + Chaos QA — **Live Observed** (`359px` in `360px`)
- **Locations:** `app/src/ui/solveScreen.ts:181-214, 942-987`, `app/src/ui/styles/app.css:1098-1228`
- **Details:**
  1. `recomputeBoardSizing()` subtracts `12px` instead of `.solve-body` + `.board-shell` padding+border (`21px`), leaving `.board-shell` flush/overflowing on `360px` & `393px`.
  2. `.clue-col` lacks a `.dense` compact rule for 5-clue columns (24 tiles in Season 1), causing ~8px vertical spillover on `360×640`.
  3. On `6×6` (`quilt-05`) and `×7` (`cat-rug-02`, `caput-kilim-09`, `family-carpet-06`) textiles, `.corner-minimap` exceeds `rowGutter`/`colHeader` and can collide with row 0 / col 0 clues.
- **Recommended Fix:** Subtract full horizontal chrome (`22px`) in `recomputeBoardSizing`, add `.clue-col.dense` (compact font/gap for 5 clues), and auto-scale `.corner-minimap` cells/gaps to fit `min(rowGutter, colHeader) - 10px`.

### `[Resolved]` QA-12: `PieceScreen` Clips Top Row of Tall Textiles (`×7`) Above `scrollTop = 0`
- **Found by:** Chaos QA
- **Locations:** `app/src/ui/styles/app.css:727-747` (`.textile-well`)
- **Details:** `align-items: center` on an `overflow: auto` flex container pushes tall textiles (`420–490px`) into unreachable negative scroll space on `360×640` (or `393×851` when hem ticket/story cards are open).
- **Recommended Fix:** Use `align-items: flex-start; justify-content: flex-start;` with `.textile-stage { margin: auto; }` (or `safe center`), which centers cleanly when smaller and scrolls from true top when taller.

### `[Resolved]` QA-13: `HomeScreen` Topbar Overflows at `360px` Under High Progress (`28/28 · 276/276`)
- **Found by:** Chaos QA (`2/28 · 5/276` passed with `27.7px` spare; `28/28 · 276/276` exceeds `336px` by `2–16px` in `DE`/`TR`/`EN`)
- **Locations:** `app/src/ui/styles/app.css:106-144, 260-286`
- **Recommended Fix:** Allow `.topbar-right` to shrink (`min-width: 0`) and slightly tighten `.progress-pill` font-size/padding at `@media (max-width: 375px)`.

### `[Resolved]` QA-14: Rooftop Swipe & Multi-Touch Physics Bugs + `computeGentleHint` Wastes Hint on `[10]` Rows
- **Found by:** Hardcore QA + Chaos QA
- **Locations:** `app/src/render/rooftopScene.ts:183-295, 438-488`, `app/src/ui/homeScreen.ts:129-167`, `app/src/engine/nonogram.ts:317-355`
- **Details:**
  - `RooftopScene` lacks `activePointerId` (2nd finger jumps camera), stale `velocityX` causes ghost flings after pausing before lift, sky taps `<= 6px` can still fling, snap easing is frame-rate dependent (`* 0.16` instead of `dtSec`), and mouse wheel never snaps.
  - `HomeScreen.bindGlideButton` lacks `activePointerId` & `lostpointercapture` cleanup.
  - `computeGentleHint` picks `(7, 0)` inside a trivial `[10]` row on Puzzle #1 because `colRemaining[0] === 1`.
- **Recommended Fix:** Track `activePointerId` + `lostpointercapture`, apply time-decayed smoothed velocity + `dt`-independent exponential damping + debounced wheel snap; in `computeGentleHint`, deprioritize trivially completeable `0`-remaining / full-line (`[10]`) rows so the single free hint actually helps where players get stuck.

### `[Resolved]` QA-15: Overlay Focus Leak & `rewardedAds.ts` Re-entrancy / Listener Leak
- **Found by:** Chaos QA
- **Locations:** `app/src/ui/overlays.ts:9-192, 445-528`, `app/src/platform/rewardedAds.ts:120-177`
- **Details:** Opening overlays does not blur `document.activeElement` (keyboard Enter can stack duplicate modals/ad calls), and `showRewardedAd()` lacks an in-flight guard + `settled` check before pushing resolved `AdMob.addListener` handles.

---

## P2 — Minor Polish, Copy & Accessibility

- `[Resolved]` **QA-16 (A11y):** Localize hardcoded English `aria-label="Previous"` / `"Next"` on rooftop leaf buttons (`homeScreen.ts:56, 60`) + support keyboard `click`/`Enter`; add `aria-label`s to all 5 Settings `.toggle-switch` buttons (`overlays.ts:62-92`); add `Ayarlar` subtitle under `"Yün ve Su Sesleri"`.
- `[Resolved]` **QA-17 (Visual Polish):** Add `.clue-done` subtle style or remove dead toggle, nudge `.clue-num-done` opacity slightly (`0.24` → `0.30`) for legibility, add real pulse keyframe to `.hint-pulse`, fix `.danger-btn` padding (`padding: 10px 14px`) & `.sheet-panel::before` mid-scroll dashed line on `360×640`.
- `[Resolved]` **QA-18 (i18n Copy):** Align DE `adUnavailable` (add connection/restart hint) & DE `settingAutoCross` (`Reihen & Spalten`), use `1,6×` in DE, update `app/index.html:11` meta description (no longer "Zero-pressure").
- `[Resolved]` **QA-19 (Perf & Minor Input):** Avoid rebuilding all 28 `#home-dots` DOM nodes on every piece tick during hold-glide (toggle classes in-place), ignore non-left mouse buttons in `SolveScreen`, and prioritize focused piece in `RooftopScene.hitTest`.
