"""Piece 11: Upstairs Parlor Carpet (50x70 = 35 tiles) with concrete-pillar corner cutout and parked slippers."""

from __future__ import annotations

from tools.grid_utils import (
    derive_solve_mask,
    fill_rect,
    make_blank,
    set_px,
    stamp_ascii,
    to_strings,
)
from tools.solver import PieceSpec


def build_family_carpet_06() -> PieceSpec:
    width, height = 50, 70
    g = make_blank(width, height, "B")

    # Top & bottom bare floor margins with braided ivory fringes
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "W")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "W")

    # Outer charcoal selvedge & crimson outer guard (period 3 ochre dots)
    fill_rect(g, 1, 2, width - 2, height - 4, "D")
    fill_rect(g, 2, 3, width - 4, height - 6, "R")
    for i in range(3, width - 3, 3):
        set_px(g, i, 3, "G")
        set_px(g, i, height - 4, "G")
    for i in range(4, height - 4, 3):
        set_px(g, 2, i, "G")
        set_px(g, width - 3, i, "G")

    # Wide Meander Main Border (non-10-divisible 7px rosette period!)
    fill_rect(g, 3, 4, width - 6, height - 8, "W")
    fill_rect(g, 4, 5, width - 8, height - 10, "B")
    for x in range(7, width - 7, 7):
        for cy in (7, height - 8):
            fill_rect(g, x - 2, cy - 2, 5, 5, "R")
            set_px(g, x - 2, cy - 2, "B")
            set_px(g, x + 2, cy - 2, "B")
            set_px(g, x - 2, cy + 2, "B")
            set_px(g, x + 2, cy + 2, "B")
            fill_rect(g, x - 1, cy - 1, 3, 3, "W")
            set_px(g, x, cy, "G")
    for y in range(13, height - 13, 7):
        for cx in (7, width - 8):
            fill_rect(g, cx - 2, y - 2, 5, 5, "R")
            set_px(g, cx - 2, y - 2, "B")
            set_px(g, cx + 2, y - 2, "B")
            set_px(g, cx - 2, y + 2, "B")
            set_px(g, cx + 2, y + 2, "B")
            fill_rect(g, cx - 1, y - 1, 3, 3, "W")
            set_px(g, cx, y, "G")

    # Inner double guard stripe
    fill_rect(g, 10, 11, width - 20, height - 22, "W")
    fill_rect(g, 11, 12, width - 22, height - 24, "R")
    for x in range(12, width - 12, 3):
        set_px(g, x, 12, "G")
        set_px(g, x, height - 13, "G")
    for y in range(13, height - 13, 3):
        set_px(g, 11, y, "G")
        set_px(g, width - 12, y, "G")
    fill_rect(g, 12, 13, width - 24, height - 26, "B")

    # Staggered rhythmic field trellis (bold 2x2 weave knots + anchor ribs -> crisp line-logic)
    for y in range(14, height - 14):
        for x in range(13, width - 13):
            if x % 7 in (2, 3) and y % 6 in (1, 2):
                set_px(g, x, y, "G" if (x % 7 == 2 and y % 6 == 1) else "P")
            elif x % 7 == 5 and y % 6 in (4, 5):
                set_px(g, x, y, "W")

    # Four balanced corner spandrels with dark weave relief
    for sx, sy, dx, dy in ((12, 13, 1, 1), (37, 13, -1, 1), (12, 56, 1, -1), (37, 56, -1, -1)):
        for i in range(9):
            for j in range(9 - i):
                if i + j == 8:
                    ch = "W"
                elif (i + j) % 3 == 0:
                    ch = "G"
                elif i % 2 == 1 and j % 2 == 1:
                    ch = "B"
                else:
                    ch = "R"
                set_px(g, sx + dx * i, sy + dy * j, ch)

    # Grand triple-nested heirloom medallion centered at (24.5, 34.5)
    cx, cy = 24.5, 34.5
    for r in range(19, 51):
        for c in range(13, 37):
            d = abs(c - cx) * 1.15 + abs(r - cy) * 0.85
            if d <= 13.0:
                g[r][c] = "W"
            if d <= 11.8:
                g[r][c] = "R"
            if d <= 9.2:
                g[r][c] = "D"
            if d <= 8.0:
                g[r][c] = "G"
            if d <= 5.4:
                g[r][c] = "W"
            if d <= 4.0:
                g[r][c] = "B"
            if d <= 2.4:
                g[r][c] = "R"
            if d <= 1.2:
                g[r][c] = "G"

    # Traditional stepped ochre hooks flanking the medallion shoulders (also locks tiles 11 & 21 cleanly!)
    for hx, hy in (
        (16, 26), (17, 26), (18, 26),
        (16, 43), (17, 43), (18, 43),
        (31, 26), (32, 26), (33, 26),
        (31, 43), (32, 43), (33, 43),
    ):
        set_px(g, hx, hy, "G")

    # Top & bottom pendant finials (salbek)
    for py in (17, 52):
        for r in range(py - 3, py + 4):
            for c in range(21, 29):
                d = abs(c - 24.5) + abs(r - py)
                if d <= 3.5:
                    g[r][c] = "W"
                if d <= 2.5:
                    g[r][c] = "R"
                if d <= 1.2:
                    g[r][c] = "G"

    # === LIVING DETAIL 1: Tile 4 (4,0) — 6x6 Concrete Pillar Corner Cutout + Overlock Stitches ===
    fill_rect(g, 44, 0, 6, 6, "X")
    for r in range(0, 7):
        set_px(g, 43, r, "G" if r % 2 == 0 else "W")
        set_px(g, 42, r, "D")
    for c in range(43, 50):
        set_px(g, c, 6, "G" if c % 2 == 0 else "W")
        set_px(g, c, 7, "D")

    # === LIVING DETAIL 2: Tiles 33 & 34 (3,6)-(4,6) — Pair of House Slippers Parked Neatly Side by Side ===
    # Placed at (34, 61), size 15x6 -> spans cols 34..48, rows 61..66 across tiles 33 & 34!
    slippers_pair = [
        ".DDD.....DDD...",
        "DWWWDD..DWWWDD.",
        "DWWSSSD.DWWSSSD",
        "DSSSSSS.DSSSSSD",
        "DSSSSSD.DSSSSSD",
        ".DDDDD...DDDDD.",
    ]
    stamp_ascii(g, 34, 61, slippers_pair)

    color_grid = to_strings(g)
    dark_keys = {"R", "W", "G", "P", "S"}
    solve_mask = derive_solve_mask(color_grid, dark_keys)

    return PieceSpec(
        id="family-carpet-06",
        season=1,
        order_index=11,
        kind="giant_textile",
        category="carpet",
        title={"en": "Upstairs Parlor Carpet", "tr": "Üst Katın Salon Halısı"},
        subtitle={
            "en": "Pillar corner cutout & parked slippers",
            "tr": "Kolon kesimi ve yan yana terlikler",
        },
        hem_ticket={
            "en": "The heaviest bundle on the back rack had no name tag; the pillar notch in the corner gave away our own upstairs rug.",
            "tr": "Arka askıdaki en ağır bohçada isim yoktu; köşesindeki kolon kesiminden bizim üst katın halısı çıktı.",
        },
        story_details=[
            {
                "label": {"en": "Concrete Pillar Cutout", "tr": "Beton Kolon Kesimi"},
                "description": {
                    "en": "A square notch cut cleanly out of the top-right corner and hand-whipped in thick ochre yarn to fit the upstairs pillar.",
                    "tr": "Üst kattaki beton kolona uysun diye sağ üst köşesi kesilip kalın hardal iple elde overlok çekilmiş.",
                },
                "tiles": [4],
            },
            {
                "label": {"en": "Parked House Slippers", "tr": "Yan Yana Ev Terlikleri"},
                "description": {
                    "en": "A matching pair of sage knitted slippers lined up neatly on the bottom-right fringe.",
                    "tr": "Alt sağ saçağın ucunda düzgünce yan yana bırakılmış bir çift örgü ev terliği.",
                },
                "tiles": [33, 34],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )
