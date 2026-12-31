import json
import tempfile
import unittest
from pathlib import Path

from tools.build_portfolio import build_all
from tools.recipes import load_season_01_specs


class TestPortfolioBuild(unittest.TestCase):
    def test_season_01_paces_two_memories_per_giant_plus_closing_finale(self):
        specs = load_season_01_specs()
        self.assertEqual(len(specs), 28)
        self.assertEqual([s.order_index for s in specs], list(range(1, 29)))
        expected_kinds = ["memory", "giant_textile", "memory"] * 9 + ["giant_textile"]
        self.assertEqual([s.kind for s in specs], expected_kinds)
        # Warm opening memory at #1, centered giants per bay, emotional Season 1 finale at #26 & #28
        self.assertEqual(specs[0].id, "mem-10")
        self.assertEqual(specs[1].id, "runner-01")
        self.assertEqual(specs[25].id, "family-carpet-06")
        self.assertEqual(specs[27].id, "deer-tapestry-10")

    def test_build_all_exports_299_verified_tiles_json_and_js_bundle(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            summary = build_all(root, verify_only=False)
            self.assertEqual(summary["totalPieces"], 28)
            self.assertEqual(summary["totalTiles"], 299)
            self.assertEqual(summary["errors"], [])

            palette_path = root / "portfolio" / "palette.json"
            manifest_path = root / "portfolio" / "manifest.json"
            bundle_path = root / "viewer" / "portfolio-bundle.js"
            self.assertTrue(palette_path.exists())
            self.assertTrue(manifest_path.exists())
            self.assertTrue(bundle_path.exists())

            palette = json.loads(palette_path.read_text(encoding="utf-8"))
            self.assertEqual(len(palette["colors"]), 20)

            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            self.assertEqual(manifest["appTitle"], "Line Dry: Nonogram")
            self.assertEqual(manifest["totalPieces"], 28)
            self.assertEqual(manifest["totalTiles"], 299)
            self.assertEqual(len(manifest["pieces"]), 28)

            total_checked = 0
            for entry in manifest["pieces"]:
                piece_file = root / "portfolio" / entry["file"]
                self.assertTrue(piece_file.exists(), f"Missing {piece_file}")
                piece = json.loads(piece_file.read_text(encoding="utf-8"))
                self.assertEqual(piece["checksum"], entry["checksum"])
                self.assertTrue(piece["checksum"].startswith("sha256:"))
                self.assertEqual(len(piece["tiles"]), entry["tileCount"])
                for tile in piece["tiles"]:
                    self.assertEqual(tile["solverTier"], "line_logic")
                    self.assertGreaterEqual(tile["fillPercent"], 22)
                    self.assertLessEqual(tile["fillPercent"], 78)
                    if entry["kind"] == "giant_textile":
                        empty_rows = sum(1 for c in tile["rowClues"] if c == [0])
                        empty_cols = sum(1 for c in tile["colClues"] if c == [0])
                        self.assertLessEqual(
                            empty_rows, 1, f"{entry['id']} tile {tile['index']} has {empty_rows} empty rows"
                        )
                        self.assertLessEqual(
                            empty_cols, 1, f"{entry['id']} tile {tile['index']} has {empty_cols} empty cols"
                        )
                    total_checked += 1
            self.assertEqual(total_checked, 299)

            bundle_text = bundle_path.read_text(encoding="utf-8")
            self.assertTrue(bundle_text.startswith("window.LINE_DRY_PORTFOLIO = "))
            raw_json = bundle_text[len("window.LINE_DRY_PORTFOLIO = ") :].rstrip(";\n ")
            parsed_bundle = json.loads(raw_json)
            self.assertEqual(parsed_bundle["manifest"]["totalTiles"], 299)
            self.assertEqual(len(parsed_bundle["pieces"]), 28)
            self.assertEqual(len(parsed_bundle["palette"]["colors"]), 20)

    def test_verify_only_writes_no_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            summary = build_all(root, verify_only=True)
            self.assertEqual(summary["totalTiles"], 299)
            self.assertEqual(summary["errors"], [])
            self.assertFalse((root / "portfolio").exists())
            self.assertFalse((root / "viewer").exists())

    def test_balcony_secrets_include_10_verified_keepsakes_with_30x30_tv_finale(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            summary = build_all(root, verify_only=False)
            self.assertEqual(summary["errors"], [])
            self.assertEqual(summary["totalSecrets"], 10)

            manifest = json.loads((root / "portfolio" / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["totalSecrets"], 10)
            self.assertEqual(len(manifest["secrets"]), 10)

            for idx, entry in enumerate(manifest["secrets"][:9], start=1):
                self.assertEqual(entry["id"], f"secret-{idx:02d}")
                self.assertEqual(entry["dimensions"]["width"], 15)
                self.assertEqual(entry["dimensions"]["height"], 15)
                self.assertEqual(entry["tileCount"], 1)
                self.assertNotIn("unlockWithSeasonComplete", entry)
                self.assertNotIn("revealStyle", entry)

            finale = manifest["secrets"][9]
            self.assertEqual(finale["id"], "secret-10")
            self.assertEqual(finale["orderIndex"], 10)
            self.assertAlmostEqual(finale["slotPosition"], 27.8, places=2)
            self.assertEqual(finale["dimensions"]["width"], 30)
            self.assertEqual(finale["dimensions"]["height"], 30)
            self.assertEqual(finale["dimensions"]["tileCols"], 2)
            self.assertEqual(finale["dimensions"]["tileRows"], 2)
            self.assertEqual(finale["dimensions"]["tileSize"], 15)
            self.assertEqual(finale["tileCount"], 4)
            self.assertEqual(finale["storyTileCount"], 4)
            self.assertEqual(finale["completedArt"], "art/secrets/secret-10.png")
            self.assertTrue(finale["unlockWithSeasonComplete"])
            self.assertEqual(finale["revealStyle"], "bw_to_color")

            tv_piece = json.loads((root / "portfolio" / finale["file"]).read_text(encoding="utf-8"))
            self.assertEqual(tv_piece["checksum"], finale["checksum"])
            self.assertEqual(len(tv_piece["tiles"]), 4)
            self.assertEqual(len(tv_piece["storyDetails"]), 4)
            self.assertEqual([sd["tiles"] for sd in tv_piece["storyDetails"]], [[0], [1], [2], [3]])
            self.assertTrue(tv_piece["unlockWithSeasonComplete"])
            self.assertEqual(tv_piece["revealStyle"], "bw_to_color")
            for tile in tv_piece["tiles"]:
                self.assertEqual(tile["solverTier"], "line_logic")
                self.assertGreaterEqual(tile["fillPercent"], 25)
                self.assertLessEqual(tile["fillPercent"], 78)

    def test_viewer_html_supports_multi_tile_secrets_without_hardcoded_1_tile_assumptions(self):
        viewer_path = Path(__file__).resolve().parents[2] / "viewer" / "index.html"
        html = viewer_path.read_text(encoding="utf-8")
        self.assertNotIn("m.totalTiles + secretPieces.length", html)
        self.assertIn("allPieces.reduce((sum, p) => sum + p.tiles.length, 0)", html)
        self.assertIn("p.tiles.length > 1", html)
        self.assertIn('p.kind !== "secret"', html)


if __name__ == "__main__":
    unittest.main()
