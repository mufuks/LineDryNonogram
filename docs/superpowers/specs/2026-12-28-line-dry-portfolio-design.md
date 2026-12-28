# Line Dry: Nonogram — Season 1 Portfolio & Authoring Pipeline Design

Date: 2026-12-28
Workspace: `C:\MUFUKS\Code\LineDryNonogram`
App Title: **Line Dry: Nonogram** (short icon label: **Line Dry**)
Target Release: Global mobile casual puzzle (Google Play & App Store, bilingual `en` + `tr`)

---

## 1. Intent & The Why

**Line Dry: Nonogram** is a quiet, zero-pressure mobile nonogram game made for unwinding in short sessions without timers, hearts, leaderboards, or competitive stress. Players solve clean, thumb-friendly monochrome `10×10` grids; the instant a tile completes, a soft rinse wave dissolves the monochrome stain into warm woven wool colors and snaps the tile into a much larger textile.

Before building the mobile runtime, the highest priority is assembling a **rich, cohesive, mathematically verified Season 1 puzzle portfolio**. Nonogram mechanics are straightforward to implement in any mobile framework later, whereas high-resolution woven art that also plays smoothly as 100% no-guess `10×10` monochrome puzzles is the real core asset of the game.

### Narrative Frame
A ground-floor family laundry and carpet-washing shop in an Anatolian city is preparing to close its shutters for good. Before handing over the keys, the family keeps a quiet promise to wash every unclaimed bundle left behind on the back rack over the years. Each finished giant textile is hung on the apartment's concrete rooftop clothesline between bent aluminum TV antennas, accompanied by a single 1–2 line hem ticket note. No text interrupts puzzle solving; the final unclaimed bundle belongs to the family's own upstairs flat.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Build an **engine-agnostic, static JSON puzzle portfolio** for Season 1 containing **6 monumental living textiles** (`40×60` to `60×60`, totaling 174 `10×10` tiles) interleaved with **6 standalone figured memory pieces** (`10×10`, 6 tiles) — **180 verified playable puzzles** in total.
- Eliminate visual monotony across large multi-tile rugs by embedding **living floor/home details** directly onto, around, and underneath the textiles: a sleeping ginger cat curled on a medallion, a dog-eared folded corner exposing wooden floorboards and a hidden key/envelope, kicked/parked house slippers, dropped reading glasses, a teacup saucer beside lace, an iron burn patched with striped curtain cloth, yarn running out mid-row, a child's embroidered apartment square, and a concrete-pillar corner cutout.
- Guarantee **100% pure line-logic solvability (zero guessing, zero bifurcation)** and healthy monochrome fill density (`22%–78%`) on every single `10×10` tile via an automated Python solver gate.
- Deliver a zero-setup local **Portfolio Viewer & `10×10` Play-Tester** (`viewer/index.html`) that works directly on `file://` without a web server so every rug, lived detail, hem ticket, monochrome solve grid, and rinse transition can be inspected and play-tested immediately.

### Non-Goals (Phase 1)
- No full mobile application runtime (PWA/Capacitor, Flutter, Unity, or Godot) yet.
- No rooftop clothesline interactive meta-screen, audio synthesis, cloud saves, localization UI framework, or store monetization/packaging.
- No full interactive pixel-painting editor with symmetry brushes yet (reserved for a future phase if needed; the JSON schema supports it cleanly).

### Anti-Goals (What Would Make This a Failure)
- **Guessing deadlocks**: Any `10×10` tile that requires trial-and-error or has multiple valid solutions breaks the relaxing unwind promise.
- **Dead or noisy monochrome tiles**: Vast empty sky/water tiles (`<22%` fill) or near-solid ink bricks (`>78%` fill) that feel boring or unreadable while solving in black.
- **Sterile museum-catalog rugs**: Perfectly symmetrical patterns with zero human warmth, zero surprises, or textbook tourist rug clichés.
- **Tightly coupled engine formats**: Storing puzzles in engine-specific binary formats instead of plain documented JSON.

---

## 3. Constraints

