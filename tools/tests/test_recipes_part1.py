import unittest

from tools.recipes.cat_rug_02 import build_cat_rug_02
from tools.recipes.memories import build_memories
from tools.recipes.runner_01 import build_runner_01
from tools.solver import validate_and_compile_piece


class TestRecipesPart1(unittest.TestCase):
    def test_six_standalone_memories_pass_all_gates(self):
        specs = build_memories()
        self.assertEqual(len(specs), 6)
        self.assertEqual([s.id for s in specs], [f"mem-0{i}" for i in range(1, 7)])
        self.assertEqual([s.order_index for s in specs], [2, 4, 6, 8, 10, 12])
        for spec in specs:
            compiled, errors = validate_and_compile_piece(spec)
            self.assertEqual(errors, [], f"{spec.id} failed: {errors}")
            self.assertIsNotNone(compiled)
            self.assertEqual(compiled["dimensions"]["width"], 10)
            self.assertEqual(compiled["dimensions"]["height"], 10)
            self.assertEqual(len(compiled["tiles"]), 1)
        mem_04 = next(s for s in specs if s.id == "mem-04")
        self.assertEqual(mem_04.story_details[0]["label"]["tr"], "Adressiz Zarf")

    def test_runner_01_40x60_passes_all_gates_with_patch_and_slipper(self):
        spec = build_runner_01()
        self.assertEqual(spec.id, "runner-01")
        self.assertEqual(spec.order_index, 1)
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

    def test_cat_rug_02_50x60_passes_all_gates_with_sleeping_cat_and_glasses(self):
        spec = build_cat_rug_02()
        self.assertEqual(spec.id, "cat-rug-02")
        self.assertEqual(spec.order_index, 3)
        compiled, errors = validate_and_compile_piece(spec)
        self.assertEqual(errors, [], f"cat-rug-02 failed: {errors}")
        self.assertIsNotNone(compiled)
        self.assertEqual(compiled["dimensions"]["width"], 50)
        self.assertEqual(compiled["dimensions"]["height"], 60)
        self.assertEqual(len(compiled["tiles"]), 30)
        self.assertEqual(len(compiled["storyDetails"]), 2)
        story_tiles = [t["index"] for t in compiled["tiles"] if t["isStoryTile"]]
        for expected_idx in (17, 18, 22, 23, 25, 26):
            self.assertIn(expected_idx, story_tiles)


if __name__ == "__main__":
    unittest.main()
