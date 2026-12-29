import unittest

from tools.solver import (
    PieceSpec,
    solve_tile_line_logic,
    validate_and_compile_piece,
)


def _bits_from_rows(rows: list[str]) -> list[list[int]]:
    return [[1 if ch == "1" else 0 for ch in r] for r in rows]


def _make_clean_10x10_rows() -> list[str]:
    # Uniquely line-logic solvable 10x10 stepped pyramid + base bar (55% fill)
    return [
        "0000110000",
        "0001111000",
        "0011111100",
        "0111001110",
        "1110000111",
        "1100110011",
        "1001111001",
        "1111111111",
        "1110000111",
        "1111111111",
    ]


def _make_asymmetric_10x10_rows() -> list[str]:
    # Asymmetric 10x10 shape so horizontal mirror is NOT byte-identical (48% fill)
    return [
        "1111100000",
        "1111000000",
        "1110011000",
        "1100111100",
        "1001111110",
        "0011111111",
        "0001111110",
        "0000111100",
        "0000011000",
        "1110000000",
    ]


def _color_from_mask(mask_rows: list[str]) -> list[str]:
    return ["".join("R" if ch == "1" else "B" for ch in row) for row in mask_rows]


def _base_spec(
    mask_rows: list[str],
    color_rows: list[str] | None = None,
    story_details: list[dict] | None = None,
    piece_id: str = "test-piece",
) -> PieceSpec:
    cg = color_rows if color_rows is not None else _color_from_mask(mask_rows)
    return PieceSpec(
        id=piece_id,
        season=1,
        order_index=1,
        kind="giant_textile" if len(mask_rows[0]) > 10 or len(mask_rows) > 10 else "memory",
        category="carpet",
        title={"en": "Test Carpet", "tr": "Test Halısı", "de": "Testteppich"},
        subtitle={"en": "Sub", "tr": "Alt", "de": "Untertitel"},
        hem_ticket={"en": "Ticket EN", "tr": "Fiş TR", "de": "Etikett DE"},
        story_details=story_details or [],
        color_grid=cg,
        solve_mask=mask_rows,
    )


