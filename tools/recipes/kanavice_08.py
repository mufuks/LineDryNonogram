"""Piece 11: Embroidered Linen Table Runner (40x50 = 20 tiles) — Bright ivory linen cross-stitch kanavice with delicate B&W rosebuds, steel scissors, and crisp silver needle."""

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


def _stamp_rosebud(
    g: list[list[str]],
    overrides: dict[tuple[int, int], str],
    cx: int,
    cy: int,
    horizontal: bool = True,
    hollow_eye: bool = True,
) -> None:
    """Stamp a classic Anatolian cross-stitch crimson rosebud with crisp B&W breathing eye & separated leaves!"""
    set_px(g, cx, cy, "G")
    if hollow_eye:
        overrides[(cx, cy)] = "0"  # sparkling golden-stamen white eye prevents "Space Invader" blob in B&W!
    set_px(g, cx - 1, cy, "R")
    set_px(g, cx + 1, cy, "R")
    set_px(g, cx, cy - 1, "R")
    set_px(g, cx, cy + 1, "r")
    set_px(g, cx - 1, cy - 1, "P")
    set_px(g, cx + 1, cy - 1, "P")
    if horizontal:
        # Separated olive leaves with 1px light petal-to-leaf cross-stitch step!
        set_px(g, cx - 2, cy + 1, "S")
        set_px(g, cx - 3, cy + 1, "s")
        set_px(g, cx + 2, cy + 1, "S")
        set_px(g, cx + 3, cy + 1, "s")
    else:
        set_px(g, cx + 1, cy - 2, "S")
        set_px(g, cx + 1, cy - 3, "s")
        set_px(g, cx + 1, cy + 2, "S")
        set_px(g, cx + 1, cy + 3, "s")


def build_kanavice_08() -> PieceSpec:
    width, height = 40, 50
    g = make_blank(width, height, "W")
    overrides: dict[tuple[int, int], str] = {}

    # Top & bottom delicate bare margin with short linen fringes
    fill_rect(g, 0, 0, width, 1, "X")
    fill_rect(g, 0, height - 1, width, 1, "X")
    for x in range(1, width - 1, 2):
        set_px(g, x, 0, "w")
        set_px(g, x, height - 1, "w")

    # Subtle woven linen grain (w weave threads — stays '0' in monochrome!)
    for y in range(1, height - 1):
        for x in range(0, width):
            if (x % 4 == 0 and y % 2 == 0) or (y % 4 == 0 and x % 2 == 1):
                set_px(g, x, y, "w")

    # Drawn-thread linen hemstitch border frame
    for x in range(1, width - 1):
        set_px(g, x, 2, "t" if x % 3 != 0 else "o")
        set_px(g, x, height - 3, "t" if x % 3 != 0 else "o")
        if x % 2 == 0:
            set_px(g, x, 3, "t")
            set_px(g, x, height - 4, "t")
    for y in range(2, height - 2):
        set_px(g, 1, y, "t" if y % 3 != 0 else "o")
        set_px(g, width - 2, y, "t" if y % 3 != 0 else "o")
        if y % 2 == 0:
            set_px(g, 2, y, "t")
            set_px(g, width - 3, y, "t")

    # Traditional Cross-Stitch (Kanavice) Garland Border (7px non-10-divisible repeat!)
    for x in range(7, width - 6, 7):
        _stamp_rosebud(g, overrides, x, 6, horizontal=True)
        _stamp_rosebud(g, overrides, x, height - 7, horizontal=True)
    for y in range(12, height - 11, 7):
        _stamp_rosebud(g, overrides, 6, y, horizontal=False)
        _stamp_rosebud(g, overrides, width - 7, y, horizontal=False)

    # Clean bottom-right corner sage sprig (balanced asymmetric cluster locks tile 19 cleanly!)
    set_px(g, 32, 43, "S")
    set_px(g, 33, 42, "S")
    set_px(g, 34, 42, "s")
    set_px(g, 33, 43, "s")
    set_px(g, 34, 43, "R")
    set_px(g, 33, 44, "S")

    # Inner cross-stitch diamond frame at inset 10
    for x in range(10, width - 10):
        ch = "S" if x % 3 == 0 else ("s" if x % 3 == 1 else "W")
        set_px(g, x, 10, ch)
        set_px(g, x, height - 11, ch)
    for y in range(10, height - 10):
        ch = "S" if y % 3 == 0 else ("s" if y % 3 == 1 else "W")
        set_px(g, 10, y, ch)
        set_px(g, width - 11, y, ch)

    # Central Embroidered Anatolian Folk-Art Cross-Stitch Olive Wreath & Rose
    for y in range(13, 37):
        for x in range(12, 28):
            dx = abs(x - 19.5)
            dy = abs(y - 24.5)
            d = (dx / 6.5) ** 2 + (dy / 10.5) ** 2
            if 0.78 <= d <= 1.15:
                g[y][x] = "S" if (x + y) % 2 == 0 else "s"

    _stamp_rosebud(g, overrides, 19, 14, horizontal=True, hollow_eye=False)
    _stamp_rosebud(g, overrides, 20, 35, horizontal=True, hollow_eye=False)
    _stamp_rosebud(g, overrides, 13, 24, horizontal=False, hollow_eye=False)
    _stamp_rosebud(g, overrides, 26, 24, horizontal=False, hollow_eye=False)

    # Grand central cross-stitch crimson rose with crisp 4-petal cross-stitch spiral dividers (ZERO skull look in B&W!)
    center_rose = [
        "..PP.PP.",
        ".PRwPRwP",
        "PRrGGrrP",
        "PRwGoGwP",
        ".PRrrRP.",
        "........",
        ".sSS.SSs",
        "..sS.Ss.",
    ]
    stamp_ascii(g, 16, 21, center_rose)
    # Carve delicate 1px white spiral petal dividers & leaf gap so B&W reads unmistakably as a rose!
    for px, py in ((20, 23), (18, 22), (21, 22), (18, 24), (21, 24), (19, 26), (20, 26)):
        overrides[(px, py)] = "0"

    # Delicate diagonal cross-stitch corner buds inside the inner frame (solid '+' anchors tiles 5 & 13 cleanly!)
    for bx, by in ((13, 14), (26, 14), (13, 35), (26, 35)):
        set_px(g, bx, by, "G")
        set_px(g, bx - 1, by, "R")
        set_px(g, bx + 1, by, "R")
        set_px(g, bx, by - 1, "P")
        set_px(g, bx, by + 1, "S")
    # Anchor left-side rosebud stem in tile 12 + olive leaf buds on inner wreath curve in tiles 10 & 13
    set_px(g, 6, 36, "s")
    set_px(g, 7, 34, "S")
    set_px(g, 25, 27, "S")
    set_px(g, 16, 31, "S")

    # === LIVING DETAIL 1: Vintage Steel Embroidery Scissors (Makas) Resting Diagonally on Lower-Left Linen ===
    # Clean 1px air gap where blade tip meets the wreath & zero stray nub beside the right ring!
    scissors = [
        "..........bD",
        ".........bD.",
        "........bD..",
        ".......bD...",
        "......GD....",
        "....DDbDD...",
        "...DD.D.DD..",
        "..DD..D..DD.",
        "..DD.D.D.DD.",
        "...DDD.DDD..",
    ]
    # Clear soft linen around scissor rings & blade tip so zero colliding rosebud nubs remain!
    fill_rect(g, 5, 41, 12, 5, "W")
    set_px(g, 15, 35, "W")
    set_px(g, 15, 36, "W")
    overrides[(15, 35)] = "0"
    overrides[(15, 36)] = "0"
    stamp_with_shadow(g, 3, 35, scissors, shadow_code="w", shadow_offset=(1, 1))
    for dy, row in enumerate(scissors):
        for dx, ch in enumerate(row):
            if ch != ".":
                overrides[(3 + dx, 35 + dy)] = "1"
    for lx, ly in ((7, 41), (10, 41), (7, 42), (8, 42), (10, 42), (11, 42), (7, 43), (11, 43)):
        set_px(g, lx, ly, "W")
        overrides[(lx, ly)] = "0"

    # === LIVING DETAIL 2: Unfinished Half-Stitched Top-Right Rose Corner + Sleek 1px Silver Needle & Thread ===
    # Pull inward with breathing room away from the hemstitch corner teeth so needle + hollow eye + thread read cleanly!
    fill_rect(g, 30, 4, 7, 5, "W")
    set_px(g, 36, 3, "W")  # drop colliding inner hemstitch tooth right beside needle eye
    set_px(g, 37, 4, "W")
    unfinished_corner = [
        "RP...b.",
        "rR..b.b",  # sleek 1px needle eye at (35, 5)!
        ".R.b.R.",
        "..b.RR.",
        ".b..RR.",
    ]
    stamp_ascii(g, 30, 4, unfinished_corner)
    overrides[(35, 5)] = "0"  # crisp hollow needle eye!

    color_grid = to_strings(g)
    # Activate short top & bottom woven linen fringes ('w') in monochrome
    for x in range(1, width - 1, 2):
        for sy in (0, height - 1):
            if (x, sy) not in overrides and color_grid[sy][x] == "w":
                overrides[(x, sy)] = "1"
    dark_keys = {"R", "r", "P", "S", "s", "G", "o", "t", "D", "b"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    protected_story = {
        (7, 41), (10, 41), (7, 42), (8, 42), (10, 42), (11, 42), (7, 43), (11, 43),
        (35, 5),
    }
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask, protected_cells=protected_story)

    return PieceSpec(
        id="kanavice-08",
        season=1,
        order_index=17,
        kind="giant_textile",
        category="embroidery",
        title={
            "en": "Embroidered Linen Runner",
            "tr": "Kanaviçe Keten Masa Örtüsü",
            "de": "Bestickter Leinenläufer",
        },
        subtitle={
            "en": "Tailor scissors & unfinished rose",
            "tr": "Nakış makası ve yarım kalmış gül",
            "de": "Stickschere & unvollendete Rose",
        },
        hem_ticket={
            "en": "Pulled half-finished from a hope chest; the tailor scissors still rest beside the last unstitched rose leaf.",
            "tr": "Çeyiz sandığından yarım kalmış çıkmış; gülün son yaprağı dikilmeden makas üstünde kalmış.",
            "de": "Halbfertig aus der Aussteuertruhe geholt; die Stickschere liegt noch neben dem letzten unbestickten Rosenblatt.",
        },
        story_details=[
            {
                "label": {
                    "en": "Vintage Embroidery Scissors",
                    "tr": "Eski Nakış Makası",
                    "de": "Alte Stickschere",
                },
                "description": {
                    "en": "Small steel embroidery scissors with brass pivot screw resting diagonally on the ivory linen.",
                    "tr": "Krem ketenin üstünde çapraz bırakılmış pirinç vidalı küçük çelik nakış makası.",
                    "de": "Eine feine Stahl-Stickschere mit Messingschraube, schräg auf dem elfenbeinfarbenen Leinen abgelegt.",
                },
                "tiles": [13, 16, 17],
            },
            {
                "label": {
                    "en": "Unfinished Rose & Needle",
                    "tr": "Yarım Kalan Gül ve İğne",
                    "de": "Unvollendete Rose & Nadel",
                },
                "description": {
                    "en": "The final top-right rosebud stops mid-petal with a slim silver needle and trailing crimson thread.",
                    "tr": "Sağ üst köşedeki son gül yarım kalmış; ince gümüş iğnesi ve kırmızı ipliği hâlâ üstünde.",
                    "de": "Die letzte Rosenknospe oben rechts bricht mitten im Blatt ab; feine Silbernadel und roter Faden stecken noch darin.",
                },
                "tiles": [3],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/kanavice-08.webp",
    )
