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


_TEXTURE_TONES = frozenset({"d", "D", "r", "b", "s", "w", "f", "o"})


def _tile_signature(bits: list[list[int]]) -> str:
    return "/".join("".join("1" if b else "0" for b in row) for row in bits)


def _line_keep_score(
    color_grid: list[str],
    x0: int,
    y0: int,
    idx: int,
    is_row: bool,
    tile_size: int,
) -> tuple[int, int, int, int]:
    """Higher score means this empty line is a better candidate to remain the 1 allowed [0] margin."""
    height = len(color_grid)
    width = len(color_grid[0])
    if is_row:
        gy = y0 + idx
        has_x = 1 if any(color_grid[gy][x0 + c] == "X" for c in range(tile_size)) else 0
        on_piece_edge = 1 if gy in (0, height - 1) else 0
    else:
        gx = x0 + idx
        has_x = 1 if any(color_grid[y0 + r][gx] == "X" for r in range(tile_size)) else 0
        on_piece_edge = 1 if gx in (0, width - 1) else 0
    on_tile_edge = 1 if idx in (0, tile_size - 1) else 0
    edge_closeness = -min(idx, tile_size - 1 - idx)
    return (has_x, on_piece_edge, on_tile_edge, edge_closeness)


def _candidate_line_patterns(
    bits: list[list[int]],
    color_grid: list[str],
    x0: int,
    y0: int,
    line_idx: int,
    is_row: bool,
    other_excess: set[int],
    protected: set[tuple[int, int]],
    tile_size: int,
) -> list[list[tuple[int, int]]]:
    """Build deterministic woven-stitch candidate patterns for one excess empty row or column."""
    usable: list[int] = []
    for k in range(tile_size):
        c, r = (k, line_idx) if is_row else (line_idx, k)
        gx, gy = x0 + c, y0 + r
        if color_grid[gy][gx] != "X" and (gx, gy) not in protected:
            usable.append(k)
    if not usable:
        return []

    usable_set = set(usable)

    def cell_score(k: int) -> float:
        c, r = (k, line_idx) if is_row else (line_idx, k)
        score = 0.0
        if k in other_excess:
            score += 40.0
        if color_grid[y0 + r][x0 + c] in _TEXTURE_TONES:
            score += 12.0
        # Prefer stitches anchored next to an existing filled neighbor (less floating dust)
        if is_row:
            if (r > 0 and bits[r - 1][c]) or (r + 1 < tile_size and bits[r + 1][c]):
                score += 10.0
        else:
            if (c > 0 and bits[r][c - 1]) or (c + 1 < tile_size and bits[r][c + 1]):
                score += 10.0
        score += 5.0 - abs(k - (tile_size - 1) / 2.0)
        return score

    def to_coords(ks: list[int]) -> list[tuple[int, int]]:
        return [(k, line_idx) if is_row else (line_idx, k) for k in ks]

    patterns: list[list[tuple[int, int]]] = []
    seen: set[tuple[tuple[int, int], ...]] = set()

    def push(ks: list[int]) -> None:
        if not ks or any(k not in usable_set for k in ks):
            return
        coords = to_coords(ks)
        key = tuple(coords)
        if key not in seen:
            seen.add(key)
            patterns.append(coords)

    # 1. Intersections with excess lines on the perpendicular axis (paired with a 2px dash first)
    inter_ks = sorted((k for k in usable if k in other_excess), key=cell_score, reverse=True)
    for k in inter_ks:
        if k + 1 in usable_set:
            push([k, k + 1])
        if k - 1 in usable_set:
            push([k - 1, k])
        push([k])

    # 2. Clean 2px woven dashes (best balance of crisp textile texture & minimal visual weight)
    dashes_2 = [
        [k, k + 1] for k in usable if (k + 1) in usable_set
    ]
    dashes_2.sort(key=lambda pair: cell_score(pair[0]) + cell_score(pair[1]), reverse=True)
    for pair in dashes_2:
        push(pair)

    # 3. Balanced symmetric stitch pairs (e.g. (2, 7) or (3, 6))
    for k in (3, 2, 1, 4):
        mirror = tile_size - 1 - k
        if k != mirror:
            push([k, mirror])

    # 4. Rhythmic 3-bead woven stitches along full border/selvedge lines
    for triple in ([1, 4, 7], [2, 5, 8], [1, 5, 8], [2, 4, 7]):
        push(triple)

    # 5. Clean 3px woven dashes
    dashes_3 = [
        [k, k + 1, k + 2]
        for k in usable
        if (k + 1) in usable_set and (k + 2) in usable_set
    ]
    dashes_3.sort(
        key=lambda tri: sum(cell_score(k) for k in tri), reverse=True
    )
    for tri in dashes_3:
        push(tri)

    # 6. Single subtle woven tick fallback
    for k in sorted(usable, key=cell_score, reverse=True):
        push([k])

    return patterns


def tighten_giant_empty_lines(
    color_grid: list[str],
    solve_mask: list[str],
    protected_cells: set[tuple[int, int]] | None = None,
    max_empty_per_axis: int = 1,
    tile_size: int = 10,
    min_fill: int = 22,
    max_fill: int = 78,
) -> list[str]:
    """Tighten residual giant-textile tiles so every tile has at most max_empty_per_axis [0] rows and cols.

    Never modifies colorGrid, never fills 'X' cutouts or protected_cells, leaves already-compliant tiles
    untouched, and guarantees line_logic solvability, density bounds, and intra-piece tile uniqueness.
    """
    from tools.solver import solve_tile_line_logic

    height = len(solve_mask)
    width = len(solve_mask[0])
    tile_rows = height // tile_size
    tile_cols = width // tile_size
    protected = protected_cells or set()
    total_cells = tile_size * tile_size

    full_bits = [[1 if ch == "1" else 0 for ch in row] for row in solve_mask]
    sigs_by_tile: dict[tuple[int, int], str] = {}
    for ty in range(tile_rows):
        for tx in range(tile_cols):
            tb = [
                [full_bits[ty * tile_size + r][tx * tile_size + c] for c in range(tile_size)]
                for r in range(tile_size)
            ]
            sigs_by_tile[(tx, ty)] = _tile_signature(tb)

    for ty in range(tile_rows):
        for tx in range(tile_cols):
            x0, y0 = tx * tile_size, ty * tile_size
            bits = [
                [full_bits[y0 + r][x0 + c] for c in range(tile_size)]
                for r in range(tile_size)
            ]
            empty_rows = [r for r in range(tile_size) if not any(bits[r])]
            empty_cols = [c for c in range(tile_size) if not any(bits[r][c] for r in range(tile_size))]
            if len(empty_rows) <= max_empty_per_axis and len(empty_cols) <= max_empty_per_axis:
                continue

            other_sigs = {
                sig for key, sig in sigs_by_tile.items() if key != (tx, ty)
            }

            def is_valid_tile(cand: list[list[int]]) -> bool:
                filled = sum(sum(row) for row in cand)
                if filled * 100 < min_fill * total_cells or filled * 100 > max_fill * total_cells:
                    return False
                if _tile_signature(cand) in other_sigs:
                    return False
                res = solve_tile_line_logic(cand)
                return res.solved and res.matches_target

            def is_fully_tight(cand: list[list[int]]) -> bool:
                er = sum(1 for r in range(tile_size) if not any(cand[r]))
                ec = sum(1 for c in range(tile_size) if not any(cand[r][c] for r in range(tile_size)))
                return er <= max_empty_per_axis and ec <= max_empty_per_axis

            # Order which empty lines to keep empty (best margin candidate first; try alternates if needed)
            ranked_rows = sorted(
                empty_rows,
                key=lambda r: _line_keep_score(color_grid, x0, y0, r, True, tile_size),
                reverse=True,
            )
            ranked_cols = sorted(
                empty_cols,
                key=lambda c: _line_keep_score(color_grid, x0, y0, c, False, tile_size),
                reverse=True,
            )

            keep_row_choices: list[set[int]] = (
                [{r} for r in ranked_rows]
                if len(ranked_rows) > max_empty_per_axis and max_empty_per_axis == 1
                else [set(ranked_rows[:max_empty_per_axis])]
            )
            keep_col_choices: list[set[int]] = (
                [{c} for c in ranked_cols]
                if len(ranked_cols) > max_empty_per_axis and max_empty_per_axis == 1
                else [set(ranked_cols[:max_empty_per_axis])]
            )

            solved_bits: list[list[int]] | None = None

            for keep_r in keep_row_choices:
                if solved_bits is not None:
                    break
                for keep_c in keep_col_choices:
                    if solved_bits is not None:
                        break
                    # Phase 1: Greedy line-by-line keeping every intermediate step line-logic solvable
                    work = [row[:] for row in bits]
                    progressed = True
                    while progressed and not is_fully_tight(work):
                        progressed = False
                        cur_er = [r for r in range(tile_size) if not any(work[r]) and r not in keep_r]
                        cur_ec = [
                            c
                            for c in range(tile_size)
                            if not any(work[r][c] for r in range(tile_size)) and c not in keep_c
                        ]
                        cur_ec_set = set(cur_ec)
                        cur_er_set = set(cur_er)

                        target_lines: list[tuple[bool, int]] = (
                            [(True, r) for r in cur_er] + [(False, c) for c in cur_ec]
                        )
                        for is_row, line_idx in target_lines:
                            other_set = cur_ec_set if is_row else cur_er_set
                            for pattern in _candidate_line_patterns(
                                work, color_grid, x0, y0, line_idx, is_row, other_set, protected, tile_size
                            ):
                                trial = [row[:] for row in work]
                                for pc, pr in pattern:
                                    trial[pr][pc] = 1
                                if is_valid_tile(trial):
                                    work = trial
                                    progressed = True
                                    break
                            if progressed:
                                break

                    if is_fully_tight(work) and is_valid_tile(work):
                        solved_bits = work
                        break

                    # Phase 2: Joint repair (apply top aesthetic patterns simultaneously across all excess lines)
                    fix_rows = [r for r in ranked_rows if r not in keep_r]
                    fix_cols = [c for c in ranked_cols if c not in keep_c]
                    joint_targets: list[tuple[bool, int]] = (
                        [(True, r) for r in fix_rows] + [(False, c) for c in fix_cols]
                    )
                    per_line_cands = [
                        _candidate_line_patterns(
                            bits,
                            color_grid,
                            x0,
                            y0,
                            line_idx,
                            is_row,
                            set(fix_cols) if is_row else set(fix_rows),
                            protected,
                            tile_size,
                        )[:12]
                        for is_row, line_idx in joint_targets
                    ]
                    if all(per_line_cands):
                        # Bounded deterministic search over joint combinations (fastest-first)
                        found_joint: list[list[int]] | None = None
                        budget = [300]

                        def _dfs(idx: int, cur: list[list[int]]) -> None:
                            nonlocal found_joint
                            if found_joint is not None or budget[0] <= 0:
                                return
                            if idx == len(joint_targets):
                                budget[0] -= 1
                                if is_fully_tight(cur) and is_valid_tile(cur):
                                    found_joint = cur
                                return
                            is_row, line_idx = joint_targets[idx]
                            already_filled = (
                                any(cur[line_idx])
                                if is_row
                                else any(cur[r][line_idx] for r in range(tile_size))
                            )
                            if already_filled:
                                _dfs(idx + 1, cur)
                                return
                            for pat in per_line_cands[idx]:
                                nxt = [row[:] for row in cur]
                                for pc, pr in pat:
                                    nxt[pr][pc] = 1
                                _dfs(idx + 1, nxt)
                                if found_joint is not None or budget[0] <= 0:
                                    return

                        _dfs(0, bits)
                        if found_joint is not None:
                            solved_bits = found_joint
                            break

            if solved_bits is not None:
                for r in range(tile_size):
                    for c in range(tile_size):
                        full_bits[y0 + r][x0 + c] = solved_bits[r][c]
                sigs_by_tile[(tx, ty)] = _tile_signature(solved_bits)

    return ["".join("1" if b else "0" for b in row) for row in full_bits]
