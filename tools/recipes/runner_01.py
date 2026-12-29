"""Piece 01: Hallway Runner (40x60 = 24 tiles) — Crimson-wine Anatolian runner with organic iron burn patch and curved house slipper."""

from __future__ import annotations

from tools.grid_utils import (
    derive_solve_mask,
    fill_rect,
    make_blank,
    set_px,
    stamp_ascii,
    stamp_with_shadow,
    to_strings,
)
from tools.solver import PieceSpec
from tools.tile_tightener import tighten_giant_empty_lines


def build_runner_01() -> PieceSpec:
    width, height = 40, 60
    g = make_blank(width, height, "d")

    # Top & bottom bare floor margin with warm ivory braided wool fringe tassels
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "w")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "w")

    # Outer warm walnut selvedge (full width 0..39, zero stray outer red pixels!) + indigo & ochre guard
    fill_rect(g, 0, 2, width, height - 4, "d")
    fill_rect(g, 2, 3, width - 4, height - 6, "B")
    for x in range(3, width - 3, 2):
        set_px(g, x, 3, "G" if x % 4 == 3 else "W")
        set_px(g, x, height - 4, "G" if x % 4 == 3 else "W")
    for y in range(4, height - 4, 2):
        set_px(g, 2, y, "G" if y % 4 == 0 else "W")
        set_px(g, width - 3, y, "G" if y % 4 == 0 else "W")

    # Wide contrasting Deep Indigo main border with 7px-period Anatolian star cartouches
    fill_rect(g, 3, 4, width - 6, height - 8, "W")
    fill_rect(g, 4, 5, width - 8, height - 10, "B")
    for y in range(5, height - 5):
        for x in range(4, width - 4):
            if (x < 9 or x >= width - 9 or y < 10 or y >= height - 10) and (x + y) % 4 == 0:
                set_px(g, x, y, "b")

    # Top & bottom cartouches (7px non-10-divisible repeat)
    for x in range(6, width - 5, 7):
        for cy in (7, height - 8):
            fill_rect(g, x - 1, cy - 1, 3, 3, "G")
            set_px(g, x, cy, "R")
            set_px(g, x - 2, cy, "W")
            set_px(g, x + 2, cy, "W")
            set_px(g, x, cy - 2, "P")
            set_px(g, x, cy + 2, "P")
            set_px(g, x - 1, cy - 1, "o")
            set_px(g, x + 1, cy + 1, "o")

    # Left & right vertical cartouches (7px repeat)
    for y in range(12, height - 11, 7):
        for cx in (6, width - 7):
            fill_rect(g, cx - 1, y - 1, 3, 3, "G")
            set_px(g, cx, y, "R")
            set_px(g, cx, y - 2, "W")
            set_px(g, cx, y + 2, "W")
            set_px(g, cx - 2, y, "P")
            set_px(g, cx + 2, y, "P")
            set_px(g, cx - 1, y - 1, "o")
            set_px(g, cx + 1, y + 1, "o")

    # Inner beaded guard frame (period 3 ochre/ivory beads on deep indigo)
    fill_rect(g, 9, 10, width - 18, height - 20, "B")
    for x in range(10, width - 10):
        ch = "W" if x % 3 == 0 else ("G" if x % 3 == 1 else "B")
        set_px(g, x, 10, ch)
        set_px(g, x, height - 11, ch)
    for y in range(11, height - 11):
        ch = "W" if y % 3 == 0 else ("G" if y % 3 == 1 else "B")
        set_px(g, 9, y, ch)
        set_px(g, width - 10, y, ch)

    # Rich Madder Crimson-Wine interior wool field (distinct from indigo carpets!)
    fill_rect(g, 10, 11, width - 20, height - 22, "R")
    for y in range(11, height - 11):
        for x in range(10, width - 10):
            near_edge = (x in (10, 11, width - 11, width - 12)) or (y in (11, 12, height - 12, height - 13))
            if near_edge or (y % 3 == 0 and (x + y) % 2 == 0):
                set_px(g, x, y, "r")

    # Clean stepped Anatolian filler rosettes flanking the medallions (with crisp B&W center eye!)
    for sy in (29,):
        for sx in (13, 26):
            fill_rect(g, sx - 1, sy - 1, 3, 3, "G")
            set_px(g, sx, sy, "W")
            set_px(g, sx - 1, sy - 1, "R")
            set_px(g, sx + 1, sy - 1, "R")
            set_px(g, sx - 1, sy + 1, "R")
            set_px(g, sx + 1, sy + 1, "R")
    for sy in (14, 45):
        for sx in (19, 20):
            set_px(g, sx, sy, "G")
            set_px(g, sx, sy - 1 if sy == 14 else sy + 1, "W")

    # Four stepped Deep Indigo corner spandrels edged in ivory & gold
    for sx, sy, dx, dy in ((10, 11, 1, 1), (29, 11, -1, 1), (10, 48, 1, -1), (29, 48, -1, -1)):
        for i in range(6):
            for j in range(6 - i):
                if i + j == 5:
                    ch = "W"
                elif i + j == 4:
                    ch = "G"
                elif (i + j) % 2 == 0:
                    ch = "B"
                else:
                    ch = "b"
                set_px(g, sx + dx * i, sy + dy * j, ch)

    # Two grand linked hooked Anatolian medallions at y=21 and y=38
    for cy in (21, 38):
        cx = 19.5
        for r in range(cy - 8, cy + 9):
            for c in range(11, 29):
                d = abs(c - cx) + abs(r - cy)
                if d <= 8.2:
                    g[r][c] = "W"
                if d <= 7.0:
                    g[r][c] = "B"
                if d <= 5.2:
                    g[r][c] = "o"
                if d <= 4.1:
                    g[r][c] = "G"
                if d <= 2.4:
                    g[r][c] = "W"
                if d <= 1.2:
                    g[r][c] = "R"
        # Stepped Anatolian diamond hooks on medallion shoulders
        for hx in (12, 27):
            set_px(g, hx, cy - 1, "W")
            set_px(g, hx, cy, "G")
            set_px(g, hx, cy + 1, "W")

    # Central symmetrical octagonal clasp linking the two medallions (clean symmetric center jewel!)
    fill_rect(g, 17, 28, 6, 4, "B")
    fill_rect(g, 18, 28, 4, 4, "W")
    fill_rect(g, 18, 29, 4, 2, "G")
    set_px(g, 19, 29, "R")
    set_px(g, 20, 29, "R")
    set_px(g, 19, 30, "R")
    set_px(g, 20, 30, "R")

    overrides: dict[tuple[int, int], str] = {}

    # Inside the crimson interior field (10..29, 11..48), indigo medallions & spandrels read boldly as '1',
    # while burnished ochre inner rings ('o') read as '0' for layered monochrome depth!
    for y in range(11, 49):
        for x in range(10, 30):
            ch = g[y][x]
            if ch in ("B", "b"):
                overrides[(x, y)] = "1"
            elif ch == "o":
                overrides[(x, y)] = "0"
    # Punch crisp white ('0') center eyes in the two flanking crimson-waist crosses
    overrides[(13, 29)] = "0"
    overrides[(26, 29)] = "0"

    # === LIVING DETAIL 1: Angled Top-Down Sage Knitted House Slipper at Tile 0 (0,0) ===
    slipper = [
        ".ddd.....",
        "dWWWd....",
        "dWddWd...",
        "dWSSWWd..",
        ".dSSSSWd.",
        "..dSssSWd",
        "..dSSSWWd",
        "...ddddd.",
    ]
    stamp_with_shadow(g, 1, 2, slipper, shadow_code="d", shadow_offset=(0, 1))
    for dy, row in enumerate(slipper):
        for dx, ch in enumerate(row):
            if ch != ".":
                overrides[(1 + dx, 2 + dy)] = "1" if ch in ("W", "S", "s") else "0"
    # Remove stray orphan 1px dot under slipper heel at (2, 9)
    overrides[(2, 9)] = "0"

    # === LIVING DETAIL 2: Clean Stitched Curtain Patch over Coal-Iron Scorch at Tiles 19 & 23 ===
    # Tapered dark scorch halo strictly within x >= 30 (never spills left to col 29!)
    scorch_shape = [
        "...dddd..",
        ".ddDDDDd.",
        "dDDDDDDDd",
        "dDDDDDDDd",
        "dDDDDDDDd",
        "dDDDDDDDd",
        "dDDDDDDDd",
        "dDDDDDDDd",
        ".dDDDDDd.",
        "..ddddd..",
    ]
    stamp_ascii(g, 30, 47, scorch_shape)
    # Clean handmade stitched border + light interior with crisp central stripe!
    patch = [
        "WWgWgWW",
        "WgggggW",
        "gPPPPPg",
        "WgggggW",
        "gtttttg",
        "WgggggW",
        "WWgWgWW",
    ]
    stamp_ascii(g, 31, 48, patch)
    for dy in range(10):
        for dx in range(9):
            px, py = 30 + dx, 47 + dy
            ch = g[py][px]
            if ch in ("W", "P", "t"):
                overrides[(px, py)] = "1"
            else:
                overrides[(px, py)] = "0"
    # Keep bottom outer runner guard clean right below the patch on row 56 without jagged cuts!
    for x in range(30, 38):
        set_px(g, x, 56, "G" if x % 4 == 3 else ("W" if x % 2 == 1 else "B"))
        overrides[(x, 56)] = "1" if x % 2 == 1 else "0"
    # Blend bottom-left scorch corner cleanly into dark shadow on row 55 (kills tile 23's 2x2 corner swap!)
    set_px(g, 30, 55, "d")
    overrides[(30, 55)] = "0"

    color_grid = to_strings(g)
    # Woven overlock stitch along inner walnut selvedge rails (cols 1 & 38) so side edge tiles never have 2 dead [0] cols
    for y in range(3, height - 3):
        for sx in (1, width - 2):
            if (sx, y) not in overrides and color_grid[y][sx] != "X":
                overrides[(sx, y)] = "1" if y % 5 != 1 else "0"
    dark_keys = {"W", "w", "G", "o", "P", "S", "s"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask)

    return PieceSpec(
        id="runner-01",
        season=1,
        order_index=2,
        kind="giant_textile",
        category="runner",
        title={"en": "Hallway Runner", "tr": "Koridor Yolluğu", "de": "Flurläufer"},
        subtitle={
            "en": "Iron-burn patch & kicked slipper",
            "tr": "Ütü yanığı yaması ve tek terlik",
            "de": "Bügelfleck-Flicken & abgestreifter Pantoffel",
        },
        hem_ticket={
            "en": "Someone set the coal iron down and forgot; a striped curtain scrap patches the burn.",
            "tr": "Kömürlü ütüyü dalgınlıkla bırakmışlar; yanığı kapatmak için eski perdeden kare yama dikilmiş.",
            "de": "Jemand stellte das Kohlebügeleisen ab und vergaß es; ein gestreifter Vorhangrest flickt den Brandfleck.",
        },
        story_details=[
            {
                "label": {
                    "en": "Kicked House Slipper",
                    "tr": "Kenarda Kalmış Tek Terlik",
                    "de": "Abgestreifter Hauspantoffel",
                },
                "description": {
                    "en": "A cozy sage knitted slipper kicked diagonally onto the top-left fringe corner.",
                    "tr": "Sol üst saçak köşesinde çapraz duran adaçayı yeşili örgü ev terliği.",
                    "de": "Ein salbeigrüner Strickpantoffel, schräg in die obere linke Fransenecke geschoben.",
                },
                "tiles": [0],
            },
            {
                "label": {
                    "en": "Iron Burn & Curtain Patch",
                    "tr": "Ütü Yanığı ve Perde Yaması",
                    "de": "Brandfleck & Vorhangflicken",
                },
                "description": {
                    "en": "A horizontally striped curtain scrap tacked in ivory yarn over an organic coal-iron scorch mark.",
                    "tr": "Kömürlü ütü yanığının üstüne beyaz teğellerle tutturulmuş çizgili perde yaması.",
                    "de": "Ein gestreiftes Stück Vorhangstoff, mit elfenbeinfarbenem Garn über den Brandfleck geheftet.",
                },
                "tiles": [19, 23],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/runner-01.webp",
    )
