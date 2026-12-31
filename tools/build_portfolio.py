"""Generate, verify, and export the Line Dry: Nonogram puzzle portfolio.

Usage:
    python tools/build_portfolio.py            # Verify all tiles and write portfolio/ + viewer/portfolio-bundle.js
    python tools/build_portfolio.py --verify   # Run all verification gates without writing files
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.models import (  # noqa: E402
    BuildSummaryDict,
    CompiledPieceDict,
    ManifestEntryDict,
    PieceSpec,
    PieceSummaryDict,
)
from tools.palette import export_palette_payload  # noqa: E402
from tools.recipes import load_balcony_secret_specs, load_season_01_specs  # noqa: E402
from tools.solver import validate_and_compile_piece  # noqa: E402


@dataclass(frozen=True)
class CompilationPolicy:
    label: str
    rel_dir: str
    min_fill: int = 22
    max_fill: int = 78
    tile_size: int = 10


SEASON_PIECE_POLICY = CompilationPolicy(label="piece", rel_dir="season-01", min_fill=22, max_fill=78, tile_size=10)
SECRET_PIECE_POLICY = CompilationPolicy(label="secret", rel_dir="secrets", min_fill=25, max_fill=78, tile_size=15)


def _compile_group(
    specs: list[PieceSpec],
    seen_ids: set[str],
    policy: CompilationPolicy,
) -> tuple[list[CompiledPieceDict], list[str]]:
    compiled_group: list[CompiledPieceDict] = []
    errors: list[str] = []
    seen_orders: set[int] = set()

    for spec in specs:
        if spec.id in seen_ids:
            errors.append(f"duplicate {policy.label} id: {spec.id}")
        seen_ids.add(spec.id)
        if spec.order_index in seen_orders:
            errors.append(f"duplicate {policy.label} order_index {spec.order_index} on {spec.id}")
        seen_orders.add(spec.order_index)

        compiled, errs = validate_and_compile_piece(
            spec,
            min_fill=policy.min_fill,
            max_fill=policy.max_fill,
            tile_size=policy.tile_size,
        )
        if errs:
            errors.extend(errs)
        elif compiled is not None:
            compiled_group.append(compiled)

    return compiled_group, errors


def _build_manifest_entry(piece: CompiledPieceDict, rel_dir: str) -> ManifestEntryDict:
    tiles = piece["tiles"]
    story_count = sum(1 for t in tiles if t["isStoryTile"])
    entry: ManifestEntryDict = {
        "id": piece["id"],
        "orderIndex": piece["orderIndex"],
        "kind": piece["kind"],
        "category": piece["category"],
        "title": piece["title"],
        "subtitle": piece["subtitle"],
        "dimensions": piece["dimensions"],
        "tileCount": len(tiles),
        "storyTileCount": story_count,
        "file": f"{rel_dir}/{piece['id']}.json",
        "checksum": piece["checksum"],
    }
    if "slotPosition" in piece:
        entry["slotPosition"] = piece["slotPosition"]
    if "completedArt" in piece:
        entry["completedArt"] = piece["completedArt"]
    if piece.get("unlockWithSeasonComplete"):
        entry["unlockWithSeasonComplete"] = True
    if "revealStyle" in piece:
        entry["revealStyle"] = piece["revealStyle"]
    return entry


def _build_summary_row(piece: CompiledPieceDict) -> PieceSummaryDict:
    tiles = piece["tiles"]
    fills = [t["fillPercent"] for t in tiles]
    story_count = sum(1 for t in tiles if t["isStoryTile"])
    dims = piece["dimensions"]
    return {
        "order": piece["orderIndex"],
        "id": piece["id"],
        "size": f"{dims['width']}x{dims['height']}",
        "tiles": len(tiles),
        "minFill": min(fills),
        "maxFill": max(fills),
        "avgFill": round(sum(fills) / len(fills), 1),
        "storyTiles": story_count,
    }


def _write_piece_group(pieces: list[CompiledPieceDict], dest_dir: Path) -> None:
    dest_dir.mkdir(parents=True, exist_ok=True)
    for piece in pieces:
        (dest_dir / f"{piece['id']}.json").write_text(
            json.dumps(piece, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )


def build_all(output_root: Path, verify_only: bool = False, season: int = 1) -> BuildSummaryDict:
    """Compile and strictly verify every season piece & Balcony Secret; export files unless verify_only=True."""
    season_policy = CompilationPolicy(
        label="piece",
        rel_dir=f"season-{season:02d}",
        min_fill=SEASON_PIECE_POLICY.min_fill,
        max_fill=SEASON_PIECE_POLICY.max_fill,
        tile_size=SEASON_PIECE_POLICY.tile_size,
    )
    specs = load_season_01_specs()
    secret_specs = load_balcony_secret_specs()
    palette_payload = export_palette_payload()

    seen_ids: set[str] = set()
    compiled_pieces, piece_errors = _compile_group(specs, seen_ids, season_policy)
    compiled_secrets, secret_errors = _compile_group(secret_specs, seen_ids, SECRET_PIECE_POLICY)
    all_errors = [*piece_errors, *secret_errors]
    total_tiles = sum(len(p["tiles"]) for p in compiled_pieces)

    if all_errors:
        return {
            "totalPieces": len(compiled_pieces),
            "totalTiles": total_tiles,
            "totalSecrets": len(compiled_secrets),
            "errors": all_errors,
            "rows": [],
        }

    manifest_entries = [_build_manifest_entry(p, season_policy.rel_dir) for p in compiled_pieces]
    secret_entries = [_build_manifest_entry(s, SECRET_PIECE_POLICY.rel_dir) for s in compiled_secrets]
    summary_rows = [
        *(_build_summary_row(p) for p in compiled_pieces),
        *(_build_summary_row(s) for s in compiled_secrets),
    ]

    manifest_payload: dict[str, object] = {
        "schemaVersion": "1.0.0",
        "appTitle": "Line Dry: Nonogram",
        "shortTitle": "Line Dry",
        "season": season,
        "totalPieces": len(compiled_pieces),
        "totalTiles": total_tiles,
        "totalSecrets": len(compiled_secrets),
        "paletteFile": "palette.json",
        "pieces": manifest_entries,
        "secrets": secret_entries,
    }

    if not verify_only:
        portfolio_dir = output_root / "portfolio"
        viewer_dir = output_root / "viewer"
        portfolio_dir.mkdir(parents=True, exist_ok=True)
        viewer_dir.mkdir(parents=True, exist_ok=True)

        (portfolio_dir / "palette.json").write_text(
            json.dumps(palette_payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        (portfolio_dir / "manifest.json").write_text(
            json.dumps(manifest_payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        _write_piece_group(compiled_pieces, portfolio_dir / season_policy.rel_dir)
        _write_piece_group(compiled_secrets, portfolio_dir / SECRET_PIECE_POLICY.rel_dir)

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
        description="Build and verify the Line Dry: Nonogram puzzle portfolio."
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
    errors = summary["errors"]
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
    for row in summary["rows"]:
        fill_str = f"{row['minFill']:>2}% / {row['avgFill']:>4.1f}% / {row['maxFill']:>2}%"
        print(
            f"{row['order']:>2}  {row['id']:<18} {row['size']:<7} {row['tiles']:>5}  "
            f"{fill_str:<21} {row['storyTiles']:>5}  PASS"
        )
    print("-" * 74)
    secret_tiles = sum(r["tiles"] for r in summary["rows"] if str(r["id"]).startswith("secret-"))
    print(
        f"Total: {summary['totalPieces']} pieces, {summary['totalTiles']}/{summary['totalTiles']} "
        f"tiles + {summary['totalSecrets']} secrets ({secret_tiles} tiles) passed line_logic gate."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
