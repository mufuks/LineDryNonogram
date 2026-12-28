"""Piece 05: Parlor Lace Cover (50x50 = 25 tiles) with faded-rose yarn shift and 4 corner tabletop props."""

from __future__ import annotations

import math

from tools.grid_utils import (
    derive_solve_mask,
    draw_line,
    make_blank,
    set_px,
    stamp_ascii,
    to_strings,
)
from tools.solver import PieceSpec


def build_lace_03() -> PieceSpec:
    size = 50
    g = make_blank(size, size, "B")  # Deep slate parlor tabletop
    c0 = 24.5

    # Bold, authentic thick-cotton crochet lace (solid scalloped rings, structured eyelet windows,
    # and broad radial petals — avoids 1px checkerboard nonogram ambiguities!)
    for r in range(size):
        for c in range(size):
            dr = abs(r - c0)
            dc = abs(c - c0)
            eucl = math.hypot(dr, dc)
            ang = math.atan2(r - c0, c - c0)

            # 1. Outer scalloped crochet border band (16 plump arches!)
            scallop_outer = 23.0 + 1.3 * math.cos(ang * 16)
            if 20.2 <= eucl <= scallop_outer:
                # Solid scalloped rim with crisp eyelet pinhole in the belly of each arch
                in_arch_hole = (20.9 <= eucl <= 22.1) and (math.cos(ang * 16) > 0.72)
                if not in_arch_hole:
                    g[r][c] = "W" if eucl >= 21.4 else "w"

            # 2. Outer structured lace mesh (14.6..20.2): 8 bold spokes + concentric arch ring
            elif 14.4 <= eucl < 20.2:
                # 8 broad radial ribs (horizontal, vertical, and 45-degree diagonals)
                on_cardinal = dr <= 1.2 or dc <= 1.2
                on_diag = abs(dr - dc) <= 1.3
                on_mid_band = 16.8 <= eucl <= 18.2
                # Petal bosses midway between spokes
                ang_step = abs(math.sin(ang * 4))
                on_boss = (15.6 <= eucl <= 19.2) and (ang_step > 0.86)
                if on_cardinal or on_diag or on_boss:
                    g[r][c] = "W"
                elif on_mid_band:
                    g[r][c] = "w"

            # 3. Inner crochet braid ring (9.2..14.4): solid scalloped ring with 8 crisp eyelet windows
            elif 9.2 <= eucl < 14.4:
                in_window = (10.8 <= eucl <= 12.8) and (abs(math.sin(ang * 4)) > 0.45 and abs(math.cos(ang * 4)) > 0.45)
                if not in_window:
                    g[r][c] = "W" if (eucl <= 10.6 or eucl >= 13.0) else "w"

            # 4. Central 8-point crochet star medallion (2.6..9.2)
            elif 2.6 <= eucl < 9.2:
                on_star = dr <= 1.6 or dc <= 1.6 or abs(dr - dc) <= 1.2
                on_inner_ring = 5.4 <= eucl <= 6.8
                if on_star:
                    g[r][c] = "W"
                elif on_inner_ring:
                    g[r][c] = "w"

    # === LIVING DETAIL 1: Cream Yarn Ran Out on Bottom-Right Arc (3,3)-(4,4) -> Faded Rose Finish ===
    for r in range(35, size):
        for c in range(30, size):
            if g[r][c] == "W":
                g[r][c] = "P"
            elif g[r][c] == "w":
                g[r][c] = "R"
    # Ochre join knot inside tile (3,4) where the faded rose yarn was tied onto the cream lace
    set_px(g, 30, 42, "G")
    set_px(g, 30, 43, "G")
    set_px(g, 31, 42, "G")

    # === LIVING DETAIL 2: Four Lived-In Parlor Tabletop Corner Props ===
    # Corner (0,0) [Tile 0]: Porcelain teacup & saucer peeking beside top-left lace rim
    saucer = [
        "..WWWW..",
        ".WPPPPW.",
        "WPRRRRWW",
        "WPRGGRWW",
        "WPRRRRWW",
        ".WPPPPW.",
        "..WWWW..",
    ]
    stamp_ascii(g, 1, 1, saucer)

    # Corner (4,0) [Tile 4]: Diagonal ivory crochet hook & ochre metal thimble
    draw_line(g, 42, 1, 48, 7, "W")
    draw_line(g, 42, 2, 47, 7, "w")
    set_px(g, 41, 1, "W")
    set_px(g, 41, 2, "W")
    set_px(g, 40, 8, "W")
    set_px(g, 40, 9, "W")  # anchor scallop rim edge cleanly for line-logic
    thimble = [
        ".GGG",
        "GWWG",
        "GGGG",
        "GGGG",
    ]
    stamp_ascii(g, 45, 1, thimble)

    # Corner (0,4) [Tile 20]: Folded cream linen napkin corner with madder stripe
    napkin = [
        "WWWWWWWW",
        "WwwwwwwW",
        "WwwRRRRW",
        "WwwwwwRW",
        "WwwRRwRW",
        "WwwwwwRW",
        "WwwwwwwW",
        "WWWWWWWW",
    ]
    stamp_ascii(g, 1, 41, napkin)

    # Corner (4,4) [Tile 24]: Half-used faded-rose yarn spool feeding thread into the pink lace rim!
    spool = [
        "..PPPP..",
        ".PRPPPR.",
        "PPPRRPPP",
        "PRPPPRPP",
        "PPPPRPPP",
        ".PRPPPR.",
        "..PPPP..",
    ]
    stamp_ascii(g, 42, 42, spool)
    draw_line(g, 40, 40, 43, 42, "P")
    set_px(g, 41, 41, "R")

    color_grid = to_strings(g)
    dark_keys = {"W", "w", "P", "R", "G"}
    solve_mask = derive_solve_mask(color_grid, dark_keys)

    return PieceSpec(
        id="lace-03",
        season=1,
        order_index=5,
        kind="giant_textile",
        category="lace",
        title={"en": "Parlor Lace Cover", "tr": "Büyük Salon Dantel Örtüsü"},
        subtitle={
            "en": "Faded rose yarn shift & tabletop props",
            "tr": "İpin bittiği sıra ve masa kenarı eşyaları",
        },
        hem_ticket={
            "en": "The cream spool ran out on the last rows; finished the rim in faded rose before the shop closed.",
            "tr": "Son sıralarda krem yumak bitmiş; tuhafiye kapanmadan eldeki gülkurusu iple kenarı tamamlamış.",
        },
        story_details=[
            {
                "label": {"en": "Faded Rose Yarn Shift & Spool", "tr": "Gülkurusu Yumak ve Renk Kayması"},
                "description": {
                    "en": "Cream yarn runs out along the bottom-right rim; the half-used rose spool still feeds the last scallop rows.",
                    "tr": "Alt sağ kenarda krem yumak bitip gülkurusuna dönüyor; yarım kalmış gülkurusu yumak hâlâ köşede duruyor.",
                },
                "tiles": [18, 19, 23, 24],
            },
            {
                "label": {"en": "Parlor Tabletop Props", "tr": "Masa Kenarı Eşyaları"},
                "description": {
                    "en": "A teacup saucer, crochet hook with thimble, and a folded linen napkin frame the circular lace.",
                    "tr": "Yuvarlak dantelin köşelerinde çay tabağı, tığ ile yüksük ve katlı bez peçete duruyor.",
                },
                "tiles": [0, 4, 20],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )
