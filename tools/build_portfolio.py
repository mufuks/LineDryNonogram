"""Generate, verify, and export the Line Dry: Nonogram Season 1 puzzle portfolio.

Usage:
    python tools/build_portfolio.py            # Verify all 276 tiles and write portfolio/ + viewer/portfolio-bundle.js
    python tools/build_portfolio.py --verify   # Run all verification gates without writing files
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.palette import export_palette_payload  # noqa: E402
from tools.recipes import load_balcony_secret_specs, load_season_01_specs  # noqa: E402
from tools.solver import validate_and_compile_piece  # noqa: E402


def build_all(output_root: Path, verify_only: bool = False) -> dict[str, object]:
    """Compile and strictly verify every Season 1 piece & Balcony Secret; export files unless verify_only=True."""
    specs = load_season_01_specs()
    secret_specs = load_balcony_secret_specs()
    palette_payload = export_palette_payload()

    compiled_pieces: list[dict[str, object]] = []
    compiled_secrets: list[dict[str, object]] = []
    all_errors: list[str] = []
    seen_ids: set[str] = set()
    seen_orders: set[int] = set()

    for spec in specs:
        if spec.id in seen_ids:
            all_errors.append(f"duplicate piece id: {spec.id}")
        seen_ids.add(spec.id)
        if spec.order_index in seen_orders:
            all_errors.append(f"duplicate order_index {spec.order_index} on {spec.id}")
        seen_orders.add(spec.order_index)

        compiled, errs = validate_and_compile_piece(spec)
        if errs:
            all_errors.extend(errs)
        elif compiled is not None:
            compiled_pieces.append(compiled)

    seen_secret_orders: set[int] = set()
    for spec in secret_specs:
        if spec.id in seen_ids:
            all_errors.append(f"duplicate id across pieces/secrets: {spec.id}")
        seen_ids.add(spec.id)
        if spec.order_index in seen_secret_orders:
            all_errors.append(f"duplicate secret order_index {spec.order_index} on {spec.id}")
        seen_secret_orders.add(spec.order_index)

        compiled, errs = validate_and_compile_piece(
            spec,
            min_fill=25,
            max_fill=78,
            tile_size=15,
        )
        if errs:
            all_errors.extend(errs)
        elif compiled is not None:
            compiled_secrets.append(compiled)

    total_tiles = sum(len(p["tiles"]) for p in compiled_pieces)  # type: ignore[arg-type]

    if all_errors:
        return {
            "totalPieces": len(compiled_pieces),
            "totalTiles": total_tiles,
            "totalSecrets": len(compiled_secrets),
            "errors": all_errors,
            "rows": [],
        }

    manifest_entries: list[dict[str, object]] = []
    secret_entries: list[dict[str, object]] = []
    summary_rows: list[dict[str, object]] = []

    for piece in compiled_pieces:
        tiles: list[dict[str, object]] = piece["tiles"]  # type: ignore[assignment]
        fills = [int(t["fillPercent"]) for t in tiles]  # type: ignore[arg-type]
        story_count = sum(1 for t in tiles if t["isStoryTile"])
        rel_file = f"season-01/{piece['id']}.json"
        dims: dict[str, int] = piece["dimensions"]  # type: ignore[assignment]

        manifest_entries.append(
            {
                "id": piece["id"],
                "orderIndex": piece["orderIndex"],
                "kind": piece["kind"],
                "category": piece["category"],
                "title": piece["title"],
                "subtitle": piece["subtitle"],
                "dimensions": dims,
                "tileCount": len(tiles),
                "storyTileCount": story_count,
                "file": rel_file,
                "checksum": piece["checksum"],
            }
        )
        summary_rows.append(
            {
                "order": piece["orderIndex"],
                "id": piece["id"],
                "size": f"{dims['width']}x{dims['height']}",
                "tiles": len(tiles),
                "minFill": min(fills),
                "maxFill": max(fills),
                "avgFill": round(sum(fills) / len(fills), 1),
                "storyTiles": story_count,
            }
        )

    for secret in compiled_secrets:
        tiles: list[dict[str, object]] = secret["tiles"]  # type: ignore[assignment]
        fills = [int(t["fillPercent"]) for t in tiles]  # type: ignore[arg-type]
        rel_file = f"secrets/{secret['id']}.json"
        dims: dict[str, int] = secret["dimensions"]  # type: ignore[assignment]

        story_count = sum(1 for t in tiles if t["isStoryTile"])
        secret_entries.append(
            {
                "id": secret["id"],
                "orderIndex": secret["orderIndex"],
                "slotPosition": secret["slotPosition"],
                "kind": secret["kind"],
                "category": secret["category"],
                "title": secret["title"],
                "subtitle": secret["subtitle"],
                "dimensions": dims,
                "tileCount": len(tiles),
                "storyTileCount": story_count,
                "file": rel_file,
                "checksum": secret["checksum"],
            }
        )
        summary_rows.append(
            {
                "order": secret["orderIndex"],
                "id": secret["id"],
                "size": f"{dims['width']}x{dims['height']}",
                "tiles": len(tiles),
                "minFill": min(fills),
                "maxFill": max(fills),
                "avgFill": round(sum(fills) / len(fills), 1),
                "storyTiles": story_count,
            }
        )

    manifest_payload: dict[str, object] = {
        "schemaVersion": "1.0.0",
        "appTitle": "Line Dry: Nonogram",
        "shortTitle": "Line Dry",
        "season": 1,
        "totalPieces": len(compiled_pieces),
        "totalTiles": total_tiles,
        "totalSecrets": len(compiled_secrets),
        "paletteFile": "palette.json",
        "pieces": manifest_entries,
        "secrets": secret_entries,
    }

    if not verify_only:
        portfolio_dir = output_root / "portfolio"
        season_dir = portfolio_dir / "season-01"
        secrets_dir = portfolio_dir / "secrets"
        viewer_dir = output_root / "viewer"
        season_dir.mkdir(parents=True, exist_ok=True)
        secrets_dir.mkdir(parents=True, exist_ok=True)
        viewer_dir.mkdir(parents=True, exist_ok=True)

        (portfolio_dir / "palette.json").write_text(
            json.dumps(palette_payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        (portfolio_dir / "manifest.json").write_text(
            json.dumps(manifest_payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        for piece in compiled_pieces:
            piece_path = season_dir / f"{piece['id']}.json"
            piece_path.write_text(
                json.dumps(piece, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
        for secret in compiled_secrets:
            secret_path = secrets_dir / f"{secret['id']}.json"
            secret_path.write_text(
                json.dumps(secret, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )

        bundle_payload = {
            "palette": palette_payload,
            "manifest": manifest_payload,
            "pieces": compiled_pieces,
            "secrets": compiled_secrets,
        }
        bundle_js = (
            "window.LINE_DRY_PORTFOLIO = "
            + json.dumps(bundle_payload, ensure_ascii=False, separators=(",", ":"))
            + ";\n"
        )
        (viewer_dir / "portfolio-bundle.js").write_text(bundle_js, encoding="utf-8")

    return {
        "totalPieces": len(compiled_pieces),
        "totalTiles": total_tiles,
        "totalSecrets": len(compiled_secrets),
        "errors": [],
        "rows": summary_rows,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Build and verify the Line Dry: Nonogram Season 1 puzzle portfolio."
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Run all verification gates in memory without writing output files.",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=REPO_ROOT,
        help="Target workspace root directory.",
    )
    args = parser.parse_args(argv)

    summary = build_all(args.root, verify_only=args.verify)
    errors: list[str] = summary["errors"]  # type: ignore[assignment]
    if errors:
        print("PORTFOLIO VERIFICATION FAILED:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    mode = "VERIFIED (dry-run)" if args.verify else "BUILT & VERIFIED"
    print(f"Line Dry: Nonogram — Season 1 {mode}")
    print(
        f"{'#':>2}  {'ID':<18} {'Size':<7} {'Tiles':>5}  {'Fill % (min/avg/max)':<21} {'Story':>5}  Status"
    )
    print("-" * 74)
    for row in summary["rows"]:  # type: ignore[union-attr]
        fill_str = f"{row['minFill']:>2}% / {row['avgFill']:>4.1f}% / {row['maxFill']:>2}%"
        print(
            f"{row['order']:>2}  {row['id']:<18} {row['size']:<7} {row['tiles']:>5}  "
            f"{fill_str:<21} {row['storyTiles']:>5}  PASS"
        )
    print("-" * 74)
    print(
        f"Total: {summary['totalPieces']} pieces, {summary['totalTiles']}/{summary['totalTiles']} "
        f"10x10 tiles + {summary['totalSecrets']} 15x15 secrets passed line_logic gate."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
