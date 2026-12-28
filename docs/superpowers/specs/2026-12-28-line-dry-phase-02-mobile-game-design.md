# Line Dry: Nonogram — Phase 2 Mobile Game Runtime Design

Date: 2026-12-28
Workspace: `C:\MUFUKS\Code\LineDryNonogram`
App Title: **Line Dry: Nonogram** (short home-screen icon label: **Line Dry**)
Target Platforms: Google Play (Android) & App Store (iOS), plus offline-capable Web/PWA preview
Languages: Bilingual **`en` + `tr`** (English code/identifiers; localized EN/TR player UI & story copy)
Builds On: Phase 1 Verified Season 1 Portfolio (`docs/walkthrough_master.md`, `portfolio/`)

---

## 1. Intent & The Why

Phase 1 delivered the mathematical and artistic foundation of **Line Dry: Nonogram**: 20 curated **Classic Wool (`Klasik Yün`)** yarn codes, 18 alternating pieces (9 monumental living textiles from `40×50` to `60×60` + 9 standalone `10×10` figured memories), and **266 strictly verified `line_logic` `10×10` tiles** with zero guessing deadlocks, bilingual titles/hem-tickets/story details, and per-piece `sha256` checksums.

Phase 2 turns that verified static portfolio into a **quiet, tactile, zero-pressure playable mobile game**. Players unwind in short one-handed portrait sessions with no timers, no hearts, no failure screens, and no ads: each solved monochrome `10×10` tile dissolves through a gentle diagonal water-rinse wave into warm woven wool colors and snaps seamlessly into a giant textile hung on an apartment rooftop clothesline between bent aluminum TV antennas.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Build a clean, offline-first mobile game runtime under `app/` using **Vite + TypeScript + HTML5 Canvas + Web Audio API**, wired with **Capacitor** (`@capacitor/core`, `@capacitor/cli`, `capacitor.config.ts`, and official native plugins for Haptics, Status Bar, Splash Screen, Android Back button, and Preferences storage) plus a step-by-step store-packaging guide (`docs/mobile_packaging.md`) for Android & iOS native builds.
- Deliver genuine **100% offline play on both Web/PWA and Capacitor**: a build-generated precache Service Worker (`dist/sw.js`) caches the app shell and all 20 `portfolio/*.json` files for browser/PWA offline reloads, strictly guarded by `!Capacitor.isNativePlatform()` so native WebViews never register a Service Worker and always load bundled `dist/` assets directly.
- Consume Phase 1's `portfolio/` directory directly as the **single source of truth** (zero duplicated JSON checked into git; automatically served in dev and bundled into `app/dist/portfolio/` on build).
- Deliver the complete 4-screen meditative game loop:
  1. **Rooftop Clothesline (`Çatı İpi`)**: horizontally scrollable apartment rooftop panorama with bent TV antennas, wooden clothespins, gentle wind sway, sequential unlock (`orderIndex 1..18`), live partial-rinse previews, and a quiet Season 1 closing state.
  2. **Textile Overview (`Tekstil Haritası`)**: full interactive tile map for giant textiles (`20–36` tiles) with seamless color stitching across solved tiles, free solve order inside the active piece, discoverable `storyDetails` highlights, rinse timelapse replay, and the piece's **Hem-Ticket (`Kenar Künyesi`)**.
  3. **One-Handed `10×10` Nonogram Solver**: engineered for `393×851` portrait thumb play with axis-locked drag painting, active row/column crosshair highlighting, drag-length counter pill, clue-completion dimming, **Soft-Touch** (default) and **Pure Paper-and-Pencil** solving modes, multi-step stroke undo, and an unlimited calm hint.
  4. **Rinse Wave & Hang Ceremony**: smooth diagonal water-rinse dissolve from monochrome cloth to 20-color Classic Wool, calm story-detail discovery sheet, and piece-completion hang-on-the-line reveal with the full `hemTicket` note.
- Ship **procedural Web Audio foley** (wool tap, wood cross, subtle line chime, water rinse, clothespin snap, optional rooftop breeze) behind a swappable `AudioEngine` interface, paired with Capacitor native Haptics.
- Implement **checksum-safe offline persistence** (`SaveStateV1`) that protects completed pieces and solved tiles across future portfolio content updates while safely resetting only incompatible unfinished `10×10` tile drafts.
- Verify core puzzle/save logic with automated unit tests (**Vitest**) and visually verify all 4 screens at `393×851` mobile viewport via browser verification.

### Non-Goals (Phase 2 — v1.0 MVP)
- No monetization SDKs (AdMob, IAP, subscriptions, tip-jar billing) or analytics/tracking SDKs.
- No cloud save sync (Google Play Games / iCloud) — kept behind a clean `StorageAdapter` boundary for Phase 3.
- No Season 2 catalog, procedural daily puzzle generator, or in-app pixel-art editor.
- No committed `app/android/` or `app/ios/` native project directories or signed `.aab`/`.ipa` builds in Phase 2 (the local Windows workstation has no Android SDK, JDK, or macOS/Xcode/CocoaPods; Phase 2 delivers the complete Capacitor JS/plugin integration, `capacitor.config.ts`, web icons/manifest, and `docs/mobile_packaging.md` covering `cap add`, `cap sync`, portrait orientation locking in `AndroidManifest.xml` / `Info.plist`, and `@capacitor/assets` icon/splash generation).

### Anti-Goals (Failure Conditions)
- **Arcade pressure**: Timers, lives/hearts, fail modals, harsh red error flashes, buzzer noises, combos, leaderboards, or streak guilt.
- **Cramped touch ergonomics**: `10×10` cells or bottom controls that cause accidental adjacent-row paints or require two hands on a `393×851` phone.
- **Spoiling surprises before rinsing**: Visually revealing `'X'` pillar cutouts, living-detail silhouettes, or locked finale pieces (`family-carpet-06`, `mem-06`) before the player solves them.
- **Fragile saves**: Losing completed carpets or crashing when a piece's `checksum` changes after a content patch.
- **Dependency/bundle bloat**: Heavy game engines, multi-megabyte bundled audio/font packs, or runtime CDN dependencies that break 100% offline launch.

---

## 3. Constraints

- **Phase 1 Integrity**: `tools/`, `portfolio/`, and `viewer/` remain intact and unmodified; `python tools/build_portfolio.py --verify` and `python -m unittest discover -s tools/tests` must continue to pass without alteration.
- **Local Toolchain**: Node.js `v22.15.0` and npm `10.9.2` are available locally; Flutter, Godot, Unity, JDK, and Android SDK are not installed. Web/TypeScript + Capacitor builds and runs immediately on this machine.
- **Reference Mobile Viewport & Safe Areas**: Primary layout target is portrait mobile **`393×851`** (360–430px phones), honoring `env(safe-area-inset-top/bottom/left/right)` with `viewport-fit=cover`, minimum `44–48px` touch targets on all controls, and `touch-action: none` on interactive canvases. On wider tablets/desktops, the game frames itself cleanly centered (`max-width: 460px` stage on a warm linen surround) so proportions and thumb ergonomics never distort.
- **100% Offline-First**: Zero external network requests, zero remote Google Fonts/CDNs. Uses clean native system font stacks (humanist sans for UI, literary serif for hem-tickets, `tabular-nums` monospace/sans for clues).
- **Language Convention**: All source code, filenames, TypeScript types, CSS classes, storage keys, and code comments are in **English**. All player-facing copy supports both **`en`** and **`tr`** cleanly via typed localization tables and Phase 1 bilingual JSON fields.

---

## 4. Approaches Considered

1. **Vite + TypeScript (Vanilla DOM/CSS + HTML5 Canvas + Web Audio) + Capacitor (Chosen)**
   - Modular TypeScript application with a centralized reactive store, crisp 2D HTML5 Canvas renderers for the rooftop clothesline, seamless textiles, and `10×10` rinse wave, procedural Web Audio synthesis, and official Capacitor native bridges (`Haptics`, `Preferences`, `StatusBar`, `SplashScreen`, `App`).
   - *Trade-off*: Runs inside the OS WebView rather than a compiled 3D engine (which is irrelevant for a crisp 2D grid/pixel-textile game) and uses Android Studio / macOS Xcode (or CI) at the final store-signing step.
   - *Why chosen*: Zero local SDK setup delay on Node 22; sub-10 MB binary size; ultra-fast cold start; razor-sharp bilingual typography and safe-area sheets; instant `393×851` mobile verification in Chrome DevTools; direct consumption of Phase 1 `portfolio/*.json`.

2. **Flutter (Dart + CustomPainter)**
   - Single codebase compiling natively with Impeller 2D rendering and strong touch responsiveness.
   - *Trade-off*: Requires installing Flutter/Dart and Android SDK before starting, and procedural foley synthesis is less lightweight than Web Audio API.

3. **Godot 4 (or Unity)**
   - Full game engine with native shaders and audio pipelines.
   - *Trade-off*: Requires engine installation, heavier app footprint (~35–80+ MB), and significantly higher friction for responsive bilingual text layouts, safe-area drawers, and lightweight offline UI compared to Web/Capacitor.

---

## 5. System Architecture & Module Layout

