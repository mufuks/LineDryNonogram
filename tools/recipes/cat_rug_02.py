"""Piece 03: Afternoon Cat Carpet (50x70 = 35 tiles) — Indigo parlor carpet with sleeping ginger cat + extended wooden parlor floor below fringe with reading glasses & yarn cat toy."""

from __future__ import annotations

from tools.grid_utils import (
    derive_solve_mask,
    fill_rect,
    make_blank,
    set_px,
    stamp_with_shadow,
    to_strings,
)
from tools.solver import PieceSpec
from tools.tile_tightener import tighten_giant_empty_lines


def build_cat_rug_02() -> PieceSpec:
    width, height = 50, 70
    rug_h = 60  # Carpet spans rows 0..59; rows 60..69 extend out onto warm wooden parlor floorboards!
    g = make_blank(width, height, "F")

    # === EXTENDED WARM WOODEN PARLOR FLOORBOARDS (rows 58..69 — staggered horizontal oak parquet!) ===
    # Horizontal plank seams at y=60, 63, 66, 69 contrast perpendicularly with the vertical fringe & ground the floor!
    course_joints = {
        0: (6, 17, 29, 43),   # rows 61..62
        1: (11, 24, 36, 47),  # rows 64..65
        2: (3, 15, 27, 41),   # rows 67..68
    }
    for y in range(rug_h, height):
        for x in range(width):
            if y in (60, 63, 66, 69):
                g[y][x] = "f"
            else:
                course = (y - 61) // 3
                joints = course_joints[course]
                if x in joints:
                    g[y][x] = "f"
                else:
                    # Dominant warm honey-oak ('F') with occasional toasted-oak ('o') plank accents
                    plank_idx = sum(1 for j in joints if x > j) + course
                    g[y][x] = "o" if plank_idx % 3 == 1 else "F"

    # Carpet base area (rows 0..59)
    fill_rect(g, 0, 0, width, rug_h, "B")

    # Top bare floor margin (rows 0..1) + bottom wooden-floor braided ivory fringes (rows 58..59)
    fill_rect(g, 0, 0, width, 2, "X")
    # Bottom fringes rest directly onto the warm wooden parlor floorboards!
    for y in (rug_h - 2, rug_h - 1):
        for x in range(width):
            g[y][x] = "f" if x in (11, 24, 36, 47) else "F"
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "w")
        set_px(g, x, 1, "W")
        set_px(g, x, rug_h - 2, "W")
        set_px(g, x, rug_h - 1, "w")

    # Outer charcoal selvedge & crimson-gold sawtooth guard
    fill_rect(g, 1, 2, width - 2, rug_h - 4, "D")
    fill_rect(g, 2, 3, width - 4, rug_h - 6, "r")
    for x in range(3, width - 3, 2):
        set_px(g, x, 3, "G" if x % 4 == 1 else "R")
        set_px(g, x, rug_h - 4, "G" if x % 4 == 1 else "R")
    for y in range(4, rug_h - 4, 2):
        set_px(g, 2, y, "G" if y % 4 == 0 else "R")
        set_px(g, width - 3, y, "G" if y % 4 == 0 else "R")

    # Wide patterned border (rows 4..9 & 50..55, cols 3..8 & 41..46) with clean non-colliding rosette rhythm!
    fill_rect(g, 3, 4, width - 6, rug_h - 8, "W")
    fill_rect(g, 4, 5, width - 8, rug_h - 10, "B")
    for x in (6, 13, 20, 27, 34, 43):
        for cy in (7, rug_h - 8):
            fill_rect(g, x - 2, cy - 1, 5, 3, "R")
            fill_rect(g, x - 1, cy - 2, 3, 5, "R")
            set_px(g, x - 2, cy - 1, "r")
            set_px(g, x + 2, cy + 1, "r")
            set_px(g, x, cy, "W")
            set_px(g, x - 1, cy, "G")
            set_px(g, x + 1, cy, "G")
            set_px(g, x, cy - 1, "P")
            set_px(g, x, cy + 1, "P")

    # Cleanly spaced non-10-periodic vertical side rosettes (1-2px gap between EVERY pair & zero duplicate tiles!)
    side_rosette_ys = (13, 19, 26, 34, 41, 47)
    for y in side_rosette_ys:
        for cx in (6, width - 7):
            fill_rect(g, cx - 1, y - 2, 3, 5, "R")
            fill_rect(g, cx - 2, y - 1, 5, 3, "R")
            set_px(g, cx - 1, y - 2, "r")
            set_px(g, cx + 1, y + 2, "r")
            set_px(g, cx, y, "W")
            set_px(g, cx, y - 1, "G")
            set_px(g, cx, y + 1, "G")
            set_px(g, cx - 1, y, "P")
            set_px(g, cx + 1, y, "P")

    # Inner guard line (warm ivory & madder period 3 beads)
    fill_rect(g, 9, 10, width - 18, rug_h - 20, "W")
    fill_rect(g, 10, 11, width - 20, rug_h - 22, "R")
    for x in range(11, width - 11, 3):
        set_px(g, x, 11, "G")
        set_px(g, x, rug_h - 12, "G")
    for y in range(12, rug_h - 12, 3):
        set_px(g, 10, y, "G")
        set_px(g, width - 11, y, "G")

    # Slate wool field with subtle Dusty Slate ('b') woven lattice + staggered golden-rose starbursts
    fill_rect(g, 11, 12, width - 22, rug_h - 24, "B")
    for y in range(12, rug_h - 12):
        for x in range(11, width - 11):
            if (x + y) % 6 == 0 or (x - y) % 6 == 0:
                set_px(g, x, y, "b")

    for y in range(14, rug_h - 13, 7):
        for x in range(13, width - 13, 7):
            set_px(g, x, y, "G")
            set_px(g, x - 1, y, "P")
            set_px(g, x + 1, y, "P")
            set_px(g, x, y - 1, "o")
            set_px(g, x, y + 1, "o")

    # Four stepped rose/crimson/gold corner spandrels
    for sx, sy, dx, dy in ((11, 12, 1, 1), (38, 12, -1, 1), (11, 47, 1, -1), (38, 47, -1, -1)):
        for i in range(8):
            for j in range(8 - i):
                if i + j == 7:
                    ch = "W"
                elif (i + j) % 3 == 0:
                    ch = "G"
                elif i % 2 == 1 and j % 2 == 1:
                    ch = "B"
                elif (i + j) == 2:
                    ch = "r"
                else:
                    ch = "R"
                set_px(g, sx + dx * i, sy + dy * j, ch)

    # Grand central sunburst medallion centered at (24.5, 29.5)
    cx, cy = 24.5, 29.5
    for r in range(15, 45):
        for c in range(12, 38):
            d = abs(c - cx) * 1.1 + abs(r - cy) * 0.9
            if d <= 13.5:
                g[r][c] = "W"
            if d <= 12.2:
                g[r][c] = "R" if (r + c) % 3 != 0 else "r"
            if d <= 9.6:
                g[r][c] = "d"
            if d <= 8.2:
                g[r][c] = "G" if r <= 29 else "o"
            if d <= 5.2:
                g[r][c] = "B"
            if d <= 3.6:
                g[r][c] = "W"
            if d <= 2.0:
                g[r][c] = "R"

    overrides: dict[tuple[int, int], str] = {}

    # Crisp monochrome breathing details: beaded ivory guard pinstripes (2px woven ties) + hollow rosette eyes!
    for x in range(3, width - 3):
        bead = "1" if x % 7 in (0, 1) else "0"
        overrides[(x, 4)] = bead
        overrides[(x, rug_h - 5)] = bead
    for y in range(4, rug_h - 4):
        bead = "1" if y % 7 in (0, 1) else "0"
        overrides[(3, y)] = bead
        overrides[(width - 4, y)] = bead
    for x in range(9, width - 9):
        bead = "1" if x % 7 in (3, 4) else "0"
        overrides[(x, 10)] = bead
        overrides[(x, rug_h - 11)] = bead
    for y in range(10, rug_h - 10):
        bead = "1" if y % 7 in (3, 4) else "0"
        overrides[(9, y)] = bead
        overrides[(width - 10, y)] = bead
    for x in (6, 13, 20, 27, 34, 43):
        for cy_r in (7, rug_h - 8):
            overrides[(x, cy_r)] = "0"
    for y in side_rosette_ys:
        for cx_r in (6, width - 7):
            overrides[(cx_r, y)] = "0"
    for sx, sy, dx, dy in ((11, 12, 1, 1), (38, 12, -1, 1), (11, 47, 1, -1), (38, 47, -1, -1)):
        for i in range(8):
            for j in range(8 - i):
                if i + j == 7:
                    overrides[(sx + dx * i, sy + dy * j)] = "0"

    # Floorboard B&W rhythm below rug (rows 60..69): crisp horizontal oak board seams + staggered joints ('f') = '1'!
    for y in range(rug_h, height):
        for x in range(width):
            overrides[(x, y)] = "1" if g[y][x] == "f" else "0"

    # === LIVING DETAIL 1: Handcrafted Curled Sleeping Ginger Tabby Cat across Tiles (2,3)-(3,4) [17,18,22,23] ===
    # Peaceful horizontal sleeping-slit eyes ('dd') & crisp 1px white B&W halo strictly within y>=30!
    cat_sprite = [
        "........dddddd......",
        ".d....ddCCcCCCdd....",
        "dPd..dCCCcCCCCCCd...",
        "dCPddPdCCcCCCCCcCd..",
        "dCCCCPdCCCcCCCCCCCd.",
        "dCtCCtCCdCCCcCCCCCd.",
        "dCddCddCdCCCCcCCCCd.",
        "dCtPPtCCdCCCCcCCCCd.",
        ".dggggCddWWcCCCCCCd.",
        "..dddddddWWWccCCCcd.",
        "......dCCcWWdCCCCd..",
        "......dCCCcCCCcccd..",
        ".......dddCCCCcCd...",
        ".........ddddddd....",
    ]
    for dy, row in enumerate(cat_sprite):
        for dx, ch in enumerate(row):
            if ch != ".":
                for ny in (-1, 0, 1):
                    for nx in (-1, 0, 1):
                        hx, hy = 20 + dx + nx, 30 + dy + ny
                        if 20 <= hx <= 39 and 30 <= hy <= 44:
                            overrides[(hx, hy)] = "0"
    stamp_with_shadow(g, 20, 30, cat_sprite, shadow_code="d", shadow_offset=(1, 1))
    for dy, row in enumerate(cat_sprite):
        for dx, ch in enumerate(row):
            if ch != ".":
                px, py = 20 + dx, 30 + dy
                overrides[(px, py)] = "1" if ch in ("C", "t", "g", "W", "P") else "0"
    overrides[(27, 42)] = "0"
    overrides[(35, 42)] = "0"

    # === LIVING DETAIL 2: Dropped Reading Glasses Resting Freely on Extended Wooden Parlor Floor [30, 31] ===
    # Classic flat-brow tortoiseshell spectacles (high nose bridge + rounded lower rims + diagonal glass glint + folded earpiece)!
    glasses_floor = [
        "dddddddd..dddddddd..",
        "dWWbWWWddddWWbWWWddd",
        "dWbbWWWd..dWbbWWWd.d",
        "dWWWWWWd..dWWWWWWd.d",
        ".dddddd....dddddd...",
    ]
    for dy, row in enumerate(glasses_floor):
        for dx, ch in enumerate(row):
            if ch != ".":
                for ny in (-1, 0, 1):
                    for nx in (-1, 0, 1):
                        hx, hy = 1 + dx + nx, 62 + dy + ny
                        if 0 <= hx < width and rug_h <= hy < height:
                            overrides[(hx, hy)] = "0"
    stamp_with_shadow(g, 1, 62, glasses_floor, shadow_code="f", shadow_offset=(1, 1))
    for dy, row in enumerate(glasses_floor):
        for dx, ch in enumerate(row):
            if ch in ("d", "b"):
                overrides[(1 + dx, 62 + dy)] = "1"
            elif ch == "W":
                overrides[(1 + dx, 62 + dy)] = "0"

    # === LIVING DETAIL 3: Rolled Crimson Yarn Cat Toy Ball + Trailing Curly Yarn Tail on Parlor Floor [32, 33, 34] ===
    # Resting on the wooden floorboards right below the sleeping ginger tabby cat, trailing thread playfully leftward!
    yarn_tail = [
        (24, 65), (25, 65), (26, 64), (27, 64), (28, 65),
        (29, 65), (30, 65), (31, 64), (32, 64), (33, 64),
        (34, 65), (35, 65), (36, 65),
    ]
    for tx, ty in yarn_tail:
        set_px(g, tx, ty, "R")
        overrides[(tx, ty)] = "1"
    yarn_toy = [
        "..PPPP..",
        ".PRrPPP.",
        "PPrPPPPR",
        "PrPPPrPP",
        "PPrPPPrP",
        ".PPPPrP.",
        "..PPPP..",
    ]
    for dy, row in enumerate(yarn_toy):
        for dx, ch in enumerate(row):
            if ch != ".":
                for ny in (-1, 0, 1):
                    for nx in (-1, 0, 1):
                        hx, hy = 37 + dx + nx, 61 + dy + ny
                        if 0 <= hx < width and rug_h <= hy < height:
                            overrides[(hx, hy)] = "0"
    stamp_with_shadow(g, 37, 61, yarn_toy, shadow_code="f", shadow_offset=(1, 1))
    for dy, row in enumerate(yarn_toy):
        for dx, ch in enumerate(row):
            if ch in ("P", "R"):
                overrides[(37 + dx, 61 + dy)] = "1"
            elif ch == "r":
                overrides[(37 + dx, 61 + dy)] = "0"

    color_grid = to_strings(g)
    # Woven overlock stitch along outer charcoal selvedge (cols 1 & 48, rows 2 & 57) for crisp framed edge tiles
    for y in range(2, rug_h - 2):
        for sx in (1, width - 2):
            if (sx, y) not in overrides and color_grid[y][sx] != "X":
                overrides[(sx, y)] = "1" if y % 3 != 0 else "0"
    for x in range(1, width - 1):
        for sy in (2, rug_h - 3):
            if (x, sy) not in overrides and color_grid[sy][x] != "X":
                overrides[(x, sy)] = "1" if x % 3 != 0 else "0"
    dark_keys = {"R", "r", "W", "w", "G", "o", "P", "C", "c"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask)

    return PieceSpec(
        id="cat-rug-02",
        season=1,
        order_index=5,
        kind="giant_textile",
        category="carpet",
        title={
            "en": "Afternoon Cat Carpet",
            "tr": "Kedi Uyuyan Salon Halısı",
            "de": "Nachmittags-Katzenteppich",
        },
        subtitle={
            "en": "Sleeping ginger cat, floor glasses & yarn toy",
            "tr": "Uyuyan sarman, parkede gözlük ve kedi yumağı",
            "de": "Schlafender Kater, Brille & Wollknäuel auf Parkett",
        },
        hem_ticket={
            "en": "We waited half an hour for the ginger cat to wake before washing; reading glasses and a yarn ball lay on the floorboards just past the fringe.",
            "tr": "Yıkamadan önce yarım saat sarman kedinin uyanmasını bekledik; gözlükle yün yumağı da saçakların hemen önünde, parkedeydi.",
            "de": "Wir warteten eine halbe Stunde, bis der rote Kater aufwachte; Lesebrille und Wollknäuel lagen direkt vor den Fransen auf dem Parkett.",
        },
        story_details=[
            {
                "label": {
                    "en": "Sleeping Ginger Cat",
                    "tr": "Uyuyan Sarman Kedi",
                    "de": "Schlafender roter Kater",
                },
                "description": {
                    "en": "A curled-up tabby sleeping soundly across the warm edge of the medallion.",
                    "tr": "Halı göbeğinin sıcak kenarına kıvrılmış uyuyan sarman kedi.",
                    "de": "Ein zusammengerollter Tigerkater im tiefen Nachmittagsschlaf am Rand des Medaillons.",
                },
                "tiles": [17, 18, 22, 23],
            },
            {
                "label": {
                    "en": "Dropped Reading Glasses",
                    "tr": "Unutulan Gözlük",
                    "de": "Vergessene Lesebrille",
                },
                "description": {
                    "en": "Wire-rimmed reading glasses resting on the warm wooden floorboards past the bottom-left fringe.",
                    "tr": "Alt sol saçağın hemen dışında ahşap parkede bırakılmış okuma gözlüğü.",
                    "de": "Eine feine Lesebrille auf den warmen Holzdielen direkt unter den linken Fransen.",
                },
                "tiles": [30, 31],
            },
            {
                "label": {
                    "en": "Rolled Yarn Cat Toy",
                    "tr": "Kedi Yün Yumağı",
                    "de": "Entrolltes Wollknäuel",
                },
                "description": {
                    "en": "A loose rose-and-crimson yarn ball rolled onto the wooden floor below the sleeping cat with a trailing thread.",
                    "tr": "Uyuyan kedinin hemen altında ahşap parkeye yuvarlanmış, ucu çözülmüş yün yumağı.",
                    "de": "Ein lockeres rosarotes Wollknäuel mit losem Faden, unter dem Kater aufs Parkett gerollt.",
                },
                "tiles": [32, 33, 34],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/cat-rug-02.webp",
    )
