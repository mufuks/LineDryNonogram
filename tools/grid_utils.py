"""Grid drawing primitives, solveMask derivation, clues, and checksums."""

from __future__ import annotations

import hashlib
from typing import Callable


def make_blank(width: int, height: int, fill: str = "B") -> list[list[str]]:
    return [[fill for _ in range(width)] for _ in range(height)]


def set_px(grid: list[list[str]], x: int, y: int, code: str) -> None:
    if 0 <= y < len(grid) and 0 <= x < len(grid[0]):
        grid[y][x] = code


def fill_rect(
    grid: list[list[str]], x: int, y: int, w: int, h: int, code: str
) -> None:
    height = len(grid)
    width = len(grid[0])
    for r in range(y, y + h):
        if 0 <= r < height:
            for c in range(x, x + w):
                if 0 <= c < width:
                    grid[r][c] = code


def draw_line(
    grid: list[list[str]], x0: int, y0: int, x1: int, y1: int, code: str
) -> None:
    dx = abs(x1 - x0)
    dy = abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx - dy
    x, y = x0, y0
    while True:
        set_px(grid, x, y, code)
        if x == x1 and y == y1:
            break
        e2 = 2 * err
        if e2 > -dy:
            err -= dy
            x += sx
        if e2 < dx:
            err += dx
            y += sy


def stamp_ascii(
    grid: list[list[str]],
    x: int,
    y: int,
    rows: list[str],
    transparent: str = ".",
) -> None:
    for dy, row in enumerate(rows):
        for dx, ch in enumerate(row):
            if ch != transparent:
                set_px(grid, x + dx, y + dy, ch)


def stamp_with_shadow(
    grid: list[list[str]],
    x: int,
    y: int,
    rows: list[str],
    shadow_code: str = "d",
    shadow_offset: tuple[int, int] = (1, 1),
    transparent: str = ".",
    skip_shadow_on: set[str] | None = None,
) -> None:
    """Stamp an ASCII sprite with a soft drop shadow cast underneath non-transparent pixels."""
    skip = skip_shadow_on if skip_shadow_on is not None else {"X"}
    ox, oy = shadow_offset
    height = len(grid)
    width = len(grid[0])
    # Shadow pass first so sprite pixels paint cleanly on top
    for dy, row in enumerate(rows):
        for dx, ch in enumerate(row):
            if ch != transparent:
                sx, sy = x + dx + ox, y + dy + oy
                if 0 <= sy < height and 0 <= sx < width and grid[sy][sx] not in skip:
                    grid[sy][sx] = shadow_code
    stamp_ascii(grid, x, y, rows, transparent=transparent)


def set_8fold(
    grid: list[list[str]],
    cx: float,
    cy: float,
    dx: int,
    dy: int,
    code: str,
) -> None:
    """Plot exact 8-fold symmetric pixels around center (cx, cy) without float drift."""
    x_lo = int(cx)
    x_hi = x_lo + 1 if (cx - x_lo) >= 0.25 else x_lo
    y_lo = int(cy)
    y_hi = y_lo + 1 if (cy - y_lo) >= 0.25 else y_lo
    points = (
        (x_hi + dx, y_hi + dy),
        (x_lo - dx, y_hi + dy),
        (x_hi + dx, y_lo - dy),
        (x_lo - dx, y_lo - dy),
        (x_hi + dy, y_hi + dx),
        (x_lo - dy, y_hi + dx),
        (x_hi + dy, y_lo - dx),
        (x_lo - dy, y_lo - dx),
    )
    for px, py in points:
        set_px(grid, px, py, code)


def apply_sunbeam_map(
    grid: list[list[str]],
    mask_fn: Callable[[int, int], bool],
    remap: dict[str, str],
) -> None:
    """Remap wool colors inside a lighting predicate (e.g. diagonal afternoon sunbeam)."""
    height = len(grid)
    width = len(grid[0])
    for y in range(height):
        for x in range(width):
            if mask_fn(x, y):
                ch = grid[y][x]
                if ch in remap:
                    grid[y][x] = remap[ch]


def to_strings(grid: list[list[str]]) -> list[str]:
    return ["".join(row) for row in grid]


def derive_solve_mask(
    color_grid: list[str],
    dark_keys: set[str],
    overrides: dict[tuple[int, int], str] | None = None,
) -> list[str]:
    """Derive monochrome solveMask ('1'/'0') from colorGrid + dark_keys + overrides.

    Cutout cells ('X') always default to '0'. Explicit overrides use canonical
    (x, y) = (col, row) keys and apply afterwards so accidental cutout fills
    can be caught by the piece validator.
    """
    override_map = overrides or {}
    effective_dark = dark_keys - {"X"}
    mask_rows: list[str] = []
    for y, row in enumerate(color_grid):
        chars: list[str] = []
        for x, code in enumerate(row):
            if (x, y) in override_map:
                chars.append(override_map[(x, y)])
            elif code in effective_dark:
                chars.append("1")
            else:
                chars.append("0")
        mask_rows.append("".join(chars))
    return mask_rows


def derive_solve_mask_from_empty(
    color_grid: list[str],
    empty_keys: set[str] | None = None,
    overrides: dict[tuple[int, int], str] | None = None,
) -> list[str]:
    """Derive monochrome solveMask ('1'/'0') where 'X' and empty_keys map to '0'.

    Uses canonical (x, y) = (col, row) override keys matching derive_solve_mask().
    """
    override_map = overrides or {}
    effective_empty = {"X"} | (empty_keys or set())
    mask_rows: list[str] = []
    for y, row in enumerate(color_grid):
        chars: list[str] = []
        for x, code in enumerate(row):
            if (x, y) in override_map:
                chars.append(override_map[(x, y)])
            else:
                chars.append("0" if code in effective_empty else "1")
        mask_rows.append("".join(chars))
    return mask_rows


def compute_line_clues(bits: list[int]) -> list[int]:
    clues: list[int] = []
    run = 0
    for b in bits:
        if b:
            run += 1
        elif run > 0:
            clues.append(run)
            run = 0
    if run > 0:
        clues.append(run)
    return clues if clues else [0]


def slice_tile_bits(
    solve_mask: list[str],
    tx: int,
    ty: int,
    tile_size: int = 10,
    tile_width: int | None = None,
    tile_height: int | None = None,
) -> list[list[int]]:
    tw = tile_size if tile_width is None else tile_width
    th = tile_size if tile_height is None else tile_height
    y0 = ty * th
    x0 = tx * tw
    return [
        [1 if solve_mask[y0 + dy][x0 + dx] == "1" else 0 for dx in range(tw)]
        for dy in range(th)
    ]


def compute_checksum(color_grid: list[str], solve_mask: list[str]) -> str:
    h = hashlib.sha256()
    h.update("\n".join(color_grid).encode("utf-8"))
    h.update(b"\n---\n")
    h.update("\n".join(solve_mask).encode("utf-8"))
    return f"sha256:{h.hexdigest()}"


def tile_signature(bits: list[list[int]]) -> str:
    """Canonical string signature of a tile bitmatrix for exact intra-piece deduplication."""
    return "/".join("".join("1" if b else "0" for b in row) for row in bits)
