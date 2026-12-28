"""Season 1 textile and figured memory recipes for Line Dry: Nonogram."""

from __future__ import annotations

from tools.recipes.cat_rug_02 import build_cat_rug_02
from tools.recipes.family_carpet_06 import build_family_carpet_06
from tools.recipes.folded_rug_04 import build_folded_rug_04
from tools.recipes.lace_03 import build_lace_03
from tools.recipes.memories import build_memories
from tools.recipes.quilt_05 import build_quilt_05
from tools.recipes.runner_01 import build_runner_01
from tools.solver import PieceSpec


def load_season_01_specs() -> list[PieceSpec]:
    """Return all 12 Season 1 piece specs sorted by order_index (1..12)."""
    specs: list[PieceSpec] = [
        build_runner_01(),
        build_cat_rug_02(),
        build_lace_03(),
        build_folded_rug_04(),
        build_quilt_05(),
        build_family_carpet_06(),
        *build_memories(),
    ]
    return sorted(specs, key=lambda s: s.order_index)
