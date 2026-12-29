import unittest

from tools.recipes.caput_kilim_09 import build_caput_kilim_09
from tools.recipes.kanavice_08 import build_kanavice_08
from tools.recipes.usak_rug_07 import build_usak_rug_07
from tools.solver import validate_and_compile_piece


class TestNewSeason01Recipes(unittest.TestCase):
    def test_usak_rug_07_50x60_sunlit_crimson_rug_with_sunbeam_tea_stain_and_frayed_fringe(self):
        spec = build_usak_rug_07()
        self.assertEqual(spec.id, "usak-rug-07")
        self.assertEqual(spec.order_index, 14)
        self.assertEqual(spec.category, "carpet")
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"usak-rug-07 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 50)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 30)
        self.assertGreaterEqual(len(compiled["storyDetails"]), 2)
        # Verify crimson + sunlit-crimson wool field & warm afternoon sunbeam palette shift
        flat = "".join(spec.color_grid)
        self.assertGreater(flat.count("R") + flat.count("r") + flat.count("P"), 350)
        self.assertGreater(flat.count("P"), 100)
        self.assertGreater(flat.count("g"), 40)
        # Verify unraveled bottom-left fringe extends deeper cutout ('X') variation at bottom-left
        bl_cutouts = sum(spec.color_grid[y][x] == "X" for y in range(56, 60) for x in range(0, 10))
        self.assertGreater(bl_cutouts, 10)
        # Every tile with sunlit rose/cream-shifted wool pixels ('P' or 'g') must be listed in sunbeam storyDetails
        sun_tiles_actual = {
            (y // 10) * 5 + (x // 10)
            for y in range(60)
            for x in range(50)
            if spec.color_grid[y][x] in ("P", "g")
        }
        sun_tiles_declared = set(compiled["storyDetails"][0]["tiles"])
        self.assertTrue(
            sun_tiles_actual.issubset(sun_tiles_declared),
            f"usak-rug-07 sunbeam tiles omitted from storyDetails: {sorted(sun_tiles_actual - sun_tiles_declared)}",
        )

    def test_kanavice_08_40x50_ivory_linen_embroidery_with_scissors_and_unfinished_rose(self):
        spec = build_kanavice_08()
        self.assertEqual(spec.id, "kanavice-08")
        self.assertEqual(spec.order_index, 17)
        self.assertEqual(spec.category, "embroidery")
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"kanavice-08 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 40)
        self.assertEqual(compiled["dimensions"]["height"], 50)
        self.assertEqual(len(compiled["tiles"]), 20)
        self.assertGreaterEqual(len(compiled["storyDetails"]), 2)
        # Scissors storyDetails must list only tiles actually containing scissor pixels (not empty tile 12)
        self.assertEqual(compiled["storyDetails"][0]["tiles"], [13, 16, 17])
        self.assertFalse(compiled["tiles"][12]["isStoryTile"])
        # Bright ivory/cream linen majority in colorGrid while every tile stays in 22..78% monochrome fill
        flat = "".join(spec.color_grid)
        self.assertGreater(flat.count("W") + flat.count("w"), 900, "kanavice-08 must have a bright ivory linen ground")
        self.assertIn("b", flat)  # steel scissors glint

    def test_caput_kilim_09_40x70_sage_balcony_rag_rug_with_clothespins_floor_geranium_and_can(self):
        spec = build_caput_kilim_09()
        self.assertEqual(spec.id, "caput-kilim-09")
        self.assertEqual(spec.order_index, 23)
        self.assertEqual(spec.category, "kilim")
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"caput-kilim-09 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 40)
        self.assertEqual(compiled["dimensions"]["height"], 70)
        self.assertEqual(len(compiled["tiles"]), 28)
        self.assertGreaterEqual(len(compiled["storyDetails"]), 3)
        # Sage/pine/ochre woven rag rug + top clothespins + extended balcony tiles with geranium & watering can
        flat = "".join(spec.color_grid)
        self.assertGreater(flat.count("S") + flat.count("s") + flat.count("G") + flat.count("o"), 900)
        top_band = "".join(spec.color_grid[y] for y in range(0, 10))
        self.assertIn("F", top_band)  # wooden clothespins clipped onto top hem
        balcony_floor = "".join(spec.color_grid[y] for y in range(58, 70))
        self.assertIn("C", balcony_floor)  # full terracotta geranium pot standing on balcony tiles
        self.assertIn("R", balcony_floor)  # fallen crimson geranium petals
        self.assertIn("B", balcony_floor)  # blue enamel watering can & balcony mosaic diamonds


if __name__ == "__main__":
    unittest.main()
