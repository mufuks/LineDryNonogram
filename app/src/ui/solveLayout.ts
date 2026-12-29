export interface BoardLayoutMetrics {
  cellSizePx: number;
  rowGutterPx: number;
  colHeaderPx: number;
}

const DEFAULT_VIEWPORT_W = 393;
const DEFAULT_VIEWPORT_H = 851;
const MAX_CELL_PX = 36;

/** Compute responsive nonogram cell size and clue gutter dimensions (pure, unit-testable). */
export function computeBoardLayout(
  viewportW: number,
  viewportH: number,
  gridSize: number,
  maxRowClues: number,
  maxColClues: number,
): BoardLayoutMetrics {
  const safeSize = Math.max(1, gridSize);
  const isLarge = safeSize >= 15;
  // Reserve horizontal/vertical wrapper chrome (.solve-body + .board-shell + toolbar/topbar)
  const availW = Math.max(280, (viewportW || DEFAULT_VIEWPORT_W) - (isLarge ? 20 : 24));
  const availH = Math.max(300, (viewportH || DEFAULT_VIEWPORT_H) - (isLarge ? 216 : 224));

  const narrowThreshold = isLarge ? 350 : 340;
  const isNarrow = availW < narrowThreshold;

  let rowGutterPx: number;
  if (maxRowClues >= 5) {
    rowGutterPx = isLarge ? (isNarrow ? 54 : 60) : isNarrow ? 56 : 62;
  } else if (maxRowClues === 4) {
    rowGutterPx = isLarge ? (isNarrow ? 48 : 54) : isNarrow ? 50 : 56;
  } else {
    rowGutterPx = isLarge ? (isNarrow ? 42 : 48) : isNarrow ? 44 : 50;
  }

  let colHeaderPx: number;
  if (isLarge) {
    colHeaderPx =
      maxColClues >= 5 ? (availH < 420 ? 64 : 70) : maxColClues === 4 ? 58 : 54;
  } else {
    colHeaderPx = maxColClues >= 5 ? (availH < 420 ? 68 : 74) : 62;
  }

  const maxCellW = Math.floor((availW - rowGutterPx) / safeSize);
  const maxCellH = Math.floor((availH - colHeaderPx) / safeSize);
  const minCell = isLarge ? 18 : 24;
  const cellSizePx = Math.max(minCell, Math.min(MAX_CELL_PX, maxCellW, maxCellH));

  return { cellSizePx, rowGutterPx, colHeaderPx };
}

/** Return true when a major 5-cell visual divider belongs after `index`. */
export function isMajorSeparatorIndex(index: number, gridSize: number): boolean {
  return (index + 1) % 5 === 0 && index < gridSize - 1;
}