class TestLineLogicSolver(unittest.TestCase):
    def test_solver_solves_unambiguous_10x10_tile(self):
        bits = _bits_from_rows(_make_clean_10x10_rows())
        res = solve_tile_line_logic(bits)
        self.assertTrue(res.solved)
        self.assertTrue(res.matches_target)
        self.assertEqual(res.unsolved_cells, [])
        self.assertEqual(res.fill_percent, 62)
        self.assertGreaterEqual(res.iterations, 1)

    def test_solver_rejects_ambiguous_switching_component(self):
        # Isolated 1 0 / 0 1 ambiguity at (0,0)-(1,1); remaining 96 cells uniquely forced
        rows = [
            "1001111111",
            "0101111111",
            "0001111111",
            "1111111111",
            "1111111111",
            "1111111111",
            "1111111111",
            "1111111111",
            "1111111111",
            "1111111111",
        ]
        res = solve_tile_line_logic(_bits_from_rows(rows))
        self.assertFalse(res.solved)
        self.assertEqual(set(res.unsolved_cells), {(0, 0), (1, 0), (0, 1), (1, 1)})

    def test_solver_handles_all_zero_edge_lines(self):
        # Row 0 and Col 9 completely empty ([0] clues), asymmetric staircase (44% fill)
        rows = [
            "0000000000",
            "1100000000",
            "1110000000",
            "1111000000",
            "1111100000",
            "1111110000",
            "1111111000",
            "1111111100",
            "1111111110",
            "0000000000",
        ]
        res = solve_tile_line_logic(_bits_from_rows(rows))
        self.assertTrue(res.solved)
        self.assertTrue(res.matches_target)
        self.assertEqual(res.row_clues[0], [0])
        self.assertEqual(res.col_clues[9], [0])
        self.assertEqual(res.fill_percent, 44)

    def test_validate_piece_rejects_filled_cutout_cell(self):
        mask = _make_clean_10x10_rows()
        cg = _color_from_mask(mask)
        # (0, 7) has mask='1' -> replace colorGrid (0, 7) with 'X' cutout
        cg[7] = "X" + cg[7][1:]
        compiled, errors = validate_and_compile_piece(_base_spec(mask, color_rows=cg))
        self.assertIsNone(compiled)
        self.assertTrue(any("cutout" in e.lower() or "'x'" in e.lower() for e in errors))

    def test_validate_piece_rejects_density_out_of_bounds(self):
        # Only 12 filled cells (<22%)
        sparse = [
            "1111000000",
            "1111000000",
            "1111000000",
            "0000000000",
            "0000000000",
            "0000000000",
            "0000000000",
            "0000000000",
            "0000000000",
            "0000000000",
        ]
        compiled, errors = validate_and_compile_piece(_base_spec(sparse))
        self.assertIsNone(compiled)
        self.assertTrue(any("density" in e.lower() or "fill" in e.lower() for e in errors))

        # 84 filled cells (>78%)
        dense = ["1111111111"] * 8 + ["1111000000", "0000000000"]
        compiled2, errors2 = validate_and_compile_piece(_base_spec(dense))
        self.assertIsNone(compiled2)
        self.assertTrue(any("density" in e.lower() or "fill" in e.lower() for e in errors2))

    def test_validate_piece_rejects_exact_duplicate_tile_but_allows_mirror(self):
        tile_a = _make_asymmetric_10x10_rows()
        # Exact duplicate 20x10
        dup_mask = [r + r for r in tile_a]
        compiled_dup, errs_dup = validate_and_compile_piece(_base_spec(dup_mask))
        self.assertIsNone(compiled_dup)
        self.assertTrue(any("duplicate" in e.lower() for e in errs_dup))

        # Horizontal mirror 20x10 -> ALLOWED!
        mirror_mask = [r + r[::-1] for r in tile_a]
        compiled_mir, errs_mir = validate_and_compile_piece(_base_spec(mirror_mask))
        self.assertEqual(errs_mir, [])
        self.assertIsNotNone(compiled_mir)
        self.assertEqual(len(compiled_mir["tiles"]), 2)

    def test_validate_piece_checks_story_detail_tile_bounds_and_syncs_flag(self):
        tile_a = _make_asymmetric_10x10_rows()
        mirror_mask = [r + r[::-1] for r in tile_a]

        bad_story = [
            {
                "label": {"en": "Bad", "tr": "Hatalı", "de": "Ungültig"},
                "description": {"en": "Out of range", "tr": "Aralık dışı", "de": "Außerhalb"},
                "tiles": [99],
            }
        ]
        compiled_bad, errs_bad = validate_and_compile_piece(
            _base_spec(mirror_mask, story_details=bad_story)
        )
        self.assertIsNone(compiled_bad)
        self.assertTrue(any("story" in e.lower() or "out of range" in e.lower() for e in errs_bad))

        good_story = [
            {
                "label": {"en": "Corner", "tr": "Köşe", "de": "Ecke"},
                "description": {"en": "Right tile", "tr": "Sağ kare", "de": "Rechtes Feld"},
                "tiles": [1],
            }
        ]
        compiled_ok, errs_ok = validate_and_compile_piece(
            _base_spec(mirror_mask, story_details=good_story)
        )
        self.assertEqual(errs_ok, [])
        self.assertFalse(compiled_ok["tiles"][0]["isStoryTile"])
        self.assertTrue(compiled_ok["tiles"][1]["isStoryTile"])

    def test_validate_piece_handles_oversized_solve_mask_without_crashing(self):
        mask = _make_clean_10x10_rows()
        cg = _color_from_mask(mask)
        oversized_mask = [row + "1" for row in mask] + ["1" * 11]
        compiled, errors = validate_and_compile_piece(_base_spec(oversized_mask, color_rows=cg))
        self.assertIsNone(compiled)
        self.assertTrue(len(errors) >= 2)

    def test_validate_piece_rejects_malformed_story_details_and_bool_tile_index(self):
        mask = _make_clean_10x10_rows()
        malformed_cases = [
            ["not-a-dict"],
            [{"label": None, "description": {"en": "x", "tr": "y"}, "tiles": [0]}],
            [{"label": {"en": "x", "tr": "y", "de": "z"}, "description": {"en": "a", "tr": "b", "de": "c"}, "tiles": [True]}],
        ]
        for case in malformed_cases:
            compiled, errors = validate_and_compile_piece(_base_spec(mask, story_details=case))
            self.assertIsNone(compiled)
            self.assertTrue(len(errors) >= 1)

    def test_solver_guards_line_length_and_exact_density_bounds(self):
        # Oversized line (>16) must raise ValueError immediately rather than hanging
        huge = [[0] * 20 for _ in range(20)]
        with self.assertRaises(ValueError):
            solve_tile_line_logic(huge)

        # tile_size <= 0 rejected cleanly
        mask = _make_clean_10x10_rows()
        compiled, errors = validate_and_compile_piece(_base_spec(mask), tile_size=0)
        self.assertIsNone(compiled)
        self.assertTrue(any("tile dimensions" in e.lower() for e in errors))

        # Rectangular tile dimensions (e.g. 6x4) compile and emit tileWidth/tileHeight cleanly
        rect_mask = [
            "111111",
            "111000",
            "001110",
            "000111",
        ]
        compiled_rect, errors_rect = validate_and_compile_piece(
            _base_spec(rect_mask), tile_width=6, tile_height=4
        )
        self.assertEqual(errors_rect, [])
        self.assertIsNotNone(compiled_rect)
        self.assertEqual(compiled_rect["dimensions"]["tileWidth"], 6)
        self.assertEqual(compiled_rect["dimensions"]["tileHeight"], 4)
        self.assertEqual(len(compiled_rect["tiles"][0]["rowClues"]), 4)
        self.assertEqual(len(compiled_rect["tiles"][0]["colClues"]), 6)

        # Exact density: 8x8 with 14/64 = 21.875% must FAIL min_fill=22 (no rounding loophole)
        grid_8x8 = [
            "11111111",
            "11111100",
            "00000000",
            "00000000",
            "00000000",
            "00000000",
            "00000000",
            "00000000",
        ]
        compiled_8, errors_8 = validate_and_compile_piece(_base_spec(grid_8x8), tile_size=8)
        self.assertIsNone(compiled_8)
        self.assertTrue(any("density" in e.lower() for e in errors_8))

    def test_validate_piece_limits_empty_lines_on_giant_textiles_only(self):
        # 10x10 tile with 2 empty rows (rows 0 and 9) and 44% fill — uniquely line-logic solvable
        two_empty_rows = [
            "0000000000",
            "1100000000",
            "1110000000",
            "1111000000",
            "1111100000",
            "1111110000",
            "1111111000",
            "1111111100",
            "1111111110",
            "0000000000",
        ]
        # Standalone 10x10 memory keeps natural margins -> ALLOWED
        compiled_mem, errs_mem = validate_and_compile_piece(_base_spec(two_empty_rows))
        self.assertEqual(errs_mem, [])
        self.assertIsNotNone(compiled_mem)

        # Giant textile 20x10 containing a tile with 2 empty rows -> REJECTED
        tile_ok = _make_asymmetric_10x10_rows()
        giant_bad_rows = [a + b for a, b in zip(two_empty_rows, tile_ok)]
        compiled_gr, errs_gr = validate_and_compile_piece(_base_spec(giant_bad_rows))
        self.assertIsNone(compiled_gr)
        self.assertTrue(any("empty [0] lines" in e for e in errs_gr))

        # Giant textile 20x10 containing a tile with 2 empty cols (transpose) -> REJECTED
        two_empty_cols = ["".join(two_empty_rows[r][c] for r in range(10)) for c in range(10)]
        giant_bad_cols = [a + b for a, b in zip(two_empty_cols, tile_ok)]
        compiled_gc, errs_gc = validate_and_compile_piece(_base_spec(giant_bad_cols))
        self.assertIsNone(compiled_gc)
        self.assertTrue(any("empty [0] lines" in e for e in errs_gc))


if __name__ == "__main__":
    unittest.main()
