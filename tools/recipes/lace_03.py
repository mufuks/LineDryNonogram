"""Piece 05: Parlor Lace Cover (50x50 = 25 tiles) — Hand-cleaned 8-fold filet crochet doily with airy B&W lace eyelets, organic outer-rim rose yarn shift, and crisp corner props."""

from __future__ import annotations

import math

from tools.grid_utils import (
    derive_solve_mask,
    make_blank,
    set_8fold,
    set_px,
    stamp_with_shadow,
    to_strings,
)
from tools.solver import PieceSpec
from tools.tile_tightener import tighten_giant_empty_lines


def _set_8fold_override(
    overrides: dict[tuple[int, int], str],
    cx: float,
    cy: float,
    dx: int,
    dy: int,
    val: str,
) -> None:
    x_lo = int(cx)
    x_hi = x_lo + 1 if (cx - x_lo) >= 0.25 else x_lo
    y_lo = int(cy)
    y_hi = y_lo + 1 if (cy - y_lo) >= 0.25 else y_lo
    for px, py in (
        (x_hi + dx, y_hi + dy),
        (x_lo - dx, y_hi + dy),
        (x_hi + dx, y_lo - dy),
        (x_lo - dx, y_lo - dy),
        (x_hi + dy, y_hi + dx),
        (x_lo - dy, y_hi + dx),
        (x_hi + dy, y_lo - dx),
        (x_lo - dy, y_lo - dx),
    ):
        if 0 <= px < 50 and 0 <= py < 50:
            overrides[(px, py)] = val


