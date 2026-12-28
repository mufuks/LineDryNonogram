import type { PieceData, TileData } from '../types/portfolio';
import type { SolveMode, UserSettings } from '../types/save';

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

const GRID_SIZE = 10;

export function createEmptyGrid(): Grid10 {
  return Array.from({ length: GRID_SIZE }, () => Array<CellState>(GRID_SIZE).fill(0));
}

export function cloneGrid(grid: Grid10): Grid10 {
  return grid.map((row) => [...row]);
}

export function extractTargetBits(piece: PieceData, tile: TileData): TargetBits10 {
  const x0 = tile.tx * GRID_SIZE;
  const y0 = tile.ty * GRID_SIZE;
  const bits: TargetBits10 = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const maskRow = piece.solveMask[y0 + r] ?? '';
    const rowBits: boolean[] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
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

function cluesEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function initializeTileGrid(
  tile: TileData,
  settings: Pick<UserSettings, 'solveMode' | 'autoCross'>,
): Grid10 {
  const grid = createEmptyGrid();
  if (settings.solveMode === 'soft' && settings.autoCross) {
    for (let r = 0; r < GRID_SIZE; r++) {
      if (isZeroClue(tile.rowClues[r])) {
        for (let c = 0; c < GRID_SIZE; c++) {
          grid[r]![c] = 2;
        }
      }
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      if (isZeroClue(tile.colClues[c])) {
        for (let r = 0; r < GRID_SIZE; r++) {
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
  solveMode: SolveMode,
): boolean {
  if (isZeroClue(clue)) {
    return cells.every((cell) => cell === 2);
  }

  if (solveMode === 'soft') {
    for (let i = 0; i < GRID_SIZE; i++) {
      if ((targetLine[i] ?? false) !== (cells[i] === 1)) return false;
    }
    return true;
  }

  return cluesEqual(
    computeLineClues(cells.map((cell) => cell === 1)),
    clue,
  );
}

function isRowComplete(
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  r: number,
  solveMode: SolveMode,
): boolean {
  return isLineComplete(grid[r]!, targetBits[r]!, tile.rowClues[r] ?? [0], solveMode);
}

function isColComplete(
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  c: number,
  solveMode: SolveMode,
): boolean {
  const colCells = Array.from({ length: GRID_SIZE }, (_, r) => grid[r]![c]!);
  const colTarget = Array.from({ length: GRID_SIZE }, (_, r) => targetBits[r]?.[c] ?? false);
  return isLineComplete(colCells, colTarget, tile.colClues[c] ?? [0], solveMode);
}

export function evaluateLineStatus(
  grid: Grid10,
  targetBits: TargetBits10,
  tile: TileData,
  solveMode: SolveMode,
): LineStatus {
  const rowsComplete: boolean[] = [];
  const colsComplete: boolean[] = [];
  for (let i = 0; i < GRID_SIZE; i++) {
    rowsComplete.push(isRowComplete(grid, targetBits, tile, i, solveMode));
    colsComplete.push(isColComplete(grid, targetBits, tile, i, solveMode));
  }
  return { rowsComplete, colsComplete };
}

export function isLineOverflow(line: readonly CellState[], clues: readonly number[]): boolean {
  if (isZeroClue(clues)) {
    return line.some((cell) => cell === 1);
  }
  let filled = 0;
  let empty = 0;
  for (const cell of line) {
    if (cell === 1) filled += 1;
    else if (cell === 0) empty += 1;
  }
  if (filled === 0) return false;

  const clueSum = clues.reduce((acc, n) => acc + n, 0);
  if (filled > clueSum) return true;

  const maxClue = Math.max(...clues);
  const runs = computeLineClues(line.map((cell) => cell === 1));
  if (runs.some((run) => run > maxClue)) return true;

  if (empty === 0 && !cluesEqual(runs, clues)) return true;
  return false;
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
  if (clues.length === 1 && clues[0] === 0) {
    return [false];
  }

  const done = clues.map(() => false);
  const len = line.length;

  // Scan left-to-right across leading crosses and bounded filled runs
  let leftClue = 0;
  let i = 0;
  while (i < len && leftClue < clues.length) {
    while (i < len && line[i] === 2) i++;
    if (i >= len || line[i] !== 1) break;
    let run = 0;
    while (i < len && line[i] === 1) {
      run += 1;
      i += 1;
    }
    // Run must be bounded on the right by end-of-line or X (2) to be definitively closed
    if (i < len && line[i] === 0) break;
    if (run === clues[leftClue]) {
      done[leftClue] = true;
      leftClue += 1;
    } else {
      break;
    }
  }

  // Scan right-to-left symmetrically for trailing bounded runs
  let rightClue = clues.length - 1;
  let j = len - 1;
  while (j >= 0 && rightClue >= leftClue) {
    while (j >= 0 && line[j] === 2) j--;
    if (j < 0 || line[j] !== 1) break;
    let run = 0;
    while (j >= 0 && line[j] === 1) {
      run += 1;
      j -= 1;
    }
    if (j >= 0 && line[j] === 0) break;
    if (run === clues[rightClue]) {
      done[rightClue] = true;
      rightClue -= 1;
    } else {
      break;
    }
  }

  return done;
}

export function resolveDragAction(currentCell: CellState, tool: 'fill' | 'cross'): DragAction {
  if (tool === 'fill') {
    return currentCell === 1 ? 'erase_fill' : 'fill';
  }
  return currentCell === 2 ? 'erase_cross' : 'cross';
}

export function isTileSolved(grid: Grid10, targetBits: TargetBits10): boolean {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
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
  settings: Pick<UserSettings, 'solveMode' | 'autoCross'>,
): CellApplyResult {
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

  if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) {
    return noop();
  }

  const current = grid[r]![c]!;
  const target = targetBits[r]?.[c] ?? false;

  // Guard against overwriting opposite states during click or drag
  if (action === 'fill' && current !== 0) return noop();
  if (action === 'cross' && current !== 0) return noop();
  if (action === 'erase_fill' && current !== 1) return noop();
  if (action === 'erase_cross' && current !== 2) return noop();

  const wasRowDone = isRowComplete(grid, targetBits, tile, r, settings.solveMode);
  const wasColDone = isColComplete(grid, targetBits, tile, c, settings.solveMode);
  const next = cloneGrid(grid);

  if (settings.solveMode === 'soft') {
    if (action === 'fill' && !target) {
      // Gentle zero-penalty nudge: leave empty (never hand out a free permanent X) and halt drag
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
      // Gentle zero-penalty nudge: refuse cross on true cell without auto-filling and halt drag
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
  }

  if (action === 'fill') {
    next[r]![c] = 1;
  } else if (action === 'cross') {
    next[r]![c] = 2;
  } else {
    next[r]![c] = 0;
  }

  const isRowDone = isRowComplete(next, targetBits, tile, r, settings.solveMode);
  const isColDone = isColComplete(next, targetBits, tile, c, settings.solveMode);
  const completedRows: number[] = [];
  const completedCols: number[] = [];
  const autoCrossedCells: Array<{ r: number; c: number }> = [];

  if (!wasRowDone && isRowDone) {
    completedRows.push(r);
    if (settings.solveMode === 'soft' && settings.autoCross) {
      for (let cc = 0; cc < GRID_SIZE; cc++) {
        if (next[r]![cc] === 0) {
          next[r]![cc] = 2;
          autoCrossedCells.push({ r, c: cc });
        }
      }
    }
  }

  if (!wasColDone && isColDone) {
    completedCols.push(c);
    if (settings.solveMode === 'soft' && settings.autoCross) {
      for (let rr = 0; rr < GRID_SIZE; rr++) {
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

export function findSoftCheckConflicts(
  grid: Grid10,
  targetBits: TargetBits10,
): Array<{ r: number; c: number }> {
  const conflicts: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r]![c] === 1 && !(targetBits[r]?.[c] ?? false)) {
        conflicts.push({ r, c });
      }
    }
  }
  return conflicts;
}

export function computeGentleHint(grid: Grid10, targetBits: TargetBits10): HintResult | null {
  // First clear any misplaced filled cell (relevant in Pure mode)
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r]![c] === 1 && !(targetBits[r]?.[c] ?? false)) {
        return { r, c, targetState: 0 };
      }
    }
  }

  // Count remaining unfilled target cells per row and column to prioritize lines closest to completion
  const rowRemaining = Array<number>(GRID_SIZE).fill(0);
  const colRemaining = Array<number>(GRID_SIZE).fill(0);
  const candidates: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if ((targetBits[r]?.[c] ?? false) && grid[r]![c] !== 1) {
        rowRemaining[r] = (rowRemaining[r] ?? 0) + 1;
        colRemaining[c] = (colRemaining[c] ?? 0) + 1;
        candidates.push({ r, c });
      }
    }
  }

  if (candidates.length === 0) return null;

  let best = candidates[0]!;
  let bestScore = Math.min(rowRemaining[best.r]!, colRemaining[best.c]!);
  for (const cand of candidates) {
    const score = Math.min(rowRemaining[cand.r]!, colRemaining[cand.c]!);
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
  settings: Pick<UserSettings, 'solveMode' | 'autoCross'>,
): CellApplyResult {
  const base = cloneGrid(grid);
  if (hint.targetState === 0) {
    return applyCellAction(base, targetBits, tile, hint.r, hint.c, 'erase_fill', settings);
  }
  // Clear a misplaced X (2) on a target 1 cell (possible in Pure mode) before filling
  if (base[hint.r]?.[hint.c] === 2) {
    base[hint.r]![hint.c] = 0;
  }
  return applyCellAction(base, targetBits, tile, hint.r, hint.c, 'fill', settings);
}

export function serializeGrid(grid: Grid10): string {
  let out = '';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      out += String(grid[r]?.[c] ?? 0);
    }
  }
  return out;
}

export function deserializeGrid(raw: string): Grid10 | null {
  if (raw.length !== GRID_SIZE * GRID_SIZE) return null;
  const grid = createEmptyGrid();
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '0' && ch !== '1' && ch !== '2') return null;
    const r = Math.floor(i / GRID_SIZE);
    const c = i % GRID_SIZE;
    grid[r]![c] = Number(ch) as CellState;
  }
  return grid;
}
