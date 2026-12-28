"""Piece 01: Hallway Runner (40x60 = 24 tiles) with iron-burn cotton patch and kicked slipper."""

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


def build_runner_01() -> PieceSpec:
    width, height = 40, 60
    g = make_blank(width, height, "B")

    # Top & bottom bare floor margin with braided wool fringe tassels
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "W")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "W")

    # Outer dark wool binding & outer guard stripe
    fill_rect(g, 1, 2, width - 2, height - 4, "D")
    fill_rect(g, 2, 3, width - 4, height - 6, "R")
    for x in range(3, width - 3, 2):
        set_px(g, x, 3, "W")
        set_px(g, x, height - 4, "W")
    for y in range(4, height - 4, 2):
        set_px(g, 2, y, "W")
        set_px(g, width - 3, y, "W")

    # Main wide border band with non-10-divisible 7px repeat rhythm so border tiles stay unique!
    fill_rect(g, 3, 4, width - 6, height - 8, "W")
    fill_rect(g, 4, 5, width - 8, height - 10, "B")

    for x in range(6, width - 5, 7):
        for cy in (7, height - 8):
            fill_rect(g, x - 1, cy - 1, 3, 3, "R")
            set_px(g, x, cy, "G")
            set_px(g, x - 2, cy, "W")
            set_px(g, x + 2, cy, "W")
            set_px(g, x, cy - 2, "P")
            set_px(g, x, cy + 2, "P")

    for y in range(12, height - 11, 7):
        for cx in (6, width - 7):
            fill_rect(g, cx - 1, y - 1, 3, 3, "R")
            set_px(g, cx, y, "G")
            set_px(g, cx, y - 2, "W")
            set_px(g, cx, y + 2, "W")
            set_px(g, cx - 2, y, "P")
            set_px(g, cx + 2, y, "P")

    # Inner guard stripe (period 3 accent breaks horizontal/vertical alignment)
    fill_rect(g, 9, 10, width - 18, height - 20, "G")
    for x in range(10, width - 10, 3):
        set_px(g, x, 10, "D")
        set_px(g, x, height - 11, "D")
    for y in range(11, height - 11, 3):
        set_px(g, 9, y, "D")
        set_px(g, width - 10, y, "D")

    # Wool field with rhythmic 6x5 stepped star trellis (breaks tile (1,3) symmetry cleanly)
    fill_rect(g, 10, 11, width - 20, height - 22, "R")
    fill_rect(g, 11, 12, width - 22, height - 24, "B")
    for y in range(13, height - 13, 5):
        for x in range(12, width - 12, 6):
            set_px(g, x, y, "W")
            set_px(g, x + 1, y, "P")
            set_px(g, x, y + 1, "P")
            set_px(g, x + 2, y + 2, "G")

    # Four corner spandrels inside the field
    for sx, sy, dx, dy in ((11, 12, 1, 1), (28, 12, -1, 1), (11, 47, 1, -1), (28, 47, -1, -1)):
        for i in range(6):
            for j in range(6 - i):
                ch = "W" if i + j == 5 else ("G" if (i + j) % 2 == 0 else "R")
                set_px(g, sx + dx * i, sy + dy * j, ch)

    # Two grand linked stepped medallions at y=21 and y=38
    for cy in (21, 38):
        cx = 19.5
        for r in range(cy - 8, cy + 9):
            for c in range(11, 29):
                d = abs(c - cx) + abs(r - cy)
                if d <= 8.2:
                    g[r][c] = "W"
                if d <= 7.2:
                    g[r][c] = "R"
                if d <= 5.2:
                    g[r][c] = "D"
                if d <= 4.2:
                    g[r][c] = "G"
                if d <= 2.4:
                    g[r][c] = "W"
                if d <= 1.2:
                    g[r][c] = "R"
        for dx, dy in ((-7, 0), (7, 0), (0, -8), (0, 8), (-5, -4), (5, -4), (-5, 4), (5, 4)):
            set_px(g, int(round(cx + dx)), cy + dy, "P")

    # Central bridge between the two medallions
    fill_rect(g, 17, 29, 6, 2, "G")
    fill_rect(g, 18, 28, 4, 4, "W")
    fill_rect(g, 19, 29, 2, 2, "R")

    # === LIVING DETAIL 1: Single Kicked-Off Knitted House Slipper at Top-Left Fringe (Tile 0: 0,0) ===
    slipper = [
        "..DDDD..",
        ".DSWSSD.",
        "DSWDDWSD",
        "DSDDDDDS",
        "DSWDDWSD",
        ".DSSSSD.",
        "..DDDD..",
    ]
    stamp_ascii(g, 1, 2, slipper)

    # === LIVING DETAIL 2: Iron Burn + Striped Curtain Patch at Bottom-Right (Tiles 19 & 23: (3,4)-(3,5)) ===
    fill_rect(g, 30, 47, 9, 10, "D")
    fill_rect(g, 31, 48, 7, 8, "g")
    for r in range(49, 55, 2):
        fill_rect(g, 32, r, 5, 1, "P")
    for x in range(31, 38, 2):
        set_px(g, x, 48, "W")
        set_px(g, x, 55, "W")
    for y in range(48, 56, 2):
        set_px(g, 31, y, "W")
        set_px(g, 37, y, "W")

    color_grid = to_strings(g)
    dark_keys = {"R", "W", "G", "P", "S"}
    solve_mask = derive_solve_mask(color_grid, dark_keys)

    return PieceSpec(
        id="runner-01",
        season=1,
        order_index=1,
        kind="giant_textile",
        category="runner",
        title={"en": "Hallway Runner", "tr": "Koridor Yolluğu"},
        subtitle={
            "en": "Iron-burn patch & kicked slipper",
            "tr": "Ütü yanığı yaması ve tek terlik",
        },
        hem_ticket={
            "en": "Someone set the coal iron down and forgot; a striped curtain scrap patches the burn.",
            "tr": "Kömürlü ütüyü dalgınlıkla bırakmışlar; yanığı kapatmak için eski perdeden kare yama dikilmiş.",
        },
        story_details=[
            {
                "label": {"en": "Kicked House Slipper", "tr": "Kenarda Kalmış Tek Terlik"},
                "description": {
                    "en": "A knitted wool slipper kicked half-onto the top-left fringe.",
                    "tr": "Sol üst saçağın üstünde unutulmuş örgü ev terliği.",
                },
                "tiles": [0],
            },
            {
                "label": {"en": "Iron Burn & Curtain Patch", "tr": "Ütü Yanığı ve Perde Yaması"},
                "description": {
                    "en": "A striped pale-cotton scrap sewn unevenly over a dark scorch mark.",
                    "tr": "Koyu yanık kenarının üstüne beyaz teğellerle tutturulmuş çizgili perde yaması.",
                },
                "tiles": [19, 23],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )
