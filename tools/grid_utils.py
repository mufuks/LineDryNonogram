"""Grid drawing primitives, solveMask derivation, clues, and checksums."""

from __future__ import annotations

import hashlib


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


def to_strings(grid: list[list[str]]) -> list[str]:
    return ["".join(row) for row in grid]


def derive_solve_mask(
    color_grid: list[str],
    dark_keys: set[str],
    overrides: dict[tuple[int, int], str] | None = None,
) -> list[str]:
    """Derive monochrome solveMask ('1'/'0') from colorGrid + dark_keys + overrides.

    Cutout cells ('X') always default to '0'. Explicit overrides apply afterwards
    so accidental cutout fills can be caught by the piece validator.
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
    solve_mask: list[str], tx: int, ty: int, tile_size: int = 10
) -> list[list[int]]:
    y0 = ty * tile_size
    x0 = tx * tile_size
    return [
        [1 if solve_mask[y0 + dy][x0 + dx] == "1" else 0 for dx in range(tile_size)]
        for dy in range(tile_size)
    ]


def compute_checksum(color_grid: list[str], solve_mask: list[str]) -> str:
    h = hashlib.sha256()
    h.update("\n".join(color_grid).encode("utf-8"))
    h.update(b"\n---\n")
    h.update("\n".join(solve_mask).encode("utf-8"))
    return f"sha256:{h.hexdigest()}"
