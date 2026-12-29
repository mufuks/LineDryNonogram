"""Piece 17: Upstairs Parlor Carpet (50x70 = 35 tiles) — Season 1 Climax heirloom carpet with concrete-pillar cutout and curved parked house slippers."""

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


def build_family_carpet_06() -> PieceSpec:
    width, height = 50, 70
    g = make_blank(width, height, "D")

    # Top & bottom bare floor margins with double-tone ivory/cream braided wool fringes
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "w")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "w")

    # Full-width outer charcoal selvedge (0..49) & royal crimson-gold outer guard (period 3)
    fill_rect(g, 0, 2, width, height - 4, "D")
    fill_rect(g, 2, 3, width - 4, height - 6, "R")
    for i in range(3, width - 3, 3):
        set_px(g, i, 3, "G")
        set_px(g, i, height - 4, "G")
    for i in range(4, height - 4, 3):
        set_px(g, 2, i, "G")
        set_px(g, width - 3, i, "G")

    # Regal Deep-Wine Floral Meander Main Border (distinct from cat-rug-02's indigo border! 7px rosette period)
    fill_rect(g, 3, 4, width - 6, height - 8, "W")
    fill_rect(g, 4, 5, width - 8, height - 10, "r")
    # Subtle golden meander vine connecting the border rosettes
    for x in range(5, width - 5):
        if x % 2 == 0:
            set_px(g, x, 7, "o")
            set_px(g, x, height - 8, "o")
    for y in range(7, height - 7):
        if y % 2 == 0:
            set_px(g, 7, y, "o")
            set_px(g, width - 8, y, "o")

    for x in range(7, width - 7, 7):
        for cy in (7, height - 8):
            fill_rect(g, x - 2, cy - 2, 5, 5, "B")
            set_px(g, x - 2, cy - 2, "r")
            set_px(g, x + 2, cy - 2, "r")
            set_px(g, x - 2, cy + 2, "r")
            set_px(g, x + 2, cy + 2, "r")
            fill_rect(g, x - 1, cy - 1, 3, 3, "W")
            set_px(g, x, cy, "G")
            set_px(g, x - 2, cy, "G")
            set_px(g, x + 2, cy, "G")
    for y in range(13, height - 13, 7):
        for cx in (7, width - 8):
            fill_rect(g, cx - 2, y - 2, 5, 5, "B")
            set_px(g, cx - 2, y - 2, "r")
            set_px(g, cx + 2, y - 2, "r")
            set_px(g, cx - 2, y + 2, "r")
            set_px(g, cx + 2, y + 2, "r")
            fill_rect(g, cx - 1, y - 1, 3, 3, "W")
            set_px(g, cx, y, "G")
            set_px(g, cx, y - 2, "G")
            set_px(g, cx, y + 2, "G")

    # Inner ornate double guard stripe (ivory + gold-beaded madder)
    fill_rect(g, 10, 11, width - 20, height - 22, "W")
    fill_rect(g, 11, 12, width - 22, height - 24, "R")
    for x in range(12, width - 12, 3):
        set_px(g, x, 12, "G")
        set_px(g, x, height - 13, "G")
    for y in range(13, height - 13, 3):
        set_px(g, 11, y, "G")
        set_px(g, width - 12, y, "G")
    fill_rect(g, 12, 13, width - 24, height - 26, "B")

    # Subtle Dusty Slate ('b') woven hand-knotted diamond sheen inside the deep indigo parlor field
    for y in range(13, height - 13):
        for x in range(12, width - 12):
            if (x + y) % 5 == 0 or (x - y) % 5 == 0:
                set_px(g, x, y, "b")

    # Clean symmetrical weaver star crosses flanking the indigo field (anchored cleanly with zero float ambiguity!)
    for sy in (22, 47):
        for sx in (15, 34):
            fill_rect(g, sx - 1, sy - 1, 3, 3, "G")
            set_px(g, sx, sy, "B")
            set_px(g, sx - 2, sy, "W")
            set_px(g, sx + 2, sy, "W")
            set_px(g, sx, sy - 2, "P")
            set_px(g, sx, sy + 2, "P")
    for sy in (34,):
        for sx in (15, 34):
            set_px(g, sx, sy, "G")
            set_px(g, sx - 1, sy, "P")
            set_px(g, sx + 1, sy, "P")
            set_px(g, sx, sy - 1, "W")
            set_px(g, sx, sy + 1, "W")
    for sy in (28, 41):
        for sx in (14, 35):
            set_px(g, sx, sy, "W")
            set_px(g, sx - 1, sy, "G")
            set_px(g, sx + 1, sy, "G")
            set_px(g, sx, sy - 1, "P")
            set_px(g, sx, sy + 1, "P")

    # Four grand stepped heirloom corner spandrels with wine & gold depth
    for sx, sy, dx, dy in ((12, 13, 1, 1), (37, 13, -1, 1), (12, 56, 1, -1), (37, 56, -1, -1)):
        for i in range(9):
            for j in range(9 - i):
                if i + j == 8:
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

    # Grand triple-nested heirloom medallion centered at (24.5, 34.5) with hue-shifted shading
    cx, cy = 24.5, 34.5
    for r in range(19, 51):
        for c in range(13, 37):
            d = abs(c - cx) * 1.15 + abs(r - cy) * 0.85
            if d <= 13.0:
                g[r][c] = "W"
            if d <= 11.8:
                g[r][c] = "R" if (r + c) % 3 != 0 else "r"
            if d <= 9.2:
                g[r][c] = "d"
            if d <= 8.0:
                g[r][c] = "G" if r <= 34 else "o"
            if d <= 5.4:
                g[r][c] = "W"
            if d <= 4.0:
                g[r][c] = "B"
            if d <= 2.4:
                g[r][c] = "R"
            if d <= 1.2:
                g[r][c] = "G"

    # Stepped golden heirloom hooks anchored onto the medallion shoulders
    for hx, hy in (
        (17, 26), (18, 26), (19, 26),
        (17, 43), (18, 43), (19, 43),
        (30, 26), (31, 26), (32, 26),
        (30, 43), (31, 43), (32, 43),
    ):
        set_px(g, hx, hy, "G")

    # Ornate top & bottom pendant finials (salbek)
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

    overrides: dict[tuple[int, int], str] = {}

    # Crisp monochrome breathing details: beaded ivory guard pinstripes (2px woven ties) + hollow jewel eyes inside border rosettes!
    for x in range(3, width - 3):
        bead = "1" if x % 7 in (0, 1) else "0"
        overrides[(x, 4)] = bead
        overrides[(x, height - 5)] = bead
    for y in range(4, height - 4):
        bead = "1" if y % 7 in (0, 1) else "0"
        overrides[(3, y)] = bead
        overrides[(width - 4, y)] = bead
    for x in range(10, width - 10):
        bead = "1" if x % 6 in (1, 2) else "0"
        overrides[(x, 11)] = bead
        overrides[(x, height - 12)] = bead
    for y in range(11, height - 11):
        bead = "1" if y % 6 in (1, 2) else "0"
        overrides[(10, y)] = bead
        overrides[(width - 11, y)] = bead
    for x in range(7, width - 7, 7):
        for cy in (7, height - 8):
            overrides[(x, cy)] = "0"
            overrides[(x - 1, cy - 1)] = "0"
            overrides[(x + 1, cy + 1)] = "0"
    for y in range(13, height - 13, 7):
        for cx in (7, width - 8):
            overrides[(cx, y)] = "0"
            overrides[(cx - 1, y - 1)] = "0"
            overrides[(cx + 1, y + 1)] = "0"
    # Diagonal ivory breathing line along the 4 heirloom corner spandrels
    for sx, sy, dx, dy in ((12, 13, 1, 1), (37, 13, -1, 1), (12, 56, 1, -1), (37, 56, -1, -1)):
        for i in range(9):
            for j in range(9 - i):
                if i + j == 8:
                    overrides[(sx + dx * i, sy + dy * j)] = "0"

    # === LIVING DETAIL 1: Tile 4 (4,0) — Tactile 6x6 Concrete Pillar Corner Cutout + Hand-Whipped Overlock Stitches ===
    fill_rect(g, 44, 0, 6, 6, "X")
    for r in range(0, 7):
        set_px(g, 43, r, "G" if r % 2 == 0 else "W")
        set_px(g, 42, r, "o" if r % 2 == 0 else "d")
    for c in range(43, 50):
        set_px(g, c, 6, "G" if c % 2 == 0 else "W")
        set_px(g, c, 7, "o" if c % 2 == 0 else "d")
    for r in range(0, 7):
        overrides[(43, r)] = "1"
        overrides[(42, r)] = "0"
    for c in range(43, 50):
        overrides[(c, 6)] = "1"
        overrides[(c, 7)] = "0"

    # === LIVING DETAIL 2: Tiles 33 & 34 (3,6)-(4,6) — Natural Staggered Pair of Rounded House Slippers ===
    # Clear any chopped half-rosette left of the slippers so zero ugly T-scrap remains on the wine border!
    fill_rect(g, 31, 60, 15, 6, "r")
    for cx_clr in range(31, 46):
        for cy_clr in range(60, 66):
            overrides[(cx_clr, cy_clr)] = "0"
    # Two cozy rounded top-down house slippers slightly staggered vertically (natural lived-in placement, zero padlocks!)
    slipper_one = [
        "..dd..",
        ".dWWd.",
        "dWddWd",
        "dWSSWd",
        "dSssSd",
        "dSSSSd",
        ".dSSd.",
        "..dd..",
    ]
    for sx_s, sy_s in ((34, 59), (41, 60)):
        stamp_with_shadow(g, sx_s, sy_s, slipper_one, shadow_code="d", shadow_offset=(1, 1), skip_shadow_on={"X"})
        for dy, row in enumerate(slipper_one):
            for dx, ch in enumerate(row):
                if ch != ".":
                    px, py = sx_s + dx, sy_s + dy
                    if g[py][px] != "X":
                        overrides[(px, py)] = "1" if ch in ("W", "S", "s") else "0"

    color_grid = to_strings(g)
    # Woven overlock stitch along outer charcoal selvedge (skipping pillar cutout & parked slippers)
    for y in range(3, height - 3):
        if (1, y) not in overrides and color_grid[y][1] != "X":
            overrides[(1, y)] = "1" if y % 5 != 1 else "0"
        if y >= 8 and (width - 2, y) not in overrides and color_grid[y][width - 2] != "X":
            overrides[(width - 2, y)] = "1" if y % 5 != 1 else "0"
    for x in range(1, width - 1):
        if x <= 41 and (x, 2) not in overrides and color_grid[2][x] != "X":
            overrides[(x, 2)] = "1" if x % 3 != 0 else "0"
        if x <= 32 and (x, height - 3) not in overrides and color_grid[height - 3][x] != "X":
            overrides[(x, height - 3)] = "1" if x % 3 != 0 else "0"
    # Border ground 'r' reads as '0' in monochrome while ivory/gold/blue rosettes & crimson field medallions pop crisply!
    dark_keys = {"R", "W", "w", "G", "o", "P", "S", "s"}
    # Keep crimson outer/inner border motifs & deep wine medallion rings crisp
    for y in range(5, height - 5):
        for x in range(4, width - 4):
            if (x < 10 or x >= width - 10 or y < 11 or y >= height - 11) and g[y][x] == "B":
                overrides.setdefault((x, y), "1")
    for y in range(19, 51):
        for x in range(13, 37):
            if g[y][x] == "r":
                overrides.setdefault((x, y), "1")

    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask)

    return PieceSpec(
        id="family-carpet-06",
        season=1,
        order_index=26,
        kind="giant_textile",
        category="carpet",
        title={
            "en": "Upstairs Parlor Carpet",
            "tr": "Üst Katın Salon Halısı",
            "de": "Wohnzimmerteppich von oben",
        },
        subtitle={
            "en": "Pillar corner cutout & parked slippers",
            "tr": "Kolon kesimi ve yan yana terlikler",
            "de": "Säulenausschnitt & abgestellte Pantoffeln",
        },
        hem_ticket={
            "en": "The heaviest bundle on the back rack had no name tag; the pillar notch in the corner gave away our own upstairs rug.",
            "tr": "Arka askıdaki en ağır bohçada isim yoktu; köşesindeki kolon kesiminden bizim üst katın halısı çıktı.",
            "de": "Das schwerste Bündel hinten hatte kein Namensschild; der Säulenausschnitt in der Ecke verriet unseren eigenen Teppich von oben.",
        },
        story_details=[
            {
                "label": {
                    "en": "Concrete Pillar Cutout",
                    "tr": "Beton Kolon Kesimi",
                    "de": "Betonsäulen-Ausschnitt",
                },
                "description": {
                    "en": "A square notch cut cleanly out of the top-right corner and hand-whipped in thick ochre yarn to fit the upstairs pillar.",
                    "tr": "Üst kattaki beton kolona uysun diye sağ üst köşesi kesilip kalın hardal iple elde overlok çekilmiş.",
                    "de": "Eine quadratische Aussparung in der rechten oberen Ecke, von Hand mit dickem Ockergarn umsäumt für die Säule im Obergeschoss.",
                },
                "tiles": [4],
            },
            {
                "label": {
                    "en": "Parked House Slippers",
                    "tr": "Yan Yana Ev Terlikleri",
                    "de": "Abgestellte Hauspantoffeln",
                },
                "description": {
                    "en": "A matching pair of cozy sage knitted slippers parked neatly side by side on the bottom-right fringe.",
                    "tr": "Alt sağ saçağın ucunda düzgünce yan yana bırakılmış bir çift örgü ev terliği.",
                    "de": "Ein Paar salbeigrüne Strickpantoffeln, ordentlich nebeneinander auf den rechten unteren Fransen abgestellt.",
                },
                "tiles": [33, 34],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/family-carpet-06.webp",
    )