def build_lace_03() -> PieceSpec:
    size = 50
    g = make_blank(size, size, "B")

    # Subtle dark walnut-slate polished parlor tabletop grain
    for y in range(size):
        if y % 9 == 0:
            for x in range(size):
                g[y][x] = "D"
        elif y % 9 == 4:
            for x in range(size):
                if (x + y) % 5 == 0:
                    g[y][x] = "b"

    # === TRUE 8-FOLD SYMMETRIC HAND-CLEANED FILET CROCHET LACE (Preserving the gorgeous Color design!) ===
    outer_ring_w = [
        (0, 23), (1, 23), (2, 22), (3, 22),
        (0, 22), (1, 22), (2, 21), (3, 21), (4, 21),
        (0, 20), (1, 20), (2, 20), (3, 20), (4, 20), (5, 20),
        (6, 22), (7, 22), (8, 21), (9, 21),
        (5, 21), (6, 21), (7, 21), (8, 20), (9, 20), (10, 20),
        (6, 19), (7, 19), (8, 19), (9, 19), (10, 19), (11, 19),
        (12, 19), (13, 19), (14, 18), (15, 17), (16, 16),
        (11, 18), (12, 18), (13, 18), (14, 17), (15, 16),
        (11, 17), (12, 17), (13, 17), (14, 16), (15, 15),
    ]
    outer_ring_shade = [
        (0, 21), (1, 21), (4, 22), (5, 22),
        (7, 20), (8, 22), (10, 21), (11, 20),
        (13, 16), (14, 15), (15, 14),
    ]
    for dx, dy in outer_ring_w:
        set_8fold(g, 24.5, 24.5, dx, dy, "W")
    for dx, dy in outer_ring_shade:
        if dx <= dy:
            set_8fold(g, 24.5, 24.5, dx, dy, "w")

    # Structured outer lace wheel mesh
    for dy in range(14, 20):
        set_8fold(g, 24.5, 24.5, 0, dy, "W")
        set_8fold(g, 24.5, 24.5, 1, dy, "w")
    for d in range(10, 16):
        set_8fold(g, 24.5, 24.5, d, d, "W")
        set_8fold(g, 24.5, 24.5, d - 1, d, "W" if d <= 13 else "w")
        if d >= 11:
            set_8fold(g, 24.5, 24.5, d - 2, d, "w")
    mid_ring = [
        (2, 17), (3, 17), (4, 17), (5, 16), (6, 16), (7, 16), (8, 15), (9, 15), (10, 14),
    ]
    for dx, dy in mid_ring:
        set_8fold(g, 24.5, 24.5, dx, dy, "w")
    for dx, dy in ((5, 15), (6, 15), (5, 17), (6, 17), (6, 18), (7, 18)):
        set_8fold(g, 24.5, 24.5, dx, dy, "W")

    # Inner crochet braid ring
    inner_braid_solid = [
        (0, 13), (1, 13), (2, 13), (3, 13), (4, 13), (4, 12), (5, 12), (6, 12), (7, 11), (8, 11), (9, 10), (10, 10),
        (0, 12), (1, 12), (2, 12), (3, 12), (4, 11), (5, 11), (6, 11), (7, 10), (8, 10), (9, 9),
        (0, 11), (1, 11), (2, 11), (3, 11), (4, 10), (8, 9),
        (0, 10), (1, 10), (2, 10), (3, 10), (4, 9), (5, 9), (6, 9), (7, 9), (7, 8), (8, 8),
    ]
    for dx, dy in inner_braid_solid:
        ch = "W" if (dy == 13 or dy == 10 or dx == dy or dx <= 1) else "w"
        set_8fold(g, 24.5, 24.5, dx, dy, ch)

    # Central 8-petal crochet rosette
    for dy in range(3, 10):
        set_8fold(g, 24.5, 24.5, 0, dy, "W")
        set_8fold(g, 24.5, 24.5, 1, dy, "W" if dy <= 7 else "w")
    for d in range(2, 9):
        set_8fold(g, 24.5, 24.5, d, d, "W")
        if 3 <= d <= 7:
            set_8fold(g, 24.5, 24.5, d - 1, d, "w")
    for dx, dy in ((2, 6), (3, 6), (2, 5), (3, 5), (4, 6)):
        set_8fold(g, 24.5, 24.5, dx, dy, "W" if dy == 5 else "w")
    set_8fold(g, 24.5, 24.5, 0, 2, "W")
    set_8fold(g, 24.5, 24.5, 1, 2, "w")

    # === LIVING DETAIL 1: Authentic Organic Crochet Outer-Rim Yarn Shift ===
    rose_rim_tiles: set[int] = set()
    for r in range(size):
        for c in range(size):
            if g[r][c] not in ("W", "w"):
                continue
            dx = c - 24.5
            dy = r - 24.5
            eucl = math.hypot(dx, dy)
            ang = math.atan2(dy, dx)
            if eucl >= 19.2 and (-0.32 <= ang <= 2.25):
                g[r][c] = "P" if g[r][c] == "W" else "R"
                rose_rim_tiles.add((r // 10) * 5 + (c // 10))
    for kx, ky, ch in ((12, 41, "G"), (13, 41, "o"), (13, 42, "G")):
        if g[ky][kx] in ("W", "w", "P", "R"):
            set_px(g, kx, ky, ch)
            rose_rim_tiles.add((ky // 10) * 5 + (kx // 10))
    rose_rim_tiles.add(24)

    overrides: dict[tuple[int, int], str] = {}

    # === AIRY B&W FILET-CROCHET EYELET PERFORATIONS (Transforms cast-iron wheel into delicate lace in B&W!) ===
    lace_bw_eyelets = [
        # Scallop arch picot pinholes around the entire outer lace rim (16 airy arches!)
        (0, 21), (1, 21),
        (7, 20), (8, 20),
        (13, 17), (14, 17),
        # Openwork stitch eyelets running down the 8 thick radial spokes!
        (0, 16), (0, 18),
        (0, 11), (0, 12),
        (0, 6), (0, 8), (0, 4),
        # Delicate crochet holes breaking the heavy diagonal corner wedges & center ring!
        (12, 12), (14, 14),
        (8, 9), (9, 9),
        (5, 11), (2, 11),
        (4, 6), (5, 5), (7, 7),
    ]
    for dx, dy in lace_bw_eyelets:
        _set_8fold_override(overrides, 24.5, 24.5, dx, dy, "0")

    # === LIVING DETAIL 2: Four Upgraded Color & B&W Parlor Tabletop Corner Props ===
    # Corner (0,0) [Tile 0]: Porcelain Teacup with Curved Handle on Ringed Saucer
    saucer_cup = [
        "..WWWW...",
        ".WwwwwW..",
        "WwWRRWwWW",
        "WwRrrRWwW",
        "WwWRRWwWW",
        ".WwwwwW..",
        "..WWWW...",
    ]
    stamp_with_shadow(g, 1, 1, saucer_cup, shadow_code="D", shadow_offset=(1, 1))
    for dy, row in enumerate(saucer_cup):
        for dx, ch in enumerate(row):
            if ch == "w":
                overrides[(1 + dx, 1 + dy)] = "0"
            elif ch in ("W", "R", "r"):
                overrides[(1 + dx, 1 + dy)] = "1"

    # Corner (4,0) [Tile 4]: Sleek Diagonal Curved Ivory Crochet Hook & Rounded Domed Brass Thimble!
    hook_thimble = [
        ".WW..GG.",
        "W.WW.GoG",
        "..WW.GGG",
        "...WWooo",
        "....WW..",
        ".....WW.",
        "......WW",
    ]
    stamp_with_shadow(g, 41, 1, hook_thimble, shadow_code="D", shadow_offset=(1, 1))
    for dy, row in enumerate(hook_thimble):
        for dx, ch in enumerate(row):
            px, py = 41 + dx, 1 + dy
            if ch in ("W", "G"):
                overrides[(px, py)] = "1"
            elif ch == "o":
                overrides[(px, py)] = "1" if dy == 3 else "0"
    # Anchor lower-left lace corner cleanly in tile 4
    set_px(g, 40, 8, "W")
    set_px(g, 40, 9, "W")

    # Corner (0,4) [Tile 20]: Diagonally Folded Linen Napkin (true diagonal triangle fold — zero UI bracket!)
    napkin = [
        "WWWWWWWW",
        "WwwwwwRW",
        "WwwwwRWW",
        "WwwwRWwW",
        "WwwRWwwW",
        "WwRWwwwW",
        "WRWwwwwW",
        "WWWWWWWW",
    ]
    stamp_with_shadow(g, 1, 41, napkin, shadow_code="D", shadow_offset=(1, 1))
    for dy, row in enumerate(napkin):
        for dx, ch in enumerate(row):
            px, py = 1 + dx, 41 + dy
            if ch in ("W", "R"):
                overrides[(px, py)] = "1"
            elif ch == "w":
                overrides[(px, py)] = "0"

    # Corner (4,4) [Tile 24]: Wound Faded-Rose Yarn Ball with Sweeping Parallel Diagonal Wrap Lines & Curling Tail!
    yarn_ball = [
        "..PPPP..",
        ".PRrPPP.",
        "PPPrPPPR",
        "PrPPPrPP",
        "PPrPPPrP",
        ".PPPPrP.",
        "..PPPP..",
    ]
    stamp_with_shadow(g, 42, 42, yarn_ball, shadow_code="D", shadow_offset=(1, 1))
    # Graceful curling trailing rose yarn feeding straight into the bottom-right rose scallop!
    for tx, ty, ch in ((41, 42, "P"), (40, 42, "P"), (39, 41, "R")):
        set_px(g, tx, ty, ch)
        overrides[(tx, ty)] = "1"
    for dy, row in enumerate(yarn_ball):
        for dx, ch in enumerate(row):
            px, py = 42 + dx, 42 + dy
            if ch in ("P", "R"):
                overrides[(px, py)] = "1"
            elif ch == "r":
                overrides[(px, py)] = "0"

    color_grid = to_strings(g)
    # Subtle inlaid tabletop molding dashes on the outermost parlor-table rim (cols/rows 0 & 49, mid-edges 10..39)
    for i in range(10, size - 10):
        inlay = "1" if i % 4 in (1, 2) else "0"
        for coord in ((i, 0), (i, size - 1), (0, i), (size - 1, i)):
            if coord not in overrides:
                overrides[coord] = inlay
    dark_keys = {"W", "w", "P", "R", "r", "G", "o"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    protected_props = (
        {(x, y) for y in range(2, 7) for x in range(2, 7)}
        | {(x, y) for y in range(42, 48) for x in range(2, 8)}
    )
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask, protected_cells=protected_props)

    return PieceSpec(
        id="lace-03",
        season=1,
        order_index=8,
        kind="giant_textile",
        category="lace",
        title={
            "en": "Parlor Lace Cover",
            "tr": "Büyük Salon Dantel Örtüsü",
            "de": "Große Spitzendecke",
        },
        subtitle={
            "en": "Faded rose yarn shift & tabletop props",
            "tr": "İpin bittiği sıra ve masa kenarı eşyaları",
            "de": "Farbwechsel am Rand & Tischutensilien",
        },
        hem_ticket={
            "en": "The cream spool ran out on the last rows; finished the rim in faded rose before the shop closed.",
            "tr": "Son sıralarda krem yumak bitmiş; tuhafiye kapanmadan eldeki gülkurusu iple kenarı tamamlamış.",
            "de": "In den letzten Reihen ging das cremefarbene Garn aus; der Rand wurde rasch in Altrosa fertig gehäkelt.",
        },
        story_details=[
            {
                "label": {
                    "en": "Faded Rose Yarn Shift & Spool",
                    "tr": "Gülkurusu Yumak ve Kenar Oyası",
                    "de": "Altrosafarbener Rand & Knäuel",
                },
                "description": {
                    "en": "Cream yarn ran out partway through the final scalloped edging round; the remaining outer arches finish in faded rose fed by the corner yarn ball.",
                    "tr": "En dış kenar oyasını örerken krem yumak bitmiş; düğümden itibaren kalan dış fırfır sırası köşedeki gülkurusu yumakla tamamlanmış.",
                    "de": "Mitten in der letzten Bogenreihe ging das cremefarbene Garn zu Ende; der Rest des Randes wurde aus dem altrosafarbenen Eckknäuel vollendet.",
                },
                "tiles": sorted(rose_rim_tiles),
            },
            {
                "label": {
                    "en": "Parlor Tabletop Props",
                    "tr": "Masa Kenarı Eşyaları",
                    "de": "Utensilien am Tischrand",
                },
                "description": {
                    "en": "A handled porcelain teacup on its saucer, crochet hook with brass thimble, and diagonally folded linen napkin frame the lace.",
                    "tr": "Yuvarlak dantelin köşelerinde kulplu çay fincanı, tığ ile yüksük ve üçgen katlı keten peçete duruyor.",
                    "de": "Porzellantasse mit Untertasse, Häkelnadel samt Messingfingerhut und gefaltete Leinenserviette rahmen die Spitze ein.",
                },
                "tiles": [0, 4, 20],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/lace-03.webp",
    )
