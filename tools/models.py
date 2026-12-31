"""Typed data contracts for the Line Dry: Nonogram Python portfolio toolchain."""

from __future__ import annotations

from dataclasses import dataclass
from typing import NotRequired, TypedDict

SUPPORTED_LANGUAGES: tuple[str, ...] = ("en", "tr", "de")

LocalizedText = dict[str, str]


class StoryDetailDict(TypedDict):
    label: LocalizedText
    description: LocalizedText
    tiles: list[int]


class DimensionsDict(TypedDict):
    width: int
    height: int
    tileCols: int
    tileRows: int
    tileSize: int
    tileWidth: int
    tileHeight: int


class TileDict(TypedDict):
    index: int
    tx: int
    ty: int
    rowClues: list[list[int]]
    colClues: list[list[int]]
    fillPercent: int
    solverTier: str
    isStoryTile: bool


class CompiledPieceDict(TypedDict):
    schemaVersion: str
    id: str
    season: int
    orderIndex: int
    slotPosition: NotRequired[float]
    completedArt: NotRequired[str]
    unlockWithSeasonComplete: NotRequired[bool]
    revealStyle: NotRequired[str]
    kind: str
    category: str
    title: LocalizedText
    subtitle: LocalizedText
    hemTicket: LocalizedText
    storyDetails: list[StoryDetailDict]
    dimensions: DimensionsDict
    colorGrid: list[str]
    solveMask: list[str]
    tiles: list[TileDict]
    checksum: str


class ManifestEntryDict(TypedDict):
    id: str
    orderIndex: int
    slotPosition: NotRequired[float]
    completedArt: NotRequired[str]
    unlockWithSeasonComplete: NotRequired[bool]
    revealStyle: NotRequired[str]
    kind: str
    category: str
    title: LocalizedText
    subtitle: LocalizedText
    dimensions: DimensionsDict
    tileCount: int
    storyTileCount: int
    file: str
    checksum: str


class PieceSummaryDict(TypedDict):
    order: int
    id: str
    size: str
    tiles: int
    minFill: int
    maxFill: int
    avgFill: float
    storyTiles: int


class BuildSummaryDict(TypedDict):
    totalPieces: int
    totalTiles: int
    totalSecrets: int
    errors: list[str]
    rows: list[PieceSummaryDict]


@dataclass(frozen=True)
class PieceSpec:
    id: str
    season: int
    order_index: int
    kind: str  # "giant_textile" | "memory" | "secret"
    category: str  # "runner" | "carpet" | "lace" | "kilim" | "quilt" | "embroidery" | "memory" | "secret"
    title: LocalizedText
    subtitle: LocalizedText
    hem_ticket: LocalizedText
    story_details: list[StoryDetailDict]
    color_grid: list[str]
    solve_mask: list[str]
    slot_position: float | None = None
    completed_art: str | None = None
    unlock_with_season_complete: bool = False
    reveal_style: str | None = None
    tile_width: int | None = None
    tile_height: int | None = None
