import { describe, it, expect } from 'vitest';
import type { PieceData, TileData } from '../types/portfolio';
import {
  applyAutoCrossToCompletedLines,
  applyCellAction,
  applyHint,
  computeGentleHint,
  computeLineClues,
  createEmptyGrid,
  deserializeGrid,
  evaluateClueSegments,
  evaluateLineStatus,
  extractTargetBits,
  getMaxTileMistakes,
  getPieceMaxTileMistakes,
  initializeTileGrid,
  isTileSolved,
  MAX_ALLOWED_TILE_MISTAKES,
  MAX_TILE_MISTAKES,
  resolveDragAction,
  serializeGrid,
  type TargetBits,
} from '../engine/nonogram';

function makeBitsFromRows(rows: string[]): TargetBits {
  return rows.map((row) => Array.from(row, (ch) => ch === '1'));
}

function makeTileFromBits(bits: TargetBits): TileData {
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

  it('handles [0] empty rows/cols cleanly with autoCross ON and OFF', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);

    // autoCross ON: pre-crosses row 0 and col 9, does not falsely solve
    const autoGrid = initializeTileGrid(tile, { autoCross: true });
    expect(autoGrid[0]?.every((v) => v === 2)).toBe(true);
    expect(autoGrid.every((row) => row[9] === 2)).toBe(true);
    expect(autoGrid[1]?.[0]).toBe(0);
    expect(isTileSolved(autoGrid, bits)).toBe(false);

    const autoStatus = evaluateLineStatus(autoGrid, bits, tile);
    expect(autoStatus.rowsComplete[0]).toBe(true);
    expect(autoStatus.colsComplete[9]).toBe(true);
    expect(autoStatus.rowsComplete[1]).toBe(false);

    // autoCross OFF: leaves [0] lines empty until crossed manually
    const manualGrid = initializeTileGrid(tile, { autoCross: false });
    expect(manualGrid[0]?.every((v) => v === 0)).toBe(true);
    const blankStatus = evaluateLineStatus(manualGrid, bits, tile);
    expect(blankStatus.rowsComplete[0]).toBe(false);
    expect(blankStatus.colsComplete[9]).toBe(false);

    for (let c = 0; c < 10; c++) {
      manualGrid[0]![c] = 2;
    }
    const crossedStatus = evaluateLineStatus(manualGrid, bits, tile);
    expect(crossedStatus.rowsComplete[0]).toBe(true);
  });

  it('rejects wrong fill/cross without mutating cells, halts drag, and enforces 3-life constant', () => {
    expect(MAX_TILE_MISTAKES).toBe(3);
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);
    const grid = initializeTileGrid(tile, { autoCross: true });

    // Wrong fill on target 0 cell -> rejected, leaves empty (0) instead of giving a free X, halts drag
    const wrongFill = applyCellAction(grid, bits, tile, 1, 4, 'fill', {
      autoCross: true,
    });
    expect(wrongFill.rejected).toBe(true);
    expect(wrongFill.haltDrag).toBe(true);
    expect(wrongFill.changed).toBe(false);
    expect(wrongFill.grid[1]?.[4]).toBe(0);

    // Explicit cross on empty cell places X (2), then drag protection prevents fill over existing X
    const explicitCross = applyCellAction(wrongFill.grid, bits, tile, 1, 4, 'cross', {
      autoCross: true,
    });
    expect(explicitCross.changed).toBe(true);
    expect(explicitCross.grid[1]?.[4]).toBe(2);

    const fillOverCross = applyCellAction(explicitCross.grid, bits, tile, 1, 4, 'fill', {
      autoCross: true,
    });
    expect(fillOverCross.changed).toBe(false);
    expect(fillOverCross.rejected).toBe(false);
    expect(fillOverCross.haltDrag).toBe(false);
    expect(fillOverCross.grid[1]?.[4]).toBe(2);

    // Wrong cross on target 1 cell -> rejected, leaves empty (0), halts drag
    const wrongCross = applyCellAction(wrongFill.grid, bits, tile, 1, 0, 'cross', {
      autoCross: true,
    });
    expect(wrongCross.rejected).toBe(true);
    expect(wrongCross.haltDrag).toBe(true);
    expect(wrongCross.changed).toBe(false);
    expect(wrongCross.grid[1]?.[0]).toBe(0);

    // Valid fill on target 1 cell, then cross over existing filled cell is a silent no-op
    const validFill = applyCellAction(wrongCross.grid, bits, tile, 1, 0, 'fill', {
      autoCross: true,
    });
    expect(validFill.changed).toBe(true);
    expect(validFill.rejected).toBe(false);
    expect(validFill.grid[1]?.[0]).toBe(1);

    const crossOverFilled = applyCellAction(validFill.grid, bits, tile, 1, 0, 'cross', {
      autoCross: true,
    });
    expect(crossOverFilled.changed).toBe(false);
    expect(crossOverFilled.rejected).toBe(false);
    expect(crossOverFilled.grid[1]?.[0]).toBe(1);
  });

  it('auto-crosses remaining empty cells when a line finishes and solves without requiring crosses', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);
    let grid = initializeTileGrid(tile, { autoCross: true });

    // Row 1 target is 1110000000 (cols 0,1,2)
    grid = applyCellAction(grid, bits, tile, 1, 0, 'fill', { autoCross: true }).grid;
    grid = applyCellAction(grid, bits, tile, 1, 1, 'fill', { autoCross: true }).grid;
    const finishRow = applyCellAction(grid, bits, tile, 1, 2, 'fill', {
      autoCross: true,
    });

    expect(finishRow.completedRows).toContain(1);
    // Col 3 and col 9 are [0] columns already pre-crossed on init, so cols 4..8 (5 cells) auto-cross now
    expect(finishRow.autoCrossedCells.map((cell) => cell.c)).toEqual([4, 5, 6, 7, 8]);
    for (let c = 3; c < 10; c++) {
      expect(finishRow.grid[1]?.[c]).toBe(2);
    }

    // With autoCross OFF, finishing a row reports completedRows without auto-crossing empty cells
    let manualGrid = initializeTileGrid(tile, { autoCross: false });
    manualGrid = applyCellAction(manualGrid, bits, tile, 1, 0, 'fill', { autoCross: false }).grid;
    manualGrid = applyCellAction(manualGrid, bits, tile, 1, 1, 'fill', { autoCross: false }).grid;
    const finishManual = applyCellAction(manualGrid, bits, tile, 1, 2, 'fill', {
      autoCross: false,
    });
    expect(finishManual.completedRows).toContain(1);
    expect(finishManual.autoCrossedCells).toEqual([]);
    expect(finishManual.grid[1]?.[4]).toBe(0);

    // Fill every remaining target cell with autoCross OFF -> solves immediately without needing X marks
    let g2 = createEmptyGrid();
    let lastSolved = false;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (bits[r]?.[c]) {
          const res = applyCellAction(g2, bits, tile, r, c, 'fill', { autoCross: false });
          g2 = res.grid;
          lastSolved = res.solved;
        }
      }
    }
    expect(lastSolved).toBe(true);
    // Confirmed filled cells are never drag-erased in Fill mode (protects progress without Undo)
    expect(resolveDragAction(g2[1]![0]!, 'fill')).toBe('fill');
    expect(resolveDragAction(2, 'cross')).toBe('erase_cross');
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
    expect([8, 9]).toContain(hint!.r);
    expect(hint!.c).toBe(8);

    // Target 1 cell mistakenly marked X (2) still gets resolved cleanly by applyHint
    const tile = makeTileFromBits(bits);
    const fullGrid = createEmptyGrid();
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (bits[r]?.[c]) fullGrid[r]![c] = 1;
      }
    }
    fullGrid[8]![8] = 2;
    const crossedHint = computeGentleHint(fullGrid, bits);
    expect(crossedHint).toEqual({ r: 8, c: 8, targetState: 1 });
    const applied = applyHint(fullGrid, bits, tile, crossedHint!, { autoCross: false });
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

  it('marks each correctly filled target clue segment done immediately without waiting for X marks', () => {
    // Ground truth target: 1101110010 -> clues [2, 3, 1]
    // Middle run [3,4,5] filled with ZERO crosses anywhere -> middle clue (3) completes immediately!
    expect(
      evaluateClueSegments([0, 0, 0, 1, 1, 1, 0, 0, 0, 0], [2, 3, 1], false),
    ).toEqual([false, true, false]);

    // Partial left run (only 1 of 2 cells) stays active; single right dot (col 8) completes immediately
    expect(
      evaluateClueSegments([1, 0, 0, 1, 1, 1, 0, 0, 1, 0], [2, 3, 1], false),
    ).toEqual([false, true, true]);

    // Completing left run marks every segment done even with zero crosses
    expect(
      evaluateClueSegments([1, 1, 0, 1, 1, 1, 0, 0, 1, 0], [2, 3, 1], true),
    ).toEqual([true, true, true]);

    // [0] clue line follows lineComplete flag cleanly
    expect(evaluateClueSegments([0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0], false)).toEqual([
      false,
    ]);
    expect(evaluateClueSegments([2, 2, 2, 2, 2, 2, 2, 2, 2, 2], [0], true)).toEqual([
      true,
    ]);

    // Anti-spoiler (QA-09): ambiguous single cell in [1,1,1,1] or [1,2,1] does NOT leak hidden segment index
    expect(
      evaluateClueSegments([0, 0, 1, 0, 0, 0, 0, 0, 0, 0], [1, 1, 1, 1], false),
    ).toEqual([false, false, false, false]);

    expect(
      evaluateClueSegments([0, 0, 1, 0, 0, 0, 0, 0, 0, 0], [1, 2, 1], false),
    ).toEqual([false, false, false]);

    // Edge-anchored run [2, 2] dims left 2 immediately without waiting for X
    expect(
      evaluateClueSegments([1, 1, 0, 0, 0, 0, 0, 0, 0, 0], [2, 2], false),
    ).toEqual([true, false]);

    // deserializeGrid accepts Season 2 square sizes within 5..20 bounds (SC-13)
    expect(deserializeGrid('0'.repeat(25))).toHaveLength(5);
    expect(deserializeGrid('1'.repeat(400))).toHaveLength(20);
    expect(deserializeGrid('0'.repeat(16))).toBeNull();
    expect(deserializeGrid('0'.repeat(441))).toBeNull();
  });

  it('supports rectangular 10x15 and 15x10 grids across init, auto-cross, hints, and draft serialization', () => {
    const rectRows = [
      '0000000000',
      '1111111111',
      '1100000000',
      '1110000000',
      '1111000000',
      '1111100000',
      '1111110000',
      '1111111000',
      '1111111100',
      '1111111110',
      '0111111111',
      '0011111111',
      '0001111111',
      '0000111111',
      '0000000000',
    ];
    const bits: boolean[][] = rectRows.map((r) => [...r].map((ch) => ch === '1'));
    const tile = {
      index: 0,
      tx: 0,
      ty: 0,
      rowClues: bits.map((r) => computeLineClues(r)),
      colClues: Array.from({ length: 10 }, (_, c) =>
        computeLineClues(bits.map((r) => r[c] ?? false)),
      ),
      fillPercent: 54,
      solverTier: 'line_logic' as const,
      isStoryTile: true,
    };

    const grid = initializeTileGrid(tile, { autoCross: true });
    expect(grid).toHaveLength(15);
    expect(grid[0]).toHaveLength(10);
    // Top & bottom [0] rows auto-crossed across all 10 cols
    expect(grid[0]!.every((v) => v === 2)).toBe(true);
    expect(grid[14]!.every((v) => v === 2)).toBe(true);

    // Complete row 2 (only cols 0,1 are filled) -> remaining 8 cols auto-cross cleanly
    let cur = grid;
    cur = applyCellAction(cur, bits, tile, 2, 0, 'fill', { autoCross: true }).grid;
    const doneRow = applyCellAction(cur, bits, tile, 2, 1, 'fill', { autoCross: true });
    expect(doneRow.completedRows).toEqual([2]);
    expect(doneRow.autoCrossedCells).toHaveLength(8);
    expect(doneRow.grid[2]!.slice(2).every((v) => v === 2)).toBe(true);

    // Hint skips trivial full [10] row 1 and picks a valid cell inside 15x10 bounds
    const hint = computeGentleHint(doneRow.grid, bits);
    expect(hint).not.toBeNull();
    expect(hint!.r).not.toBe(1);
    expect(hint!.r).toBeGreaterThanOrEqual(0);
    expect(hint!.r).toBeLessThan(15);
    expect(hint!.c).toBeGreaterThanOrEqual(0);
    expect(hint!.c).toBeLessThan(10);

    // Serialize & deserialize 150-char rectangular draft with explicit (rows, cols)
    const raw = serializeGrid(doneRow.grid);
    expect(raw).toHaveLength(150);
    expect(deserializeGrid(raw, 15, 10)).toEqual(doneRow.grid);
    expect(deserializeGrid(raw, 10, 10)).toBeNull();
  });

  it('deprioritizes untouched full [10] lines in computeGentleHint so free hint is not wasted (QA-14)', () => {
    const bits = makeBitsFromRows([
      '0000000000',
      '0011000000',
      '0011000000',
      '0000000000',
      '0000000000',
      '0000000000',
      '0000000000',
      '1111111111', // trivial untouched [10] row; col 0 has colRemaining === 1!
      '0000000000',
      '0000000000',
    ]);
    const hint = computeGentleHint(createEmptyGrid(), bits);
    expect(hint).not.toBeNull();
    // Must skip row 7 ([10]) and help on rows 1..2 instead
    expect(hint!.r).not.toBe(7);
    expect([1, 2]).toContain(hint!.r);

    // Even when a column already touches row 7 (1 cell filled), the trivial [10] row stays deprioritized
    const partialGrid = createEmptyGrid();
    partialGrid[7]![5] = 1;
    const partialHint = computeGentleHint(partialGrid, bits);
    expect(partialHint).not.toBeNull();
    expect(partialHint!.r).not.toBe(7);
    expect([1, 2]).toContain(partialHint!.r);
  });

  it('retroactively crosses [0] and completed lines when autoCross turns ON and protects [0] lines from erase_cross', () => {
    const bits = makeBitsFromRows(SAMPLE_MASK_ROWS);
    const tile = makeTileFromBits(bits);
    let grid = initializeTileGrid(tile, { autoCross: false });

    // Complete row 1 (cols 0..2) with autoCross OFF -> empties stay 0
    grid = applyCellAction(grid, bits, tile, 1, 0, 'fill', { autoCross: false }).grid;
    grid = applyCellAction(grid, bits, tile, 1, 1, 'fill', { autoCross: false }).grid;
    grid = applyCellAction(grid, bits, tile, 1, 2, 'fill', { autoCross: false }).grid;
    expect(grid[0]![0]).toBe(0);
    expect(grid[1]![5]).toBe(0);

    // Turning autoCross ON mid-puzzle crosses [0] lines (row 0, col 3, col 9) and completed row 1
    const retro = applyAutoCrossToCompletedLines(grid, bits, tile);
    expect(retro.autoCrossedCells.length).toBeGreaterThan(0);
    expect(retro.grid[0]?.every((v) => v === 2)).toBe(true);
    expect(retro.grid[1]?.[5]).toBe(2);
    expect(retro.grid.every((row) => row[9] === 2)).toBe(true);

    // Trying to erase_cross a cell on [0] row 0 while autoCross is ON is safely blocked
    const protectedErase = applyCellAction(retro.grid, bits, tile, 0, 2, 'erase_cross', {
      autoCross: true,
    });
    expect(protectedErase.changed).toBe(false);
    expect(protectedErase.grid[0]?.[2]).toBe(2);
  });

  it('supports 15x15 Balcony Secret grids cleanly across serialize, fill, clue dimming, and solve', () => {
    const rows15 = [
      '000000111000000',
      '000001101100000',
      '000001101100000',
      '000000111000000',
      '000011111110000',
      '001111111111100',
      '011100000001110',
      '111001111100111',
      '111011111110111',
      '111011111110111',
      '111011111110111',
      '111001111100111',
      '011100000001110',
      '001111111111100',
      '000011111110000',
    ];
    const bits15 = makeBitsFromRows(rows15);
    const tile15: TileData = {
      index: 0,
      tx: 0,
      ty: 0,
      rowClues: bits15.map((r) => computeLineClues(r)),
      colClues: Array.from({ length: 15 }, (_, c) =>
        computeLineClues(bits15.map((r) => r[c] ?? false)),
      ),
      fillPercent: 55,
      solverTier: 'line_logic',
      isStoryTile: true,
    };

    let grid = initializeTileGrid(tile15, { autoCross: true });
    expect(grid).toHaveLength(15);
    expect(grid[0]).toHaveLength(15);

    // Fill top [3] row (cols 6..8) -> row 0 completes and auto-crosses empties
    for (let c = 6; c <= 8; c++) {
      const res = applyCellAction(grid, bits15, tile15, 0, c, 'fill', { autoCross: true });
      grid = res.grid;
    }
    expect(grid[0]?.[0]).toBe(2);
    expect(grid[0]?.[14]).toBe(2);

    // 225-char draft round-trips cleanly while rejecting mismatched expectedSize
    const raw225 = serializeGrid(grid);
    expect(raw225).toHaveLength(225);
    expect(deserializeGrid(raw225)).toEqual(grid);
    expect(deserializeGrid(raw225, 15)).toEqual(grid);
    expect(deserializeGrid(raw225, 10)).toBeNull();

    // Fill remaining target cells -> solves cleanly
    let solved = false;
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        if (bits15[r]?.[c] && grid[r]![c] !== 1) {
          const res = applyCellAction(grid, bits15, tile15, r, c, 'fill', { autoCross: false });
          grid = res.grid;
          solved = res.solved;
        }
      }
    }
    expect(solved).toBe(true);
    expect(isTileSolved(grid, bits15)).toBe(true);
  });

  it('scales max mistake hearts by tile area (10x10 -> 3, 10x15/15x10 -> 4, 15x15 -> 5)', () => {
    expect(MAX_TILE_MISTAKES).toBe(3);
    expect(MAX_ALLOWED_TILE_MISTAKES).toBe(5);

    expect(getMaxTileMistakes(10, 10)).toBe(3);
    expect(getMaxTileMistakes(5, 5)).toBe(3);
    expect(getMaxTileMistakes(15, 10)).toBe(4);
    expect(getMaxTileMistakes(10, 15)).toBe(4);
    expect(getMaxTileMistakes(15, 15)).toBe(5);
    expect(getMaxTileMistakes(20, 20)).toBe(MAX_ALLOWED_TILE_MISTAKES);

    expect(
      getPieceMaxTileMistakes({
        dimensions: { width: 40, height: 60, tileSize: 10, tileCols: 4, tileRows: 6 },
      }),
    ).toBe(3);
    expect(
      getPieceMaxTileMistakes({
        dimensions: {
          width: 10,
          height: 15,
          tileSize: 10,
          tileWidth: 10,
          tileHeight: 15,
          tileCols: 1,
          tileRows: 1,
        },
      }),
    ).toBe(4);
    expect(
      getPieceMaxTileMistakes({
        dimensions: { width: 90, height: 60, tileSize: 15, tileCols: 6, tileRows: 4 },
      }),
    ).toBe(5);
  });
});
