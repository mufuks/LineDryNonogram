"""Piece 15: Balcony Rag Kilim (40x70 = 28 tiles) — Sage & ochre woven caput kilim with wooden clothespins + extended Anatolian balcony mosaic floor with blooming geranium pot & watering can."""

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


def build_caput_kilim_09() -> PieceSpec:
    width, height = 40, 70
    rug_h = 58  # Rag kilim occupies rows 0..57; rows 58..69 extend out onto a sunlit Anatolian balcony tile floor!
    g = make_blank(width, height, "w")

    # === EXTENDED ANATOLIAN BALCONY CERAMIC MOSAIC FLOOR (rows 56..69 — escapes boxy rug symmetry!) ===
    # Sunlit warm stone/cream balcony tiles (8x8 karo cini mosaic grid with slate grout & crisp diamond cabochons!)
    for y in range(rug_h - 2, height):
        for x in range(width):
            gx, gy = x % 8, (y - 56) % 8
            if gx == 0 or gy == 0:
                g[y][x] = "b"  # cool terrazzo tile grout
            elif abs(gx - 4) + abs(gy - 4) == 1:
                g[y][x] = "B"  # classic Turkish karo cini diamond petals!
            elif gx == 4 and gy == 4:
                g[y][x] = "t"  # terracotta center jewel inside diamond
            elif gx in (1, 7) and gy in (1, 7):
                g[y][x] = "t"  # subtle terracotta corner tile pins
            else:
                g[y][x] = "g" if ((x // 8 + (y - 56) // 8) % 2 == 0) else "w"

    # Rag kilim region (rows 0..55)
    fill_rect(g, 0, 0, width, rug_h - 2, "S")

    # Top bare margin + knotted hemp fringes (rows 0..1) and bottom fringes resting ON balcony mosaic tiles (rows 56..57)!
    fill_rect(g, 0, 0, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "t" if x % 4 == 0 else "w")
        set_px(g, x, 1, "W")
        set_px(g, x, rug_h - 2, "W")
        set_px(g, x, rug_h - 1, "t" if x % 4 == 0 else "w")

    # Woven side cotton selvedge (cols 0, 1, 38, 39)
    fill_rect(g, 0, 2, width, rug_h - 4, "d")
    fill_rect(g, 1, 2, width - 2, rug_h - 4, "s")

    # === ORGANIC HORIZONTAL SCRAP-FABRIC WEFT BANDS (Caput Kilim, period 13 -> zero prison bars in B&W!) ===
    stripe_palette = [
        ("S", "s", 3),   # 0: Muted sage rag band
        ("G", "o", 2),   # 1: Warm ochre cotton strip (G='1', o='0' -> textured hand-loomed dashes!)
        ("w", "g", 2),   # 2: Unbleached cream rag strip (w='1', g='0' -> woven rag texture!)
        ("s", "S", 2),   # 3: Deep pine fabric strip
        ("t", "P", 1),   # 4: Thin terracotta scrap accent
        ("S", "W", 2),   # 5: Sage & ivory fleck band
        ("G", "o", 1),   # 6: Narrow woven ochre pin-stripe
    ]
    cycle_rows: list[tuple[str, str, int]] = []
    for idx_b, (primary, slub, thickness) in enumerate(stripe_palette):
        for sub in range(thickness):
            cycle_rows.append((primary, slub, idx_b * 3 + sub))

    for y in range(3, rug_h - 3):
        cyc = (y - 3) % len(cycle_rows)
        band_num = (y - 3) // len(cycle_rows)
        primary, slub, tag = cycle_rows[cyc]
        for x in range(2, width - 2):
            phase = (x + band_num * 3 + tag * 2) % 9
            if primary in ("G", "w") and phase in (2, 5):
                g[y][x] = slub
            elif primary == "t" and phase == 2:
                g[y][x] = slub
            elif primary in ("S", "s") and phase in (0, 1, 2):
                g[y][x] = slub
            else:
                g[y][x] = primary

    # Woven stitched top & bottom hem binding bars
    for x in range(2, width - 2):
        g[2][x] = "w" if x % 3 != 0 else "d"
        g[rug_h - 3][x] = "w" if x % 3 != 0 else "d"

    # Traditional woven diamond rag-stitch accents with crisp hollow eyes
    diamond_centers: list[tuple[int, int]] = []
    for y in range(8, rug_h - 6, 7):
        for cx in (9, 20, 30):
            if (y // 7 + cx) % 2 == 0:
                set_px(g, cx, y, "W")
                set_px(g, cx - 1, y, "R")
                set_px(g, cx + 1, y, "R")
                set_px(g, cx, y - 1, "G")
                set_px(g, cx, y + 1, "G")
                diamond_centers.append((cx, y))

    overrides: dict[tuple[int, int], str] = {}
    for cx, cy in diamond_centers:
        overrides[(cx, cy)] = "0"

    # Balcony mosaic floor B&W rhythm (rows 58..69): grout lines ('b'), diamond petals ('B') & center pin = '1', pale stone = '0'!
    for y in range(rug_h, height):
        for x in range(width):
            gx, gy = x % 8, (y - 56) % 8
            is_cabochon = (abs(gx - 4) + abs(gy - 4) <= 1)
            overrides[(x, y)] = "1" if (g[y][x] in ("b", "B") or is_cabochon) else "0"

    # === LIVING DETAIL 1: Two Sleek Wooden Clothespins (Ahsap Mandal) Clipped onto Top Hem (Tiles 1 & 2) ===
    clothespin = [
        "fFf",
        "FoF",
        "FbF",
        "FoF",
        "Fdf",
        "Fdf",
        "f.f",
    ]
    for pin_x in (13, 25):
        for py in range(2, 8):
            if g[py][pin_x - 1] != "X":
                overrides[(pin_x - 1, py)] = "0"
            if g[py][pin_x + 3] != "X":
                overrides[(pin_x + 3, py)] = "0"
        stamp_with_shadow(g, pin_x, 0, clothespin, shadow_code="d", shadow_offset=(1, 1), skip_shadow_on={"X"})
        for dy, row in enumerate(clothespin):
            for dx, ch in enumerate(row):
                px, py = pin_x + dx, dy
                if ch == ".":
                    if g[py][px] != "X":
                        overrides[(px, py)] = "0"
                elif g[py][px] != "X":
                    overrides[(px, py)] = "1" if ch in ("F", "o", "b") else "0"
        overrides[(pin_x, 2)] = "1"
        overrides[(pin_x + 1, 2)] = "1"
        overrides[(pin_x + 2, 2)] = "1"
        overrides[(pin_x + 1, 4)] = "0"
        overrides[(pin_x + 1, 5)] = "0"
        overrides[(pin_x, 4)] = "1"
        overrides[(pin_x + 2, 4)] = "1"
        overrides[(pin_x, 5)] = "1"
        overrides[(pin_x + 2, 5)] = "1"

    # === LIVING DETAIL 2: Full Blooming Terracotta Geranium Pot Standing ON Balcony Floor Past Bottom-Right Fringe [23, 27] ===
    # Generous uncramped terracotta pot + leafy sage crown + bright crimson geranium clusters + clay saucer!
    pot_full = [
        "...PR.RR...",
        "..RPRRPRR..",
        "..sSSsSSs..",
        ".SSsSSsSS..",
        ".ttCCCCCrr.",
        ".drrrrrrrd.",
        "..tCCCCCr..",
        "..tCCCCCr..",
        "..tCCCCCr..",
        "...tCCCr...",
        "..ddddddd..",
    ]
    # Clear soft floor halo immediately behind pot body (rows 58..69) so silhouette pops cleanly in B&W!
    for py in range(58, 70):
        for px in range(27, 40):
            overrides[(px, py)] = "0"
    stamp_with_shadow(g, 28, 57, pot_full, shadow_code="d", shadow_offset=(1, 1), skip_shadow_on={"X"})
    for dy, row in enumerate(pot_full):
        for dx, ch in enumerate(row):
            px, py = 28 + dx, 57 + dy
            if ch != ".":
                if ch in ("C", "t", "R", "S"):
                    overrides[(px, py)] = "1"
                else:
                    overrides[(px, py)] = "0"
    # Keep wide flared clay rim solid across row 61 & crisp 1px under-rim shadow gap on row 62!
    for px in range(29, 38):
        overrides[(px, 61)] = "1"
        overrides[(px, 62)] = "0"
    # Fallen crimson geranium petals drifting onto BOTH the balcony tiles & bottom-right rag rug!
    fallen_petals = [
        (25, 62, "R"), (26, 62, "P"),
        (23, 66, "R"), (24, 66, "P"),
        (33, 52, "R"), (34, 52, "P"),
    ]
    for px, py, ch in fallen_petals:
        set_px(g, px, py, ch)
        overrides[(px, py)] = "1"

    # === LIVING DETAIL 3: Classic Enamel Balcony Watering Can (Sulama Kabi) on Bottom-Left Balcony Tiles [24, 25] ===
    # Pointing right toward the geraniums: curved top handle, indigo enamel tank, sturdy angled pouring spout + rose head!
    watering_can = [
        "..BBBB.....WW",
        ".B....B...bWW",
        "BBBBBBB..bBB.",
        "BbbBBBbbBBB..",
        "BBBBBBBBBB...",
        "BbbBBBbb.....",
        "BBBBBBBB.....",
    ]
    # Tight 1px B&W breathing halo strictly around watering-can pixels so karo cini tiles stay crisp around the spout!
    for dy, row in enumerate(watering_can):
        for dx, ch in enumerate(row):
            if ch != ".":
                for ny in (-1, 0, 1):
                    for nx in (-1, 0, 1):
                        hx, hy = 4 + dx + nx, 60 + dy + ny
                        if 0 <= hx < width and rug_h <= hy < height:
                            overrides[(hx, hy)] = "0"
    stamp_with_shadow(g, 4, 60, watering_can, shadow_code="d", shadow_offset=(1, 1), skip_shadow_on={"X"})
    for dy, row in enumerate(watering_can):
        for dx, ch in enumerate(row):
            if ch != ".":
                px, py = 4 + dx, 60 + dy
                if dx >= 8:
                    overrides[(px, py)] = "1" if ch in ("B", "W", "b") else "0"
                else:
                    overrides[(px, py)] = "1" if ch in ("B", "W") else "0"

    color_grid = to_strings(g)
    # Woven cotton selvedge cord (cols 1 & 38) + authentic hand-loomed 3px weft slub dashes on sage/pine rag bands
    for y in range(2, rug_h - 2):
        for sx in (1, width - 2):
            if (sx, y) not in overrides and color_grid[y][sx] != "X":
                overrides[(sx, y)] = "1" if y % 5 != 1 else "0"
    for y in range(3, rug_h - 3):
        band_slice = color_grid[y][2 : width - 2]
        s_hi = band_slice.count("S")
        s_lo = band_slice.count("s")
        if s_hi + s_lo >= 24:
            slub_code = "s" if s_hi >= s_lo else "S"
            for x in range(2, width - 2):
                if color_grid[y][x] == slub_code and (x, y) not in overrides:
                    overrides[(x, y)] = "1"
    dark_keys = {"G", "W", "w", "t", "R", "C", "F", "b"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask)

    return PieceSpec(
        id="caput-kilim-09",
        season=1,
        order_index=23,
        kind="giant_textile",
        category="kilim",
        title={
            "en": "Balcony Rag Kilim",
            "tr": "Balkon Çaput Kilimi",
            "de": "Balkon-Fleckerlteppich",
        },
        subtitle={
            "en": "Clothespins, balcony tiles, geranium & watering can",
            "tr": "Mandallar, balkon karosu, sardunya ve sulama kabı",
            "de": "Klammern, Balkonfliesen, Geranie & Gießkanne",
        },
        hem_ticket={
            "en": "The balcony rag rug by the terrace door; beyond the fringe sit the clay geranium pot, fallen crimson petals, and the blue enamel watering can.",
            "tr": "Balkon kapısının önündeki çaput kilim; saçakların hemen ötesinde karoların üstünde sardunya saksısı, dökülen yapraklar ve emaye sulama kabı duruyor.",
            "de": "Der gewebte Balkonteppich vor der Terrassentür; hinter den Fransen stehen Geranientopf, abgefallene Blütenblätter und die blaue Emaille-Gießkanne.",
        },
        story_details=[
            {
                "label": {
                    "en": "Wooden Clothespins",
                    "tr": "Ahşap Mandallar",
                    "de": "Holzwäscheklammern",
                },
                "description": {
                    "en": "Two wooden spring clothespins gripping the upper hem of the freshly rinsed rag rug.",
                    "tr": "Yeni yıkanmış çaput kilimin üst kenarına tutturulmuş iki ahşap çamaşır mandalı.",
                    "de": "Zwei hölzerne Wäscheklammern greifen den oberen Saum des frisch gespülten Webteppichs.",
                },
                "tiles": [1, 2],
            },
            {
                "label": {
                    "en": "Balcony Geranium Pot & Petals",
                    "tr": "Balkondaki Sardunya Saksısı",
                    "de": "Geranientopf & Blütenblätter",
                },
                "description": {
                    "en": "A full blooming terracotta geranium pot standing on the balcony mosaic tiles with fallen petals.",
                    "tr": "Balkon karolarının üstünde çiçek açmış toprak sardunya saksısı ve dökülen kızıl yapraklar.",
                    "de": "Ein blühender Terrakotta-Geranientopf auf den Balkonfliesen samt herabgefallenen roten Blütenblättern.",
                },
                "tiles": [23, 26, 27],
            },
            {
                "label": {
                    "en": "Enamel Watering Can",
                    "tr": "Emaye Sulama Kabı",
                    "de": "Emaille-Gießkanne",
                },
                "description": {
                    "en": "A slate-blue enamel watering can resting on the sunlit balcony tiles beside the fringe.",
                    "tr": "Saçakların yanında güneşli balkon karolarında duran lacivert emaye sulama kabı.",
                    "de": "Eine schieferblaue Emaille-Gießkanne auf den sonnenbeschienenen Balkonfliesen neben den Fransen.",
                },
                "tiles": [24, 25],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/caput-kilim-09.webp",
    )
