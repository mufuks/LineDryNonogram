# Line Dry: Nonogram — Season 1 Pixel-Art Overhaul & Expansion Design

Date: 2026-12-28
Workspace: `C:\MUFUKS\Code\LineDryNonogram`
Supersedes / Extends: `docs/superpowers/specs/2026-12-28-line-dry-portfolio-design.md`

---

## 1. Intent & The Why

Season 1's initial 12-piece portfolio (`180` verified `10×10` tiles) proved out the mathematical `line_logic` authoring pipeline and narrative premise, but a strict pixel-artist visual audit revealed structural craft weaknesses:
- **Visual sameness across carpets**: `runner-01`, `cat-rug-02`, and `family-carpet-06` all share the same dark-slate (`B`) field + crimson/ochre Manhattan-diamond medallion + identical fringe template; even `lace-03` and `quilt-05` rely on `B` as their ground.
- **Flat 14-color shading limits**: Lacking dark crimson, light slate, deep pine, burnished ochre, warm sand, and warm walnut shadow tones forces harsh charcoal (`D`) internal lines and flat color blocks instead of true hue-shifted pixel art.
- **Procedural artifacts & weak monochrome silhouettes**: Polar-math jaggies and a hard rectangular yarn-shift boundary on `lace-03`, heavy 2px black sashing bars on `quilt-05`, hacked-out navy box under reading glasses on `cat-rug-02`, noisy 1px checkerboard fold underside on `folded-rug-04`, blocky green slipper blobs, and `10×10` memory pieces (`mem-01`, `mem-03`, `mem-05`, `mem-06`) that collapse into unreadable blobs in monochrome `solveMask`.

This project elevates every existing Season 1 piece to genuine handcrafted pixel-art quality **and** expands Season 1 with **6 brand-new pieces** (3 distinct giant textile genres + 3 paired `10×10` memories) inserted before the Season 1 emotional finale, bringing Season 1 to **18 pieces and 257 strictly verified `10×10` tiles**.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Expand the canonical **Classic Wool (`Klasik Yün`)** palette backward-compatibly from **14 → 20 yarn codes**, preserving all 14 existing codes and hexes verbatim while adding 6 hue-shifted shadow/midtone shades.
- Rework **all 12 existing Season 1 pieces** (`runner-01`, `cat-rug-02`, `lace-03`, `folded-rug-04`, `quilt-05`, `family-carpet-06`, and `mem-01..06`) to authentic handcrafted pixel-art craft with distinct ground moods, zero procedural jaggies, soft object drop shadows, and dual readability (crisp in **both** full Classic Wool color and monochrome `solveMask`).
- Add **6 new Season 1 pieces** inserted before the finale (`family-carpet-06` + `mem-06` move to `orderIndex` 17 & 18) while preserving strict alternating `giant_textile → memory` pacing:
  1. `usak-rug-07` (`50×60`, 30 tiles) + `mem-07` (`10×10`, 1 tile)
  2. `kanavice-08` (`40×50`, 20 tiles) + `mem-08` (`10×10`, 1 tile)
  3. `caput-kilim-09` (`40×60`, 24 tiles) + `mem-09` (`10×10`, 1 tile)
- Enforce **100% pass rate** on all five automated `tools/solver.py` gates across all **257 tiles** (`line_logic`, exact match, `22%–78%` fill density, zero exact duplicate `10×10` tiles per piece, cutout & story metadata integrity).
- Enforce a **Ruthless Visual Pixel-Art Critique Gate**: render full-piece color + monochrome PNG sheets and zoomed living-detail/memory crops during implementation, inspect every rendered image pixel-by-pixel, and rework any flawed cluster, muddy silhouette, or unreadable monochrome mask before sign-off.
- Keep `portfolio/*.json`, `viewer/portfolio-bundle.js`, `viewer/index.html`, unit tests, and `docs/walkthrough_master.md` completely synchronized.

### Non-Goals
- No mobile game runtime, audio engine, cloud persistence, or Season 2 catalog yet.
- No changes to the engine-agnostic JSON schema structure (`schemaVersion` stays `"1.0.0"`; existing 12 piece IDs and filenames stay unchanged).
- No weakening of the solver gate (no backtracking fallback, no density band loosening, no duplicate-tile exemptions).

### Anti-Goals (Failure Conditions)
- **Navy-field monotony**: Two neighboring giant carpets reading like reskins of the same dark-blue Manhattan diamond template.
- **Monochrome blobs**: Any living detail or `10×10` memory that looks acceptable in color but collapses into an unrecognizable solid circle, square, or silhouette in monochrome `solveMask`.
- **Border hacks & jaggies**: Erasing solid rectangles out of carpet borders to place props, naive polar-math orphan pixels, diagonal pixel doubles, or 2px black jail-bar grid seams.
- **Broken finale arc**: Placing new pieces *after* `family-carpet-06` + `mem-06` (which must remain the emotional closing pair of Season 1).

---

## 3. Constraints

- **Automated nonogram gate**: Every single one of the **257** `10×10` tiles MUST pass `tools/solver.py` (`line_logic` with zero guessing, `22% <= fill <= 78%`, zero exact duplicates within any piece, zero `'X'` cells marked `'1'` in `solveMask`).
- **Backward-compatible data contract**:
  - All 14 existing palette codes (`B, D, R, P, W, w, G, g, S, C, c, F, f, X`) keep their exact hex values.
  - All 12 existing piece IDs (`runner-01`, `cat-rug-02`, `lace-03`, `folded-rug-04`, `quilt-05`, `family-carpet-06`, `mem-01..06`) keep their exact IDs and `portfolio/season-01/<id>.json` filenames; only `orderIndex`, pixel artwork, and checksums update.
- **Zero external dependencies**: Python 3.12 standard library only (including PNG preview rendering via `zlib` + `struct` for visual critique); vanilla HTML/CSS/Canvas for `viewer/index.html` over `file://`.
- **Language convention**: English in all code, identifiers, filenames, schema keys, and documentation; bilingual `en` + `tr` for all player-facing piece metadata (`title`, `subtitle`, `hemTicket`, `storyDetails`); Turkish UI labels in `viewer/index.html`.

---

## 4. Approaches Considered

1. **Expanded Classic Wool (20 Colors) + Overhaul All 12 + Add 6 New Season 1 Pieces → 18 Pieces / 257 Tiles (Chosen)**
   - Adds 6 hue-shifted shadow/midtone yarn shades (`r, b, s, o, t, d`) backward-compatibly, elevates all 12 existing pieces with distinct ground moods and clean pixel craft, and adds 3 contrasting textile genres (sunlit crimson Uşak rug, ivory linen cross-stitch *kanaviçe* runner, sage/ochre balcony *çaput* kilim) + 3 paired memories before the finale.
   - *Trade-off*: Expands `palette.json` from 14 to 20 codes and updates portfolio tests/docs for 18 pieces & 257 tiles.
   - *Why chosen*: Unlocks real hue-shifted shading, soft sel-out contours, and cast shadows while giving Season 1 a rich, non-repetitive rhythm across indigo, wine, sunlit crimson, ivory linen, lace, kilim, sage rag weave, and patchwork.

2. **Strict 14-Color Retro Palette + Overhaul All 12 + Add 4 New Pieces → 16 Pieces / ~230 Tiles**
   - Keeps `palette.json` frozen at 14 codes and relies strictly on dithering for shading; adds 2 new textile+memory pairs.
   - *Trade-off*: Zero palette churn, but lacks mid/shadow tones for warm crimson rugs, ginger fur, terracotta pots, and soft drop shadows, keeping craft ceiling lower.

3. **Expanded 20-Color Palette + Full 20-Piece Season 1 (~300 Tiles)**
   - Same as Approach 1 plus a 10th giant textile (braided oval hall rug) + 10th memory (clothespins on wire).
   - *Trade-off*: Larger catalog, but significantly increases hand-tuning and visual-review turnaround before validating the elevated art style across 18 pieces.

---

## 5. Expanded Classic Wool Palette (20 Codes)

