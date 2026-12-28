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
        self.assertEqual(spec.order_index, 5)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"lace-03 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 50)
        self.assertEqual(compiled["dimensions"]["height"], 50)
        self.assertEqual(len(compiled["tiles"]), 25)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        # Four tabletop corner props (0, 4, 20, 24) + rose yarn arc (18, 19, 23, 24)
        self.assertEqual(story_tiles, {0, 4, 18, 19, 20, 23, 24})
        # Rose yarn shift and ochre join knot must stay inside tiles (3,3)-(4,4) (c >= 30)
        for y in range(35, 50):
            for x in range(20, 30):
                self.assertNotIn(spec.color_grid[y][x], {"P", "R", "G"})

    def test_folded_rug_04_40x60_passes_all_gates_with_folded_corner_key_and_envelope(self):
        spec = build_folded_rug_04()
        self.assertEqual(spec.id, "folded-rug-04")
        self.assertEqual(spec.order_index, 7)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"folded-rug-04 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 40)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 24)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        # Bottom-left folded corner spans all 4 tiles (0,4)-(1,5) including reflected flap in tile 17
        self.assertEqual(story_tiles, {16, 17, 20, 21})

    def test_quilt_05_60x60_passes_all_gates_with_36_distinct_tiles_and_apartment(self):
        spec = build_quilt_05()
        self.assertEqual(spec.id, "quilt-05")
        self.assertEqual(spec.order_index, 9)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"quilt-05 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 60)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 36)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        self.assertIn(21, story_tiles)  # child's embroidered apartment (3,3)
        self.assertIn(30, story_tiles)  # thread spool & buttons (0,5)

    def test_family_carpet_06_50x70_passes_all_gates_with_pillar_cutout_and_slippers(self):
        spec = build_family_carpet_06()
        self.assertEqual(spec.id, "family-carpet-06")
        self.assertEqual(spec.order_index, 11)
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


if __name__ == "__main__":
    unittest.main()