```text
C:\MUFUKS\Code\LineDryNonogram\
├── portfolio/                      # [Phase 1 - Untouched] Single source of truth
├── tools/                          # [Phase 1 - Untouched] Generator & solver
├── viewer/                         # [Phase 1 - Untouched] Offline inspection viewer
└── app/                            # [Phase 2 - New] Mobile game runtime & Capacitor shell
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts              # Serves ../portfolio in dev, copies into dist/portfolio & emits dist/sw.js
    ├── capacitor.config.ts         # App ID, name, webDir: "dist", SplashScreen/StatusBar config
    ├── index.html                  # Mobile viewport-fit=cover shell + PWA manifest link
    ├── public/
    │   ├── manifest.webmanifest    # Offline PWA metadata
    │   └── icons/                  # Classic Wool woven app icon assets (SVG + PNG sizes)
    ├── src/
    │   ├── main.ts                 # Bootstrap: load palette/manifest, hydrate save, register web-only SW, mount app
    │   ├── types/
    │   │   ├── portfolio.ts        # Strict TS contracts for palette, manifest, piece, tile, story
    │   │   └── save.ts             # SaveStateV1, PieceSaveRecord, UserSettings, RouteState
    │   ├── data/
    │   │   └── portfolioLoader.ts  # Fetches/caches palette, manifest & piece JSONs offline
    │   ├── engine/
    │   │   ├── nonogram.ts         # Pure 10x10 rules, clues, Soft-Touch vs Pure, auto-cross, hint
    │   │   └── progression.ts      # Sequential unlock, story discovery, season summary math
    │   ├── state/
    │   │   ├── persistence.ts      # StorageAdapter (Capacitor Preferences / localStorage) + checksum reconcile
    │   │   └── gameStore.ts        # Centralized immutable-style state store & subscriber bus
    │   ├── audio/
    │   │   ├── audioEngine.ts      # Swappable AudioEngine interface
    │   │   └── proceduralAudio.ts  # Zero-asset Web Audio foley + toggleable rooftop breeze
    │   ├── platform/
    │   │   ├── haptics.ts          # Capacitor Haptics wrapper + web fallback
    │   │   └── lifecycle.ts        # Android hardware Back button, background pause/mute, StatusBar
    │   ├── i18n/
    │   │   └── strings.ts          # Typed EN + TR UI copy + locale detection & formatting
    │   ├── render/
    │   │   ├── textileCanvas.ts    # Crisp pixel-art textile & tile buffer rendering (color/mono/cutout)
    │   │   ├── rinseEffect.ts      # Diagonal water-rinse wave dissolve animation on 10x10 Canvas
    │   │   └── rooftopScene.ts     # Animated apartment rooftop skyline, TV antennas, swaying clothesline
    │   ├── ui/
    │   │   ├── router.ts           # Screen transitions: home | piece | solve
    │   │   ├── homeScreen.ts       # Rooftop Clothesline home + active piece card + Season 1 finale banner
    │   │   ├── pieceScreen.ts      # Giant textile map, zoom, story discovery bar, hem-ticket, timelapse
    │   │   ├── solveScreen.ts      # One-handed 10x10 nonogram board, axis-locked drag, thumb toolbar
    │   │   ├── overlays.ts         # Calm Settings sheet, Story Discovery card, Piece Hang Ceremony modal
    │   │   └── styles/
    │   │       ├── tokens.css      # Classic Wool CSS custom properties, safe-area vars, typography
    │   │       └── app.css         # Mobile-first portrait shell, sheets, subtle transitions
    │   └── tests/
    │       ├── nonogram.test.ts    # Clues, [0] lines, Soft-Touch vs Pure, auto-cross, undo, hint
    │       ├── progression.test.ts # Sequential unlock, story group completion, replay isolation
    │       ├── persistence.test.ts # Checksum mismatch preservation, corrupt payload fallback
    │       └── portfolioContract.test.ts # Validates all 18 real Phase 1 JSONs against TS loader/rules
```

---

## 6. Gameplay & Screen Specifications

### 6.1 Visual Atmosphere & Palette Grounding
All UI surfaces derive directly from `portfolio/palette.json` (`classic-wool`):
- **Linen backdrop**: `#efe9dd` · **Elevated card/sheet**: `#faf6ee` · **Hairline seam**: `#d5cab6`
- **Primary ink**: `#1e242b` (`D`) · **Muted ink**: `#5b636b`
- **Brand accents**: Slate Indigo `#283d4f` (`B`), Madder Brick `#a83c2c` (`R`), Aged Ochre `#d49e46` (`G`), Muted Sage `#566d64` (`S`), Natural Ivory `#f4ede0` (`W`)
- **Monochrome solve surface**: `filled: #232629`, `empty: #e3dccd`, `ground: #f5f0e6`, `cutout: #d2c7b3` (cutout color shown **only** after rinse).
- **Sky progression on the Rooftop**: Subtle warm daylight shift across the 18-piece clothesline (soft morning linen → golden afternoon apricot → calm dusk slate-peach near the finale), with `prefers-reduced-motion` reducing or pausing sway/shimmer gracefully.

### 6.2 Screen 1 — Rooftop Clothesline (`HomeScreen` / `Çatı İpi`)
- **Top Bar**: Minimal `Line Dry` title, total Season 1 progress pill (`piecesCompleted/18 · tilesSolved/266`), and Settings button (`44×44px`).
- **Panoramic Clothesline Canvas**:
  - Smooth horizontal touch/mouse scrolling across all **18 ordered slots (`orderIndex 1..18`)**, automatically centered on the furthest unlocked active piece on launch.
  - Background: apartment concrete rooftop parapet, distant soft neighborhood rooflines, bent aluminum TV antennas holding the sagging clothesline wire.
  - Each piece hangs from wooden clothespins (`F`/`f`/`d`) with a gentle continuous wind sway:
    - **Completed**: Full Classic Wool pixel rendering, stitched seamlessly, quiet sage pin dot.
    - **Unlocked & Active**: Real-time hybrid textile showing already-solved `10×10` tiles in Classic Wool color and unsolved tiles in textured raw cloth; soft ochre highlight glow on its clothespins.
    - **Locked (`orderIndex > highestUnlocked`)**: Unwrapped-waiting folded linen bundle silhouette with its numbered laundry tag (`#4`, `#5`, …). Never reveals upcoming art, `title`, `subtitle`, or finale twists before unlocking!
  - Tapping any unlocked hanging piece focuses it in the bottom card (and tapping an already-focused piece enters it directly).
- **Spoiler-Free Display Copy Rules (Shared across `HomeScreen`, `PieceScreen`, `SolveScreen`, derived in `progression.ts`)**:
  - Because `portfolio/manifest.json` `subtitle` fields explicitly name hidden living details (e.g. folded corner key/envelope, pillar cutout, sleeping cat) and `memory` `title` fields name the figure being drawn, player-visible metadata follows strict 3-stage spoiler gating:
    1. **Locked (`orderIndex > highestUnlocked`)**: Title = `"Bekleyen Bohça #<orderIndex>"` / `"Unclaimed Bundle #<orderIndex>"`; subtitle = `"Önceki parça tamamlanınca açılır"` / `"Unlocks after the previous piece"`.
    2. **Unlocked & In-Progress (`!completed`)**:
       - *Giant textile*: Displays real `piece.title` (cozy identity), **masks `piece.subtitle`** behind a neutral progress subtitle (`"40×60 · 8/24 kare · 1/2 iz keşfedildi"` / `"40×60 · 8/24 tiles · 1/2 details found"`).
       - *Standalone `10×10` memory*: Masks both `piece.title` and `piece.subtitle` (`"Ara Hatıra #<memoryOrdinal>"` / `"Memory #<memoryOrdinal>"`, subtitle `"10×10 · Durulanmayı bekliyor"` / `"10×10 · Waiting to be rinsed"`) so the silhouette remains a genuine discovery until rinsed.
    3. **Completed (`completed === true`)**: Displays real `piece.title`, real `piece.subtitle`, all `storyDetails`, and full `hemTicket` everywhere.
- **Bottom Action Card (Thumb Zone)**:
  - Shows focused piece's spoiler-safe display title & subtitle (per the rule above), kind badge (`Dev Tekstil` / `Ara Hatıra`), tile progress bar (e.g. `8 / 24`), and a single `48px`-tall primary button (`Başla` / `Devam Et` / `İncele` — `Start` / `Continue` / `Inspect`).
  - **Season 1 Finale Banner**: Once all 18 pieces (`266/266` tiles) are complete, a peaceful ribbon appears noting that every unclaimed bundle is clean and the shutter is ready to close, while keeping every piece freely inspectable and replayable.

### 6.3 Screen 2 — Textile Overview (`PieceScreen` / `Tekstil Haritası`)
- **Standalone `10×10` Memory Shortcut**:
  - If a `memory` piece (`tileCount === 1`) is **unsolved**, tapping `Start` on the clothesline opens directly into `SolveScreen` (no redundant 1-tile map).
  - Once **solved**, tapping `Inspect` opens `PieceScreen` as a clean framed keepsake view showing the enlarged rinsed memory, its `storyDetails` note, its full `hemTicket`, and a `Tekrar Çöz / Replay` button.
- **Giant Textiles (`20–36` tiles)**:
  - **Top Bar**: Back (`← Çatı İpi`), piece `title`, tile count (`14 / 35`), and Zoom toggle (`1×` / `1.6×` for comfortable tapping on `50×70` / `60×60` pieces).
  - **Seamless Textile Stage**:
    - Solved tiles draw full Classic Wool pixels (`colorGrid`, including `'X'` bare ground/cutout tones) with **zero internal border lines** between adjacent solved tiles.
    - Unsolved tiles draw warm raw-cloth squares (`#e8e1d3`) with faint stitched grid seams; tiles with an active saved draft show a small warm-slate corner thread mark so players can resume immediately.
    - **Free Order**: Players may tap **any** unsolved tile on the textile in any order, or tap the bottom `Sıradaki Kare / Next Tile` button (which picks the active draft tile first, then the next unsolved tile in reading order).
    - Tapping an already-solved tile opens a calm mini-popover: its coordinates, any linked discovered story note, and an optional `Tekrar Çöz / Replay` button (replaying never removes completion progress).
  - **Living-Detail Discovery Strip**:
    - Tracks `piece.storyDetails[]`. A story detail unlocks automatically the moment **all** tile indices in `detail.tiles` are solved.
    - Displays `Keşfedilen İzler: k / n` (`Discovered Details: k / n`). Tapping a discovered detail pill gently pulses its tiles on the textile with an ochre border and reveals its localized `label` and `description`. Undiscovered details remain hidden so surprises stay intact.
  - **Hem-Ticket (`Kenar Künyesi`) Dock**:
    - While in progress: shows a subtle pinned cotton laundry tag indicating the hem-ticket will be readable once the textile is washed and hung (`"Yıkama tamamlanınca kenar künyesi açılır"` / `"Hem ticket reveals once washed"`).
    - Once completed: displays the full bilingual `hemTicket` quote in warm serif type, plus a `Durulama Akışını İzle / Watch Rinse Replay` button that replays the tile-by-tile rinse wave across the finished textile.

### 6.4 Screen 3 — One-Handed `10×10` Solver (`SolveScreen`)
- **Header (52px)**: Back (`←`), spoiler-safe piece display title (real title for giant textiles; `"Ara Hatıra #<k>"` / `"Memory #<k>"` for unsolved memories, real title when replaying a completed memory) + tile position (`Kare 2, 4` or `10×10`), calm unlimited **Hint (`İpucu`)** button, and Settings icon. **No timer, no hearts, no error counter.**
- **Responsive `10×10` Nonogram Board**:
  - Dynamically sized to maximize thumb comfort on `393×851`: ~`72px` row-clue column, ~`76px` col-clue header, and **`~30px × 30px`** cells separated by thin linen lines and crisp `2px` 5×5 center dividers.
  - **Axis-Locked Drag Painting**:
    - `pointerdown` sets the stroke tool (`fill`, `cross`, or `erase` if tapping a cell that already holds the active tool) and locks anchor `(r0, c0)`.
    - Once the pointer crosses into a neighbor cell, the stroke locks strictly to **row `r0`** or **column `c0`** until `pointerup`/`pointercancel`.
    - Dragging across 2+ cells displays a floating translucent **stroke-length counter badge** (`2`, `3`, `4`…) above the active row/column for effortless counting.
    - Dragging **never overwrites** opposite-state cells unintentionally: painting `■` only fills empty `0` cells (never overwrites `×`), painting `×` only marks empty `0` cells (never erases `■`), and erasing only clears cells matching the initial erased state.
  - **Active Crosshair**: Touching or dragging highlights the active row, column, and matching clue headers with soft translucent ochre (`rgba(212, 158, 70, 0.16)`).
- **Solving Modes (Zero-Pressure)**:
  - **Soft-Touch Mode (`Yumuşak Dokunuş` — Default)**:
    - **Fill (`■`) on a target `0` cell**: Zero penalty. Triggers a subtle 220ms cell nudge + muted wool thud + light haptic, automatically places a helpful `×` on that cell, and immediately halts the current drag stroke so adjacent cells aren't triggered.
    - **Cross (`×`) on a target `1` cell**: Zero penalty. Triggers the same gentle nudge + muted thud + light haptic, leaves the cell untouched (`0`, never auto-fills so the player still makes the solve), and halts the drag stroke.
    - **Auto-Cross (Default ON, independently toggleable)**:
      - Rows/columns with clue `[0]` are automatically pre-crossed with `×` when opening the tile.
      - The instant all target `1` cells of a row or column are filled, remaining `0` cells in that line softly animate into `×` and the line's clue numbers dim.
  - **Pure Paper-and-Pencil Mode (`Saf Kâğıt-Kalem` — Settings Toggle)**:
    - Free silent drawing of `■`, `×`, and erase with zero automatic validation or interruption.
    - Clue numbers dim when the player's current filled runs in that line equal `rowClues`/`colClues` (for `[0]` lines, dims once all 10 cells are marked `×`).
    - Tile solves as soon as all `1` cells match `solveMask` bit-for-bit (remaining `0` cells may be empty or `×`).
    - Adds a calm **`Kontrol Et / Soft Check`** button in the toolbar that briefly highlights any mismatched filled cells with a gentle warm pulse (`1.5s`) — still zero penalty.
- **Calm Unlimited Hint (`İpucu`)**:
  - Finds an unsolved cell (prioritizing a `1` cell in the line closest to completion, or if in Pure mode first clearing a mistaken `1` cell), highlights its row/column briefly, and reveals that single cell with a soft ripple. Unlimited, zero ads/cooldowns.
