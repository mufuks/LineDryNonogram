"""Piece 09: Sunlit Usak Carpet (50x60 = 30 tiles) — Warm crimson-madder Star-Usak with diagonal afternoon sunbeam, airy B&W star echoes, clean tea ring, and authentic frayed warp threads."""

from __future__ import annotations

from tools.grid_utils import (
    apply_sunbeam_map,
    derive_solve_mask,
    fill_rect,
    make_blank,
    set_px,
    stamp_ascii,
    to_strings,
)
from tools.solver import PieceSpec
from tools.tile_tightener import tighten_giant_empty_lines


def build_usak_rug_07() -> PieceSpec:
    width, height = 50, 60
    g = make_blank(width, height, "d")

    # Top & bottom bare floor margin with warm ivory wool fringe tassels
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "w")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "w")

    # Full-width outer warm walnut selvedge & ochre-crimson outer guard
    fill_rect(g, 0, 2, width, height - 4, "d")
    fill_rect(g, 2, 3, width - 4, height - 6, "o")
    for x in range(3, width - 3, 2):
        set_px(g, x, 3, "W" if x % 4 == 1 else "r")
        set_px(g, x, height - 4, "W" if x % 4 == 1 else "r")
    for y in range(4, height - 4, 2):
        set_px(g, 2, y, "W" if y % 4 == 0 else "r")
        set_px(g, width - 3, y, "W" if y % 4 == 0 else "r")

    # Wide Deep Pine & Sage Botanical Vine-Scroll Border (7px palmette rhythm)
    fill_rect(g, 3, 4, width - 6, height - 8, "W")
    fill_rect(g, 4, 5, width - 8, height - 10, "s")
    for x in range(5, width - 5):
        set_px(g, x, 7, "S")
        set_px(g, x, height - 8, "S")
    for y in range(7, height - 7):
        set_px(g, 6, y, "S")
        set_px(g, width - 7, y, "S")

    for x in range(7, width - 6, 7):
        for cy in (7, height - 8):
            fill_rect(g, x - 2, cy - 1, 5, 3, "G")
            fill_rect(g, x - 1, cy - 2, 3, 5, "o")
            set_px(g, x, cy, "R")
            set_px(g, x - 1, cy, "W")
            set_px(g, x + 1, cy, "W")
            set_px(g, x, cy - 1, "G")
            set_px(g, x, cy + 1, "G")
    for y in range(12, height - 11, 7):
        for cx in (6, width - 7):
            fill_rect(g, cx - 1, y - 2, 3, 5, "G")
            fill_rect(g, cx - 2, y - 1, 5, 3, "o")
            set_px(g, cx, y, "R")
            set_px(g, cx, y - 1, "W")
            set_px(g, cx, y + 1, "W")
            set_px(g, cx - 1, y, "G")
            set_px(g, cx + 1, y, "G")

    # Inner deep indigo & gold reciprocal guard
    fill_rect(g, 9, 10, width - 18, height - 20, "W")
    fill_rect(g, 10, 11, width - 20, height - 22, "B")
    for x in range(11, width - 11, 3):
        set_px(g, x, 11, "G")
        set_px(g, x, height - 12, "G")
    for y in range(12, height - 12, 3):
        set_px(g, 10, y, "G")
        set_px(g, width - 11, y, "G")

    # Lush Madder Brick Red Usak Wool Field with subtle Deep Madder ('r') hand-knotted weave texture
    fill_rect(g, 11, 12, width - 22, height - 24, "R")
    for y in range(12, height - 12):
        for x in range(11, width - 11):
            if (x + y) % 5 == 0 or (y % 4 == 0 and x % 3 == 0):
                set_px(g, x, y, "r")

    # Delicate Usak golden-ivory floral stars scattered rhythmically across the crimson field
    for y in range(15, height - 14, 6):
        for x in range(14, width - 14, 7):
            set_px(g, x, y, "W")
            set_px(g, x - 1, y, "G")
            set_px(g, x + 1, y, "G")
            set_px(g, x, y - 1, "o")
            set_px(g, x, y + 1, "o")

    # Four grand Usak stepped indigo & gold corner quarter-medallions
    for sx, sy, dx, dy in ((11, 12, 1, 1), (38, 12, -1, 1), (11, 47, 1, -1), (38, 47, -1, -1)):
        for i in range(9):
            for j in range(9 - i):
                if i + j == 8:
                    ch = "W"
                elif i + j == 7:
                    ch = "G"
                elif (i + j) % 3 == 0:
                    ch = "o"
                elif i % 2 == 1 and j % 2 == 1:
                    ch = "R"
                else:
                    ch = "B"
                set_px(g, sx + dx * i, sy + dy * j, ch)

    # Iconic 8-Lobed Anatolian Star-Usak Central Medallion centered at (24.5, 29.5)
    cx, cy = 24.5, 29.5
    medallion_o_ring: set[tuple[int, int]] = set()
    medallion_lobe_echoes: set[tuple[int, int]] = set()
    for r in range(14, 46):
        for c in range(12, 38):
            dx = abs(c - cx)
            dy = abs(r - cy)
            d_star = min(dx * 1.05 + dy * 0.85, max(dx * 1.15, dy * 0.92) + 2.8)
            if d_star <= 13.4:
                g[r][c] = "W"
            if d_star <= 12.1:
                g[r][c] = "B"
                # Carve symmetric woven 1px eyelet echoes inside the thick indigo star lobes for airy B&W craft!
                if 10.1 <= d_star <= 11.3 and ((int(dx) + int(dy)) % 2 == 0):
                    medallion_lobe_echoes.add((c, r))
            if d_star <= 9.6:
                g[r][c] = "o"
                medallion_o_ring.add((c, r))
            if d_star <= 8.0:
                g[r][c] = "G"
                medallion_o_ring.discard((c, r))
            if d_star <= 5.4:
                g[r][c] = "R"
            if d_star <= 3.8:
                g[r][c] = "W"
            if d_star <= 2.2:
                g[r][c] = "B"
            if d_star <= 1.1:
                g[r][c] = "G"

    # === LIVING DETAIL 2: Soft Broken Circular Dried Tea-Ring Stain on Open Lower-Right Crimson Field (Tile 18) ===
    tea_ring = [
        ".ddd.",
        "drRrd",
        "dRRRd",
        "drRrd",
        ".drd.",
    ]
    stamp_ascii(g, 33, 35, tea_ring)

    # === LIVING DETAIL 3: Authentic Frayed Bottom-Left Warp Threads (Tile 25: (0,5), cols 0..9, rows 55..59) ===
    # Crisp angled worn hem with distinct alternating 1px vertical trailing warp threads of staggered lengths (zero floating crumbs!)
    frayed_corner = [
        "XdWWdddddd",
        "XWXWdddddd",
        "XWXWXWXWdd",
        "XWXwXWXwXW",
        "XXXwXXXwXX",
    ]
    stamp_ascii(g, 0, 55, frayed_corner)

    overrides: dict[tuple[int, int], str] = {}
    # Crisp monochrome breathing details: beaded ivory guard pinstripes (7px vine ties) separating outer guard, sage border & field!
    for x in range(3, width - 3):
        bead = "1" if x % 7 == 0 else "0"
        overrides[(x, 4)] = bead
        overrides[(x, height - 5)] = bead
    for y in range(4, height - 4):
        bead = "1" if y % 7 == 0 else "0"
        overrides[(3, y)] = bead
        overrides[(width - 4, y)] = bead
    for x in range(9, width - 9):
        bead = "1" if x % 7 == 3 else "0"
        overrides[(x, 10)] = bead
        overrides[(x, height - 11)] = bead
    for y in range(10, height - 10):
        bead = "1" if y % 7 == 3 else "0"
        overrides[(9, y)] = bead
        overrides[(width - 10, y)] = bead
    # Hollow corner eyelets inside the 4 border corners
    for cx_c, cy_c in ((6, 7), (43, 7), (6, 52), (43, 52)):
        set_px(g, cx_c, cy_c, "R")
        overrides[(cx_c, cy_c)] = "0"
    # Crisp diagonal ivory ('0') relief edges on the 4 corner quarter-medallions
    for sx, sy, dx, dy in ((11, 12, 1, 1), (38, 12, -1, 1), (11, 47, 1, -1), (38, 47, -1, -1)):
        for i in range(9):
            for j in range(9 - i):
                if i + j == 8:
                    overrides[(sx + dx * i, sy + dy * j)] = "0"
    # Hollow out burnished-ochre ring AND symmetric indigo lobe eyelet echoes inside central Star-Usak medallion!
    for coord in medallion_o_ring:
        overrides[coord] = "0"
    for coord in medallion_lobe_echoes:
        overrides[coord] = "0"
    # Clean soft circular tea ring in monochrome (tiny top/bottom breaks make it unmistakably a ring!)
    for dy, row in enumerate(tea_ring):
        for dx, ch in enumerate(row):
            if ch == "d":
                overrides[(33 + dx, 35 + dy)] = "1"
            elif ch in ("r", "R"):
                overrides[(33 + dx, 35 + dy)] = "0"
    # Clear any stray bottom pixel right beneath the tea ring
    overrides[(34, 40)] = "0"
    overrides[(35, 40)] = "0"
    # Crisp staggered vertical warp threads in frayed bottom-left corner (row 55..59, cols 0..9)
    for dy, row in enumerate(frayed_corner):
        for dx, ch in enumerate(row):
            if ch in ("W", "w"):
                overrides[(dx, 55 + dy)] = "1"
            elif ch in ("X", "d"):
                overrides[(dx, 55 + dy)] = "0"
    # Keep outer crimson-gold guard running right up to the frayed hem cut on row 56
    for x in range(4, 10):
        set_px(g, x, 56, "o" if x % 2 == 0 else "W")
        overrides[(x, 56)] = "1"

    base_color_grid = to_strings(g)
    # Woven overlock stitch along outer walnut selvedge (skipping frayed bottom-left corner)
    for y in range(2, height - 2):
        if y < 55 and (1, y) not in overrides and base_color_grid[y][1] != "X":
            overrides[(1, y)] = "1" if y % 3 != 0 else "0"
        if (width - 2, y) not in overrides and base_color_grid[y][width - 2] != "X":
            overrides[(width - 2, y)] = "1" if y % 3 != 0 else "0"
    for x in range(1, width - 1):
        if (x, 2) not in overrides and base_color_grid[2][x] != "X":
            overrides[(x, 2)] = "1" if x % 3 != 0 else "0"
        if x >= 10 and (x, height - 3) not in overrides and base_color_grid[height - 3][x] != "X":
            overrides[(x, height - 3)] = "1" if x % 3 != 0 else "0"
    dark_keys = {"W", "w", "G", "o", "B", "S"}
    solve_mask = derive_solve_mask(base_color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(base_color_grid, solve_mask)

    # === LIVING DETAIL 1: Diagonal Afternoon Window Sunbeam (Preserving breathtaking sunlit Color artwork!) ===
    def in_sunbeam(x: int, y: int) -> bool:
        if x < 1 or x >= width - 1 or y < 2 or y >= height - 2:
            return False
        s_val = x + y
        in_upper_pane = 37 <= s_val <= 50
        in_lower_pane = 54 <= s_val <= 66
        return (in_upper_pane or in_lower_pane) and (10 <= x <= 48) and (3 <= y <= 41)

    sun_remap = {
        "R": "P",
        "r": "R",
        "B": "b",
        "s": "S",
        "S": "t",
        "o": "G",
        "G": "g",
        "w": "W",
        "d": "f",
    }
    apply_sunbeam_map(g, in_sunbeam, sun_remap)

    color_grid = to_strings(g)
    sunbeam_tiles = sorted(
        {
            (y // 10) * (width // 10) + (x // 10)
            for y in range(height)
            for x in range(width)
            if color_grid[y][x] != base_color_grid[y][x]
        }
    )

    return PieceSpec(
        id="usak-rug-07",
        season=1,
        order_index=14,
        kind="giant_textile",
        category="carpet",
        title={
            "en": "Sunlit Usak Carpet",
            "tr": "Güneş Vuran Uşak Halısı",
            "de": "Sonnenbeschienener Uschak-Teppich",
        },
        subtitle={
            "en": "Afternoon window sunbeam & tea ring",
            "tr": "İkindi güneşi şeridi ve çay izi",
            "de": "Nachmittagssonne & getrockneter Teering",
        },
        hem_ticket={
            "en": "Years of afternoon sun faded a diagonal pane across the wool; even the old tea ring softened with it.",
            "tr": "Pencere önünde yıllarca ikindi güneşi yemiş; bir şeridi açılmış, ucundaki çay lekesi bile solmuş.",
            "de": "Jahrelange Nachmittagssonne bleichte einen schrägen Fensterstreifen in die Wolle; selbst der alte Teering wurde dabei blasser.",
        },
        story_details=[
            {
                "label": {
                    "en": "Afternoon Window Sunbeam",
                    "tr": "İkindi Güneşi Şeridi",
                    "de": "Nachmittagssonnenstreifen",
                },
                "description": {
                    "en": "Two warm diagonal window panes split by a mullion shadow gently bleach the crimson wool.",
                    "tr": "Pencere kayıt gölgesiyle ikiye bölünen ikindi güneşi kızıl yünü çaprazlamasına aydınlatıyor.",
                    "de": "Zwei schräge Lichtfelder, geteilt vom Schatten des Fensterkreuzes, hellen die rote Wolle sanft auf.",
                },
                "tiles": sunbeam_tiles,
            },
            {
                "label": {
                    "en": "Dried Tea Ring",
                    "tr": "Eski Çay İzi",
                    "de": "Alter Teering",
                },
                "description": {
                    "en": "A faint dark circular teacup stain dried deep into the lower-right crimson pile.",
                    "tr": "Alt sağ kızıl zeminde kurumuş yuvarlak bir çay bardağı halkası duruyor.",
                    "de": "Ein dunkler, runder Tassenabdruck, tief im rechten unteren Flor eingetrocknet.",
                },
                "tiles": [18],
            },
            {
                "label": {
                    "en": "Frayed Corner Fringe",
                    "tr": "Çözülen Köşe Püskülü",
                    "de": "Ausgefranste Ecke",
                },
                "description": {
                    "en": "Staggered unraveled vertical warp threads along the bottom-left worn hem.",
                    "tr": "Sol alt köşede aşınmış kenardan sarkan boy boy çözgü püskül ipleri.",
                    "de": "Ungleichmäßig gelöste Kettfäden hängen am abgenutzten linken unteren Saum herab.",
                },
                "tiles": [25],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/usak-rug-07.webp",
    )
