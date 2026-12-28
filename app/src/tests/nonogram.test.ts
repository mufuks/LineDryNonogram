import { describe, it, expect } from 'vitest';
import type { PieceData, TileData } from '../types/portfolio';
import {
  applyCellAction,
  applyHint,
  computeGentleHint,
  computeLineClues,
  createEmptyGrid,
  deserializeGrid,
  evaluateClueSegments,
  evaluateLineStatus,
  extractTargetBits,
  findSoftCheckConflicts,
  initializeTileGrid,
  isLineOverflow,
  isTileSolved,
  resolveDragAction,
  serializeGrid,
  type TargetBits10,
} from '../engine/nonogram';

function makeBitsFromRows(rows: string[]): TargetBits10 {
  return rows.map((row) => Array.from(row, (ch) => ch === '1'));
}

function makeTileFromBits(bits: TargetBits10): TileData {
  const rowClues = bits.map((row) => computeLineClues(row));
  const colClues = Array.from({ length: 10 }, (_, c) =>
    computeLineClues(bits.map((row) => row[c] ?? false)),
  );
  const filled = bits.flat().filter(Boolean).length;
  return {
    index: 0,
    tx: 0,
    ty: 0,
    rowClues,
    colClues,
    fillPercent: filled,
    solverTier: 'line_logic',
    isStoryTile: false,
  };
}

// Includes [0] empty row (row 0) and [0] empty column (col 9)
const SAMPLE_MASK_ROWS = [
  '0000000000',
  '1110000000',
  '1010000000',
  '1110000000',
  '0000110000',
  '0000110000',
  '0000001100',
  '0000001100',
  '0000000010',
  '0000000010',
];

describe('10x10 nonogram engine', () => {
  it('computes nonogram clues including [0] for empty lines', () => {
    expect(computeLineClues(Array(10).fill(false))).toEqual([0]);
    expect(computeLineClues(Array(10).fill(true))).toEqual([10]);
    expect(
      computeLineClues([true, true, false, true, true, true, false, false, true, false]),
    ).toEqual([2, 3, 1]);
  });

  it('extracts target 10x10 bits from a multi-tile piece using tile tx/ty', () => {
    const mask = Array.from({ length: 20 }, (_, r) =>
      r === 12 ? '00000000001010101010' : '0'.repeat(20),
    );
    const piece = {
      solveMask: mask,
    } as PieceData;
    const tile = { index: 3, tx: 1, ty: 1 } as TileData;

    const bits = extractTargetBits(piece, tile);
    expect(bits).toHaveLength(10);
    expect(bits[2]).toEqual([true, false, true, false, true, false, true, false, true, false]);
    expect(bits[0]?.every((b) => !b)).toBe(true);
  });

  it('handles [0] empty rows/cols cleanly in Soft-Touch vs Pure mode (Review Focus #1)', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);

    // Soft-Touch + autoCross ON: pre-crosses row 0 and col 9, does not falsely solve
    const softGrid = initializeTileGrid(tile, { solveMode: 'soft', autoCross: true });
    expect(softGrid[0]?.every((v) => v === 2)).toBe(true);
    expect(softGrid.every((row) => row[9] === 2)).toBe(true);
    expect(softGrid[1]?.[0]).toBe(0);
    expect(isTileSolved(softGrid, bits)).toBe(false);

    const softStatus = evaluateLineStatus(softGrid, bits, tile, 'soft');
    expect(softStatus.rowsComplete[0]).toBe(true);
    expect(softStatus.colsComplete[9]).toBe(true);
    expect(softStatus.rowsComplete[1]).toBe(false);

    // Soft-Touch + autoCross OFF: leaves [0] lines empty
    const softNoAuto = initializeTileGrid(tile, { solveMode: 'soft', autoCross: false });
    expect(softNoAuto[0]?.every((v) => v === 0)).toBe(true);

    // Pure mode: leaves [0] lines untouched and does NOT pre-dim [0] clues until all 10 cells are crossed
    const pureGrid = initializeTileGrid(tile, { solveMode: 'pure', autoCross: true });
    expect(pureGrid[0]?.every((v) => v === 0)).toBe(true);
    const pureBlankStatus = evaluateLineStatus(pureGrid, bits, tile, 'pure');
    expect(pureBlankStatus.rowsComplete[0]).toBe(false);
    expect(pureBlankStatus.colsComplete[9]).toBe(false);

    for (let c = 0; c < 10; c++) {
      pureGrid[0]![c] = 2;
    }
    const pureCrossedStatus = evaluateLineStatus(pureGrid, bits, tile, 'pure');
    expect(pureCrossedStatus.rowsComplete[0]).toBe(true);
  });

  it('applies Soft-Touch gentle rejection without auto-marking X and halts drag without overwriting opposite states (Review Focus #2)', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);
    const grid = initializeTileGrid(tile, { solveMode: 'soft', autoCross: true });

    // Wrong fill on target 0 cell -> gentle reject, leaves empty (0) instead of giving a free X, halts drag
    const wrongFill = applyCellAction(grid, bits, tile, 1, 4, 'fill', {
      solveMode: 'soft',
      autoCross: true,
    });
    expect(wrongFill.rejected).toBe(true);
    expect(wrongFill.haltDrag).toBe(true);
    expect(wrongFill.changed).toBe(false);
    expect(wrongFill.grid[1]?.[4]).toBe(0);

    // Explicit cross on empty cell places X (2), then drag protection prevents fill over existing X
    const explicitCross = applyCellAction(wrongFill.grid, bits, tile, 1, 4, 'cross', {
      solveMode: 'soft',
      autoCross: true,
    });
    expect(explicitCross.changed).toBe(true);
    expect(explicitCross.grid[1]?.[4]).toBe(2);

    const fillOverCross = applyCellAction(explicitCross.grid, bits, tile, 1, 4, 'fill', {
      solveMode: 'soft',
      autoCross: true,
    });
    expect(fillOverCross.changed).toBe(false);
    expect(fillOverCross.rejected).toBe(false);
    expect(fillOverCross.haltDrag).toBe(false);
    expect(fillOverCross.grid[1]?.[4]).toBe(2);

    // Wrong cross on target 1 cell -> gentle reject, leaves empty (0), halts drag
    const wrongCross = applyCellAction(wrongFill.grid, bits, tile, 1, 0, 'cross', {
      solveMode: 'soft',
      autoCross: true,
    });
    expect(wrongCross.rejected).toBe(true);
    expect(wrongCross.haltDrag).toBe(true);
    expect(wrongCross.changed).toBe(false);
    expect(wrongCross.grid[1]?.[0]).toBe(0);

    // Valid fill on target 1 cell, then cross over existing filled cell is a silent no-op
    const validFill = applyCellAction(wrongCross.grid, bits, tile, 1, 0, 'fill', {
      solveMode: 'soft',
      autoCross: true,
    });
    expect(validFill.changed).toBe(true);
    expect(validFill.rejected).toBe(false);
    expect(validFill.grid[1]?.[0]).toBe(1);

    const crossOverFilled = applyCellAction(validFill.grid, bits, tile, 1, 0, 'cross', {
      solveMode: 'soft',
      autoCross: true,
    });
    expect(crossOverFilled.changed).toBe(false);
    expect(crossOverFilled.rejected).toBe(false);
    expect(crossOverFilled.grid[1]?.[0]).toBe(1);
  });

  it('auto-crosses remaining empty cells when a line finishes in Soft-Touch mode', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);
    let grid = initializeTileGrid(tile, { solveMode: 'soft', autoCross: true });

    // Row 1 target is 1110000000 (cols 0,1,2)
    grid = applyCellAction(grid, bits, tile, 1, 0, 'fill', { solveMode: 'soft', autoCross: true }).grid;
    grid = applyCellAction(grid, bits, tile, 1, 1, 'fill', { solveMode: 'soft', autoCross: true }).grid;
    const finishRow = applyCellAction(grid, bits, tile, 1, 2, 'fill', {
      solveMode: 'soft',
      autoCross: true,
    });

    expect(finishRow.completedRows).toContain(1);
    // Col 3 and col 9 are [0] columns already pre-crossed on init, so cols 4..8 (5 cells) auto-cross now
    expect(finishRow.autoCrossedCells.map((cell) => cell.c)).toEqual([4, 5, 6, 7, 8]);
    for (let c = 3; c < 10; c++) {
      expect(finishRow.grid[1]?.[c]).toBe(2);
    }

    // With autoCross OFF, finishing a row reports completedRows without auto-crossing empty cells
    let manualGrid = initializeTileGrid(tile, { solveMode: 'soft', autoCross: false });
    manualGrid = applyCellAction(manualGrid, bits, tile, 1, 0, 'fill', { solveMode: 'soft', autoCross: false }).grid;
    manualGrid = applyCellAction(manualGrid, bits, tile, 1, 1, 'fill', { solveMode: 'soft', autoCross: false }).grid;
    const finishManual = applyCellAction(manualGrid, bits, tile, 1, 2, 'fill', {
      solveMode: 'soft',
      autoCross: false,
    });
    expect(finishManual.completedRows).toContain(1);
    expect(finishManual.autoCrossedCells).toEqual([]);
    expect(finishManual.grid[1]?.[4]).toBe(0);
  });

  it('supports Pure Paper-and-Pencil free drawing, Soft Check conflicts, and win without requiring crosses', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);
    let grid = createEmptyGrid();

    // Place a wrong fill in Pure mode -> allowed without rejection
    const wrongPure = applyCellAction(grid, bits, tile, 0, 0, 'fill', {
      solveMode: 'pure',
      autoCross: false,
    });
    expect(wrongPure.rejected).toBe(false);
    expect(wrongPure.grid[0]?.[0]).toBe(1);
    expect(findSoftCheckConflicts(wrongPure.grid, bits)).toEqual([{ r: 0, c: 0 }]);

    // Fill all target 1 cells while wrong cell remains -> still not solved
    grid = wrongPure.grid;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (bits[r]?.[c]) {
          grid = applyCellAction(grid, bits, tile, r, c, 'fill', {
            solveMode: 'pure',
            autoCross: false,
          }).grid;
        }
      }
    }
    expect(isTileSolved(grid, bits)).toBe(false);

    // Erase the one wrong cell -> solved immediately even with uncrossed 0 cells
    const eraseAction = resolveDragAction(grid[0]![0]!, 'fill');
    expect(eraseAction).toBe('erase_fill');
    const solvedRes = applyCellAction(grid, bits, tile, 0, 0, eraseAction, {
      solveMode: 'pure',
      autoCross: false,
    });
    expect(solvedRes.solved).toBe(true);
    expect(findSoftCheckConflicts(solvedRes.grid, bits)).toEqual([]);
  });

  it('computes calm hints clearing wrong fills first, then prioritizing nearly finished lines', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const grid = createEmptyGrid();

    // Erroneous fill gets cleared first
    grid[0]![5] = 1;
    expect(computeGentleHint(grid, bits)).toEqual({ r: 0, c: 5, targetState: 0 });

    // Remove error; row 8 has only 1 target cell (8,8) so it should be picked before 3-cell rows
    grid[0]![5] = 0;
    const hint = computeGentleHint(grid, bits);
    expect(hint).not.toBeNull();
    expect(hint?.targetState).toBe(1);
    expect(bits[hint!.r]?.[hint!.c]).toBe(true);
    // Row 8 or row 9 has 1 remaining target cell in row (col 8 has 2 total)
    expect([8, 9]).toContain(hint!.r);
    expect(hint!.c).toBe(8);

    // Pure-mode Hint footgun (Milestone 1 Review #5): target 1 cell mistakenly marked X (2)
    const tile = makeTileFromBits(bits);
    const pureGrid = createEmptyGrid();
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (bits[r]?.[c]) pureGrid[r]![c] = 1;
      }
    }
    pureGrid[8]![8] = 2; // Misplaced cross on the sole remaining target 1 cell
    const crossedHint = computeGentleHint(pureGrid, bits);
    expect(crossedHint).toEqual({ r: 8, c: 8, targetState: 1 });
    const applied = applyHint(pureGrid, bits, tile, crossedHint!, {
      solveMode: 'pure',
      autoCross: false,
    });
    expect(applied.changed).toBe(true);
    expect(applied.grid[8]?.[8]).toBe(1);
    expect(applied.solved).toBe(true);
  });

  it('serializes and deserializes 100-char drafts safely', () => {
    const grid = createEmptyGrid();
    grid[0]![0] = 1;
    grid[4]![7] = 2;
    grid[9]![9] = 1;

    const raw = serializeGrid(grid);
    expect(raw).toHaveLength(100);
    const restored = deserializeGrid(raw);
    expect(restored).toEqual(grid);

    expect(deserializeGrid('012')).toBeNull();
    expect(deserializeGrid('3'.repeat(100))).toBeNull();
  });

  it('dims individual edge-anchored clue segments as blocks are bounded without spoilers', () => {
    // Target clues: [2, 3, 1]
    // Left run [1, 1, 2, ...] matches clue 0 (2); empty cells stop further left scan
    expect(evaluateClueSegments([1, 1, 2, 0, 0, 0, 0, 0, 0, 0], [2, 3, 1], false)).toEqual([
      true,
      false,
      false,
    ]);

    // Right edge bounded [..., 2, 1] matches clue 2 (1), while middle remains open
    expect(evaluateClueSegments([1, 1, 2, 0, 0, 0, 0, 0, 2, 1], [2, 3, 1], false)).toEqual([
      true,
      false,
      true,
    ]);

    // Unbounded run on left [1, 1, 0, ...] (not followed by X) does NOT dim yet because user might still extend it
    expect(evaluateClueSegments([1, 1, 0, 0, 0, 0, 0, 0, 0, 0], [2, 3, 1], false)).toEqual([
      false,
      false,
      false,
    ]);

    // Full line complete dims every segment regardless of crosses
    expect(evaluateClueSegments([1, 1, 0, 1, 1, 1, 0, 0, 0, 1], [2, 3, 1], true)).toEqual([
      true,
      true,
      true,
    ]);

    // [0] clue line follows lineComplete flag cleanly
    expect(evaluateClueSegments([0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0], false)).toEqual([false]);
    expect(evaluateClueSegments([2, 2, 2, 2, 2, 2, 2, 2, 2, 2], [0], true)).toEqual([true]);
  });

  it('detects mathematical clue overflow in Pure mode without peeking at target solution', () => {
    // Valid partial fills do not overflow
    expect(isLineOverflow([1, 1, 0, 0, 0, 0, 0, 0, 0, 0], [2, 3])).toBe(false);
    // Single contiguous run exceeding max clue (4 > 3) overflows
    expect(isLineOverflow([1, 1, 1, 1, 0, 0, 0, 0, 0, 0], [2, 3])).toBe(true);
    // Total filled exceeding sum of clues (6 > 5) overflows
    expect(isLineOverflow([1, 1, 0, 1, 1, 1, 0, 1, 0, 0], [2, 3])).toBe(true);
    // Any filled cell on a [0] line overflows
    expect(isLineOverflow([0, 0, 1, 0, 0, 0, 0, 0, 0, 0], [0])).toBe(true);
    expect(isLineOverflow([0, 0, 2, 0, 0, 0, 0, 0, 0, 0], [0])).toBe(false);
    // Fully resolved (no 0 cells left) yet wrong clue pattern overflows
    expect(isLineOverflow([1, 1, 1, 2, 1, 1, 2, 2, 2, 2], [2, 3])).toBe(true);
    expect(isLineOverflow([1, 1, 2, 1, 1, 1, 2, 2, 2, 2], [2, 3])).toBe(false);
  });
});
