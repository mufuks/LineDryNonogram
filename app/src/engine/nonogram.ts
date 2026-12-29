import type { PieceData, TileData } from '../types/portfolio';
import type { UserSettings } from '../types/save';

export type CellState = 0 | 1 | 2;
export type Grid10 = CellState[][];
export type TargetBits10 = boolean[][];
export type DragAction = 'fill' | 'cross' | 'erase_fill' | 'erase_cross';

export interface LineStatus {
  rowsComplete: boolean[];
  colsComplete: boolean[];
}

export interface CellApplyResult {
  grid: Grid10;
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

const DEFAULT_GRID_SIZE = 10;
export const MAX_TILE_MISTAKES = 3;
export const MAX_FREE_TILE_HINTS = 1;

export function createEmptyGrid(size: number = DEFAULT_GRID_SIZE): Grid10 {
  return Array.from({ length: size }, () => Array<CellState>(size).fill(0));
}

export function cloneGrid(grid: Grid10): Grid10 {
  return grid.map((row) => [...row]);
}

export function extractTargetBits(piece: PieceData, tile: TileData): TargetBits10 {
  const size = piece.dimensions?.tileSize || tile.rowClues?.length || DEFAULT_GRID_SIZE;
  const x0 = tile.tx * size;
  const y0 = tile.ty * size;
  const bits: TargetBits10 = [];
  for (let r = 0; r < size; r++) {
    const maskRow = piece.solveMask[y0 + r] ?? '';
    const rowBits: boolean[] = [];
    for (let c = 0; c < size; c++) {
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
): Grid10 {
  const size = tile.rowClues.length || DEFAULT_GRID_SIZE;
  const grid = createEmptyGrid(size);
  if (settings.autoCross) {
    for (let r = 0; r < size; r++) {
      if (isZeroClue(tile.rowClues[r])) {
        for (let c = 0; c < size; c++) {
          grid[r]![c] = 2;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      if (isZeroClue(tile.colClues[c])) {
        for (let r = 0; r < size; r++) {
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
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  r: number,
): boolean {
  return isLineComplete(grid[r]!, targetBits[r]!, tile.rowClues[r] ?? [0]);
}

function isColComplete(
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  c: number,
): boolean {
  const size = grid.length;
  const colCells = Array.from({ length: size }, (_, r) => grid[r]![c]!);
  const colTarget = Array.from({ length: size }, (_, r) => targetBits[r]?.[c] ?? false);
  return isLineComplete(colCells, colTarget, tile.colClues[c] ?? [0]);
}

export function evaluateLineStatus(
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
): LineStatus {
  const size = grid.length;
  const rowsComplete: boolean[] = [];
  const colsComplete: boolean[] = [];
  for (let i = 0; i < size; i++) {
    rowsComplete.push(isRowComplete(grid, targetBits, tile, i));
    colsComplete.push(isColComplete(grid, targetBits, tile, i));
  }
  return { rowsComplete, colsComplete };
}

export function evaluateClueSegments(
  line: readonly CellState[],
  _targetLine: readonly boolean[],
  clues: readonly number[],
  lineComplete: boolean,
): boolean[] {
  if (clues.length === 0) return [];
  if (lineComplete) {
    return clues.map(() => true);
  }
  if (clues.length === 1 && clues[0] === 0) {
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

export function isTileSolved(grid: Grid10, targetBits: TargetBits10): boolean {
  const size = grid.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const wantFill = targetBits[r]?.[c] ?? false;
      const isFilled = grid[r]?.[c] === 1;
      if (wantFill !== isFilled) return false;
    }
  }
  return true;
}

export function applyCellAction(
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  r: number,
  c: number,
  action: DragAction,
  settings: Pick<UserSettings, 'autoCross'>,
): CellApplyResult {
  const size = grid.length;
  const noop = (): CellApplyResult => ({
    grid,
    changed: false,
    rejected: false,
    haltDrag: false,
    autoCrossedCells: [],
    completedRows: [],
    completedCols: [],
    solved: false,
  });

  if (r < 0 || r >= size || c < 0 || c >= size) {
    return noop();
  }

  const current = grid[r]![c]!;
  const target = targetBits[r]?.[c] ?? false;

  // Guard against overwriting opposite states during click or drag
  if (action === 'fill' && current !== 0) return noop();
  if (action === 'cross' && current !== 0) return noop();
  if (action === 'erase_fill' && current !== 1) return noop();
  if (action === 'erase_cross' && current !== 2) return noop();
  if (action === 'erase_cross' && settings.autoCross) {
    // Protect pre-crossed [0]-clue lines from accidental un-crossing when autoCross is active
    const rowClue = tile.rowClues[r] ?? [0];
    const colClue = tile.colClues[c] ?? [0];
    if (
      (rowClue.length === 1 && rowClue[0] === 0) ||
      (colClue.length === 1 && colClue[0] === 0)
    ) {
      return noop();
    }
  }

  const wasRowDone = isRowComplete(grid, targetBits, tile, r);
  const wasColDone = isColComplete(grid, targetBits, tile, c);
  const next = cloneGrid(grid);

  if (action === 'fill' && !target) {
    // Reject wrong fill: leave empty (never hand out a free permanent X) and halt drag
    return {
      grid,
      changed: false,
      rejected: true,
      haltDrag: true,
      autoCrossedCells: [],
      completedRows: [],
      completedCols: [],
      solved: false,
    };
  }
  if (action === 'cross' && target) {
    // Reject wrong cross on a target filled cell and halt drag
    return {
      grid,
      changed: false,
      rejected: true,
      haltDrag: true,
      autoCrossedCells: [],
      completedRows: [],
      completedCols: [],
      solved: false,
    };
  }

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
      for (let cc = 0; cc < size; cc++) {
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
      for (let rr = 0; rr < size; rr++) {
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
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
): { grid: Grid10; autoCrossedCells: Array<{ r: number; c: number }> } {
  const size = grid.length;
  const next = cloneGrid(grid);
  const autoCrossedCells: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < size; r++) {
    const clue = tile.rowClues[r] ?? [0];
    const isZeroRow = clue.length === 1 && clue[0] === 0;
    if (isZeroRow || isRowComplete(next, targetBits, tile, r)) {
      for (let c = 0; c < size; c++) {
        if (next[r]![c] === 0) {
          next[r]![c] = 2;
          autoCrossedCells.push({ r, c });
        }
      }
    }
  }

  for (let c = 0; c < size; c++) {
    const clue = tile.colClues[c] ?? [0];
    const isZeroCol = clue.length === 1 && clue[0] === 0;
    if (isZeroCol || isColComplete(next, targetBits, tile, c)) {
      for (let r = 0; r < size; r++) {
        if (next[r]![c] === 0) {
          next[r]![c] = 2;
          autoCrossedCells.push({ r, c });
        }
      }
    }
  }

  return { grid: autoCrossedCells.length > 0 ? next : grid, autoCrossedCells };
}

export function computeGentleHint(grid: Grid10, targetBits: TargetBits10): HintResult | null {
  const size = grid.length;
  // First clear any misplaced filled cell
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r]![c] === 1 && !(targetBits[r]?.[c] ?? false)) {
        return { r, c, targetState: 0 };
      }
    }
  }

  // Count target totals, filled counts, and remaining target cells per line.
  // Deprioritize full [N] lines so the single free hint isn't wasted on trivial cells.
  const rowTotal = Array<number>(size).fill(0);
  const colTotal = Array<number>(size).fill(0);
  const rowFilled = Array<number>(size).fill(0);
  const colFilled = Array<number>(size).fill(0);
  const rowRemaining = Array<number>(size).fill(0);
  const colRemaining = Array<number>(size).fill(0);
  const candidates: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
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
      rowTotal[cand.r] === size || colTotal[cand.c] === size;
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
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  hint: HintResult,
  settings: Pick<UserSettings, 'autoCross'>,
): CellApplyResult {
  const base = cloneGrid(grid);
  if (hint.targetState === 0) {
    return applyCellAction(base, targetBits, tile, hint.r, hint.c, 'erase_fill', settings);
  }
  // Clear a misplaced X (2) on a target 1 cell before filling
  if (base[hint.r]?.[hint.c] === 2) {
    base[hint.r]![hint.c] = 0;
  }
  return applyCellAction(base, targetBits, tile, hint.r, hint.c, 'fill', settings);
}

export function serializeGrid(grid: Grid10): string {
  const size = grid.length;
  let out = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      out += String(grid[r]?.[c] ?? 0);
    }
  }
  return out;
}

export function deserializeGrid(raw: string, expectedSize?: number): Grid10 | null {
  let size: number;
  if (expectedSize !== undefined) {
    if (raw.length !== expectedSize * expectedSize) return null;
    size = expectedSize;
  } else {
    const root = Math.round(Math.sqrt(raw.length));
    if (root * root !== raw.length || (root !== 10 && root !== 12 && root !== 15)) return null;
    size = root;
  }
  const grid = createEmptyGrid(size);
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '0' && ch !== '1' && ch !== '2') return null;
    const r = Math.floor(i / size);
    const c = i % size;
    grid[r]![c] = Number(ch) as CellState;
  }
  return grid;
}
