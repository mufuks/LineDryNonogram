"""Canonical Classic Wool (Klasik Yün) palette and color-grid validation."""

from __future__ import annotations

PALETTE: dict[str, dict[str, str]] = {
    "B": {
        "name": "Deep Slate Indigo",
        "hex": "#283d4f",
        "role": "Primary carpet field and dark table ground under lace",
    },
    "D": {
        "name": "Charcoal Wool",
        "hex": "#1e242b",
        "role": "Selvedge edges, seams, iron scorch rim, dark outlines",
    },
    "R": {
        "name": "Madder Brick Red",
        "hex": "#a83c2c",
        "role": "Primary border and medallion wool",
    },
    "P": {
        "name": "Faded Terracotta Rose",
        "hex": "#d98a73",
        "role": "Secondary floral accents and faded yarn shift",
    },
    "W": {
        "name": "Natural Ivory Wool",
        "hex": "#f4ede0",
        "role": "Unbleached wool highlights, lace threads, tacking stitches",
    },
    "w": {
        "name": "Soft Cream Shade",
        "hex": "#dcd3c1",
        "role": "Secondary lace shading and folded carpet underside",
    },
    "G": {
        "name": "Aged Wool Ochre",
        "hex": "#d49e46",
        "role": "Medallion centers, overlock binding, warm window light",
    },
    "g": {
        "name": "Pale Cotton Scrap",
        "hex": "#ebcfa0",
        "role": "Patched curtain cloth, yellowed envelope, folded underside",
    },
    "S": {
        "name": "Muted Sage Wool",
        "hex": "#566d64",
        "role": "Kilim chevron bands and quilt weave contrast",
    },
    "C": {
        "name": "Ginger Cat Ochre",
        "hex": "#c9783e",
        "role": "Sleeping tabby cat coat",
    },
    "c": {
        "name": "Tabby Stripe Umber",
        "hex": "#7a4424",
        "role": "Cat stripes, tucked paws, reading glasses rims",
    },
    "F": {
        "name": "Warm Wood Floorboard",
        "hex": "#9e7b56",
        "role": "Floor planks exposed beneath dog-eared folded corner",
    },
    "f": {
        "name": "Floorboard Seam",
        "hex": "#6e5238",
        "role": "Plank joints beneath folded corner",
    },
    "X": {
        "name": "Bare Ground / Cutout",
        "hex": "#d2c7b3",
        "role": "Outer fringe margin and concrete-pillar corner cutout",
    },
}

MONOCHROME_SURFACE: dict[str, str] = {
    "filled": "#232629",
    "empty": "#e3dccd",
    "ground": "#f5f0e6",
    "cutout": "#d2c7b3",
}


def export_palette_payload() -> dict[str, object]:
    """Return engine-agnostic JSON payload for portfolio/palette.json."""
    return {
        "schemaVersion": "1.0.0",
        "id": "classic-wool",
        "name": {"en": "Classic Wool", "tr": "Klasik Yün"},
        "colors": {code: dict(meta) for code, meta in PALETTE.items()},
        "monochromeSurface": dict(MONOCHROME_SURFACE),
    }


def validate_color_grid(color_grid: list[str]) -> list[str]:
    """Validate rectangular shape and canonical palette codes."""
    errors: list[str] = []
    if not color_grid:
        return ["colorGrid must not be empty"]

    width = len(color_grid[0])
    if width == 0:
        errors.append("colorGrid rows must not be empty")

    for r, row in enumerate(color_grid):
        if len(row) != width:
            errors.append(
                f"colorGrid row {r} has length {len(row)}, expected {width}"
            )
        for c, code in enumerate(row):
            if code not in PALETTE:
                errors.append(
                    f"unknown palette code {code!r} at ({c}, {r})"
                )
    return errors
