"""Piece 13: Grand Patchwork Quilt (60x60 = 36 tiles) — Heirloom multi-tone patchwork with 1px stitched seams, child's apartment, and thread spool & buttons."""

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
from tools.tile_tightener import tighten_giant_empty_lines

BlockFn = Callable[[int, int], str]


def _rot90(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(y, 8 - x) if (x < 9 and y < 9) else fn(x, y)


def _rot180(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(8 - x, 8 - y) if (x < 9 and y < 9) else fn(x, y)


def _rot270(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(8 - y, x) if (x < 9 and y < 9) else fn(x, y)


def _mirror_h(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(8 - x, y) if (x < 9 and y < 9) else fn(x, y)


def _mirror_v(fn: BlockFn) -> BlockFn:
    return lambda x, y: fn(x, 8 - y) if (x < 9 and y < 9) else fn(x, y)


def _with_ground(fn: BlockFn, ground: str, seam_alt: str = "d") -> BlockFn:
    """Apply a cozy dyed fabric ground ('B', 's', 'r', 'd') and delicate 1px stitched bottom/right seam (no 2px black jail bars!)."""
    def _wrapped(x: int, y: int) -> str:
        if x == 9 or y == 9:
            # Delicate 1px alternating running-stitch seam (stays '0' in monochrome for crisp tile edges!)
            if (x + y) % 2 == 0:
                return seam_alt
            return "b" if ground == "B" else "f"
        ch = fn(x, y)
        return ground if ch == "." else ch
    return _wrapped


def _ascii_block(rows_9x9: list[str]) -> BlockFn:
    """Create a 9x9 handcrafted quilt motif block ('.' becomes the tile's chosen dyed fabric ground)."""
    return lambda x, y: rows_9x9[y][x] if (0 <= x < 9 and 0 <= y < 9) else "."


def _quilt_library() -> list[BlockFn]:
    """36 strictly distinct traditional patchwork blocks on varied indigo, pine, and wine grounds."""
    # 1. Folk Tulip Block (anchored petals & crisp stem/leaves)
    m_tulip = _ascii_block([
        ".........",
        ".RR.R.RR.",
        ".RRPRPRR.",
        ".RRRRRRR.",
        "..RGGGR..",
        "...SSS...",
        ".SS.S.SS.",
        "..SSSSS..",
        "....S....",
    ])
    # 2. Anatolian Pine Tree
    m_pine = _ascii_block([
        "....W....",
        "...WWW...",
        "..WGGGW..",
        "...WWW...",
        "..WWWWW..",
        ".WWGGGWW.",
        "WWWWWWWWW",
        "...oFo...",
        "....F....",
    ])
    # 3. Woven Heart
    m_heart = _ascii_block([
        ".........",
        ".PP...PP.",
        "PRRP.PRRP",
        "PRRPRPRRP",
        "PRRRRRRRP",
        ".PRRRRRP.",
        "..PRRRP..",
        "...PRP...",
        "....P....",
    ])
    # 4. 8-Point Star (crisp inner eye prevents solid black diamond in B&W!)
    m_star8 = _ascii_block([
        "WW..G..WW",
        "WW.GGG.WW",
        "..WWGWW..",
        ".GWW.WWG.",
        "GGG.W.GGG",
        ".GWW.WWG.",
        "..WWGWW..",
        "WW.GGG.WW",
        "WW..G..WW",
    ])
    # 5. Pinwheel (9x9)
    m_pinwheel = _ascii_block([
        "RRRR.WWWW",
        ".RRR.WWW.",
        "..RR.WW..",
        "...R.W...",
        "....G....",
        "...W.R...",
        "..WW.RR..",
        ".WWW.RRR.",
        "WWWW.RRRR",
    ])
    # 6. Log Cabin (9x9)
    m_log = _ascii_block([
        "PPPPPPPPP",
        "PWWWWWWW.",
        "PWGGGGG..",
        "PWG...G..",
        "PWGRRRG..",
        "PWGRRRG..",
        "PW.....G.",
        "P........",
        ".........",
    ])
    # 7. Flying Geese (pointing up)
    m_geese = _ascii_block([
        "....R....",
        "...RRR...",
        "..RRRRR..",
        ".RRRRRRR.",
        ".........",
        "....G....",
        "...GGG...",
        "..GGGGG..",
        ".GGGGGGG.",
    ])
    # 8. Double Chevron
    m_chevron = _ascii_block([
        "WW.....WW",
        "WWW...WWW",
        ".WWW.WWW.",
        "..WWWWW..",
        "RR.WWW.RR",
        "RRR...RRR",
        ".RRR.RRR.",
        "..RRRRR..",
        "...RRR...",
    ])
    # 9. Windmill Blades
    m_windmill = _ascii_block([
        "RRRR.....",
        "RRRR..GGG",
        "RRRR..GGG",
        "...WWWGGG",
        "...WGWGGG",
        "GGGWWW...",
        "GGG..RRRR",
        "GGG..RRRR",
        ".....RRRR",
    ])
    # 10. Stepped Diamond
    m_diamond = _ascii_block([
        "GG..W..GG",
        "G..WWW..G",
        "..WWWWW..",
        ".WWWRWWW.",
        "WWWRGRWWW",
        ".WWWRWWW.",
        "..WWWWW..",
        "G..WWW..G",
        "GG..W..GG",
    ])
    # 11. Woven Braid
    m_braid = _ascii_block([
        "RRR....WW",
        "RGR...WWW",
        "RRR..WWW.",
        "....WWW..",
        "...WWW...",
        "..WWW....",
        ".WWW..RRR",
        "WWW...RGR",
        "WW....RRR",
    ])
    # 12. Shoofly Block
    m_shoofly = _ascii_block([
        "WWW...GGG",
        "WW.....GG",
        "W..RRR..G",
        "...RRR...",
        "...RGR...",
        "...RRR...",
        "G..RRR..W",
        "GG.....WW",
        "GGG...WWW",
    ])
    # 13. Churn Dash
    m_churn = _ascii_block([
        "WW.RRR.WW",
        "WW.....WW",
        ".........",
        "R..GGG..R",
        "R..GWG..R",
        "R..GGG..R",
        ".........",
        "WW.....WW",
        "WW.RRR.WW",
    ])
    # 14. Bow Tie
    m_bowtie = _ascii_block([
        ".RRRR....",
        "RRRRR....",
        "RRRRR....",
        "RRRRRG...",
        "...GGG...",
        "...GRRRRR",
        "....RRRRR",
        "....RRRRR",
        "....RRRR.",
    ])
    # 15. Nine-Patch Nested
    m_nine = _ascii_block([
        "RRR...RRR",
        "RWR...RWR",
        "RRR...RRR",
        "...GGG...",
        "...GWG...",
        "...GGG...",
        "RRR...RRR",
        "RWR...RWR",
        "RRR...RRR",
    ])
    # 16. Sawtooth Star (symmetric airy diamond eye in B&W!)
    m_sawtooth = _ascii_block([
        "....R....",
        "...RRR...",
        "..WWWWW..",
        ".RWW.WWR.",
        "RRW.G.WRR",
        ".RWW.WWR.",
        "..WWWWW..",
        "...RRR...",
        "....R....",
    ])
    # 17. Hourglass
    m_hourglass = _ascii_block([
        "RRRRRRRRR",
        ".RRRRRRR.",
        "..RRRRR..",
        "...RRR...",
        "W...G...W",
        "WW..G..WW",
        "WWW...WWW",
        "WWWW.WWWW",
        "WWWWWWWWW",
    ])
    # 18. Diagonal Sash Ribbon
    m_diag = _ascii_block([
        "WRG...WRG",
        "RG...WRG.",
        "G...WRG..",
        "...WRG...",
        "..WRG...W",
        ".WRG...WR",
        "WRG...WRG",
        "RG...WRG.",
        "G...WRG..",
    ])
    # 19. Corner Staircase (bold stepped ribbon with golden base bar -> zero diagonal ambiguity!)
    m_steps = _ascii_block([
        "RRRRRRRR.",
        "RRRRRRR..",
        "RRRRRR...",
        "RRRRR...G",
        "RRRR...GG",
        "RRR...GGG",
        "RR...GGGG",
        "R...GGGGG",
        "....GGGGG",
    ])
    # 20. Quarter Ring Arc
    m_qring = _ascii_block([
        "GGG...RRR",
        "GGGG..RRR",
        "GGG....RR",
        "GG......R",
        ".........",
        ".........",
        "RR......W",
        "RRR....WW",
        "RRR...WWW",
    ])
    # 21. Lantern Frame
    m_lantern = _ascii_block([
        "...GGG...",
        ".RRRRRRR.",
        ".R.....R.",
        ".R.WWW.R.",
        ".R.WGW.R.",
        ".R.WWW.R.",
        ".R.....R.",
        ".RRRRRRR.",
        "...GGG...",
    ])
    # 22. Flagstone Cross
    m_flagstone = _ascii_block([
        "RRRRRRRRR",
        "R........",
        "R...WW...",
        "R...WW...",
        "R.GGWWGGG",
        "R.GGWWGGG",
        "R...WW...",
        "R...WW...",
        "R........",
    ])
    # 23. Double Cross Frame
    m_cross = _ascii_block([
        "RR..W..GG",
        "RR..W..GG",
        "....W....",
        "....W....",
        "WWWWWWWWW",
        "....W....",
        "....W....",
        "GG..W..RR",
        "GG..W..RR",
    ])
    # 24. Tumbling Blocks
    m_tumbling = _ascii_block([
        "WWWW.....",
        "WWWWW....",
        ".WWWWW...",
        "GG.RRRRR.",
        "GGG.RRRRR",
        "GGGG.RRRR",
        ".GGGG.RRR",
        "..GGGG...",
        "...GGG...",
    ])
    # 25. Cat-in-Window Diamond (centered bright diamond star inside golden corners)
    m_window = _ascii_block([
        "GG.....GG",
        "GG.PPP.GG",
        "..PPPPP..",
        ".PPP.PPP.",
        ".PP.W.PP.",
        ".PPP.PPP.",
        "..PPPPP..",
        "GG.PPP.GG",
        "GG.....GG",
    ])

    # Cohesive warm patchwork ground palette cycling across deep indigo ('B'), deep pine ('s'), and deep wine ('r')!
    layout: list[tuple[BlockFn, str]] = [
        # Row 0 (tiles 0..5) — rotate tile 3 log cabin so tiles 2 & 3 aren't twin benches in B&W!
        (m_qring, "B"), (m_geese, "s"), (m_log, "B"), (_rot90(m_log), "s"), (_rot90(m_geese), "B"), (_rot90(m_qring), "s"),
        # Row 1 (tiles 6..11)
        (_rot270(m_geese), "s"), (m_pinwheel, "B"), (m_chevron, "r"), (_rot90(m_chevron), "B"), (_rot90(m_windmill), "s"), (_rot180(m_geese), "B"),
        # Row 2 (tiles 12..17)
        (m_flagstone, "B"), (m_tulip, "s"), (m_star8, "B"), (m_braid, "s"), (m_windmill, "B"), (_mirror_h(m_flagstone), "r"),
        # Row 3 (tiles 18..23) — tile 21 (3,3) gets replaced by Child's Embroidered Apartment!
        (_mirror_v(m_flagstone), "r"), (m_shoofly, "B"), (m_heart, "s"), (m_diamond, "B"), (m_lantern, "s"), (_rot180(m_flagstone), "B"),
        # Row 4 (tiles 24..29)
        (m_steps, "B"), (m_hourglass, "s"), (m_churn, "B"), (m_nine, "s"), (_rot90(m_hourglass), "B"), (_mirror_h(m_steps), "s"),
        # Row 5 (tiles 30..35) — tile 30 (0,5) gets replaced by Thread Spool & Two Buttons!
        (m_bowtie, "B"), (m_pine, "B"), (m_diag, "s"), (_mirror_h(m_diag), "B"), (m_cross, "s"), (_rot180(m_qring), "B"),
    ]
    # Note: make sure tile 20 & 31 & 22 are all rich unique motifs (we also have m_tumbling & m_window & m_sawtooth!)
    layout[15] = (m_tumbling, "s")
    layout[20] = (m_heart, "B")
    layout[22] = (m_sawtooth, "s")
    layout[27] = (m_window, "B")
    layout[34] = (m_cross, "r")
    layout[35] = (_rot180(m_qring), "B")

    return [_with_ground(fn, ground) for fn, ground in layout]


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

    # Warm quilted outer binding edge along the very outer perimeter (row 0, row 59, col 0, col 59)
    for i in range(size):
        ch = "R" if i % 3 != 0 else "o"
        set_px(g, i, 0, ch)
        set_px(g, i, size - 1, ch)
        set_px(g, 0, i, ch)
        set_px(g, size - 1, i, ch)

    overrides: dict[tuple[int, int], str] = {}

    # === LIVING DETAIL 1: Tile 21 (3,3) — Child's Hand-Embroidered Rooftop Apartment ===
    # Solid crisp 1px warm ochre stitch border; in B&W, WHITE house walls ('0') with DARK roof, antenna, windows & door!
    apt_clean = [
        "GGGGGGGGGG",
        "GBBWWWBBBG",
        "GBBRWBBBBG",
        "GBRRRRRRBG",
        "GBWWWWWWBG",
        "GBWGWWdWBG",
        "GBWWWWWWBG",
        "GBWdWdWWBG",
        "GBWWWdWWBG",
        "GGGGGGGGGG",
    ]
    stamp_ascii(g, 30, 30, apt_clean)
    # Inverted B&W apartment readability: solid outer frame + roof + rooftop antenna + windows + door = '1'; house facade & sky = '0'!
    for dy, row in enumerate(apt_clean):
        for dx, ch in enumerate(row):
            px, py = 30 + dx, 30 + dy
            if dy in (0, 9) or dx in (0, 9):
                overrides[(px, py)] = "1"
            elif dy in (1, 2):
                # Rooftop antenna & chimney read crisply against white sky
                overrides[(px, py)] = "1" if ch in ("W", "R") else "0"
            elif dy == 3:
                # Pitched crimson roof
                overrides[(px, py)] = "1" if ch == "R" else "0"
            else:
                # Crisp WHITE ('0') house facade with DARK ('1') lit/unlit windows & front door!
                overrides[(px, py)] = "1" if ch in ("G", "d") else "0"

    # === LIVING DETAIL 2: Tile 30 (0,5) — Hourglass Wooden Thread Spool & Two Rounded Buttons ===
    # Clean I-shaped wooden spool pulled 1px off left border + two distinct rounded buttons (zero square sockets!)
    spool_tile = [
        "RBBBBBBBBd",
        "oBFFFFFBGB",
        "RBbRRRBGdG",
        "RBBPRRBGGG",
        "RBbRRrBBBB",
        "RBBPRrBWWB",
        "RBBFFFFWdW",
        "oBffffBWWB",
        "RBBBBBBBBd",
        "RRRRRRRRRo",
    ]
    stamp_ascii(g, 0, 50, spool_tile)
    for dy, row in enumerate(spool_tile):
        for dx, ch in enumerate(row):
            px, py = dx, 50 + dy
            if dy == 9 or dx == 0:
                overrides[(px, py)] = "1" if ch == "R" else "0"
            elif ch in ("F", "R", "r", "P", "W", "G"):
                overrides[(px, py)] = "1"
            else:
                overrides[(px, py)] = "0"

    color_grid = to_strings(g)
    # Delicate running-stitch ticks along tile seams (r=9 / c=9) for blocks that have natural interior breathing lanes
    for tx_s, ty_s in ((1, 0), (2, 0), (4, 0), (1, 2), (2, 3), (2, 4)):
        sy = ty_s * 10 + 9
        for dx in (1, 3, 5, 7):
            overrides[(tx_s * 10 + dx, sy)] = "1"
    for tx_s, ty_s in ((0, 1), (1, 2), (2, 4)):
        sx = tx_s * 10 + 9
        for dy in (1, 3, 5, 7):
            overrides[(sx, ty_s * 10 + dy)] = "1"
    # Dyed cloth grounds (B, b, s, r, d, f) = '0'; bright stitched patchwork motifs (R, P, W, w, G, o, g, t, S, F) = '1'!
    dark_keys = {"R", "P", "W", "w", "G", "o", "g", "t", "S", "F"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    solve_mask = tighten_giant_empty_lines(color_grid, solve_mask)

    return PieceSpec(
        id="quilt-05",
        season=1,
        order_index=20,
        kind="giant_textile",
        category="quilt",
        title={
            "en": "Grand Patchwork Quilt",
            "tr": "Büyük Kırkyama Yorgan",
            "de": "Große Patchworkdecke",
        },
        subtitle={
            "en": "Child's apartment square & thread spool",
            "tr": "Ortadaki apartman karesi ve makara",
            "de": "Gesticktes Wohnhaus & Garnrolle",
        },
        hem_ticket={
            "en": "Thirty-five classic patchwork squares; in the middle, the youngest stitched our own apartment block.",
            "tr": "Otuz beş kare geleneksel kırkyama; ortadaki tek kareye küçük çocuk kendi apartmanımızı diktirmiş.",
            "de": "Fünfunddreißig traditionelle Flicken; in die Mitte ließ das Jüngste unser eigenes Wohnhaus sticken.",
        },
        story_details=[
            {
                "label": {
                    "en": "Child's Apartment Square",
                    "tr": "Çocuğun Diktiği Apartman",
                    "de": "Gesticktes Wohnhaus",
                },
                "description": {
                    "en": "Amidst thirty-five sewn patchwork squares sits a stitched facade with a rooftop TV antenna and one lit window.",
                    "tr": "Otuz beş geleneksel kırkyama karesi arasında çatısında anteni ve tek ışıklı penceresi olan apartman karesi duruyor.",
                    "de": "Zwischen fünfunddreißig klassischen Patchwork-Feldern steht ein gesticktes Haus mit Dachantenne und einem erleuchteten Fenster.",
                },
                "tiles": [21],
            },
            {
                "label": {
                    "en": "Thread Spool & Buttons",
                    "tr": "İplik Makarası ve Düğmeler",
                    "de": "Garnrolle & Ersatzknöpfe",
                },
                "description": {
                    "en": "A wooden spool of crimson thread and two spare buttons resting on the lower-left quilt corner.",
                    "tr": "Sol alt köşede unutulmuş ahşap kırmızı iplik makarası ve iki yedek düğme.",
                    "de": "Eine hölzerne Rolle mit karmesinrotem Garn und zwei Ersatzknöpfe in der unteren linken Ecke.",
                },
                "tiles": [30],
            },
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
        completed_art="art/pieces/quilt-05.webp",
    )