All 14 original codes remain untouched; 6 hue-shifted yarn/craft tones complete the shading ramps:

| Code | Status | Name | Hex | Role / Shading Ramp |
|------|--------|------|-----|---------------------|
| `D` | Existing | Charcoal Wool | `#1e242b` | Deepest cool outline, selvedge, iron scorch core, metal shutter |
| `B` | Existing | Deep Slate Indigo | `#283d4f` | Deep indigo carpet field, parlor tabletop, night sky |
| `b` | **New** | Dusty Slate Mist | `#4a647a` | Indigo weave highlight, metal scissors/key glint, glass highlight |
| `s` | **New** | Deep Pine Wool | `#354942` | Shadowed sage wool, olive foliage darks, slipper shadow |
| `S` | Existing | Muted Sage Wool | `#566d64` | Balcony rag kilim field, botanical leaves, knitted slippers |
| `r` | **New** | Deep Madder Shadow | `#6e221b` | Shadowed crimson rug field, wine weave depth, dark tea stain, shaded rose |
| `R` | Existing | Madder Brick Red | `#a83c2c` | Primary crimson wool, Uşak field, rose embroidery, geraniums |
| `P` | Existing | Faded Terracotta Rose | `#d98a73` | Sunlit crimson highlights, faded rose crochet yarn, soft florals |
| `t` | **New** | Warm Clay Sand | `#c49576` | Terracotta clay pot, warm linen shading, ginger belly/cheek, sun-warmed wool |
| `o` | **New** | Burnished Ochre | `#a67028` | Shaded gold/ochre, brass pin/screw, wood highlight, sunlit floorboards |
| `G` | Existing | Aged Wool Ochre | `#d49e46` | Medallion centers, sunlit gold, overlock yarn, tea saucer |
| `g` | Existing | Pale Cotton Scrap | `#ebcfa0` | Sunbeam ivory, yellowed envelope, patched curtain, warm cream highlight |
| `w` | Existing | Soft Cream Shade | `#dcd3c1` | Shaded ivory linen, secondary lace depth, underside weave |
| `W` | Existing | Natural Ivory Wool | `#f4ede0` | Crisp lace threads, linen ground, tacking stitches, brightest highlight |
| `C` | Existing | Ginger Cat Ochre | `#c9783e` | Sleeping tabby coat midtone |
| `c` | Existing | Tabby Stripe Umber | `#7a4424` | Tabby stripes, dark wood trim, shadow paw accents |
| `d` | **New** | Warm Walnut Umber | `#3a2d28` | Warm dark sel-out contour (cat, wood, clothespins, organic scorch rim, soft rug shadow) |
| `F` | Existing | Warm Wood Floorboard | `#9e7b56` | Floor planks under folded corner, wooden clothespins/hoop/spool |
| `f` | Existing | Floorboard Seam | `#6e5238` | Plank joints, shaded wood grain, clothespin spring shadow |
| `X` | Existing | Bare Ground / Cutout | `#d2c7b3` | Outer fringe margin and concrete-pillar corner cutout (always `0` in `solveMask`) |

`monochromeSurface` stays identical (`filled: #232629`, `empty: #e3dccd`, `ground: #f5f0e6`, `cutout: #d2c7b3`).

---

## 6. Season 1 Full Catalog & Piece-by-Piece Art Direction (18 Pieces, 257 Tiles)

Strict alternating order (`giant_textile` on odd `orderIndex`, `memory` on even `orderIndex`), preserving the emotional finale at `17` & `18`:

| Order | ID | Kind | Category | Size (Tiles) | Ground Identity | Pixel-Art Direction & Living Details |
|------:|----|------|----------|--------------|-----------------|--------------------------------------|
| 1 | `runner-01` | Giant | `runner` | `40×60` (24) | **Deep Madder & Wine (`r`/`R`)** | **Overhaul**: Distinct warm crimson-wine hallway runner (breaks indigo sameness!) with braided ivory fringes, *eli belinde* side border (`B`/`G`/`W`), twin hooked Anatolian medallions (`B`/`G`/`W`/`o`) linked by a crisp diamond clasp, subtle `R`/`r` weave variation (no random lint dots!). Living details: (a) top-down curved sage knitted house slipper with cozy ivory cuff, sole edge & `d` drop shadow at tile `0` `(0,0)`; (b) organic irregular coal-iron scorch (`D`/`d`) patched with a striped pale-cotton curtain scrap (`g`/`P`/`t`) and visible diagonal ivory tacking stitches (`W`) at tiles `19, 23` `(3,4)–(3,5)` (never spilling into col `29`). |
| 2 | `mem-01` | Memory | `memory` | `10×10` (1) | Deep slate (`B`) | **Overhaul**: Notched horizontal vintage summer cinema ticket stub (`g`/`W` body, `R`/`r` end bands, vertical perforation gap, twin seat marks) — unmistakable notched ticket silhouette in monochrome. |
| 3 | `cat-rug-02` | Giant | `carpet` | `50×60` (30) | **Deep Slate Indigo (`B`/`b`)** | **Overhaul**: Rich parlor carpet with subtle `B`/`b` woven diamond field, delicate tulip-sprig border, stepped rose/ochre spandrels, and layered sunburst medallion. Living details: (a) handcrafted `20×14` curled sleeping ginger tabby cat spanning tiles `17, 18, 22, 23` `(2,3)–(3,4)` using warm `d` outline (no jagged internal black bands!), `C`/`c`/`t`/`g` shaded fur, cute perked ears, closed sleeping eye slits, pale pink nose, tucked ivory paws, and soft shadow on the rug, with clean monochrome cat silhouette; (b) angled wire-rimmed reading glasses (`d`/`b`/`W`) resting naturally *over* the intact lower-left border (`25, 26`) with subtle 1px drop shadow (no hacked-out navy box!). |
| 4 | `mem-02` | Memory | `memory` | `10×10` (1) | Slate twilight (`B`/`b`) | **Overhaul**: Tilted aluminum rooftop TV antenna (`W`/`w`) rising above a dark parapet (`D`) with a clearly shaped perched brick-red songbird (`R`/`r`/`P`/`G` beak & tail) on the top crossbar. |
| 5 | `lace-03` | Giant | `lace` | `50×50` (25) | **Dark Parlor Table (`D`/`B`/`b`)** + Ivory Lace (`W`/`w`) | **Overhaul**: True 8-fold symmetric hand-cleaned filet-crochet lace doily (zero polar-math jaggies or orphan pixels!): 16 crisp scalloped picot arches, woven wheel spokes, diamond eyelet windows, and central 8-petal rosette with soft `W`/`w` depth. Living details: (a) **concentric-round yarn shift**: cream yarn runs out partway along the outer crochet rim arc inside tiles `18, 19, 23, 24` (`(3,3)–(4,4)` — never spilling left of col `30`), tied with a burnished ochre knot (`G`/`o`) and finished in faded rose (`P`/`R`/`r`); (b) all four tabletop corners redesigned to read clearly in **both** color and monochrome: porcelain teacup **with curved handle** on ringed saucer (`0`), curved ivory crochet hook + ridged brass thimble (`4`), diagonally folded hemmed linen napkin with shadow crease (`20`), and shaded wound faded-rose yarn ball feeding a loose thread into the rose rim (`24`). |
| 6 | `mem-03` | Memory | `memory` | `10×10` (1) | Dark shopfront (`B`) | **Overhaul**: Graceful pinched-waist Turkish tulip tea glass (`W`/`b` rim & meniscus, glowing `R`/`o` tea, `G`/`o` saucer, curling `W` steam wisps) with an unmistakable tulip-glass silhouette in monochrome. |
| 7 | `folded-rug-04` | Giant | `kilim` | `40×60` (24) | **Anatolian Flat-Weave (`B`/`S`/`R`/`G`/`t`)** | **Overhaul**: Authentic slit-tapestry Anatolian kilim bands — stepped *parmaklı* chevrons, *su yolu* zigzags, and nested *pıtrak* diamond lozenges (eliminating brick-like white dashes!). Living detail spanning tiles `16, 17, 20, 21` `(0,4)–(1,5)`: dog-eared folded bottom-left corner showing a **believable desaturated reverse-side kilim weave** (`w`/`g`/`t`/`P` shaded toward a crisp `d` fold shadow — no noisy 1px zebra checkerboard!), exposing warm wood floorboards (`F`/`f`/`o`) where a cleanly separated antique iron cellar key (`D`/`b`, never merging with plank seams!) and a tilted wax-sealed yellowed envelope (`g`/`w`/`R`/`d`) rest naturally. |
| 8 | `mem-04` | Memory | `memory` | `10×10` (1) | Indigo backdrop (`B`) | **Overhaul**: Crisp `8×6` sealed yellowed envelope (`g`/`w`/`t`) with clean 1px 45° V-flap (zero diagonal doubles!), red corner stamp (`R`/`r`), and grounded shadow (`d`). |
| 9 | **`usak-rug-07`** *(NEW)* | Giant | `carpet` | `50×60` (30) | **Sunlit Madder Crimson (`R`/`r`)** | **New Piece**: Classic Anatolian Uşak carpet on a lush madder-red field with golden-ivory palmette medallion (`G`/`o`/`W`/`B`) and sage vine-scroll border (`S`/`s`/`W`). Living details: (a) **diagonal afternoon window sunbeam** warming the wool (`R→P`, `r→R`, `B→b`, `G→g`, `W→W`) across two sunlit panes split by a dark mullion band (tiles across central/upper-right region); (b) **dried dark tea-ring spill stain** (`r`/`d`) on the lower-right field; (c) **unraveled/tugged bottom-left fringe corner** (`X`/`W`/`w`) with loose hanging yarn tails. Hem ticket TR: *"Pencere önünde yıllarca ikindi güneşi yemiş; bir şeridi açılmış, ucundaki çay lekesi bile solmuş."* / EN: *"Years of afternoon sun faded a diagonal pane across the wool; even the old tea ring softened with it."* |
| 10 | **`mem-07`** *(NEW)* | Memory | `memory` | `10×10` (1) | Deep slate (`B`) | **New Piece**: **Brass Laundry Pin & Paper Tag (`Çamaşır Künyesi`)** — small notched cream cotton tag (`W`/`g`) pinned with a curved ochre brass safety pin (`G`/`o`) and tiny red ink mark (`R`). Hem ticket TR: *"Her bohçanın ucuna çengelli iğneyle tutturulmuş soluk numara kâğıdı."* / EN: *"A faded paper number pinned to every bundle's hem with a brass safety pin."* |
| 11 | **`kanavice-08`** *(NEW)* | Giant | `embroidery` | `40×50` (20) | **Natural Ivory Linen (`W`/`w`/`g`)** | **New Piece**: Bright, airy unbleached linen runner with subtle drawn-thread hemstitching (`w`/`t`), traditional Anatolian cross-stitch (*kanaviçe*) crimson rosebuds (`R`/`r`/`P`) and sage olive-leaf garlands (`S`/`s`), and subtle warm linen-weave texture. Living details: (a) **vintage steel embroidery scissors (`makas`)** (`D`/`b`/`W` finger loops & crossed blades with `w`/`t` shadow) resting diagonally on the lower-left linen; (b) **unfinished half-stitched rose corner with trailing crimson thread & silver needle** at the upper-right border. Hem ticket TR: *"Çeyiz sandığından yarım kalmış çıkmış; gülün son yaprağı dikilmeden makas üstünde kalmış."* / EN: *"Pulled half-finished from a hope chest; the tailor scissors still rest beside the last unstitched rose leaf."* |
| 12 | **`mem-08`** *(NEW)* | Memory | `memory` | `10×10` (1) | Deep pine-slate (`s`/`B`) | **New Piece**: **Wooden Embroidery Hoop (`Nakış Kasnağı`)** — round warm wooden hoop (`F`/`o`/`f`) with top brass tension screw (`G`) framing cream linen (`W`) and a tiny stitched crimson rosebud (`R`/`S`). Hem ticket TR: *"İğne hâlâ kasnağın kenarına batılı duruyordu."* / EN: *"The needle was still tucked right into the rim of the wooden hoop."* |
| 13 | `quilt-05` | Giant | `quilt` | `60×60` (36) | **Warm Multi-Tone Heirloom Patchwork** | **Overhaul**: Replaced heavy 2px black jail bars with delicate **1px alternating running-stitch seams** (`d`/`w` or `D`/`b` on shared edges so squares flow like a real sewn quilt!). 34 distinct, charming traditional patchwork blocks (tulip, pine tree, Dresden star, bow tie, flying geese, woven heart, tumbling blocks, log cabin, churn dash, maple leaf, star-in-star, windmill, hourglass, cat-in-window, etc.) harmoniously distributed across `R`/`r`/`S`/`s`/`B`/`b`/`G`/`o`/`W`/`w`/`P`/`t` grounds. Living details: (a) upgraded **Child's Hand-Embroidered Apartment** at tile `21` `(3,3)` with stitched ochre border, angled roof, chimney, rooftop antenna, one lit warm window (`G`), and crisp monochrome readability; (b) unmistakably readable **Wooden Thread Spool (wound red yarn + top/bottom wooden flanges) & Two Mismatched Buttons** at tile `30` `(0,5)`. |
| 14 | `mem-05` | Memory | `memory` | `10×10` (1) | Deep indigo (`B`) | **Overhaul**: Single striped wool child's mitten (`R`/`r` body, crisp `W` horizontal stripe, `G`/`o` ribbed cuff, clearly angled protruding thumb with clean gap) — reads immediately as a striped mitten in **both** color and monochrome (never a solid blob!). |
| 15 | **`caput-kilim-09`** *(NEW)* | Giant | `kilim` | `40×60` (24) | **Sage, Pine & Warm Ochre (`S`/`s`/`G`/`o`/`w`/`t`)** | **New Piece**: Rustic balcony rag rug (*çaput kilim*) woven from horizontal recycled fabric strips with organic nubby weft variation, subtle staggered stripe breaks, and knotted edge tassels (`X`/`w`/`t`). Living details: (a) **two wooden clothespins (`mandal`)** (`F`/`o`/`d` notched wood + `b` wire spring) clipped onto the top hem holding the rug on the line; (b) **terracotta flowerpot rim (`C`/`t`/`r`), sage leaves (`S`/`s`), and fallen crimson geranium petals (`R`/`P`)** peeking in the bottom-right corner. Hem ticket TR: *"Balkon kapısının önündeki çaput kilim; üstünde hâlâ saksıdan dökülen kırmızı sardunya yaprakları var."* / EN: *"The balcony rag rug by the terrace door; crimson geranium petals from the clay pot still cling to the corner."* |
| 16 | **`mem-09`** *(NEW)* | Memory | `memory` | `10×10` (1) | Warm twilight slate (`B`) | **New Piece**: **Clay Flowerpot with Geranium (`Sardunya Saksısı`)** — tapered terracotta clay pot with lip rim (`C`/`t`/`r`/`d`), lush sage leaf pair (`S`/`s`), and crimson geranium blossom (`R`/`P`). Hem ticket TR: *"Teras duvarında rüzgâra dayanabilen tek saksı."* / EN: *"The only flowerpot tough enough to survive the rooftop wind."* |
| 17 | `family-carpet-06` | Giant | `carpet` | `50×70` (35) | **Royal Heirloom Indigo, Wine & Gold (`B`/`b`/`r`/`R`/`G`/`W`)** | **Overhaul (Season 1 Climax)**: Visibly more intricate and regal than `cat-rug-02` — layered double-guard floral meander border (`R`/`r`/`W`/`G`), stepped corner palmettes, deep `B`/`b` trellis field, triple-nested heirloom *göbek* medallion with ornate *salbek* top/bottom pendants and shoulder hooks. Living details: (a) **6×6 concrete-pillar corner cutout** (`X`) at tile `4` `(4,0)` with tactile hand-whipped ochre/ivory overlock binding (`G`/`o`/`W`) and dark cast fold edge (`D`); (b) **neatly parked matching pair of curved top-down house slippers** (`S`/`s`/`W`/`w` with `d` drop shadow) resting side-by-side on the bottom-right fringe across tiles `33, 34` `(3,6)–(4,6)`. |
| 18 | `mem-06` | Memory | `memory` | `10×10` (1) | Dusk shopfront (`B`) | **Overhaul (Season 1 Finale)**: Half-pulled corrugated shop shutter (3 clean ribbed `D`/`b`/`w` slats + handle bar across top 4 rows) with a clearly centered antique iron key (`W`/`w`) & bright crimson cloth tie ribbon (`R`/`P`) hanging cleanly beneath — immediately recognizable in both color and monochrome. |

---

## 7. Ruthless Visual Verification & Build Pipeline

1. **Automated Mathematical Gate (`tools/build_portfolio.py --verify` + `unittest`)**:
   - All **18 pieces / 257 tiles** must pass `validate_and_compile_piece()` with zero errors.
   - Unit tests updated for 20 palette codes, 18 alternating Season 1 pieces, 257 verified tiles, and piece-specific structural assertions (including new tests for `usak-rug-07`, `kanavice-08`, `caput-kilim-09`, and `mem-07..09`).
2. **Visual Pixel-Art Inspection Loop (Mandatory Before Milestone Completion)**:
   - Render crisp PNG previews into the scratch folder showing every giant textile (full Classic Wool color + monochrome `solveMask` side by side), a zoomed contact sheet of all **9 memories** (color + monochrome), and 2× zoomed crops of **every single living detail** (cat, glasses, slippers, iron burn, lace corner props, folded corner + key/envelope, sunbeam + tea stain, embroidery scissors + half-stitched rose, apartment + spool/buttons, clothespins + geranium corner, pillar cutout + parked slippers).
   - Inspect every PNG visually and ruthlessly critique any flaw (jaggies, banding, unclear monochrome silhouettes, muddy contrast, repetitive tiling). Rework and re-render until every single piece meets genuine indie pixel-art standards.
3. **Viewer & Documentation Sync**:
   - `viewer/portfolio-bundle.js` regenerated automatically by `tools/build_portfolio.py`.
   - `viewer/index.html` checked visually in a browser or audited to verify crisp `18`-piece strip navigation, `20`-color palette rendering, and `257/257` verification badge (no broken layout or hardcoded `12`/`180` strings).
   - `docs/walkthrough_master.md` updated with the 20-color palette and 18-piece / 257-tile Season 1 catalog summary.

---

## 8. Decisions & What's Left to the Builder

### Decided by User
- Overhaul all 12 existing Season 1 pieces with real pixel-art craft **and** expand Season 1 with new pieces.
- Approved **Approach 1**: 20-color Classic Wool expansion + overhaul all 12 + add 6 new Season 1 pieces (`18` pieces, `257` tiles total), preserving `family-carpet-06` + `mem-06` as the Season 1 finale.
- Apply ruthless visual self-critique so every piece looks genuinely crafted, not procedurally rough.

### Builder's Calls
- **Stable existing piece IDs**: Keep `runner-01`..`family-carpet-06` and `mem-01`..`mem-06` IDs unchanged while assigning `usak-rug-07`, `mem-07`, `kanavice-08`, `mem-08`, `caput-kilim-09`, `mem-09` to the 6 new pieces and ordering all 18 via `orderIndex` `1..18`.
- **Category value `"embroidery"`** for `kanavice-08` (alongside existing `"runner"`, `"carpet"`, `"lace"`, `"kilim"`, `"quilt"`, `"memory"`).
- **Palette schema version**: Keep `schemaVersion: "1.0.0"` since adding 6 new single-letter color keys is strictly additive and preserves all 14 existing keys/hexes.
- **Exact tile indices for new story details** (`usak-rug-07`, `kanavice-08`, `caput-kilim-09`) and exact pixel art bitmaps/coordinates of motifs, sprites, and `solveMask` overrides — provided every piece fulfills its visual brief, passes ruthless visual inspection in color + monochrome, and clears 100% of `tools/solver.py` gates.
