"""Piece 03: Afternoon Cat Carpet (50x60 = 30 tiles) with sleeping ginger tabby cat and dropped glasses."""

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


def build_cat_rug_02() -> PieceSpec:
    width, height = 50, 60
    g = make_blank(width, height, "B")

    # Top & bottom bare floor margin with braided fringes
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "W")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "W")

    # Outer charcoal selvedge & sawtooth crimson guard border
    fill_rect(g, 1, 2, width - 2, height - 4, "D")
    fill_rect(g, 2, 3, width - 4, height - 6, "R")
    for x in range(3, width - 3, 2):
        set_px(g, x, 3, "G")
        set_px(g, x, height - 4, "G")
    for y in range(4, height - 4, 2):
        set_px(g, 2, y, "G")
        set_px(g, width - 3, y, "G")

    # Wide patterned border (rows 4..9 & 50..55, cols 3..8 & 41..46) with 7px repeat
    fill_rect(g, 3, 4, width - 6, height - 8, "W")
    fill_rect(g, 4, 5, width - 8, height - 10, "B")
    for x in range(6, width - 6, 7):
        for cy in (7, height - 8):
            fill_rect(g, x - 2, cy - 1, 5, 3, "R")
            fill_rect(g, x - 1, cy - 2, 3, 5, "R")
            set_px(g, x, cy, "W")
            set_px(g, x - 1, cy, "G")
            set_px(g, x + 1, cy, "G")
    for y in range(11, height - 10, 7):
        for cx in (6, width - 7):
            fill_rect(g, cx - 1, y - 2, 3, 5, "R")
            fill_rect(g, cx - 2, y - 1, 5, 3, "R")
            set_px(g, cx, y, "W")
            set_px(g, cx, y - 1, "G")
            set_px(g, cx, y + 1, "G")

    # Inner guard line (period 3 dashes)
    fill_rect(g, 9, 10, width - 18, height - 20, "W")
    fill_rect(g, 10, 11, width - 20, height - 22, "R")
    for x in range(11, width - 11, 3):
        set_px(g, x, 11, "G")
        set_px(g, x, height - 12, "G")
    for y in range(12, height - 12, 3):
        set_px(g, 10, y, "G")
        set_px(g, width - 11, y, "G")

    # Slate wool field with 7px staggered ochre starbursts
    fill_rect(g, 11, 12, width - 22, height - 24, "B")
    for y in range(14, height - 13, 7):
        for x in range(13, width - 13, 7):
            set_px(g, x, y, "G")
            set_px(g, x - 1, y, "P")
            set_px(g, x + 1, y, "P")
            set_px(g, x, y - 1, "P")
            set_px(g, x, y + 1, "P")

    # Four stepped corner spandrels
    for sx, sy, dx, dy in ((11, 12, 1, 1), (38, 12, -1, 1), (11, 47, 1, -1), (38, 47, -1, -1)):
        for i in range(8):
            for j in range(8 - i):
                if i + j == 7:
                    ch = "W"
                elif (i + j) % 3 == 0:
                    ch = "G"
                elif i % 2 == 1 and j % 2 == 1:
                    ch = "B"
                else:
                    ch = "R"
                set_px(g, sx + dx * i, sy + dy * j, ch)

    # Grand central starburst medallion centered at (24.5, 29.5)
    cx, cy = 24.5, 29.5
    for r in range(15, 45):
        for c in range(12, 38):
            d = abs(c - cx) * 1.1 + abs(r - cy) * 0.9
            if d <= 13.5:
                g[r][c] = "W"
            if d <= 12.2:
                g[r][c] = "R"
            if d <= 9.6:
                g[r][c] = "D"
            if d <= 8.2:
                g[r][c] = "G"
            if d <= 5.2:
                g[r][c] = "B"
            if d <= 3.6:
                g[r][c] = "W"
            if d <= 2.0:
                g[r][c] = "R"

    # === LIVING DETAIL 1: Curled Sleeping Ginger Tabby Cat across Tiles (2,3)-(3,4) [17,18,22,23] ===
    # Placed at (20, 30), size 20x14 -> spans cols 20..39, rows 30..43 across tiles 17, 18, 22, 23!
    cat_sprite = [
        "........DDDDDD......",
        ".D....DDCCcCCCcDD...",
        "DPD..DDCCCcCCCCCCD..",
        "DPDDDDPDCCcCCCCcCCD.",
        "DCCCCCPDCCcCCCCCCCCD",
        "DCCCCCCDDCDCCCCCCCCD",
        "DCCCCCCCDCDCCCcCCCCD",
        "DCDDCCDDCDCCCCcCCCCD",
        "DCgCPCgCDCDCCCCCCCCD",
        ".DCgggCDDWWCCCDCCCCD",
        "..DDDDDDWWWCDDCCcCD.",
        ".......DDDDDCCCCCcD.",
        ".......DCcCCcCCCCD..",
        "........DDDDDDDDD...",
    ]
    stamp_ascii(g, 20, 30, cat_sprite)

    # === LIVING DETAIL 2: Folded Reading Glasses on Lower-Left Border Tiles (0,5)-(1,5) [25,26] ===
    # Placed at (4, 51), size 13x5 with clean dark slate halo so frames & lenses pop off the border!
    fill_rect(g, 3, 50, 15, 7, "B")
    glasses_sprite = [
        "..DDD...DDD..",
        ".DDDD...DDDD.",
        "DWWWDDDDDWWWD",
        "DWWwDD.DDWWwD",
        ".DDDD...DDDD.",
    ]
    stamp_ascii(g, 4, 51, glasses_sprite)

    # Mark glasses dark rims ('D') as '1' and lenses ('W'/'w') as '0' in monochrome so glasses silhouette reads cleanly!
    overrides: dict[tuple[int, int], str] = {}
    for dy, row in enumerate(glasses_sprite):
        for dx, ch in enumerate(row):
            if ch == "D":
                overrides[(4 + dx, 51 + dy)] = "1"
            elif ch in ("W", "w"):
                overrides[(4 + dx, 51 + dy)] = "0"

    color_grid = to_strings(g)
    # Cat coat ('C'), tabby stripes ('c'), ivory paw ('W'), wool accents ('R','G','P') read crisply
    dark_keys = {"R", "W", "G", "P", "C", "c"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)

    return PieceSpec(
        id="cat-rug-02",
        season=1,
        order_index=3,
        kind="giant_textile",
        category="carpet",
        title={"en": "Afternoon Cat Carpet", "tr": "Kedi Uyuyan Salon Halısı"},
        subtitle={
            "en": "Sleeping ginger cat & glasses",
            "tr": "Uyuyan sarman ve gözlük",
        },
        hem_ticket={
            "en": "We waited half an hour for the ginger cat to wake before washing; reading glasses turned up in the fringe.",
            "tr": "Yıkamadan önce yarım saat sarman kedinin uyanmasını bekledik; gözlük de saçakların arasından çıktı.",
        },
        story_details=[
            {
                "label": {"en": "Sleeping Ginger Cat", "tr": "Uyuyan Sarman Kedi"},
                "description": {
                    "en": "A curled-up tabby sleeping soundly across the warm edge of the medallion.",
                    "tr": "Halı göbeğinin sıcak kenarına kıvrılmış uyuyan sarman kedi.",
                },
                "tiles": [17, 18, 22, 23],
            },
            {
                "label": {"en": "Dropped Reading Glasses", "tr": "Unutulan Gözlük"},
                "description": {
                    "en": "Wire-rimmed reading glasses tucked right beside the lower-left border.",
                    "tr": "Alt sol kenar bordürünün yanına düşmüş okuma gözlüğü.",
                },
                "tiles": [25, 26],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )
