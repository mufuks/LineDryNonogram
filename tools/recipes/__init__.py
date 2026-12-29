"""Season 1 textile and figured memory recipes for Line Dry: Nonogram."""

from __future__ import annotations

from tools.recipes.caput_kilim_09 import build_caput_kilim_09
from tools.recipes.cat_rug_02 import build_cat_rug_02
from tools.recipes.deer_tapestry_10 import build_deer_tapestry_10
from tools.recipes.family_carpet_06 import build_family_carpet_06
from tools.recipes.folded_rug_04 import build_folded_rug_04
from tools.recipes.kanavice_08 import build_kanavice_08
from tools.recipes.lace_03 import build_lace_03
from tools.recipes.memories import build_memories
from tools.recipes.quilt_05 import build_quilt_05
from tools.recipes.runner_01 import build_runner_01
from tools.recipes.secrets import build_balcony_secrets
from tools.recipes.usak_rug_07 import build_usak_rug_07
from tools.solver import PieceSpec


def load_season_01_specs() -> list[PieceSpec]:
    """Return all 28 Season 1 piece specs sorted by order_index (1..28)."""
    specs: list[PieceSpec] = [
        build_runner_01(),
        build_cat_rug_02(),
        build_lace_03(),
        build_folded_rug_04(),
        build_usak_rug_07(),
        build_kanavice_08(),
        build_quilt_05(),
        build_caput_kilim_09(),
        build_family_carpet_06(),
        build_deer_tapestry_10(),
        *build_memories(),
    ]
    return sorted(specs, key=lambda s: s.order_index)


def load_balcony_secret_specs() -> list[PieceSpec]:
    """Return all 9 standalone 15x15 Balcony Secret keepsake specs sorted by order_index (1..9)."""
    return sorted(build_balcony_secrets(), key=lambda s: s.order_index)
