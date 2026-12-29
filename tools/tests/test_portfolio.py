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


if __name__ == "__main__":
    unittest.main()
