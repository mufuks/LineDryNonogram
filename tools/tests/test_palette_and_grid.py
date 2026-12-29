import unittest

from tools.grid_utils import (
    apply_sunbeam_map,
    compute_checksum,
    compute_line_clues,
    derive_solve_mask,
    derive_solve_mask_from_empty,
    draw_line,
    fill_rect,
    make_blank,
    set_8fold,
    set_px,
    slice_tile_bits,
    stamp_ascii,
    stamp_with_shadow,
    to_strings,
)
from tools.tile_tightener import tighten_giant_empty_lines
from tools.palette import (
    MONOCHROME_SURFACE,
    PALETTE,
    export_palette_payload,
    validate_color_grid,
)


class TestPaletteAndGrid(unittest.TestCase):
    def test_palette_has_all_20_classic_wool_codes(self):
        expected = {
            "B", "D", "R", "P", "W", "w", "G", "g", "S", "C", "c", "F", "f", "X",
            "r", "b", "s", "o", "t", "d",
        }
        self.assertEqual(set(PALETTE.keys()), expected)
        # Original 14 hex values remain backward-compatible verbatim
        self.assertEqual(PALETTE["B"]["hex"], "#283d4f")
        self.assertEqual(PALETTE["D"]["hex"], "#1e242b")
        self.assertEqual(PALETTE["R"]["hex"], "#a83c2c")
        self.assertEqual(PALETTE["P"]["hex"], "#d98a73")
        self.assertEqual(PALETTE["W"]["hex"], "#f4ede0")
        self.assertEqual(PALETTE["w"]["hex"], "#dcd3c1")
        self.assertEqual(PALETTE["G"]["hex"], "#d49e46")
        self.assertEqual(PALETTE["g"]["hex"], "#ebcfa0")
        self.assertEqual(PALETTE["S"]["hex"], "#566d64")
        self.assertEqual(PALETTE["C"]["hex"], "#c9783e")
        self.assertEqual(PALETTE["c"]["hex"], "#7a4424")
        self.assertEqual(PALETTE["F"]["hex"], "#9e7b56")
        self.assertEqual(PALETTE["f"]["hex"], "#6e5238")
        self.assertEqual(PALETTE["X"]["hex"], "#d2c7b3")
        # 6 new hue-shifted Classic Wool shades
        self.assertEqual(PALETTE["r"]["hex"], "#6e221b")
        self.assertEqual(PALETTE["b"]["hex"], "#4a647a")
        self.assertEqual(PALETTE["s"]["hex"], "#354942")
        self.assertEqual(PALETTE["o"]["hex"], "#a67028")
        self.assertEqual(PALETTE["t"]["hex"], "#c49576")
        self.assertEqual(PALETTE["d"]["hex"], "#3a2d28")
        self.assertEqual(MONOCHROME_SURFACE["filled"], "#232629")
        self.assertEqual(MONOCHROME_SURFACE["empty"], "#e3dccd")
        self.assertEqual(MONOCHROME_SURFACE["ground"], "#f5f0e6")

    def test_pixel_art_helpers_shadow_8fold_and_sunbeam(self):
        # stamp_with_shadow drops shadow offset without overwriting 'X' cutout
        grid = make_blank(5, 5, "B")
        set_px(grid, 3, 3, "X")
        stamp_with_shadow(grid, 1, 1, ["WW", "W."], shadow_code="d", shadow_offset=(1, 1))
        self.assertEqual(
            to_strings(grid),
            [
                "BBBBB",
                "BWWBB",
                "BWddB",
                "BBdXB",
                "BBBBB",
            ],
        )

        # set_8fold sets exact 8-way symmetric points around even center (2.5, 2.5)
        sym = make_blank(6, 6, "B")
        set_8fold(sym, 2.5, 2.5, 0, 2, "W")
        # dx=0, dy=2 -> offsets (+0.5, +2.5) and (-0.5, +2.5) etc.: wait integer delta from (0,0) corner of octant
        # Verify exact horizontal, vertical, and diagonal transpose symmetry
        rows = to_strings(sym)
        for y in range(6):
            for x in range(6):
                self.assertEqual(rows[y][x], rows[y][5 - x])
                self.assertEqual(rows[y][x], rows[5 - y][x])
                self.assertEqual(rows[y][x], rows[x][y])
        self.assertEqual(sum(r.count("W") for r in rows), 8)

        # apply_sunbeam_map remaps only cells matching predicate & remap dict
        sun = make_blank(4, 2, "R")
        set_px(sun, 0, 0, "B")
        apply_sunbeam_map(sun, lambda x, y: x >= 1, {"R": "P", "B": "b"})
        self.assertEqual(to_strings(sun), ["BPPP", "RPPP"])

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

    def test_derive_solve_mask_from_empty_uses_canonical_xy_overrides(self):
        cg = ["BRX", "WGB"]
        # empty_keys={'W', 'G'} plus implicit 'X'; override (x=2, y=0) -> '1', (x=0, y=1) -> '1'
        mask = derive_solve_mask_from_empty(
            cg, empty_keys={"W", "G"}, overrides={(2, 0): "1", (0, 1): "1"}
        )
        self.assertEqual(mask, ["111", "101"])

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

    def test_tighten_giant_empty_lines_respects_cutouts_and_protected_cells(self):
        # 10x10 tile with 2 empty rows (0 and 9); row 0 contains 'X' cutouts so row 9 gets stitched
        cg = [
            "XXXddddddd",
            "RRdddddddd",
            "RRRddddddd",
            "RRRRdddddd",
            "RRRRRddddd",
            "RRRRRRdddd",
            "RRRRRRRddd",
            "RRRRRRRRdd",
            "RRRRRRRRRd",
            "dddddddddd",
        ]
        mask = [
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
        protected = {(4, 9), (5, 9)}
        tightened = tighten_giant_empty_lines(cg, mask, protected_cells=protected)
        empty_rows = sum(1 for row in tightened if "1" not in row)
        empty_cols = sum(1 for c in range(10) if all(tightened[r][c] == "0" for r in range(10)))
        self.assertLessEqual(empty_rows, 1)
        self.assertLessEqual(empty_cols, 1)
        # Cutouts and protected cells stay strictly '0'
        for x in (0, 1, 2):
            self.assertEqual(tightened[0][x], "0")
        for px, py in protected:
            self.assertEqual(tightened[py][px], "0")


if __name__ == "__main__":
    unittest.main()
