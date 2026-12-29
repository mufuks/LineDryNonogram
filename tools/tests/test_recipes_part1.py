import unittest

from tools.recipes.cat_rug_02 import build_cat_rug_02
from tools.recipes.deer_tapestry_10 import build_deer_tapestry_10
from tools.recipes.memories import build_memories
from tools.recipes.runner_01 import build_runner_01
from tools.solver import validate_and_compile_piece


class TestRecipesPart1(unittest.TestCase):
    def test_eighteen_standalone_memories_pass_all_gates(self):
        specs = build_memories()
        self.assertEqual(len(specs), 18)
        self.assertEqual(
            [s.id for s in specs],
            [
                "mem-10", "mem-01",
                "mem-11", "mem-12",
                "mem-03", "mem-13",
                "mem-04", "mem-14",
                "mem-07", "mem-15",
                "mem-08", "mem-16",
                "mem-05", "mem-17",
                "mem-09", "mem-18",
                "mem-02", "mem-19",
            ],
        )
        self.assertEqual(
            [s.order_index for s in specs],
            [1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27],
        )
        expected_dims = {
            "mem-09": (10, 15),
            "mem-18": (15, 10),
            "mem-02": (10, 15),
            "mem-19": (15, 10),
        }
        compiled_by_id = {}
        seen_masks = set()
        for spec in specs:
            compiled, errors = validate_and_compile_piece(spec)
            self.assertEqual(errors, [], f"{spec.id} failed: {errors}")
            self.assertIsNotNone(compiled)
            exp_w, exp_h = expected_dims.get(spec.id, (10, 10))
            self.assertEqual(compiled["dimensions"]["width"], exp_w)
            self.assertEqual(compiled["dimensions"]["height"], exp_h)
            self.assertEqual(compiled["dimensions"]["tileWidth"], exp_w)
            self.assertEqual(compiled["dimensions"]["tileHeight"], exp_h)
            self.assertEqual(len(compiled["tiles"]), 1)
            mask_sig = "/".join(spec.solve_mask)
            self.assertNotIn(mask_sig, seen_masks, f"{spec.id} duplicates another memory mask")
            seen_masks.add(mask_sig)
            compiled_by_id[spec.id] = compiled

        mem_04 = next(s for s in specs if s.id == "mem-04")
        self.assertEqual(mem_04.story_details[0]["label"]["tr"], "Adressiz Zarf")

        # Anti-blob craft check: mitten (mem-05) must show internal detail/stripe runs in monochrome
        mitten_clues = compiled_by_id["mem-05"]["tiles"][0]["rowClues"]
        self.assertTrue(
            any(len(row_clue) >= 2 for row_clue in mitten_clues),
            f"mem-05 mitten collapsed to solid monochrome blob: {mitten_clues}",
        )
        # Ticket stub (mem-01) must show distinct left/right notched body + perforation runs
        ticket_clues = compiled_by_id["mem-01"]["tiles"][0]["rowClues"]
        self.assertTrue(
            any(len(row_clue) >= 2 for row_clue in ticket_clues),
            f"mem-01 ticket missing internal notch/perforation structure: {ticket_clues}",
        )

    def test_runner_01_40x60_passes_all_gates_with_patch_and_slipper(self):
        spec = build_runner_01()
        self.assertEqual(spec.id, "runner-01")
        self.assertEqual(spec.order_index, 2)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"runner-01 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 40)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 24)
        self.assertEqual(len(compiled["storyDetails"]), 2)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        self.assertEqual(story_tiles, {0, 19, 23})
        # Scorch rim must not spill left of col 30 (tile column 3) into tiles 18/22
        for y in range(47, 57):
            self.assertNotEqual(spec.color_grid[y][29], "D")
            self.assertNotEqual(spec.color_grid[y][29], "d")
        # Distinct crimson-wine ground (breaks navy-field monotony)
        field_cells = [
            spec.color_grid[y][x]
            for y in range(14, 46)
            for x in range(12, 28)
        ]
        crimson_count = sum(1 for c in field_cells if c in ("R", "r"))
        indigo_count = sum(1 for c in field_cells if c in ("B", "b"))
        self.assertGreater(crimson_count, indigo_count, "runner-01 field should be crimson-wine, not navy")

    def test_cat_rug_02_50x70_passes_all_gates_with_sleeping_cat_floor_glasses_and_toy(self):
        spec = build_cat_rug_02()
        self.assertEqual(spec.id, "cat-rug-02")
        self.assertEqual(spec.order_index, 5)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"cat-rug-02 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 50)
        self.assertEqual(compiled["dimensions"]["height"], 70)
        self.assertEqual(len(compiled["tiles"]), 35)
        self.assertEqual(len(compiled["storyDetails"]), 3)
        story_tiles = [t["index"] for t in compiled["tiles"] if t["isStoryTile"]]
        for expected_idx in (17, 18, 22, 23, 30, 31, 32, 33, 34):
            self.assertIn(expected_idx, story_tiles)
        # Cat uses warm walnut contour ('d') rather than harsh pure charcoal interior stair-stepping
        cat_region = "".join(spec.color_grid[y][20:40] for y in range(30, 44))
        self.assertIn("d", cat_region)
        # Extended wooden parlor floor below the fringe (rows 60..69) holds glasses & yarn toy cleanly!
        floor_strip = "".join(spec.color_grid[y] for y in range(60, 70))
        wood_cells = sum(floor_strip.count(c) for c in ("F", "f", "o"))
        self.assertGreater(wood_cells, 320)

    def test_deer_tapestry_10_90x60_grand_finale_passes_all_24_15x15_gates(self):
        spec = build_deer_tapestry_10()
        self.assertEqual(spec.id, "deer-tapestry-10")
        self.assertEqual(spec.order_index, 28)
        self.assertEqual(spec.kind, "giant_textile")
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"deer-tapestry-10 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 90)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(compiled["dimensions"]["tileWidth"], 15)
        self.assertEqual(compiled["dimensions"]["tileHeight"], 15)
        self.assertEqual(compiled["dimensions"]["tileCols"], 6)
        self.assertEqual(compiled["dimensions"]["tileRows"], 4)
        self.assertEqual(len(compiled["tiles"]), 24)
        self.assertEqual(len(compiled["storyDetails"]), 3)
        story_tiles = {t["index"] for t in compiled["tiles"] if t["isStoryTile"]}
        self.assertEqual(story_tiles, {1, 4, 8, 13, 14, 15, 16})


if __name__ == "__main__":
    unittest.main()
