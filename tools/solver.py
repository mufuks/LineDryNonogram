"""Exact N×N line-logic nonogram solver and piece validation/compilation gate."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

from tools.grid_utils import compute_checksum, compute_line_clues, slice_tile_bits, tile_signature
from tools.models import (
    SUPPORTED_LANGUAGES,
    CompiledPieceDict,
    PieceSpec,
    StoryDetailDict,
    TileDict,
)
from tools.palette import validate_color_grid


@dataclass(frozen=True)
class TileSolveResult:
    solved: bool
    deduced: list[list[int]]  # -1 unknown, 0 empty, 1 filled
    unsolved_cells: list[tuple[int, int]]  # (x, y) within tile
    iterations: int
    matches_target: bool
    filled_count: int
    total_cells: int
    fill_percent: int
    row_clues: list[list[int]]
    col_clues: list[list[int]]


MAX_LINE_LENGTH = 16


@lru_cache(maxsize=4)
def _clue_mask_index(line_len: int) -> dict[tuple[int, ...], tuple[int, ...]]:
    """Precompute all valid bitmasks grouped by clue tuple for a line of length line_len."""
    if line_len < 1 or line_len > MAX_LINE_LENGTH:
        raise ValueError(f"line_len {line_len} out of supported range 1..{MAX_LINE_LENGTH}")
    buckets: dict[tuple[int, ...], list[int]] = {}
    for mask in range(1 << line_len):
        clues: list[int] = []
        run = 0
        for i in range(line_len):
            if (mask >> i) & 1:
                run += 1
            elif run > 0:
                clues.append(run)
                run = 0
        if run > 0:
            clues.append(run)
        key = tuple(clues) if clues else (0,)
        buckets.setdefault(key, []).append(mask)
    return {k: tuple(v) for k, v in buckets.items()}


def solve_tile_line_logic(target_bits: list[list[int]]) -> TileSolveResult:
    """Solve a square/rectangular tile strictly via iterative row/column line intersection.

    Returns solved=True only when 100% of cells are deduced with zero guessing or backtracking.
    """
    height = len(target_bits)
    width = len(target_bits[0]) if height else 0
    if height == 0 or width == 0:
        raise ValueError("target_bits must be non-empty")
    if any(len(row) != width for row in target_bits):
        raise ValueError("target_bits rows must all have equal length")
    if height > MAX_LINE_LENGTH or width > MAX_LINE_LENGTH:
        raise ValueError(
            f"tile dimensions {width}x{height} exceed MAX_LINE_LENGTH={MAX_LINE_LENGTH}"
        )

    row_clues = [compute_line_clues(row) for row in target_bits]
    col_clues = [
        compute_line_clues([target_bits[r][c] for r in range(height)])
        for c in range(width)
    ]

    row_table = _clue_mask_index(width)
    col_table = _clue_mask_index(height)
    full_row_mask = (1 << width) - 1
    full_col_mask = (1 << height) - 1

    # Bitmasks per row: known_one[r] has 1 at bit c if (c, r) is deduced filled;
    # known_zero[r] has 1 at bit c if (c, r) is deduced empty.
    known_one = [0] * height
    known_zero = [0] * height

    row_candidates = [row_table[tuple(cl)] for cl in row_clues]
    col_candidates = [col_table[tuple(cl)] for cl in col_clues]

    iterations = 0
    changed = True
    while changed:
        changed = False
        iterations += 1

        # Row pass
        for r in range(height):
            ko = known_one[r]
            kz = known_zero[r]
            if (ko | kz) == full_row_mask:
                continue
            valid = [m for m in row_candidates[r] if (m & ko) == ko and (m & kz) == 0]
            if not valid:
                break
            must_one = full_row_mask
            can_one = 0
            for m in valid:
                must_one &= m
                can_one |= m
            must_zero = (~can_one) & full_row_mask
            if (must_one & ~ko) or (must_zero & ~kz):
                known_one[r] |= must_one
                known_zero[r] |= must_zero
                changed = True

        # Column pass
        for c in range(width):
            bit_c = 1 << c
            ko_col = 0
            kz_col = 0
            for r in range(height):
                if known_one[r] & bit_c:
                    ko_col |= 1 << r
                elif known_zero[r] & bit_c:
                    kz_col |= 1 << r
            if (ko_col | kz_col) == full_col_mask:
                continue
            valid = [
                m for m in col_candidates[c] if (m & ko_col) == ko_col and (m & kz_col) == 0
            ]
            if not valid:
                break
            must_one = full_col_mask
            can_one = 0
            for m in valid:
                must_one &= m
                can_one |= m
            must_zero = (~can_one) & full_col_mask
            new_ones = must_one & ~ko_col
            new_zeros = must_zero & ~kz_col
            if new_ones or new_zeros:
                for r in range(height):
                    bit_r = 1 << r
                    if new_ones & bit_r:
                        known_one[r] |= bit_c
                    elif new_zeros & bit_r:
                        known_zero[r] |= bit_c
                changed = True

    deduced: list[list[int]] = []
    unsolved_cells: list[tuple[int, int]] = []
    filled_count = 0
    for r in range(height):
        row_out: list[int] = []
        for c in range(width):
            if target_bits[r][c]:
                filled_count += 1
            bit_c = 1 << c
            if known_one[r] & bit_c:
                row_out.append(1)
            elif known_zero[r] & bit_c:
                row_out.append(0)
            else:
                row_out.append(-1)
                unsolved_cells.append((c, r))
        deduced.append(row_out)

    solved = len(unsolved_cells) == 0
    matches_target = solved and deduced == target_bits
    total_cells = width * height
    fill_percent = round((filled_count * 100) / total_cells)

    return TileSolveResult(
        solved=solved,
        deduced=deduced,
        unsolved_cells=unsolved_cells,
        iterations=iterations,
        matches_target=matches_target,
        filled_count=filled_count,
        total_cells=total_cells,
        fill_percent=fill_percent,
        row_clues=row_clues,
        col_clues=col_clues,
    )


def _check_localized(field_name: str, value: object, errors: list[str]) -> None:
    if not isinstance(value, dict):
        lang_list = ", ".join(repr(l) for l in SUPPORTED_LANGUAGES)
        errors.append(f"{field_name} must be a localized dict with {lang_list}")
        return
    for lang in SUPPORTED_LANGUAGES:
        text = value.get(lang)
        if not isinstance(text, str) or not text.strip():
            errors.append(f"{field_name}.{lang} must be a non-empty string")


def validate_and_compile_piece(
    spec: PieceSpec,
    min_fill: int = 22,
    max_fill: int = 78,
    tile_size: int = 10,
    max_giant_empty_lines: int = 1,
    tile_width: int | None = None,
    tile_height: int | None = None,
) -> tuple[CompiledPieceDict | None, list[str]]:
    """Run all verification gates on a PieceSpec and compile to engine-agnostic JSON."""
    errors: list[str] = []

    effective_tw = (
        tile_width
        if tile_width is not None
        else (spec.tile_width if spec.tile_width is not None else tile_size)
    )
    effective_th = (
        tile_height
        if tile_height is not None
        else (spec.tile_height if spec.tile_height is not None else tile_size)
    )

    if (
        effective_tw < 1
        or effective_tw > MAX_LINE_LENGTH
        or effective_th < 1
        or effective_th > MAX_LINE_LENGTH
    ):
        return None, [
            f"{spec.id}: tile dimensions {effective_tw}x{effective_th} "
            f"out of supported range 1..{MAX_LINE_LENGTH}"
        ]

    if spec.kind not in ("giant_textile", "memory", "secret"):
        errors.append(f"{spec.id}: invalid kind {spec.kind!r}")
    _check_localized(f"{spec.id}.title", spec.title, errors)
    _check_localized(f"{spec.id}.subtitle", spec.subtitle, errors)
    _check_localized(f"{spec.id}.hemTicket", spec.hem_ticket, errors)

    cg_errors = validate_color_grid(spec.color_grid)
    errors.extend(f"{spec.id}: {err}" for err in cg_errors)

    if not spec.solve_mask:
        errors.append(f"{spec.id}: solveMask must not be empty")
    if errors:
        return None, errors

    height = len(spec.color_grid)
    width = len(spec.color_grid[0])

    if len(spec.solve_mask) != height:
        errors.append(
            f"{spec.id}: solveMask height {len(spec.solve_mask)} != colorGrid height {height}"
        )
    for r, row in enumerate(spec.solve_mask):
        if len(row) != width:
            errors.append(
                f"{spec.id}: solveMask row {r} length {len(row)} != expected {width}"
            )
        for c, ch in enumerate(row):
            if ch not in ("0", "1"):
                errors.append(f"{spec.id}: invalid solveMask char {ch!r} at ({c}, {r})")
            elif ch == "1" and r < height and c < width and spec.color_grid[r][c] == "X":
                errors.append(
                    f"{spec.id}: cutout cell 'X' marked filled ('1') in solveMask at ({c}, {r})"
                )

    if width % effective_tw != 0 or height % effective_th != 0:
        errors.append(
            f"{spec.id}: dimensions {width}x{height} must be multiples of "
            f"tile dimensions {effective_tw}x{effective_th}"
        )
    if errors:
        return None, errors

    tile_cols = width // effective_tw
    tile_rows = height // effective_th
    total_tiles = tile_cols * tile_rows

    # Validate storyDetails bounds & collect story tile indices
    story_tile_set: set[int] = set()
    compiled_story_details: list[StoryDetailDict] = []
    for idx, detail in enumerate(spec.story_details):
        if not isinstance(detail, dict):
            errors.append(f"{spec.id}.storyDetails[{idx}] must be a dict")
            continue
        before_errs = len(errors)
        raw_label: object = detail.get("label")
        raw_desc: object = detail.get("description")
        _check_localized(f"{spec.id}.storyDetails[{idx}].label", raw_label, errors)
        _check_localized(f"{spec.id}.storyDetails[{idx}].description", raw_desc, errors)
        raw_tiles: object = detail.get("tiles")
        if not isinstance(raw_tiles, list) or not raw_tiles:
            errors.append(f"{spec.id}.storyDetails[{idx}].tiles must be a non-empty list")
            continue
        clean_tiles: list[int] = []
        for t_idx in raw_tiles:
            if isinstance(t_idx, bool) or not isinstance(t_idx, int) or t_idx < 0 or t_idx >= total_tiles:
                errors.append(
                    f"{spec.id}.storyDetails[{idx}]: tile index {t_idx!r} out of range 0..{total_tiles - 1}"
                )
            else:
                story_tile_set.add(t_idx)
                clean_tiles.append(t_idx)
        if len(errors) == before_errs and isinstance(raw_label, dict) and isinstance(raw_desc, dict):
            compiled_story_details.append(
                {
                    "label": {str(k): str(v) for k, v in raw_label.items()},
                    "description": {str(k): str(v) for k, v in raw_desc.items()},
                    "tiles": clean_tiles,
                }
            )

    # Verify every W×H tile: solvability, density, exact deduplication
    tiles_out: list[TileDict] = []
    seen_masks: dict[str, tuple[int, int, int]] = {}  # sig -> (index, tx, ty)

    for ty in range(tile_rows):
        for tx in range(tile_cols):
            tile_index = ty * tile_cols + tx
            bits = slice_tile_bits(
                spec.solve_mask,
                tx,
                ty,
                tile_width=effective_tw,
                tile_height=effective_th,
            )
            sig = tile_signature(bits)

            if sig in seen_masks:
                prev_idx, prev_tx, prev_ty = seen_masks[sig]
                errors.append(
                    f"{spec.id}: tile {tile_index} ({tx},{ty}) is an exact duplicate of tile {prev_idx} ({prev_tx},{prev_ty})"
                )
            else:
                seen_masks[sig] = (tile_index, tx, ty)

            result = solve_tile_line_logic(bits)
            if not result.solved or not result.matches_target:
                sample = result.unsolved_cells[:8]
                errors.append(
                    f"{spec.id}: tile {tile_index} ({tx},{ty}) failed line_logic gate "
                    f"({len(result.unsolved_cells)} unsolved cells, sample={sample})"
                )
            if (
                result.filled_count * 100 < min_fill * result.total_cells
                or result.filled_count * 100 > max_fill * result.total_cells
            ):
                exact_pct = (result.filled_count * 100) / result.total_cells
                errors.append(
                    f"{spec.id}: tile {tile_index} ({tx},{ty}) fill density {exact_pct:.1f}% "
                    f"outside [{min_fill}%, {max_fill}%]"
                )
            if spec.kind == "giant_textile" and max_giant_empty_lines >= 0:
                empty_rows = sum(1 for clue in result.row_clues if clue == [0])
                empty_cols = sum(1 for clue in result.col_clues if clue == [0])
                if empty_rows > max_giant_empty_lines or empty_cols > max_giant_empty_lines:
                    errors.append(
                        f"{spec.id}: tile {tile_index} ({tx},{ty}) has too many empty [0] lines "
                        f"(rows={empty_rows}, cols={empty_cols}, max={max_giant_empty_lines})"
                    )

            tiles_out.append(
                {
                    "index": tile_index,
                    "tx": tx,
                    "ty": ty,
                    "rowClues": result.row_clues,
                    "colClues": result.col_clues,
                    "fillPercent": result.fill_percent,
                    "solverTier": "line_logic",
                    "isStoryTile": tile_index in story_tile_set,
                }
            )

    if errors:
        return None, errors

    compiled: CompiledPieceDict = {
        "schemaVersion": "1.0.0",
        "id": spec.id,
        "season": spec.season,
        "orderIndex": spec.order_index,
        "kind": spec.kind,
        "category": spec.category,
        "title": dict(spec.title),
        "subtitle": dict(spec.subtitle),
        "hemTicket": dict(spec.hem_ticket),
        "storyDetails": compiled_story_details,
        "dimensions": {
            "width": width,
            "height": height,
            "tileCols": tile_cols,
            "tileRows": tile_rows,
            "tileSize": max(effective_tw, effective_th),
            "tileWidth": effective_tw,
            "tileHeight": effective_th,
        },
        "colorGrid": list(spec.color_grid),
        "solveMask": list(spec.solve_mask),
        "tiles": tiles_out,
        "checksum": compute_checksum(spec.color_grid, spec.solve_mask),
    }
    if spec.slot_position is not None:
        compiled["slotPosition"] = spec.slot_position
    if spec.completed_art is not None:
        compiled["completedArt"] = spec.completed_art
    if spec.unlock_with_season_complete:
        compiled["unlockWithSeasonComplete"] = True
    if spec.reveal_style is not None:
        compiled["revealStyle"] = spec.reveal_style
    return compiled, []