- **Platform ergonomics**: Every playable puzzle tile is fixed at **`10×10`** so players never squint on a `393×851` mobile screen, even when assembling a `50×70` (3,500-knot) carpet.
- **Monochrome-to-color discipline**: Solving is strictly 1-color (dark charcoal on warm unbleached wool ground); full Classic Wool color appears only after a tile is solved.
- **Language convention**: All code, identifiers, filenames, schema keys, and documentation are in English. All player-facing titles, subtitles, and hem tickets are authored bilingually (`en` and `tr`). Viewer UI labels are in Turkish (matching the creator's working language).
- **Zero heavy runtime dependencies**: Python 3.12 standard library only for the recipe generator, logical solver, and unit tests; vanilla HTML/Canvas/JS (zero build step) for the local Portfolio Viewer.

---

## 4. Approaches Considered

Two weak paths were ruled out early: auto-thresholding raster PNGs into nonograms (produces unsolvable 50/50 guessing deadlocks and messy noise) and hand-authoring raw JSON for 35-tile carpets without a solver (human eyes cannot reliably catch ambiguous `10×10` sub-grids).

1. **Automated Textile Recipes + Logic Solver Gate + Static JSON Pack + Local Viewer (Chosen)**
   - Giant rugs, lace covers, kilims, and quilts are authored as deterministic Python recipes with explicit living-detail overlays; standalone memories are authored as readable `10×10` ASCII grids. A strict line-logic solver verifies every single tile before exporting clean engine-agnostic JSON and a `file://`-compatible interactive Portfolio Viewer/Play-Tester.
   - *Trade-off*: Freehand memory illustrations and living-detail sprites (cat, glasses, slippers, folded corner) still require careful manual pixel-grid crafting inside Python modules, though geometric rug fields scale rapidly and stay guaranteed solvable.
   - *Why chosen*: Prioritizes having a rich, guaranteed-solvable Season 1 portfolio in hand immediately while establishing a clean schema any future mobile engine or pixel editor can build on.

2. **Browser-Based Symmetry-Brush Pixel Editor First**
   - Build a local painting studio with 4-way mirror brushes and live per-tile solvability checking so rugs are painted manually from scratch.
   - *Trade-off*: Maximum brushstroke freedom, but starts with an empty portfolio and delays having playable Season 1 content.

3. **Seeded Recipe Portfolio + Built-In Cell Tweaker Inside Viewer**
   - Same as Approach 1 plus click-to-edit cell mutation and JSON export inside the local viewer.
   - *Trade-off*: Adds editing UI complexity before the base catalog and visual density are even validated.

---

## 5. Visual & Palette Specification (`Klasik Yün` — Classic Wool)

Locked by user decision. Warm, low-glare woven wool tones designed for relaxed evening play, extended modestly with muted wood floorboard and ginger-cat tones that sit naturally inside the same desaturated warmth.

| Code | Role | Hex | Notes |
|------|------|-----|-------|
| `B` | Deep Slate Indigo | `#283d4f` | Primary carpet field & dark table ground under lace |
| `D` | Charcoal Wool | `#1e242b` | Selvedge edges, seams, iron scorch rim, dark outlines |
| `R` | Madder Brick Red | `#a83c2c` | Primary border & medallion wool |
| `P` | Faded Terracotta Rose | `#d98a73` | Secondary floral accents, faded yarn shift |
| `W` | Natural Ivory Wool | `#f4ede0` | Unbleached wool highlights, lace threads, tacking stitches |
| `w` | Soft Cream Shade | `#dcd3c1` | Secondary lace shading, folded carpet underside |
| `G` | Aged Wool Ochre | `#d49e46` | Medallion centers, overlock binding, warm window light |
| `g` | Pale Cotton Scrap | `#ebcfa0` | Patched curtain cloth, yellowed envelope, folded underside |
| `S` | Muted Sage Wool | `#566d64` | Kilim chevron bands & quilt weave contrast |
| `C` | Ginger Cat Ochre | `#c9783e` | Sleeping tabby cat coat |
| `c` | Tabby Stripe Umber | `#7a4424` | Cat stripes, tucked paws, glasses rims |
| `F` | Warm Wood Floorboard | `#9e7b56` | Floor planks exposed beneath dog-eared folded corner |
| `f` | Floorboard Seam | `#6e5238` | Plank joints beneath folded corner |
| `X` | Bare Ground / Cutout | `#d2c7b3` | Outer fringe margin & concrete-pillar corner cutout |

### Monochrome Solve Surface
- Filled cell: `#232629`
- Empty wet-cloth cell: `#e3dccd`
- Grid well ground: `#f5f0e6`
- Cutout / margin cell (`X`): always `0` in `solveMask` (never filled), rendered softly as empty cloth margin.

---

## 6. Season 1 Portfolio Catalog (180 Playable `10×10` Tiles)

Giant textiles and in-between figured memories alternate cleanly in `manifest.json`. Giant pieces deliver deep multi-evening meditative flow punctuated by surprise living-detail tiles; in-between `10×10` memories deliver 2-minute emotional breathers.

| Order | ID | Kind | Size (Tiles) | Base Textile | Living Detail / Narrative Break | Hem Ticket (`tr` / `en`) |
|-------|----|------|--------------|--------------|----------------------------------|--------------------------|
| 1 | `runner-01` | Giant | `40×60` (`4×6` = 24) | Linked double-medallion hallway runner | Iron-burn + striped cotton patch with clumsy white tacking stitches at `(3,4)–(3,5)`; single kicked-off knitted house slipper on top-left fringe `(0,0)` | TR: *"Kömürlü ütüyü dalgınlıkla bırakmışlar; yanığı kapatmak için eski perdeden kare yama dikilmiş."* / EN: *"Someone set the coal iron down and forgot; a striped curtain scrap patches the burn."* |
| 2 | `mem-01` | Memory | `10×10` (1) | Standalone | Notched open-air summer cinema ticket stub | TR: *"Ceket cebinden çıktı; arka sırada yan yana iki koltuk hâlâ yırtılmamış."* / EN: *"Found in a coat pocket; two back-row seats, still unripped."* |
| 3 | `cat-rug-02` | Giant | `50×60` (`5×6` = 30) | Sawtooth-bordered parlor carpet with starburst field | Curled-up sleeping ginger tabby cat spanning `(2,3)–(3,4)` right across the medallion edge; folded reading glasses resting on lower-left border `(0,5)–(1,5)` | TR: *"Yıkamadan önce yarım saat sarman kedinin uyanmasını bekledik; gözlük de saçakların arasından çıktı."* / EN: *"We waited half an hour for the ginger cat to wake before washing; reading glasses turned up in the fringe."* |
| 4 | `mem-02` | Memory | `10×10` (1) | Standalone | Bent rooftop TV antenna with a songbird on top | TR: *"Pazar sabahları maçtan önce çatıya çıkıp anteni sola çevirirdi."* / EN: *"Every Sunday before the match, he climbed to the roof to nudge the antenna left."* |
| 5 | `lace-03` | Giant | `50×50` (`5×5` = 25) | Radial scalloped crocheted lace cover on slate table | Cream crochet yarn runs out on bottom-right arc `(3,3)–(4,4)` and finishes in faded rose with an ochre join knot; all four bare tabletop corners carry lived-in parlor objects so every `10×10` corner stays rich and balanced: porcelain teacup saucer at `(0,0)`, crochet hook & thimble at `(4,0)`, folded linen coaster/napkin edge at `(0,4)`, and the half-used faded-rose yarn spool feeding the last lace rows at `(4,4)` | TR: *"Son sıralarda krem yumak bitmiş; tuhafiye kapanmadan eldeki gülkurusu iple kenarı tamamlamış."* / EN: *"The cream spool ran out on the last rows; finished the rim in faded rose before the shop closed."* |
| 6 | `mem-03` | Memory | `10×10` (1) | Standalone | Pinched-waist Turkish tea glass on saucer with steam | TR: *"Dükkânın önündeki taburede unutulup soğuyan öğlen çayı."* / EN: *"Afternoon tea left to cool on the stool outside the shop."* |
| 7 | `folded-rug-04` | Giant | `40×60` (`4×6` = 24) | Horizontal zigzag & diamond flat-weave Anatolian kilim | Bottom-left corner `(0,4)–(1,5)` folded diagonally back onto itself showing pale woven underside, exposing warm wood floorboards underneath with a lost iron key and yellowed envelope | TR: *"Kilimin köşesi yıllardır kıvrık duruyormuş; kaldırınca altından eski kömürlük anahtarı ile sararmış bir zarf çıktı."* / EN: *"The corner stayed turned back for years; underneath lay an old cellar key and a yellowed envelope."* |
| 8 | `mem-04` | Memory | `10×10` (1) | Standalone | Sealed yellowed envelope with corner red stamp | TR: *"Üstünde adres yok, sadece 'Üst kata bırakılacak' yazıyor."* / EN: *"No street address on the front, just 'Leave upstairs.'"* |
| 9 | `quilt-05` | Giant | `60×60` (`6×6` = 36) | 36-block traditional patchwork quilt using 18+ distinct geometric block motifs (pinwheels, 8-point stars, log cabins, hourglasses, flying geese, chevrons, windmills, diamonds, woven braids, etc.) so no two tiles share an identical `solveMask` | Child's hand-embroidered apartment block with bent rooftop antenna and one lit window in tile `(3,3)`; wooden thread spool and two mismatched buttons resting on corner block `(0,5)` | TR: *"Otuz beş kare geleneksel kırkyama; ortadaki tek kareye küçük çocuk kendi apartmanımızı diktirmiş."* / EN: *"Thirty-five classic patchwork squares; in the middle, the youngest stitched our own apartment block."* |
| 10 | `mem-05` | Memory | `10×10` (1) | Standalone | Single striped wool child's mitten | TR: *"Tek teki yorganın kılıfından düştü; diğer eşi yıllardır kayıp."* / EN: *"One mitten fell out of the quilt cover; its match has been missing for years."* |
| 11 | `family-carpet-06` | Giant | `50×70` (`5×7` = 35) | Double-meander heirloom parlor carpet with triple-nested medallion & finials | Top-right `6×6` concrete-pillar corner cutout with thick alternating ochre/ivory overlock stitches in `(4,0)`; pair of house slippers parked neatly side by side on bottom-right fringe `(3,6)–(4,6)` | TR: *"Arka askıdaki en ağır bohçada isim yoktu; köşesindeki kolon kesiminden bizim üst katın halısı çıktı."* / EN: *"The heaviest bundle on the back rack had no name tag; the pillar notch in the corner gave away our own upstairs rug."* |
| 12 | `mem-06` | Memory | `10×10` (1) | Standalone | Half-pulled corrugated shop shutter and ribbon-tied key | TR: *"Son bohça da teras ipine asılınca kepengi indirmeye hazırız."* / EN: *"Once the last bundle hangs on the roof line, we are ready to pull the shutter down."* |

---

## 7. Architecture & Data Contracts

### Workspace Layout
```text
C:\MUFUKS\Code\LineDryNonogram\
├── docs/
│   ├── walkthrough_master.md
│   └── superpowers/specs/
│       └── 2026-12-28-line-dry-portfolio-design.md
├── tools/
│   ├── palette.py               # Canonical Classic Wool palette & validation
│   ├── solver.py                # Exact 10x10 line-logic solver + uniqueness verifier
│   ├── grid_utils.py            # Drawing primitives, tile slicing, clue generation
│   ├── recipes/
│   │   ├── __init__.py
│   │   ├── runner_01.py         # 40x60 runner + patch + kicked slipper
│   │   ├── cat_rug_02.py        # 50x60 carpet + sleeping cat + glasses
│   │   ├── lace_03.py           # 50x50 lace + yarn shift + teacup saucer
│   │   ├── folded_rug_04.py     # 40x60 kilim + folded corner + floorboards + key/envelope
│   │   ├── quilt_05.py          # 60x60 quilt + child's apartment + spool/buttons
│   │   ├── family_carpet_06.py  # 50x70 carpet + pillar cutout + parked slippers
│   │   └── memories.py          # Six 10x10 standalone figured memories
│   ├── build_portfolio.py       # Generates, strictly verifies, and exports JSON + viewer bundle
│   └── tests/
│       └── test_solver.py       # Unit tests for line solver, ambiguity detection & full portfolio gate
├── portfolio/
│   ├── palette.json             # Exported canonical palette
│   ├── manifest.json            # Ordered Season 1 index & summary metrics
│   └── season-01/
│       ├── runner-01.json
│       ├── mem-01.json
│       └── ... (12 piece JSON files total)
└── viewer/
    ├── index.html               # Zero-server local Portfolio Viewer & 10x10 Play-Tester
    └── portfolio-bundle.js      # Auto-generated JS mirror of portfolio/ for file:// loading
```

### Engine-Agnostic Piece JSON Schema (`portfolio/season-01/<id>.json`)
```json
{
  "schemaVersion": "1.0.0",
  "id": "cat-rug-02",
  "season": 1,
  "orderIndex": 3,
  "kind": "giant_textile",
  "category": "carpet",
  "title": { "en": "Afternoon Cat Carpet", "tr": "Kedi Uyuyan Salon Halısı" },
  "subtitle": { "en": "Sleeping ginger cat & glasses", "tr": "Uyuyan sarman ve gözlük" },
  "hemTicket": {
    "en": "We waited half an hour for the ginger cat to wake before washing; reading glasses turned up in the fringe.",
    "tr": "Yıkamadan önce yarım saat sarman kedinin uyanmasını bekledik; gözlük de saçakların arasından çıktı."
  },
  "storyDetails": [
    {
      "label": { "en": "Sleeping Cat", "tr": "Uyuyan Sarman" },
      "description": { "en": "Curled across the sun-warmed medallion edge.", "tr": "Göbek kenarına kıvrılmış uyuyan sarman kedi." },
      "tiles": [17, 18, 22, 23]
    },
    {
      "label": { "en": "Dropped Glasses", "tr": "Unutulan Gözlük" },
      "description": { "en": "Wire-rimmed reading glasses resting beside the fringe.", "tr": "Saçak kenarına bırakılmış okuma gözlüğü." },
      "tiles": [25, 26]
    }
  ],
  "dimensions": { "width": 50, "height": 60, "tileCols": 5, "tileRows": 6, "tileSize": 10 },
  "colorGrid": ["...60 strings of length 50 using palette codes..."],
  "solveMask": ["...60 strings of length 50 using '1' and '0'..."],
  "tiles": [
    {
      "index": 0,
      "tx": 0,
      "ty": 0,
      "rowClues": [[2, 1], [4], "...10 rows..."],
      "colClues": [[1, 3], [5], "...10 cols..."],
      "fillPercent": 48,
      "solverTier": "line_logic",
      "isStoryTile": false
    }
  ],
  "checksum": "sha256:..."
}
```

### Nonogram Logical-Solvability Gate (`tools/solver.py`)
Every `10×10` tile MUST pass all five automated checks before `build_portfolio.py` writes outputs (exit code non-zero on any failure):
1. **Exact Line-Logic Completeness (`line_logic`)**: Starting from an all-unknown `10×10` grid, iteratively computing the intersection of all valid placements per row and per column (exact DP/enumeration for length 10 — at most 1,024 bitmasks per line, instant in Python!) MUST deduce **100 out of 100 cells** with zero guessing or backtracking.
2. **Solution Match**: The deduced binary grid MUST match the tile's exact `solveMask` bit-for-bit.
3. **Healthy Fill Density**: Every `10×10` tile MUST have between **`22` and `78` filled cells** (`22%–78%`) so there are zero empty/boring tiles and zero near-solid bricks. Occasional `[0]` edge rows/columns (such as next to fringes or corner cutouts) are permitted as long as total tile density stays inside bounds.
4. **Zero Exact Duplicate Tiles Within a Piece**: Within any single giant textile, every `10×10` tile MUST have a distinct exact `solveMask` (no two tiles inside the same piece may be byte-identical `10×10` puzzles). Horizontal/vertical mirror images and 90°/180° rotations across opposite sides of a symmetric carpet are explicitly allowed; recipes use non-10-divisible pattern repeat periods (such as 6, 7, 12, or 14 pixels) and varied quilt blocks so adjacent tiles naturally present fresh clues.
5. **Intentional Authoring (No Blind Auto-Mutation)**: If a tile fails `line_logic` (e.g. a classic `1 0 / 0 1` ambiguity) or duplicates another tile, `build_portfolio.py` prints the exact tile coordinates and diagnostic report rather than silently mutating artwork. Each recipe supports an explicit, version-controlled `solveMask` override or micro-adjustment so every visual detail (especially the sleeping cat, folded corner, glasses, and memories) remains 100% hand-verified and recognizable.

Note on `solveMask` decoupling: For each piece, `solveMask` is derived from its base `darkKeys` mapping **plus** optional explicit per-region dark/light overrides (for example, letting the ginger cat's body or the bright cream underside of a folded carpet corner pop cleanly in monochrome even if a shared wool color plays background elsewhere on the same carpet). This preserves crystal-clear silhouettes in monochrome without sacrificing rich color harmonies.

---

## 8. Local Portfolio Viewer & Play-Tester (`viewer/index.html`)

A single self-contained HTML file opened directly from disk (`file:///C:/MUFUKS/Code/LineDryNonogram/viewer/index.html`) reading `viewer/portfolio-bundle.js`:
- **Season 1 Strip**: Displays all 12 interleaved pieces (`Halı → Hatıra → Halı → Hatıra...`) in order with Classic Wool thumbnails and total verified puzzle counter (`180/180 doğrulandı`).
- **Monumental Carpet Inspector**: Switch between `Kare Kare`, `Siyah Çözüm`, and `Tam Renkli`, toggle `Hikâye İzlerini Göster` (highlights all living-detail tiles on the carpet), and run `Akışı İzle` (animated tile-by-tile rinse timelapse).
- **Live `10×10` Tile Play-Tester**: Clicking any tile on any giant rug or any standalone memory opens it in the right pane with two modes:
  - *İncele*: Shows precomputed nonogram clues, fill %, monochrome vs rinsed color preview, and solver badge (`Tahminsiz Doğrulandı`).
  - *Oyna*: Actually lets you play-test that exact `10×10` tile with click/drag `■ Karala`, `× Boş`, `Geri Al`, and clue-completion dimming — watching the tile rinse into full Classic Wool color and lock back onto the giant carpet when completed!

---

## 9. Decisions & What's Left to the Builder

### Decided by User
- App title: **Line Dry: Nonogram** (global Google Play release, bilingual `en` + `tr`).
- Workspace: `C:\MUFUKS\Code\LineDryNonogram`.
- Priority: Verified high-resolution puzzle portfolio before mobile app runtime.
- Palette: **Classic Wool (`Klasik Yün`)**.
- Structure & scale: Predominantly large `40×60`–`60×60` woven rugs/lace/quilts made of `10×10` tiles, interleaved with compact figured memories, enriched with living details on/around/under the rugs (sleeping cat, edge objects, dog-eared folded corner reveal, repairs).
- Approach: Approach 1 (Python recipes + automated nonogram solver gate + static JSON pack + local HTML viewer).
- Tile uniqueness: Zero exact-duplicate `10×10` `solveMask` puzzles within a piece; mirror/rotated counterparts across opposite sides of symmetric textiles are allowed.

### Builder's Calls (Marked for Review During Sign-Off)
- **Season 1 size**: 6 giant textiles (174 tiles) + 6 in-between memories (6 tiles) = **180 verified `10×10` puzzles**, giving a substantial Season 1 launch pack without bloating initial review.
- **Strictness of solver gate**: Enforcing pure **line-logic (Tier 1, zero bifurcation)** rather than backtracking uniqueness so every tile feels effortless and genuinely unwind-friendly on mobile.
- **Density floor/ceiling**: `22%–78%` dark cells per `10×10` tile.
- **Shaped-piece corner props (`lace-03`)**: Because a circular scalloped doily inside `50×50` leaves its four outer `10×10` corners mostly bare tabletop, all four corners carry lived-in tabletop objects (teacup saucer in `(0,0)`, crochet hook & thimble in `(4,0)`, folded linen napkin corner in `(0,4)`, and the half-used faded-rose yarn spool feeding the pink lace rim in `(4,4)`), preserving both the circular silhouette and the `22%–78%` rectangular tile gate without exempting corner tiles.
- **Expanded wool-adjacent palette**: Added muted floorboard (`F`/`f`), ginger tabby cat (`C`/`c`), and sage wool (`S`) tones harmonized with Classic Wool so the sleeping cat, floorboards under the folded corner, and kilim chevrons read immediately.
- **Dual output (`portfolio/*.json` + `viewer/portfolio-bundle.js`)**: Clean JSON stays 100% engine-agnostic while the JS mirror lets `viewer/index.html` run zero-setup over `file://`.

### Left to the Builder
- Exact pixel coordinates of the decorative border patterns, medallions, cat sprite, glasses, slippers, folded-corner flap, key, envelope, and `10×10` memories — provided every piece matches its visual brief, keeps balanced aesthetics, and passes 100% of automated solver & density checks.
- Internal helper decomposition inside `tools/` and CSS/layout details of `viewer/index.html` (keeping `viewer/index.html` crisp, responsive, and free of external dependencies beyond optional inline Tailwind or pure clean CSS).
