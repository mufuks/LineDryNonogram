"""Canonical Classic Wool (Klasik Yün) palette and color-grid validation."""

from __future__ import annotations

PALETTE: dict[str, dict[str, str]] = {
    "B": {
        "name": "Deep Slate Indigo",
        "hex": "#283d4f",
        "role": "Primary carpet field and dark table ground under lace",
    },
    "b": {
        "name": "Dusty Slate Mist",
        "hex": "#4a647a",
        "role": "Indigo weave highlight, metal scissors and key glint, glass highlight",
    },
    "D": {
        "name": "Charcoal Wool",
        "hex": "#1e242b",
        "role": "Selvedge edges, seams, iron scorch core, dark outlines",
    },
    "d": {
        "name": "Warm Walnut Umber",
        "hex": "#3a2d28",
        "role": "Warm sel-out contour for cat, wood, clothespins, organic scorch rim, and soft shadows",
    },
    "R": {
        "name": "Madder Brick Red",
        "hex": "#a83c2c",
        "role": "Primary border, crimson Usak field, rose embroidery, and medallion wool",
    },
    "r": {
        "name": "Deep Madder Shadow",
        "hex": "#6e221b",
        "role": "Shadowed crimson rug field, wine weave depth, dried tea stain, shaded rose",
    },
    "P": {
        "name": "Faded Terracotta Rose",
        "hex": "#d98a73",
        "role": "Sunlit crimson highlights, secondary floral accents, and faded yarn shift",
    },
    "t": {
        "name": "Warm Clay Sand",
        "hex": "#c49576",
        "role": "Terracotta pot midtone, warm linen shading, ginger belly, sun-warmed wool",
    },
    "W": {
        "name": "Natural Ivory Wool",
        "hex": "#f4ede0",
        "role": "Unbleached wool highlights, linen ground, lace threads, tacking stitches",
    },
    "w": {
        "name": "Soft Cream Shade",
        "hex": "#dcd3c1",
        "role": "Shaded ivory linen, secondary lace shading, and folded carpet underside",
    },
    "G": {
        "name": "Aged Wool Ochre",
        "hex": "#d49e46",
        "role": "Medallion centers, overlock binding, sunlit gold, warm window light",
    },
    "o": {
        "name": "Burnished Ochre",
        "hex": "#a67028",
        "role": "Shaded gold and ochre, brass safety pin and hoop screw, warm wood highlight",
    },
    "g": {
        "name": "Pale Cotton Scrap",
        "hex": "#ebcfa0",
        "role": "Patched curtain cloth, sunbeam ivory, yellowed envelope, folded underside",
    },
    "S": {
        "name": "Muted Sage Wool",
        "hex": "#566d64",
        "role": "Kilim chevron bands, balcony rag rug field, olive leaves, knitted slippers",
    },
    "s": {
        "name": "Deep Pine Wool",
        "hex": "#354942",
        "role": "Shadowed sage wool, olive foliage darks, and knitted slipper shadows",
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

# Preferred shadow/midtone yarn codes for subtle woven texture stitches in tile_tightener
TEXTURE_TONE_CODES: frozenset[str] = frozenset({"d", "D", "r", "b", "s", "w", "f", "o"})


def export_palette_payload() -> dict[str, object]:
    """Return engine-agnostic JSON payload for portfolio/palette.json."""
    return {
        "schemaVersion": "1.0.0",
        "id": "classic-wool",
        "name": {"en": "Classic Wool", "tr": "Klasik Yün", "de": "Klassische Wolle"},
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
