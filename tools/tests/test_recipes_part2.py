import unittest

from tools.recipes.family_carpet_06 import build_family_carpet_06
from tools.recipes.folded_rug_04 import build_folded_rug_04
from tools.recipes.lace_03 import build_lace_03
from tools.recipes.quilt_05 import build_quilt_05
from tools.solver import validate_and_compile_piece


class TestRecipesPart2(unittest.TestCase):
    def test_lace_03_50x50_passes_all_gates_with_yarn_shift_and_four_corner_props(self):
        spec = build_lace_03()
        self.assertEqual(spec.id, "lace-03")
        self.assertEqual(spec.order_index, 8)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"lace-03 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 50)
        self.assertEqual(compiled["dimensions"]["height"], 50)
        self.assertEqual(len(compiled["tiles"]), 25)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        # Four tabletop corner props (0, 4, 20, 24) + organic outer-rim faded-rose crochet arc tiles
        for corner_idx in (0, 4, 20, 24):
            self.assertIn(corner_idx, story_tiles)
        # Authentic spiral crochet rule: inner doily (eucl < 18.5) stays strictly ivory cream (zero rose/red/ochre!)
        for y in range(50):
            for x in range(50):
                if ((x - 24.5) ** 2 + (y - 24.5) ** 2) ** 0.5 < 18.5:
                    self.assertNotIn(spec.color_grid[y][x], {"P", "R", "r", "G", "o"})
        # Outer rim rose yarn tiles (19.2 <= eucl <= 24.5, excluding outer corner props) must match storyDetails[0]["tiles"]
        rose_actual = {
            (y // 10) * 5 + (x // 10)
            for y in range(50)
            for x in range(50)
            if 19.2 <= ((x - 24.5) ** 2 + (y - 24.5) ** 2) ** 0.5 <= 24.5
            and spec.color_grid[y][x] in {"P", "R", "G", "o"}
        }
        self.assertTrue(rose_actual.issubset(set(compiled["storyDetails"][0]["tiles"])))
        # Corner teacup (tile 0) & folded napkin (tile 20) must NOT be solid filled monochrome blobs
        cup_interior_zeros = sum(
            1 for y in range(2, 7) for x in range(2, 7) if spec.solve_mask[y][x] == "0"
        )
        self.assertGreater(cup_interior_zeros, 0, "lace-03 teacup saucer collapsed to solid monochrome disc")
        napkin_interior_zeros = sum(
            1 for y in range(42, 48) for x in range(2, 8) if spec.solve_mask[y][x] == "0"
        )
        self.assertGreater(napkin_interior_zeros, 0, "lace-03 napkin collapsed to solid monochrome square")

    def test_folded_rug_04_40x60_passes_all_gates_with_folded_corner_key_and_envelope(self):
        spec = build_folded_rug_04()
        self.assertEqual(spec.id, "folded-rug-04")
        self.assertEqual(spec.order_index, 11)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"folded-rug-04 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 40)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 24)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        # Bottom-left folded corner spans all 4 tiles (0,4)-(1,5) including reflected flap in tile 17
        self.assertEqual(story_tiles, {16, 17, 20, 21})
        # Reverse underside fold uses soft warm sand/cream shading ('t') rather than harsh 1px zebra grating
        flap_cells = [
            spec.color_grid[y][x]
            for y in range(42, 56)
            for x in range(4, 17)
            if y - x < 42 and x + y >= 42
        ]
        self.assertIn("t", flap_cells, "folded-rug-04 underside fold should use warm sand 't' shading")
        # Iron key teeth (x=4..6, y=54) must NOT collide with a horizontal plank seam fusing key & envelope in monochrome
        self.assertNotEqual(
            spec.solve_mask[54][1:16],
            "1" * 15,
            "folded-rug-04 row 54 fused plank seam, iron key teeth, and envelope into one unbroken line",
        )
        self.assertEqual(spec.solve_mask[54][3], "0")
        self.assertEqual(spec.solve_mask[54][7], "0")

    def test_quilt_05_60x60_passes_all_gates_with_36_distinct_tiles_and_apartment(self):
        spec = build_quilt_05()
        self.assertEqual(spec.id, "quilt-05")
        self.assertEqual(spec.order_index, 20)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"quilt-05 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 60)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 36)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        self.assertIn(21, story_tiles)  # child's embroidered apartment (3,3)
        self.assertIn(30, story_tiles)  # thread spool & buttons (0,5)
        # No heavy 2px solid charcoal ('D') jail-bar columns between interior quilt blocks!
        for boundary_x in (9, 19, 29, 39, 49):
            solid_d_pair = all(
                spec.color_grid[y][boundary_x] == "D" and spec.color_grid[y][boundary_x + 1] == "D"
                for y in range(2, 58)
            )
            self.assertFalse(solid_d_pair, f"quilt-05 still has heavy 2px charcoal jail bars at x={boundary_x}")
        # Thread spool & buttons tile (30: x=0..9, y=50..59) uses warm wood 'F' spool flanges
        spool_tile_str = "".join(spec.color_grid[y][0:10] for y in range(50, 60))
        self.assertIn("F", spool_tile_str)
        self.assertIn("R", spool_tile_str)

    def test_family_carpet_06_50x70_passes_all_gates_with_pillar_cutout_and_slippers(self):
        spec = build_family_carpet_06()
        self.assertEqual(spec.id, "family-carpet-06")
        self.assertEqual(spec.order_index, 26)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"family-carpet-06 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 50)
        self.assertEqual(compiled["dimensions"]["height"], 70)
        self.assertEqual(len(compiled["tiles"]), 35)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        self.assertIn(4, story_tiles)   # pillar cutout (4,0)
        self.assertIn(33, story_tiles)  # parked slippers (3,6)
        self.assertIn(34, story_tiles)  # parked slippers (4,6)
        # Verify 6x6 concrete pillar cutout at top-right + rich overlock binding & shaded slippers
        for y in range(0, 6):
            for x in range(44, 50):
                self.assertEqual(spec.color_grid[y][x], "X")
        slippers_region = "".join(spec.color_grid[y][33:49] for y in range(60, 68))
        self.assertIn("d", slippers_region)
        self.assertIn("s", slippers_region)


if __name__ == "__main__":
    unittest.main()
