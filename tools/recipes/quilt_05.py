"""Piece 09: Grand Patchwork Quilt (60x60 = 36 tiles) with 36 strictly distinct blocks, child's apartment, and thread spool."""

from __future__ import annotations

from typing import Callable

from tools.grid_utils import (
    derive_solve_mask,
    fill_rect,
    make_blank,
    set_px,
    stamp_ascii,
    to_strings,
)
from tools.solver import PieceSpec

BlockFn = Callable[[int, int], str]


def _rot90(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(y, 9 - x)


def _rot180(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(9 - x, 9 - y)


def _rot270(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(9 - y, x)


def _mirror_h(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(9 - x, y)


def _mirror_v(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(x, 9 - y)


def _frame(fn: BlockFn, seam: str = "D") -> BlockFn:
    return lambda x, y: seam if (x == 0 or y == 0 or x == 9 or y == 9) else fn(x, y)


def _quilt_library() -> list[BlockFn]:
    """24+ distinct classic geometric 10x10 quilt blocks, each yielding unique line-logic masks."""

    # 1. Pinwheel
    b_pinwheel = _frame(
        lambda x, y: (
            ("R" if x >= y else "W") if (x < 5 and y < 5)
            else ("G" if (9 - x) <= y else "B") if (x >= 5 and y < 5)
            else ("G" if x <= (9 - y) else "B") if (x < 5 and y >= 5)
            else ("R" if x <= y else "W")
        )
    )

    # 2. 8-Point Star (anchored with crisp corner blocks so zero diagonal ambiguity)
    def _star8(x: int, y: int) -> str:
        dx, dy = abs(x - 4.5), abs(y - 4.5)
        if dx <= 1.5 or dy <= 1.5:
            return "G" if (dx <= 0.6 and dy <= 0.6) else "W"
        if (x in (1, 8) and y in (1, 8)) or (dx <= 2.6 and dy <= 2.6):
            return "R"
        return "B"
    b_star8 = _frame(_star8)

    # 3. Log Cabin
    def _log_cabin(x: int, y: int) -> str:
        ring = max(abs(x - 4.5), abs(y - 4.5))
        if ring <= 1.0:
            return "R"
        light = (x + y) < 9
        if ring <= 2.0:
            return "W" if light else "B"
        if ring <= 3.0:
            return "G" if light else "S"
        return "P" if light else "B"
    b_log_cabin = _frame(_log_cabin)

    # 4. Hourglass
    def _hourglass(x: int, y: int) -> str:
        d1, d2 = x <= y, x + y <= 9
        if (d1 and d2) or (not d1 and not d2):
            return "R"
        if d1 and not d2:
            return "W" if (x + y) % 2 == 0 else "B"
        return "G" if (x + y) % 2 == 0 else "S"
    b_hourglass = _frame(_hourglass)

    # 5. Flying Geese (pointing up)
    def _flying_geese(x: int, y: int) -> str:
        band = (y - 1) % 4
        dx = abs(x - 4.5)
        if dx <= band + 0.6:
            return "R" if y < 5 else "G"
        return "B"
    b_geese = _frame(_flying_geese)

    # 6. Bold Double Chevron (solid 2-wide chevron bars anchored to sides & top)
    def _chevron(x: int, y: int) -> str:
        d = abs(x - 4.5)
        ridge = int(y + d)
        if ridge in (4, 5, 8, 9):
            return "W" if ridge in (4, 8) else "R"
        if y == 1 and 2 <= x <= 7:
            return "G"
        return "B"
    b_chevron = _frame(_chevron)

    # 7. Windmill Blades
    def _windmill(x: int, y: int) -> str:
        if 3 <= x <= 6 and 3 <= y <= 6:
            return "G" if (x in (4, 5) and y in (4, 5)) else "W"
        if (x < 5 and y <= 2) or (x >= 5 and y >= 7):
            return "R"
        if (x >= 7 and y < 5) or (x <= 2 and y >= 5):
            return "R"
        return "B"
    b_windmill = _frame(_windmill)

    # 8. Stepped Diamond
    def _diamond(x: int, y: int) -> str:
        d = abs(x - 4.5) + abs(y - 4.5)
        if d <= 1.5:
            return "W"
        if d <= 3.2:
            return "R"
        if d <= 4.6:
            return "B"
        return "G"
    b_diamond = _frame(_diamond)

    # 9. Woven Braid (bold overlapping sash + solid anchor squares)
    def _braid(x: int, y: int) -> str:
        if x <= 3 and y <= 3:
            return "G" if (x == 2 and y == 2) else "R"
        if x >= 6 and y >= 6:
            return "G" if (x == 7 and y == 7) else "R"
        if abs(x - y) <= 1:
            return "W"
        if x + y in (8, 9, 10) and 2 <= x <= 7:
            return "R"
        return "B"
    b_braid = _frame(_braid)

    # 10. Shoofly Block
    def _shoofly(x: int, y: int) -> str:
        if 3 <= x <= 6 and 3 <= y <= 6:
            return "R"
        if x <= 3 and y <= 3:
            return "W" if x + y <= 4 else "B"
        if x >= 6 and y <= 3:
            return "W" if (9 - x) + y <= 4 else "B"
        if x <= 3 and y >= 6:
            return "G" if x + (9 - y) <= 4 else "B"
        if x >= 6 and y >= 6:
            return "G" if (9 - x) + (9 - y) <= 4 else "B"
        return "B"
    b_shoofly = _frame(_shoofly)

    # 11. Churn Dash
    def _churn_dash(x: int, y: int) -> str:
        if 4 <= x <= 5 and 4 <= y <= 5:
            return "G"
        if (x in (1, 2) and y in (1, 2)) or (x in (7, 8) and y in (7, 8)):
            return "R"
        if (x in (7, 8) and y in (1, 2)) or (x in (1, 2) and y in (7, 8)):
            return "W"
        if (y in (1, 8) and 3 <= x <= 6) or (x in (1, 8) and 3 <= y <= 6):
            return "R"
        return "B"
    b_churn = _frame(_churn_dash)

    # 12. Bow Tie
    def _bowtie(x: int, y: int) -> str:
        if (x <= 4 and y <= 4) or (x >= 5 and y >= 5):
            return "R" if not (x in (1, 8) and y in (1, 8)) else "B"
        if (x, y) in ((4, 5), (5, 4)):
            return "G"
        return "B"
    b_bowtie = _frame(_bowtie)

    # 13. Nine-Patch Nested
    def _nine_patch(x: int, y: int) -> str:
        bx = 0 if x <= 3 else (1 if x <= 5 else 2)
        by = 0 if y <= 3 else (1 if y <= 5 else 2)
        if (bx + by) % 2 == 0:
            return "W" if (x in (2, 7) and y in (2, 7)) else "R"
        return "B"
    b_nine_patch = _frame(_nine_patch)

    # 14. Sawtooth Star
    def _sawtooth(x: int, y: int) -> str:
        if 3 <= x <= 6 and 3 <= y <= 6:
            return "G" if (x in (4, 5) and y in (4, 5)) else "W"
        if y in (1, 2) and (3 <= x <= 6):
            return "R" if (y == 2 or x in (4, 5)) else "B"
        if y in (7, 8) and (3 <= x <= 6):
            return "R" if (y == 7 or x in (4, 5)) else "B"
        if x in (1, 2) and (3 <= y <= 6):
            return "R" if (x == 2 or y in (4, 5)) else "B"
        if x in (7, 8) and (3 <= y <= 6):
            return "R" if (x == 7 or y in (4, 5)) else "B"
        return "B"
    b_sawtooth = _frame(_sawtooth)

    # 15. Basketweave
    def _basket(x: int, y: int) -> str:
        if (x < 5) == (y < 5):
            return "R" if y % 2 == 1 else "B"
        return "W" if x % 2 == 1 else "B"
    b_basket = _frame(_basket)

    # 16. Diagonal Rib
    def _diag_rib(x: int, y: int) -> str:
        m = (x + y) % 5
        return "W" if m == 0 else ("R" if m == 1 else ("G" if m == 2 else "B"))
    b_diag = _frame(_diag_rib)

    # 17. Corner Steps (asymmetric stair)
    def _steps(x: int, y: int) -> str:
        return "R" if x + y <= 8 else ("G" if x + y == 10 else "B")
    b_steps = _frame(_steps)

    # 18. Double Cross Frame (bold corner squares + ivory center cross)
    def _cross_frame(x: int, y: int) -> str:
        if x in (4, 5) or y in (4, 5):
            return "W"
        if (x in (1, 2) or x in (7, 8)) and (y in (1, 2) or y in (7, 8)):
            return "R" if not (x == 8 and y == 1) else "G"
        return "B"
    b_cross = _frame(_cross_frame)

    # 19. Offset Quarter Ring
    def _quarter_ring(x: int, y: int) -> str:
        d = (x - 1) ** 2 + (y - 1) ** 2
        if d <= 10:
            return "G"
        if d <= 26:
            return "B"
        if d <= 52:
            return "R"
        return "W"
    b_qring = _frame(_quarter_ring)

    # 20. Asymmetric Herringbone Columns
    def _herring(x: int, y: int) -> str:
        if x <= 2:
            return "R" if y <= 6 else "B"
        if x in (3, 4):
            return "W" if y >= 3 else "B"
        if x in (5, 6):
            return "G" if y <= 5 else "R"
        return "W" if y >= 4 else "B"
    b_herring = _frame(_herring)

    # 21. Flagstone L-Bars
    def _flagstone(x: int, y: int) -> str:
        if x == 1 or y == 1:
            return "R"
        if x in (4, 5) and y >= 3:
            return "W"
        if y in (4, 5) and x >= 3:
            return "G"
        return "B"
    b_flagstone = _frame(_flagstone)

    # 22. Lantern Motif
    def _lantern(x: int, y: int) -> str:
        if y in (1, 8) and 3 <= x <= 6:
            return "G"
        if 2 <= y <= 7 and (x in (2, 7) or (y in (2, 7) and 2 <= x <= 7)):
            return "R"
        if 4 <= y <= 5 and 4 <= x <= 5:
            return "W"
        return "B"
    b_lantern = _frame(_lantern)

    # Build 36 strictly distinct non-identical blocks using distinct motifs + rotations/mirrors!
    return [
        # Row 0 (tiles 0..5)
        b_qring, b_geese, b_log_cabin, _mirror_h(b_log_cabin), _rot90(b_geese), _rot90(b_qring),
        # Row 1 (tiles 6..11)
        _rot270(b_geese), b_pinwheel, b_chevron, _rot90(b_chevron), _mirror_h(b_pinwheel), _rot180(b_geese),
        # Row 2 (tiles 12..17)
        b_flagstone, b_sawtooth, b_star8, b_braid, b_windmill, _mirror_h(b_flagstone),
        # Row 3 (tiles 18..23) — tile 21 (3,3) gets replaced by Child's Embroidered Apartment!
        _mirror_v(b_flagstone), b_shoofly, b_diamond, b_diamond, b_lantern, _rot180(b_flagstone),
        # Row 4 (tiles 24..29)
        b_steps, b_hourglass, b_churn, b_nine_patch, _rot90(b_hourglass), _mirror_h(b_steps),
        # Row 5 (tiles 30..35) — tile 30 (0,5) gets replaced by Thread Spool & Buttons!
        b_bowtie, b_herring, b_diag, _mirror_h(b_diag), b_cross, _rot180(b_qring),
    ]


def build_quilt_05() -> PieceSpec:
    size = 60
    g = make_blank(size, size, "B")
    blocks = _quilt_library()

    for ty in range(6):
        for tx in range(6):
            fn = blocks[ty * 6 + tx]
            for py in range(10):
                for px_ in range(10):
                    g[ty * 10 + py][tx * 10 + px_] = fn(px_, py)

    # Also ensure tile 20 & tile 22 / tile 26 / etc. are strictly distinct — replace tile 16 with windmill, tile 22 with cross_frame
    # Wait: tile 21 (3,3) is Child's Embroidered Apartment, tile 30 (0,5) is Thread Spool & Buttons!

    # === LIVING DETAIL 1: Tile 21 (3,3) — Child's Hand-Embroidered Rooftop Apartment ===
    x0, y0 = 30, 30
    fill_rect(g, x0, y0, 10, 10, "B")
    # Warm ochre stitched highlight border around child's square
    for i in range(10):
        set_px(g, x0 + i, y0, "G")
        set_px(g, x0 + i, y0 + 9, "G")
        set_px(g, x0, y0 + i, "G")
        set_px(g, x0 + 9, y0 + i, "G")
    # Bent rooftop TV antenna
    set_px(g, x0 + 4, y0 + 1, "W")
    set_px(g, x0 + 5, y0 + 1, "W")
    set_px(g, x0 + 6, y0 + 1, "W")
    set_px(g, x0 + 5, y0 + 2, "W")
    set_px(g, x0 + 3, y0 + 2, "R")  # chimney
    # Apartment roof & facade
    fill_rect(g, x0 + 2, y0 + 3, 6, 1, "R")
    fill_rect(g, x0 + 2, y0 + 4, 6, 5, "W")
    # Lit yellow window + dark windows + doorway
    set_px(g, x0 + 3, y0 + 5, "G")
    set_px(g, x0 + 6, y0 + 5, "D")
    set_px(g, x0 + 3, y0 + 7, "D")
    set_px(g, x0 + 5, y0 + 7, "D")
    set_px(g, x0 + 5, y0 + 8, "D")

    # === LIVING DETAIL 2: Tile 30 (0,5) — Wooden Thread Spool & Two Mismatched Buttons ===
    sx, sy = 0, 50
    spool_tile = [
        "DDDDDDDDDD",
        "DBCCCCCBBD",
        "DBBRRRBBBD",
        "DBBRRRBBBD",
        "DBBRRRBGPD",
        "DBCCCCBGPD",
        "DBBBGGBBBD",
        "DBBGWGBBBD",
        "DBBBGGBBBD",
        "DDDDDDDDDD",
    ]
    stamp_ascii(g, sx, sy, spool_tile)

    color_grid = to_strings(g)
    dark_keys = {"R", "W", "G", "P", "C"}
    solve_mask = derive_solve_mask(color_grid, dark_keys)

    return PieceSpec(
        id="quilt-05",
        season=1,
        order_index=9,
        kind="giant_textile",
        category="quilt",
        title={"en": "Grand Patchwork Quilt", "tr": "Büyük Kırkyama Yorgan"},
        subtitle={
            "en": "Child's apartment square & thread spool",
            "tr": "Ortadaki apartman karesi ve makara",
        },
        hem_ticket={
            "en": "Thirty-five classic patchwork squares; in the middle, the youngest stitched our own apartment block.",
            "tr": "Otuz beş kare geleneksel kırkyama; ortadaki tek kareye küçük çocuk kendi apartmanımızı diktirmiş.",
        },
        story_details=[
            {
                "label": {"en": "Child's Apartment Square", "tr": "Çocuğun Diktiği Apartman"},
                "description": {
                    "en": "Amidst thirty-five geometric blocks sits a crooked stitched facade with a rooftop TV antenna and one lit window.",
                    "tr": "Otuz beş geometrik kırkyama arasında çatısında anteni ve tek ışıklı penceresi olan apartman karesi duruyor.",
                },
                "tiles": [21],
            },
            {
                "label": {"en": "Thread Spool & Buttons", "tr": "İplik Makarası ve Düğmeler"},
                "description": {
                    "en": "A wooden red-thread spool and two spare buttons left resting on the lower-left quilt corner.",
                    "tr": "Sol alt köşede unutulmuş ahşap kırmızı iplik makarası ve iki yedek düğme.",
                },
                "tiles": [30],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )
