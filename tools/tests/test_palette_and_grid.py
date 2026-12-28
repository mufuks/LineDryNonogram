import unittest

from tools.grid_utils import (
    compute_checksum,
    compute_line_clues,
    derive_solve_mask,
    draw_line,
    fill_rect,
    make_blank,
    set_px,
    slice_tile_bits,
    stamp_ascii,
    to_strings,
)
from tools.palette import (
    MONOCHROME_SURFACE,
    PALETTE,
    export_palette_payload,
    validate_color_grid,
)


class TestPaletteAndGrid(unittest.TestCase):
    def test_palette_has_all_14_classic_wool_codes(self):
        expected = {"B", "D", "R", "P", "W", "w", "G", "g", "S", "C", "c", "F", "f", "X"}
        self.assertEqual(set(PALETTE.keys()), expected)
        self.assertEqual(PALETTE["B"]["hex"], "#283d4f")
        self.assertEqual(PALETTE["R"]["hex"], "#a83c2c")
        self.assertEqual(PALETTE["C"]["hex"], "#c9783e")
        self.assertEqual(PALETTE["F"]["hex"], "#9e7b56")
        self.assertEqual(PALETTE["X"]["hex"], "#d2c7b3")
        self.assertEqual(MONOCHROME_SURFACE["filled"], "#232629")
        self.assertEqual(MONOCHROME_SURFACE["empty"], "#e3dccd")
        self.assertEqual(MONOCHROME_SURFACE["ground"], "#f5f0e6")

    def test_export_palette_payload_contains_schema_and_colors(self):
        payload = export_palette_payload()
        self.assertEqual(payload["schemaVersion"], "1.0.0")
        self.assertEqual(payload["id"], "classic-wool")
        self.assertEqual(set(payload["colors"].keys()), set(PALETTE.keys()))
        self.assertEqual(payload["monochromeSurface"]["filled"], "#232629")

    def test_validate_color_grid_flags_unknown_code_and_ragged_rows(self):
        self.assertEqual(validate_color_grid(["BRW", "XFf"]), [])
        errs = validate_color_grid(["BRZ", "BR"])
        self.assertGreaterEqual(len(errs), 2)
        self.assertEqual(len(validate_color_grid([])), 1)

    def test_drawing_primitives_and_stamp_ascii(self):
        grid = make_blank(5, 5, "B")
        fill_rect(grid, 1, 1, 3, 2, "R")
        set_px(grid, 0, 0, "W")
        draw_line(grid, 0, 4, 4, 4, "G")
        stamp_ascii(grid, 1, 1, [".W.", "P.P"], transparent=".")
        self.assertEqual(
            to_strings(grid),
            [
                "WBBBB",
                "BRWRB",
                "BPRPB",
                "BBBBB",
                "GGGGG",
            ],
        )

    def test_derive_solve_mask_forces_cutout_zero_and_applies_overrides(self):
        cg = ["BRX", "WGB"]
        mask = derive_solve_mask(cg, {"R", "W", "X"}, overrides={(2, 1): "1"})
        self.assertEqual(mask, ["010", "101"])

    def test_compute_line_clues_and_slice_tile(self):
        self.assertEqual(compute_line_clues([0, 0, 0, 0, 0]), [0])
        self.assertEqual(compute_line_clues([1, 1, 0, 1, 0, 1, 1, 1]), [2, 1, 3])
        mask = ["10" * 10 for _ in range(20)]
        tile = slice_tile_bits(mask, tx=1, ty=1, tile_size=10)
        self.assertEqual(len(tile), 10)
        self.assertEqual(tile[0], [1, 0] * 5)

    def test_checksum_deterministic_with_sha256_prefix(self):
        c1 = compute_checksum(["BR", "WG"], ["10", "01"])
        c2 = compute_checksum(["BR", "WG"], ["10", "01"])
        c3 = compute_checksum(["BR", "WG"], ["11", "01"])
        self.assertTrue(c1.startswith("sha256:"))
        self.assertEqual(c1, c2)
        self.assertNotEqual(c1, c3)


if __name__ == "__main__":
    unittest.main()