- **Bottom Thumb Toolbar (Fixed in Lower Ergonomic Zone + Safe Area)**:
  - Oversized segmented toggle (`min-height: 52px`): **`■ Doldur / Fill`** ↔ **`× Boş / Mark`**.
  - `48×48px` tactile actions: **Undo (`Geri Al`, 50-step stroke stack)**, **Clear (`Temizle`, undoable)**, plus **Soft Check** when in Pure mode.
  - Desktop/keyboard bonus: Right-click paints `×`, `Space` toggles Fill/Cross, `Ctrl+Z` undoes.

### 6.5 Screen 4 — Rinse Wave, Story Discovery & Piece Hang Ceremony
- **Tile Rinse Wave (`~950ms`, tap-to-continue after `350ms`)**:
  - As soon as the `10×10` grid matches `solveMask`, input locks and a diagonal translucent water-sheen wave (`top-left → bottom-right`) sweeps across the board.
  - Behind the crest, each cell smoothly interpolates from monochrome ink/cloth to its exact `Classic Wool` yarn color (`colorGrid`), and `'X'` cells transition cleanly into bare cutout ground (`#d2c7b3`).
  - Plays `playRinseWave()` + success haptic.
- **Story Detail Discovery Sheet**:
  - If completing this tile completes the last unsolved tile of one or more `storyDetails` groups (and not yet discovered), a calm bottom sheet slides in displaying a crisp zoomed Classic Wool crop of the detail tiles, its localized `label`, and its `description`.
- **Flow After Tile Completion**:
  - **More tiles remain in giant textile**: Shows a calm floating footer with two options — **`Tekstile Dön / Back to Textile`** (shows the new tile blooming onto the giant carpet) or **`Sıradaki Kare / Next Tile`** (direct chain into the next unsolved tile for deep uninterrupted flow).
  - **Final tile of piece (or standalone `10×10` memory)**: Transitions to the **Hang on the Line Ceremony** — displays the full seamlessly stitched textile swaying gently beneath wooden clothespins, fades in the bilingual **`hemTicket`** quote in literary serif typography, and provides **`Çatı İpine As / Hang on Line`** which returns to `HomeScreen` smoothly scrolling to the newly unlocked next piece (`orderIndex + 1`) — or the Season 1 closing reflection after `mem-06`.

---

## 7. Procedural Audio & Native Haptics

### Procedural Web Audio Engine (`src/audio/proceduralAudio.ts`)
- Implements `AudioEngine` interface (easily extendable with recorded `.ogg`/`.m4a` ambient layers in Phase 3).
- Lazily creates/resumes `AudioContext` on the first user pointer interaction; automatically suspends when the app backgrounds (`document.visibilitychange` + Capacitor `App.appStateChange`).
- Synthesized foley palette (soft, warm, low-volume mastered to avoid ear fatigue):
  - `fill`: low-pass noise dab + gentle 180→135Hz warm sine tap (±4% organic pitch jitter)
  - `cross`: dry band-pass woody tick (~900Hz, 22ms)
  - `erase`: soft brushed cloth whisper
  - `softReject`: quiet muted 110Hz damped thump (never a harsh buzzer)
  - `lineComplete`: soft felt harmonic fifth dyad
  - `rinseWave`: sweeping low-pass pink-noise water-rinse envelope (~750ms) + warm resolving triad shimmer
  - `storyDiscover`: warm gentle 2-note chime
  - `pieceHang`: crisp wooden clothespin snap + soft flutter + warm resolving cadence
  - `breeze` (independent toggle, default OFF or ultra-subtle ON — let's default **ON at very low level** when sound is on, independently toggleable in Settings): slow LFO-filtered pink noise simulating a gentle rooftop breeze.

### Haptics Adapter (`src/platform/haptics.ts`)
- Native (Capacitor): `@capacitor/haptics` (`ImpactStyle.Light` on fill/cross/mode toggle, subtle light double-tap on soft-reject, `ImpactStyle.Medium` on line complete, `NotificationType.Success` on rinse wave / story / piece hang).
- Web fallback: short `navigator.vibrate` where available; silent no-op otherwise. Fully gated by `settings.hapticsEnabled`.

---

## 8. Offline Persistence & Checksum Resilience

### Storage Adapter (`src/state/persistence.ts`)
- Single key: `line_dry_save_v1`.
- Native runtime uses `@capacitor/preferences`; browser runtime uses `window.localStorage` (both wrapped in async `StorageAdapter` with JSON validation and error resilience).
- Saves are written immediately on tile solve / settings change, and debounced (`250ms`) on in-progress cell edits + flushed immediately on `visibilitychange` / screen exit.

### Save Schema (`SaveStateV1`)
```ts
export interface SaveStateV1 {
  schemaVersion: 1;
  updatedAt: string;
  settings: {
    language: 'en' | 'tr';
    soundEnabled: boolean;
    breezeEnabled: boolean;
    hapticsEnabled: boolean;
    solveMode: 'soft' | 'pure';
    autoCross: boolean;
  };
  pieces: Record<string, PieceSaveRecord>;
}

export interface PieceSaveRecord {
  checksum: string;                // "sha256:..." from portfolio JSON
  solvedTiles: number[];           // Sorted unique solved tile indices
  discoveredStories: number[];     // Indices into piece.storyDetails already revealed
  completed: boolean;              // Monotonic completion flag
  completedAt?: string;
  drafts: Record<number, string>;  // tileIndex -> 100-char string of '0' | '1' | '2'
}
```

### Checksum Reconciliation Guarantee
When loading piece `P` with current `P.checksum` and `P.tiles.length`:
1. If `record.checksum === P.checksum`: retain all valid solved tiles, discovered stories, `completed`, and valid 100-char `drafts`.
2. If `record.checksum !== P.checksum` (e.g. a future pixel-art update changed `P`):
   - If `record.completed === true`: **keep `completed = true`**, normalize `solvedTiles` to `[0 .. P.tiles.length - 1]`, clamp `discoveredStories` to valid `P.storyDetails` indices, clear stale `drafts`, and update `record.checksum = P.checksum`.
   - If `record.completed === false`: **keep all `solvedTiles` in `[0 .. P.tiles.length - 1]`** and valid `discoveredStories`, **discard only `drafts`** (preventing misaligned partial `10×10` edits), and update `record.checksum = P.checksum`.
3. If stored JSON is malformed or missing: gracefully fall back to fresh default `SaveStateV1` without throwing.

### Progression Derivation (`src/engine/progression.ts`)
- Piece `orderIndex === 1` (`runner-01`) is always unlocked.
- Piece `orderIndex === N` (`N > 1`) is unlocked iff Piece `orderIndex === N - 1` has `completed === true` (or `record` already has progress).
- Replaying an already-solved tile uses an isolated ephemeral play session in memory and never mutates `solvedTiles` or `completed`.

---

## 9. Portfolio Pipeline Sync, Offline Service Worker & Capacitor Packaging

- **Zero-Duplication Vite Plugin (`app/vite.config.ts`)**:
  - Dev server middleware serves `/portfolio/*` directly from `../portfolio/*` (always live with Phase 1 outputs).
  - Production build (`npm run build`) copies `../portfolio/palette.json`, `../portfolio/manifest.json`, and all `../portfolio/season-01/*.json` into `app/dist/portfolio/` and asserts all 18 referenced files exist before succeeding.
- **Browser/PWA Offline Service Worker (`dist/sw.js`)**:
  - At `vite build` time, a lightweight Vite plugin emits `dist/sw.js` containing the exact precache manifest of all built assets (HTML, hashed JS/CSS, icons, `manifest.webmanifest`, and all 20 `portfolio/*.json` files) keyed to a deterministic cache version derived from the build output + `manifest.json` piece checksums.
  - On `activate`, old cache versions are purged automatically so future portfolio updates never serve stale JSONs.
  - **Native Guard**: `src/main.ts` registers `/sw.js` **only** when `!Capacitor.isNativePlatform()` and `'serviceWorker' in navigator` (and only in production builds), ensuring native Capacitor iOS/Android WebViews never register a Service Worker and always read bundled local `dist/` files cleanly.
- **Capacitor Configuration & Packaging Boundary (`app/capacitor.config.ts` & `docs/mobile_packaging.md`)**:
  - Installed in `app/package.json`: `@capacitor/core`, `@capacitor/cli`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/preferences`, `@capacitor/status-bar`, `@capacitor/splash-screen`.
  - `appId: 'com.linedry.nonogram'` (customizable before Play Console / App Store Connect submission), `appName: 'Line Dry'`, `webDir: 'dist'`.
  - Hardware Android Back button routes cleanly (`solve` → `piece` → `home` → app minimize) after flushing any active draft.
  - Warm linen splash screen (`#efe9dd`) and matching light status bar style configured so there is no harsh white flash on launch.
  - Generated native folders (`app/android/`, `app/ios/`) are intentionally **not** created or committed during Phase 2; `docs/mobile_packaging.md` documents the exact commands for when Android Studio / macOS Xcode (or CI) is ready (`npm run build`, `npx cap add android` / `npx cap add ios`, `npx cap sync`, `@capacitor/assets` icon/splash generation, and portrait lock entries in `AndroidManifest.xml` / `Info.plist`).

---

## 10. Verification Strategy

1. **Automated Unit & Contract Tests (`npm test` via Vitest)**:
   - `nonogram.test.ts`: Clue derivation, `[0]` empty-line handling, Soft-Touch wrong-`■` auto-cross & wrong-`×` gentle reject, auto-cross on line completion, Pure mode win detection & soft check, stroke-grouped undo, and hint selection.
   - `progression.test.ts`: Sequential `1..18` unlock chain, finale lock preservation, 3-stage spoiler-free display title/subtitle masking (locked vs unlocked giant vs unsolved memory vs completed), multi-tile `storyDetails` discovery trigger, replay non-regression.
   - `persistence.test.ts`: Save/load round-trip, checksum mismatch preservation for both completed and in-progress pieces, malformed storage recovery.
   - `portfolioContract.test.ts`: Loads the real `portfolio/palette.json`, `portfolio/manifest.json`, and all 18 `portfolio/season-01/*.json` files to verify TypeScript contract alignment and 266/266 tile compatibility.
2. **Production Build Verification**: `npm run build` compiles cleanly with strict TypeScript (`tsc --noEmit`) and produces a self-contained `app/dist/` containing `portfolio/` and `sw.js` with all 20 portfolio JSONs listed in the precache manifest.
3. **Live Mobile Browser Verification (`393×851`)**: Verify console cleanliness (zero JS/module/network errors), rooftop clothesline scroll & animation, textile overview stitching, `10×10` axis-locked touch drag, rinse wave animation, story discovery, EN↔TR switching, reload persistence, and PWA Service Worker offline-reload sanity on preview build.
4. **Phase 1 Regression Check**: Re-run `python tools/build_portfolio.py --verify` to confirm zero impact on Phase 1.

---

## 11. Decisions Summary & What's Left to the Builder

### Decided by User
- Tech stack: **Vite + TypeScript + HTML5 Canvas + Web Audio + Capacitor**.
- Progression: Sequential piece unlock (`orderIndex 1..18`) protecting the finale; completely free `10×10` tile selection order within any active giant textile.
- Zero-pressure feel: **Soft-Touch** default (zero hearts/penalties, gentle tactile nudge on wrong tap, auto-cross on completed lines) with a settings toggle for **Pure Paper-and-Pencil** mode.
- Audio & Haptics: Procedural Web Audio foley + native Capacitor Haptics behind an extensible interface.
- v1.0 MVP scope: Purely offline local save (`checksum`-safe), ad-free/clean Season 1 experience; cloud saves & monetization deferred to Phase 3.

### Builder's Calls (Flagged for Sign-Off Review)
- **Vanilla TypeScript + Canvas (no React/Vue)**: Keeps bundle ultra-light, pointer/drag latency instant on mobile WebViews, and code straightforward across 4 focused screens.
- **Capacitor native directories deferred to packaging step**: Phase 2 installs all Capacitor JS plugins + `@capacitor/cli` + `capacitor.config.ts` and documents exact store-build steps in `docs/mobile_packaging.md`, without committing untested `app/android/` or `app/ios/` folders on a machine without Android SDK / Xcode.
- **Web-only precache Service Worker (`dist/sw.js`)**: Automatically precaches the app shell and all 20 `portfolio/*.json` files for genuine offline Web/PWA play, gated strictly behind `!Capacitor.isNativePlatform()` so native WebViews remain untouched.
- **3-stage spoiler-free copy gating**: Locked pieces show `"Bekleyen Bohça #N"` / `"Unclaimed Bundle #N"`; unlocked giant textiles show `title` but mask `subtitle` (which lists hidden living details!) behind tile/detail progress until completed; unsolved `10×10` memories show `"Ara Hatıra #N"` / `"Memory #N"` until rinsed so the hidden figure is a real surprise.
- **Exact Soft-Touch interaction**: Wrong `■` gently nudges + marks `×` and pauses drag; wrong `×` gently nudges and refuses without auto-filling; `[0]` lines auto-cross on open when auto-cross is ON.
- **Calm unlimited Hint (`İpucu`)**: Included with zero cooldowns/ads so nobody ever feels stuck.
- **Hem-Ticket timing**: Full `hemTicket` quote unlocks upon piece completion (staying permanently readable afterward) to preserve emotional pacing and avoid spoiling the finale carpet early.
- **Standalone `10×10` memories**: Unsolved memories launch straight into `SolveScreen` from the clothesline; solved memories open a framed keepsake `PieceScreen`.
- **Rooftop breeze default**: Gentle rooftop breeze audio enabled at very low volume alongside SFX and independently toggleable in Settings.
- **Placeholder Capacitor bundle ID**: `com.linedry.nonogram` (single-line update before store registration).

### Left to the Builder
- Exact CSS spacing, typography sizing ratios, animation easing curves, and subtle cloth/shadow textures.
- Procedural geometry details of the apartment rooftop silhouettes, TV antennas, and wooden clothespins.
- Offscreen canvas tile/textile caching strategy and internal helper decomposition inside `app/src/`.
