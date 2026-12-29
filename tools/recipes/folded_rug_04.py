"""Piece 07: Turned-Corner Kilim (40x60 = 24 tiles) — Authentic Anatolian flat-weave kilim with believable folded reverse weave, iron key, and envelope."""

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


def build_folded_rug_04() -> PieceSpec:
    width, height = 40, 60
    g = make_blank(width, height, "B")

    # Top & bottom bare floor margin with warm knotted kilim fringes
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "w")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "w")

    # Outer warm walnut selvedge
    fill_rect(g, 1, 2, width - 2, height - 4, "d")
    fill_rect(g, 2, 3, width - 4, height - 6, "B")

    # Braided Anatolian side guard stripes (7px non-10-divisible sawtooth rhythm)
    for y in range(3, height - 3):
        phase = (y + 1) % 7
        c_out = "R" if phase < 3 else ("r" if phase == 3 else "G")
        c_mid = "W" if phase in (1, 2, 5) else "B"
        c_in = "S" if phase in (0, 3, 4) else ("s" if phase == 6 else "B")
        set_px(g, 2, y, c_out)
        set_px(g, 3, y, c_mid)
        set_px(g, 4, y, c_in)
        set_px(g, width - 3, y, c_out)
        set_px(g, width - 4, y, c_mid)
        set_px(g, width - 5, y, c_in)

    # Authentic Anatolian flat-weave kilim bands (period 11 vertically -> never aligns with 10x10!)
    for y in range(4, height - 4):
        band_idx = (y - 4) // 11
        band = (y - 4) % 11
        for x in range(5, width - 5):
            if band == 0:
                # Su yolu (running water) narrow sawtooth divider (period 5 breaks tile-boundary 4-cell pairs!)
                g[y][x] = "G" if (x % 5 in (0, 1, 2)) else ("o" if x % 5 == 3 else "d")
            elif band == 10:
                g[y][x] = "W" if (x % 5 in (1, 2, 3)) else ("t" if x % 5 == 0 else "d")
            elif band in (1, 9):
                # Parmakli stepped chevron ridge
                zig = abs(((x + band_idx * 2) % 6) - 3)
                g[y][x] = "S" if zig <= 1 else ("s" if zig == 2 else "B")
            elif band in (2, 8):
                zig = abs(((x + band_idx * 2 + 3) % 6) - 3)
                g[y][x] = "t" if zig == 0 else ("R" if zig == 1 else "B")
            else:
                # Central slit-tapestry band (rows 3..7): nested pitrak stepped diamond lozenges (width 9, phase-offset +1)
                lx = (x - 4) % 9
                dy = abs(band - 5)
                dx = abs(lx - 4)
                dist = dx + dy
                even_band = band_idx % 2 == 0
                if dist == 0:
                    g[y][x] = "W"
                elif dist == 1:
                    g[y][x] = "G" if even_band else "P"
                elif dist == 2:
                    g[y][x] = "o" if even_band else "W"
                elif dist == 3:
                    g[y][x] = "R" if even_band else "S"
                elif dist == 4:
                    g[y][x] = "r" if even_band else "s"
                else:
                    g[y][x] = "B"

    # === LIVING DETAIL: Dog-Eared Folded Bottom-Left Corner across Tiles 16, 17, 20, 21 ===
    fold_k = 42
    overrides: dict[tuple[int, int], str] = {}

    for y in range(40, height):
        for x in range(0, 20):
            if y - x > fold_k:
                # Exposed warm wood floorboards with wide vertical planks (seams at x=1, x=10; horizontal butt-joint at y=58 on left plank only so key & envelope stay 100% separated!)
                is_plank_seam = (x in (1, 10)) or (y == 58 and x < 7)
                if is_plank_seam:
                    g[y][x] = "f"
                    overrides[(x, y)] = "1"
                else:
                    g[y][x] = "o" if ((x + y * 2) % 7 == 0 and x > 1) else "F"
                    overrides[(x, y)] = "0"
            elif y - x == fold_k:
                g[y][x] = "d"
                overrides[(x, y)] = "1"
            elif y - x == fold_k - 1 and y >= 42 and x <= 17:
                g[y][x] = "w"
                overrides[(x, y)] = "0"
            elif x + y >= 42 and y >= 42 and x <= 17:
                # Believable desaturated reverse kilim weave in Color; airy white ('0') with delicate woven dashes in B&W!
                band_rev = (y - 42) % 4
                if band_rev == 0:
                    g[y][x] = "t"
                    overrides[(x, y)] = "1" if (x % 3 != 0 and y - x <= fold_k - 2) else "0"
                elif band_rev == 1:
                    g[y][x] = "g"
                    overrides[(x, y)] = "0"
                elif band_rev == 2:
                    g[y][x] = "w" if (x % 4 != 0) else "P"
                    overrides[(x, y)] = "0"
                else:
                    g[y][x] = "P" if (x % 3 != 1) else "t"
                    overrides[(x, y)] = "1" if (x % 4 in (1, 2) and y - x <= fold_k - 2) else "0"

    # Soft cast shadow on floorboards immediately below the fold crease (stays '0' in B&W for crisp crease air gap!)
    for x in range(0, 17):
        sy = x + fold_k + 1
        if 42 <= sy < height:
            set_px(g, x, sy, "f")
            overrides[(x, sy)] = "0"
    # Anchor fold crease corner cleanly in tile 20
    set_px(g, 9, 50, "t")
    overrides[(9, 50)] = "1"

    # Hidden antique brass-glinted cellar key cleanly positioned on wide wooden plank (cols 2..7, rows 49..56)
    key_sprite = [
        ".GGG.",
        "GbWbG",
        ".GGG.",
        "..b..",
        "..b..",
        "..bGG",
        "..b..",
        "..GG.",
    ]
    stamp_with_shadow(g, 2, 49, key_sprite, shadow_code="f", shadow_offset=(1, 1))
    for dy, row in enumerate(key_sprite):
        for dx, ch in enumerate(row):
            if ch != ".":
                overrides[(2 + dx, 49 + dy)] = "1" if ch in ("G", "b") else "0"

    # Hidden yellowed wax-sealed envelope with clean continuous V-flap & centered crimson wax seal (zero snout dots!)
    env_sprite = [
        "dddddddd",
        "ddggggdd",
        "ddgRRgdd",
        "dggRRggd",
        "dddddddd",
    ]
    stamp_ascii(g, 8, 54, env_sprite)
    for dy, row in enumerate(env_sprite):
        for dx, ch in enumerate(row):
            if ch != ".":
                overrides[(8 + dx, 54 + dy)] = "1" if ch in ("d", "R") else "0"

    color_grid = to_strings(g)
    # Activate knotted top & bottom fringes ('w') and woven walnut selvedge cord (outside folded corner)
    for x in range(2, width - 2, 2):
        for sy in (0, height - 1):
            if (x, sy) not in overrides and color_grid[sy][x] == "w":
                overrides[(x, sy)] = "1"
    for y in range(2, height - 2):
        if y < 42 and (1, y) not in overrides and color_grid[y][1] != "X":
            overrides[(1, y)] = "1" if y % 3 != 0 else "0"
        if (width - 2, y) not in overrides and color_grid[y][width - 2] != "X":
            overrides[(width - 2, y)] = "1" if y % 3 != 0 else "0"
    for x in range(1, width - 1):
        if (x, 2) not in overrides and color_grid[2][x] != "X":
            overrides[(x, 2)] = "1" if x % 3 != 0 else "0"
        if x >= 18 and (x, height - 3) not in overrides and color_grid[height - 3][x] != "X":
            overrides[(x, height - 3)] = "1" if x % 3 != 0 else "0"
    dark_keys = {"R", "r", "W", "G", "o", "P", "S", "t"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(
        color_grid, solve_mask, protected_cells={(3, 54), (7, 54)}
    )

    return PieceSpec(
        id="folded-rug-04",
        season=1,
        order_index=11,
        kind="giant_textile",
        category="kilim",
        title={
            "en": "Turned-Corner Kilim",
            "tr": "Kıvrık Köşeli Kilim",
            "de": "Umgeschlagener Kelim",
        },
        subtitle={
            "en": "Folded corner revealing key & envelope",
            "tr": "Kıvrık köşenin altından çıkan anahtar ve zarf",
            "de": "Umgeschlagene Ecke mit Schlüssel & Briefumschlag",
        },
        hem_ticket={
            "en": "The corner stayed turned back for years; underneath lay an old cellar key and a yellowed envelope.",
            "tr": "Kilimin köşesi yıllardır kıvrık duruyormuş; kaldırınca altından eski kömürlük anahtarı ile sararmış bir zarf çıktı.",
            "de": "Die Ecke lag jahrelang umgeschlagen; darunter kamen ein alter Kellerschlüssel und ein vergilbter Umschlag zum Vorschein.",
        },
        story_details=[
            {
                "label": {
                    "en": "Turned-Back Corner & Hidden Floor",
                    "tr": "Kıvrık Köşe ve Altındaki Sır",
                    "de": "Umgeschlagene Ecke & Versteck",
                },
                "description": {
                    "en": "The dog-eared kilim corner folds back showing its muted reverse weave, exposing wooden planks with an iron cellar key and yellowed envelope.",
                    "tr": "İçe kıvrılmış kilim köşesi soluk ters dokumasını ve altındaki ahşap parkede duran eski kömürlük anahtarıyla sararmış zarfı açığa çıkarıyor.",
                    "de": "Die umgeklappte Kelimecke zeigt die blassere Rückseite und gibt auf den Dielen Kellerschlüssel und gesiegelten Umschlag frei.",
                },
                "tiles": [16, 17, 20, 21],
            }
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/folded-rug-04.webp",
    )
