import type { PieceData, TileData } from '../types/portfolio';
import type { UserSettings } from '../types/save';

export type CellState = 0 | 1 | 2;
export type PuzzleGrid = CellState[][];
export type TargetBits = boolean[][];
export type DragAction = 'fill' | 'cross' | 'erase_fill' | 'erase_cross';

export interface LineStatus {
  rowsComplete: boolean[];
  colsComplete: boolean[];
}

export interface CellApplyResult {
  grid: PuzzleGrid;
  changed: boolean;
  rejected: boolean;
  haltDrag: boolean;
  autoCrossedCells: Array<{ r: number; c: number }>;
  completedRows: number[];
  completedCols: number[];
  solved: boolean;
}

export interface HintResult {
  r: number;
  c: number;
  targetState: 0 | 1;
}

export interface TileDimensions {
  rows: number;
  cols: number;
}

const DEFAULT_GRID_SIZE = 10;
const MIN_DESERIALIZE_GRID_SIZE = 5;
const MAX_DESERIALIZE_GRID_SIZE = 20;
const MIN_DRAFT_CELLS = MIN_DESERIALIZE_GRID_SIZE * MIN_DESERIALIZE_GRID_SIZE;
const MAX_DRAFT_CELLS = MAX_DESERIALIZE_GRID_SIZE * MAX_DESERIALIZE_GRID_SIZE;
const DRAFT_CHARS_RE = /^[012]+$/;
export const MAX_TILE_MISTAKES = 3;
export const MAX_ALLOWED_TILE_MISTAKES = 5;
export const MAX_FREE_TILE_HINTS = 1;

export function getMaxTileMistakes(rows: number, cols: number): number {
  const cells = rows * cols;
  if (cells >= 200) return MAX_ALLOWED_TILE_MISTAKES;
  if (cells >= 140) return 4;
  return MAX_TILE_MISTAKES;
}

export function getPieceMaxTileMistakes(
  piece: Pick<PieceData, 'dimensions'>,
  tile?: Pick<TileData, 'rowClues' | 'colClues'>,
): number {
  const { rows, cols } = getTileDimensions(piece, tile);
  return getMaxTileMistakes(rows, cols);
}

export function getTileDimensions(
  piece: Pick<PieceData, 'dimensions'>,
  tile?: Pick<TileData, 'rowClues' | 'colClues'>,
): TileDimensions {
  const fallback = piece.dimensions?.tileSize || DEFAULT_GRID_SIZE;
  const cols = piece.dimensions?.tileWidth ?? tile?.colClues?.length ?? fallback;
  const rows = piece.dimensions?.tileHeight ?? tile?.rowClues?.length ?? fallback;
  return { rows, cols };
}

export function formatGridDims(cols: number, rows: number): string {
  return `${cols}×${rows}`;
}

export function isValidDraftString(raw: string): boolean {
  return (
    raw.length >= MIN_DRAFT_CELLS &&
    raw.length <= MAX_DRAFT_CELLS &&
    DRAFT_CHARS_RE.test(raw)
  );
}

export function createEmptyGrid(
  rows: number = DEFAULT_GRID_SIZE,
  cols: number = rows,
): PuzzleGrid {
  return Array.from({ length: rows }, () => Array<CellState>(cols).fill(0));
}

export function cloneGrid(grid: PuzzleGrid): PuzzleGrid {
  return grid.map((row) => [...row]);
}

export function extractTargetBits(piece: PieceData, tile: TileData): TargetBits {
  const { rows, cols } = getTileDimensions(piece, tile);
  const x0 = tile.tx * cols;
  const y0 = tile.ty * rows;
  const bits: TargetBits = [];
  for (let r = 0; r < rows; r++) {
    const maskRow = piece.solveMask[y0 + r] ?? '';
    const rowBits: boolean[] = [];
    for (let c = 0; c < cols; c++) {
      rowBits.push(maskRow[x0 + c] === '1');
    }
    bits.push(rowBits);
  }
  return bits;
}

export function computeLineClues(filledBits: boolean[]): number[] {
  const runs: number[] = [];
  let current = 0;
  for (const bit of filledBits) {
    if (bit) {
      current += 1;
    } else if (current > 0) {
      runs.push(current);
      current = 0;
    }
  }
  if (current > 0) {
    runs.push(current);
  }
  return runs.length > 0 ? runs : [0];
}

function isZeroClue(clues: readonly number[] | undefined): boolean {
  return clues !== undefined && clues.length === 1 && clues[0] === 0;
}

export function initializeTileGrid(
  tile: TileData,
  settings: Pick<UserSettings, 'autoCross'>,
): PuzzleGrid {
  const rows = tile.rowClues.length || DEFAULT_GRID_SIZE;
  const cols = tile.colClues.length || rows;
  const grid = createEmptyGrid(rows, cols);
  if (settings.autoCross) {
    for (let r = 0; r < rows; r++) {
      if (isZeroClue(tile.rowClues[r])) {
        for (let c = 0; c < cols; c++) {
          grid[r]![c] = 2;
        }
      }
    }
    for (let c = 0; c < cols; c++) {
      if (isZeroClue(tile.colClues[c])) {
        for (let r = 0; r < rows; r++) {
          grid[r]![c] = 2;
        }
      }
    }
  }
  return grid;
}

function isLineComplete(
  cells: readonly CellState[],
  targetLine: readonly boolean[],
  clue: readonly number[],
): boolean {
  if (isZeroClue(clue)) {
    return cells.every((cell) => cell === 2);
  }
  const size = cells.length;
  for (let i = 0; i < size; i++) {
    if ((targetLine[i] ?? false) !== (cells[i] === 1)) return false;
  }
  return true;
}

function isRowComplete(
  grid: PuzzleGrid,
  targetBits: TargetBits,
  tile: TileData,
  r: number,
): boolean {
  return isLineComplete(grid[r]!, targetBits[r]!, tile.rowClues[r] ?? [0]);
}

function isColComplete(
  grid: PuzzleGrid,
  targetBits: TargetBits,
  tile: TileData,
  c: number,
): boolean {
  const rows = grid.length;
  const colCells = Array.from({ length: rows }, (_, r) => grid[r]![c]!);
  const colTarget = Array.from({ length: rows }, (_, r) => targetBits[r]?.[c] ?? false);
  return isLineComplete(colCells, colTarget, tile.colClues[c] ?? [0]);
}

export function evaluateLineStatus(
  grid: PuzzleGrid,
  targetBits: TargetBits,
  tile: TileData,
): LineStatus {
  const rows = grid.length;
  const cols = grid[0]?.length ?? rows;
  const rowsComplete: boolean[] = [];
  const colsComplete: boolean[] = [];
  for (let r = 0; r < rows; r++) {
    rowsComplete.push(isRowComplete(grid, targetBits, tile, r));
  }
  for (let c = 0; c < cols; c++) {
    colsComplete.push(isColComplete(grid, targetBits, tile, c));
  }
  return { rowsComplete, colsComplete };
}

export function evaluateClueSegments(
  line: readonly CellState[],
  clues: readonly number[],
  lineComplete: boolean,
): boolean[] {
  if (clues.length === 0) return [];
  if (lineComplete) {
    return clues.map(() => true);
  }
  if (isZeroClue(clues)) {
    return [false];
  }

  // Fast exit when no cell in the line is filled yet
  const n = line.length;
  let hasAnyFilled = false;
  for (let i = 0; i < n; i++) {
    if (line[i] === 1) {
      hasAnyFilled = true;
      break;
    }
  }
  if (!hasAnyFilled) {
    return clues.map(() => false);
  }

  // Exact logical constraint check on the N-cell line (never peeks at hidden targetLine).
  // A clue segment k dims immediately (without waiting for X marks) iff EVERY valid placement
  // of `clues` consistent with current `line` already has all cells of segment k filled.
  const m = clues.length;
  const minSuffix = new Array<number>(m + 1).fill(0);
  for (let k = m - 1; k >= 0; k--) {
    minSuffix[k] = clues[k]! + (k === m - 1 ? 0 : 1 + minSuffix[k + 1]!);
  }

  const allSatisfied = new Array<boolean>(m).fill(true);
  const starts = new Array<number>(m).fill(0);
  let validPlacements = 0;
  let remainingPossible = m;

  const search = (k: number, minStart: number): void => {
    if (validPlacements > 0 && remainingPossible === 0) return;

    const len = clues[k]!;
    const maxStart = n - minSuffix[k]!;

    for (let pos = minStart; pos <= maxStart; pos++) {
      // Cannot skip past an existing filled cell before pos
      if (pos > minStart && line[pos - 1] === 1) {
        break;
      }

      // Run [pos .. pos + len - 1] cannot cover any X mark (2)
      let blocked = false;
      for (let i = pos; i < pos + len; i++) {
        if (line[i] === 2) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      // Cell immediately after the run cannot be filled (1)
      const after = pos + len;
      if (after < n && line[after] === 1) continue;

      starts[k] = pos;

      if (k === m - 1) {
        // Tail after the last run cannot contain any filled cells
        let strayFill = false;
        for (let i = after; i < n; i++) {
          if (line[i] === 1) {
            strayFill = true;
            break;
          }
        }
        if (strayFill) continue;

        validPlacements += 1;
        for (let idx = 0; idx < m; idx++) {
          if (!allSatisfied[idx]) continue;
          const s = starts[idx]!;
          const cLen = clues[idx]!;
          for (let i = s; i < s + cLen; i++) {
            if (line[i] !== 1) {
              allSatisfied[idx] = false;
              remainingPossible -= 1;
              break;
            }
          }
        }
        if (remainingPossible === 0) return;
      } else {
        search(k + 1, after + 1);
        if (validPlacements > 0 && remainingPossible === 0) return;
      }
    }
  };

  search(0, 0);
  return validPlacements > 0 ? allSatisfied : clues.map(() => false);
}

export function resolveDragAction(currentCell: CellState, tool: 'fill' | 'cross'): DragAction {
  if (tool === 'fill') {
    // Confirmed filled cells are always ground-truth correct; never drag-erase them without Undo.
    return 'fill';
  }
  return currentCell === 2 ? 'erase_cross' : 'cross';
}

export function isTileSolved(grid: PuzzleGrid, targetBits: TargetBits): boolean {
  const rows = grid.length;
  const cols = grid[0]?.length ?? rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wantFill = targetBits[r]?.[c] ?? false;
      const isFilled = grid[r]?.[c] === 1;
      if (wantFill !== isFilled) return false;
    }
  }
  return true;
}

export function applyCellAction(
  grid: PuzzleGrid,
  targetBits: TargetBits,
  tile: TileData,
  r: number,
  c: number,
  action: DragAction,
  settings: Pick<UserSettings, 'autoCross'>,
): CellApplyResult {
  const rows = grid.length;
  const cols = grid[0]?.length ?? rows;
  const unchanged = (isRejected: boolean): CellApplyResult => ({
    grid,
    changed: false,
    rejected: isRejected,
    haltDrag: isRejected,
    autoCrossedCells: [],
    completedRows: [],
    completedCols: [],
    solved: false,
  });

  if (r < 0 || r >= rows || c < 0 || c >= cols) {
    return unchanged(false);
  }

  const current = grid[r]![c]!;
  const target = targetBits[r]?.[c] ?? false;

  // Guard against overwriting opposite states during click or drag
  if (action === 'fill' && current !== 0) return unchanged(false);
  if (action === 'cross' && current !== 0) return unchanged(false);
  if (action === 'erase_fill' && current !== 1) return unchanged(false);
  if (action === 'erase_cross' && current !== 2) return unchanged(false);
  if (action === 'erase_cross' && settings.autoCross) {
    // Protect pre-crossed [0]-clue lines from accidental un-crossing when autoCross is active
    if (isZeroClue(tile.rowClues[r]) || isZeroClue(tile.colClues[c])) {
      return unchanged(false);
    }
  }

  // Reject wrong fill/cross BEFORE cloning the grid (never hand out a free permanent X)
  if ((action === 'fill' && !target) || (action === 'cross' && target)) {
    return unchanged(true);
  }

  const wasRowDone = isRowComplete(grid, targetBits, tile, r);
  const wasColDone = isColComplete(grid, targetBits, tile, c);
  const next = cloneGrid(grid);

  if (action === 'fill') {
    next[r]![c] = 1;
  } else if (action === 'cross') {
    next[r]![c] = 2;
  } else {
    next[r]![c] = 0;
  }

  const isRowDone = isRowComplete(next, targetBits, tile, r);
  const isColDone = isColComplete(next, targetBits, tile, c);
  const completedRows: number[] = [];
  const completedCols: number[] = [];
  const autoCrossedCells: Array<{ r: number; c: number }> = [];

  if (!wasRowDone && isRowDone) {
    completedRows.push(r);
    if (settings.autoCross) {
      for (let cc = 0; cc < cols; cc++) {
        if (next[r]![cc] === 0) {
          next[r]![cc] = 2;
          autoCrossedCells.push({ r, c: cc });
        }
      }
    }
  }

  if (!wasColDone && isColDone) {
    completedCols.push(c);
    if (settings.autoCross) {
      for (let rr = 0; rr < rows; rr++) {
        if (next[rr]![c] === 0) {
          next[rr]![c] = 2;
          autoCrossedCells.push({ r: rr, c });
        }
      }
    }
  }

  return {
    grid: next,
    changed: true,
    rejected: false,
    haltDrag: false,
    autoCrossedCells,
    completedRows,
    completedCols,
    solved: isTileSolved(next, targetBits),
  };
}

export function applyAutoCrossToCompletedLines(
  grid: PuzzleGrid,
  targetBits: TargetBits,
  tile: TileData,
): { grid: PuzzleGrid; autoCrossedCells: Array<{ r: number; c: number }> } {
  const rows = grid.length;
  const cols = grid[0]?.length ?? rows;
  const next = cloneGrid(grid);
  const autoCrossedCells: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < rows; r++) {
    if (isZeroClue(tile.rowClues[r]) || isRowComplete(next, targetBits, tile, r)) {
      for (let c = 0; c < cols; c++) {
        if (next[r]![c] === 0) {
          next[r]![c] = 2;
          autoCrossedCells.push({ r, c });
        }
      }
    }
  }

  for (let c = 0; c < cols; c++) {
    if (isZeroClue(tile.colClues[c]) || isColComplete(next, targetBits, tile, c)) {
      for (let r = 0; r < rows; r++) {
        if (next[r]![c] === 0) {
          next[r]![c] = 2;
          autoCrossedCells.push({ r, c });
        }
      }
    }
  }

  return { grid: autoCrossedCells.length > 0 ? next : grid, autoCrossedCells };
}

export function computeGentleHint(grid: PuzzleGrid, targetBits: TargetBits): HintResult | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? rows;
  // First clear any misplaced filled cell
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r]![c] === 1 && !(targetBits[r]?.[c] ?? false)) {
        return { r, c, targetState: 0 };
      }
    }
  }

  // Count target totals, filled counts, and remaining target cells per line.
  // Deprioritize full [N] lines so the single free hint isn't wasted on trivial cells.
  const rowTotal = Array<number>(rows).fill(0);
  const colTotal = Array<number>(cols).fill(0);
  const rowFilled = Array<number>(rows).fill(0);
  const colFilled = Array<number>(cols).fill(0);
  const rowRemaining = Array<number>(rows).fill(0);
  const colRemaining = Array<number>(cols).fill(0);
  const candidates: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (targetBits[r]?.[c] ?? false) {
        rowTotal[r] = (rowTotal[r] ?? 0) + 1;
        colTotal[c] = (colTotal[c] ?? 0) + 1;
        if (grid[r]![c] === 1) {
          rowFilled[r] = (rowFilled[r] ?? 0) + 1;
          colFilled[c] = (colFilled[c] ?? 0) + 1;
        } else {
          rowRemaining[r] = (rowRemaining[r] ?? 0) + 1;
          colRemaining[c] = (colRemaining[c] ?? 0) + 1;
          candidates.push({ r, c });
        }
      }
    }
  }

  if (candidates.length === 0) return null;

  const scoreOf = (cand: { r: number; c: number }): number => {
    const isTrivialFull =
      rowTotal[cand.r] === cols || colTotal[cand.c] === rows;
    const minRem = Math.min(rowRemaining[cand.r]!, colRemaining[cand.c]!);
    const lineStarted = (rowFilled[cand.r]! > 0 || colFilled[cand.c]! > 0) ? 0 : 1;
    return (isTrivialFull ? 1000 : 0) + minRem * 10 + lineStarted;
  };

  let best = candidates[0]!;
  let bestScore = scoreOf(best);
  for (const cand of candidates) {
    const score = scoreOf(cand);
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return { r: best.r, c: best.c, targetState: 1 };
}

export function applyHint(
  grid: PuzzleGrid,
  targetBits: TargetBits,
  tile: TileData,
  hint: HintResult,
  settings: Pick<UserSettings, 'autoCross'>,
): CellApplyResult {
  if (hint.targetState === 0) {
    return applyCellAction(grid, targetBits, tile, hint.r, hint.c, 'erase_fill', settings);
  }
  // Clear a misplaced X (2) on a target 1 cell before filling (clone only when clearing X)
  let base = grid;
  if (grid[hint.r]?.[hint.c] === 2) {
    base = cloneGrid(grid);
    base[hint.r]![hint.c] = 0;
  }
  return applyCellAction(base, targetBits, tile, hint.r, hint.c, 'fill', settings);
}

export function serializeGrid(grid: PuzzleGrid): string {
  const rows = grid.length;
  const cols = grid[0]?.length ?? rows;
  let out = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out += String(grid[r]?.[c] ?? 0);
    }
  }
  return out;
}

export function deserializeGrid(
  raw: string,
  expectedRows?: number,
  expectedCols?: number,
): PuzzleGrid | null {
  let rows: number;
  let cols: number;
  if (expectedRows !== undefined) {
    rows = expectedRows;
    cols = expectedCols ?? expectedRows;
    if (rows < 1 || cols < 1 || raw.length !== rows * cols) return null;
  } else {
    const root = Math.round(Math.sqrt(raw.length));
    if (
      root * root !== raw.length ||
      root < MIN_DESERIALIZE_GRID_SIZE ||
      root > MAX_DESERIALIZE_GRID_SIZE
    ) {
      return null;
    }
    rows = root;
    cols = root;
  }
  const grid = createEmptyGrid(rows, cols);
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '0' && ch !== '1' && ch !== '2') return null;
    const r = Math.floor(i / cols);
    const c = i % cols;
    grid[r]![c] = Number(ch) as CellState;
  }
  return grid;
}
