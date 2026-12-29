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
  gridCols: number,
  gridRows: number,
  maxRowClues: number,
  maxColClues: number,
): BoardLayoutMetrics {
  const safeCols = Math.max(1, gridCols);
  const safeRows = Math.max(1, gridRows);
  const isWide = safeCols >= 15;
  const isTall = safeRows >= 15;
  // Reserve horizontal/vertical wrapper chrome (.solve-body + .board-shell + toolbar/topbar)
  const availW = Math.max(280, (viewportW || DEFAULT_VIEWPORT_W) - (isWide ? 20 : 24));
  const availH = Math.max(300, (viewportH || DEFAULT_VIEWPORT_H) - (isWide || isTall ? 216 : 224));

  const narrowThreshold = isWide ? 350 : 340;
  const isNarrow = availW < narrowThreshold;

  let rowGutterPx: number;
  if (maxRowClues >= 5) {
    rowGutterPx = isWide ? (isNarrow ? 54 : 60) : isNarrow ? 56 : 62;
  } else if (maxRowClues === 4) {
    rowGutterPx = isWide ? (isNarrow ? 48 : 54) : isNarrow ? 50 : 56;
  } else {
    rowGutterPx = isWide ? (isNarrow ? 42 : 48) : isNarrow ? 44 : 50;
  }

  let colHeaderPx: number;
  if (isTall) {
    colHeaderPx =
      maxColClues >= 5 ? (availH < 420 ? 64 : 70) : maxColClues === 4 ? 58 : 54;
  } else {
    colHeaderPx = maxColClues >= 5 ? (availH < 420 ? 68 : 74) : 62;
  }

  const maxCellW = Math.floor((availW - rowGutterPx) / safeCols);
  const maxCellH = Math.floor((availH - colHeaderPx) / safeRows);
  const minCell = isWide || isTall ? 18 : 24;
  const cellSizePx = Math.max(minCell, Math.min(MAX_CELL_PX, maxCellW, maxCellH));

  return { cellSizePx, rowGutterPx, colHeaderPx };
}

/** Return true when a major 5-cell visual divider belongs after `index`. */
export function isMajorSeparatorIndex(index: number, lineLength: number): boolean {
  return (index + 1) % 5 === 0 && index < lineLength - 1;
}
