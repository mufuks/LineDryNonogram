"""Piece 07: Turned-Corner Kilim (40x60 = 24 tiles) with dog-eared fold revealing floorboards, key, and envelope."""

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


def build_folded_rug_04() -> PieceSpec:
    width, height = 40, 60
    g = make_blank(width, height, "B")

    # Top & bottom bare floor margin with kilim fringe tassels
    fill_rect(g, 0, 0, width, 2, "X")
    fill_rect(g, 0, height - 2, width, 2, "X")
    for x in range(2, width - 2, 2):
        set_px(g, x, 0, "W")
        set_px(g, x, 1, "W")
        set_px(g, x, height - 2, "W")
        set_px(g, x, height - 1, "W")

    # Outer charcoal selvedge + vertical side guard stripes
    fill_rect(g, 1, 2, width - 2, height - 4, "D")
    fill_rect(g, 2, 3, width - 4, height - 6, "B")

    # Side vertical sawtooth stripes (non-10-divisible 7px phase)
    for y in range(3, height - 3):
        phase = y % 7
        set_px(g, 2, y, "R" if phase < 4 else "G")
        set_px(g, 3, y, "W" if phase in (1, 2, 5) else "B")
        set_px(g, 4, y, "S" if phase in (0, 3, 4) else "B")
        set_px(g, width - 3, y, "R" if phase < 4 else "G")
        set_px(g, width - 4, y, "W" if phase in (1, 2, 5) else "B")
        set_px(g, width - 5, y, "S" if phase in (0, 3, 4) else "B")

    # Horizontal flat-weave kilim chevron & stacked diamond bands (period 11 -> never aligns with 10x10!)
    for y in range(4, height - 4):
        band = (y - 4) % 11
        for x in range(5, width - 5):
            if band in (0, 10):
                # Crisp striped divider bar (period 4 avoids tile-3 switching pair at x=30,32)
                g[y][x] = "W" if (x % 4 != 1) else "D"
            elif band in (1, 9):
                # Bold zigzag chevron ridge
                zig = abs((x % 6) - 3)
                g[y][x] = "G" if zig <= 1 else "B"
            elif band in (2, 8):
                zig = abs(((x + 3) % 6) - 3)
                g[y][x] = "S" if zig <= 1 else "B"
            else:
                # Central band (rows 3..7 of each 11-row band): stacked stepped diamond lozenges (width 9)
                lx = (x - 5) % 9
                dy = abs(band - 5)
                dx = abs(lx - 4)
                dist = dx + dy
                if dist <= 1:
                    g[y][x] = "G"
                elif dist == 2:
                    g[y][x] = "W"
                elif dist == 3:
                    g[y][x] = "R" if ((y - 4) // 11) % 2 == 0 else "S"
                elif dist == 4:
                    g[y][x] = "P" if ((y - 4) // 11) % 2 == 0 else "R"
                else:
                    g[y][x] = "B"

    # === LIVING DETAIL: Dog-Eared Folded Bottom-Left Corner across Tiles (0,4), (0,5), (1,5) [16, 20, 21] ===
    # Fold crease line: y - x = 42 (runs from (0, 42) down-right to (17, 59))
    fold_k = 42
    overrides: dict[tuple[int, int], str] = {}

    for y in range(40, height):
        for x in range(0, 20):
            if y - x > fold_k:
                # Exposed warm wood floorboards underneath the lifted kilim corner!
                is_plank_seam = (x % 5 == 0) or (y == 52 and x < 10)
                g[y][x] = "f" if is_plank_seam else "F"
                overrides[(x, y)] = "1" if is_plank_seam else "0"
            elif y - x == fold_k:
                # Crisp dark charcoal fold crease shadow
                g[y][x] = "D"
                overrides[(x, y)] = "1"
            elif x + y >= 42 and y >= 42 and x <= 17:
                # Reflected triangular flap folded back onto the kilim (pale reverse weave!)
                # Mirror (x, y) across y - x = 42 -> src_x = y - 42, src_y = x + 42
                src_x = y - fold_k
                src_y = x + fold_k
                if 0 <= src_x <= 17 and 42 <= src_y < height:
                    stripe = (x + y) % 3
                    g[y][x] = "w" if stripe == 0 else ("g" if stripe == 1 else "P")
                    overrides[(x, y)] = "1" if stripe in (0, 2) else "0"

    # Hidden lost cellar iron key tucked on the exposed wooden floorboards (tile 20: cols 2..8, rows 47..56)
    key_sprite = [
        ".DDD.",
        "DWDWD",
        ".DDD.",
        "..D..",
        "..D..",
        "..DDD",
        "..D..",
        "..DD.",
    ]
    stamp_ascii(g, 2, 48, key_sprite)
    for dy, row in enumerate(key_sprite):
        for dx, ch in enumerate(row):
            if ch != ".":
                overrides[(2 + dx, 48 + dy)] = "1"

    # Hidden yellowed folded envelope resting near bottom floorboards (tiles 20-21: cols 8..14, rows 54..58)
    env_sprite = [
        "DDDDDDD",
        "DgggRRD",
        "DDgDRRD",
        "DgDDggD",
        "DDDDDDD",
    ]
    stamp_ascii(g, 8, 54, env_sprite)
    for dy, row in enumerate(env_sprite):
        for dx, ch in enumerate(row):
            if ch != ".":
                overrides[(8 + dx, 54 + dy)] = "1" if ch in ("D", "R") else "0"

    color_grid = to_strings(g)
    dark_keys = {"R", "W", "G", "P", "S"}
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)

    return PieceSpec(
        id="folded-rug-04",
        season=1,
        order_index=7,
        kind="giant_textile",
        category="kilim",
        title={"en": "Turned-Corner Kilim", "tr": "Kıvrık Köşeli Kilim"},
        subtitle={
            "en": "Folded corner revealing key & envelope",
            "tr": "Kıvrık köşenin altından çıkan anahtar ve zarf",
        },
        hem_ticket={
            "en": "The corner stayed turned back for years; underneath lay an old cellar key and a yellowed envelope.",
            "tr": "Kilimin köşesi yıllardır kıvrık duruyormuş; kaldırınca altından eski kömürlük anahtarı ile sararmış bir zarf çıktı.",
        },
        story_details=[
            {
                "label": {"en": "Turned-Back Corner & Hidden Floor", "tr": "Kıvrık Köşe ve Altındaki Sır"},
                "description": {
                    "en": "The dog-eared kilim corner folds back onto itself, exposing wood floorboards with a cellar key and yellowed envelope.",
                    "tr": "İçe kıvrılmış kilim köşesi ahşap parkeyi açığa çıkarıyor; altında eski kömürlük anahtarı ve sararmış zarf saklı.",
                },
                "tiles": [16, 17, 20, 21],
            }
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )
