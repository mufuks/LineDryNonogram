import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildPoleSlots,
  buildRooftopLayout,
  DEFAULT_ROOFTOP_THEME,
  POLE_CATALOG,
  resolvePolePlacement,
} from '../render/rooftopAssets';
import { RooftopCarouselPhysics, SLOT_SPACING } from '../render/rooftopCarouselPhysics';
import { createDefaultSaveState } from '../state/persistence';
import type { ManifestData } from '../types/portfolio';
import {
  resolveAppBackRoute,
  resolvePostRinseBackRoute,
  resolveSolveBackRoute,
} from '../ui/navigation';
import { computeBoardLayout, isMajorSeparatorIndex } from '../ui/solveLayout';

const PORTFOLIO_ROOT = path.resolve(__dirname, '../../../portfolio');

describe('RooftopCarouselPhysics (SC-05)', () => {
  it('snaps smoothly, suppresses ghost-fling after thumb pause, and glides on hold', () => {
    const physics = new RooftopCarouselPhysics(28);
    expect(physics.maxScrollX).toBe(27 * SLOT_SPACING);

    // Fast flick projects forward
    physics.beginDrag();
    physics.applyDragPosition(120, 30);
    const flungIdx = physics.endDragAndSnap(10);
    expect(flungIdx).toBeGreaterThan(1);

    // Paused thumb (>85ms) suppresses ghost-fling and snaps to nearest slot
    physics.scrollToIndex(3, true);
    physics.beginDrag();
    physics.applyDragPosition(3 * SLOT_SPACING + 20, 50);
    const pausedIdx = physics.endDragAndSnap(120);
    expect(pausedIdx).toBe(3);

    // Exponential snap converges cleanly to exact target
    for (let i = 0; i < 60; i++) {
      physics.step(1 / 60, false);
    }
    expect(physics.getScrollX()).toBe(3 * SLOT_SPACING);
    expect(physics.getTargetScrollX()).toBeNull();

    // Hold-glide moves forward smoothly and snaps on release
    physics.setHoldDir(1);
    const stepRes = physics.step(0.5, false);
    expect(stepRes.moved).toBe(true);
    expect(physics.getScrollX()).toBeGreaterThan(3 * SLOT_SPACING);
    const released = physics.setHoldDir(0);
    expect(released.changed).toBe(true);
    expect(released.snappedIndex).not.toBeNull();
  });
});

describe('POLE_CATALOG & RooftopThemeConfig (SC-06)', () => {
  it('produces 8 unique intermediate poles across Season 1 without repetition', () => {
    const slots = buildPoleSlots(28, DEFAULT_ROOFTOP_THEME);
    expect(slots.length).toBe(10); // 2 end antennas + 8 interior poles
    const interiorStyles = new Set<string>();
    for (let i = 1; i < slots.length - 1; i++) {
      const placement = resolvePolePlacement(i, slots.length, DEFAULT_ROOFTOP_THEME);
      expect(POLE_CATALOG[placement.style]).toBeDefined();
      interiorStyles.add(placement.style);
    }
    expect(interiorStyles.size).toBe(8);
    expect(POLE_CATALOG['pole-wood'].mount).toBe('wall-clamp');
    expect(POLE_CATALOG['pole-timber-pouch'].mount).toBe('wall-clamp');
    expect(POLE_CATALOG['pole-iron'].mount).toBe('coping');
  });

  it('gives the panoramic Season 1 finale (#28) its own symmetric bay between two poles', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const ordered = [...manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);
    const layout = buildRooftopLayout(ordered, DEFAULT_ROOFTOP_THEME);

    expect(layout.dedicatedBayIndices.has(27)).toBe(true);
    expect(layout.dedicatedBayIndices.size).toBe(1);
    // First 27 pieces keep exact integer slots (0..26) so parapet secrets stay aligned
    for (let i = 0; i < 27; i++) {
      expect(layout.pieceSlots[i]).toBe(i);
    }
    // Finale sits symmetrically centered between Pole #9 (after #27) and right end antenna pole
    const leftFinalePole = layout.poleSlots[layout.poleSlots.length - 2]!;
    const rightFinalePole = layout.poleSlots[layout.poleSlots.length - 1]!;
    const finaleSlot = layout.pieceSlots[27]!;
    expect(leftFinalePole).toBeGreaterThan(26);
    expect(finaleSlot - leftFinalePole).toBeCloseTo(rightFinalePole - finaleSlot, 5);
    expect(rightFinalePole - leftFinalePole).toBeGreaterThan(2.2);

    // Carousel physics snaps accurately to non-uniform finale coordinate
    const physics = new RooftopCarouselPhysics(layout.pieceSlots);
    physics.scrollToIndex(27, true);
    expect(physics.getCenteredIndex()).toBe(27);
    expect(physics.getScrollX()).toBeCloseTo(finaleSlot * SLOT_SPACING, 4);
    expect(physics.stepIndex(-1)).toBe(26);
  });
});

describe('solveLayout pure geometry (SC-07)', () => {
  it('fits 10x10, 10x15, 15x10, and 15x15 boards inside 393x851 and narrow 360x640 viewports', () => {
    const layout10 = computeBoardLayout(393, 851, 10, 10, 4, 4);
    expect(layout10.rowGutterPx + layout10.cellSizePx * 10).toBeLessThanOrEqual(393);
    expect(layout10.cellSizePx).toBeGreaterThanOrEqual(24);

    // Tall 10x15 memory keeps generous ~31px cells on portrait phones
    const layout10x15 = computeBoardLayout(393, 851, 10, 15, 4, 5);
    expect(layout10x15.rowGutterPx + layout10x15.cellSizePx * 10).toBeLessThanOrEqual(393);
    expect(layout10x15.colHeaderPx + layout10x15.cellSizePx * 15).toBeLessThanOrEqual(851 - 216);
    expect(layout10x15.cellSizePx).toBeGreaterThanOrEqual(28);

    // Wide 15x10 memory fits cleanly across 15 cols
    const layout15x10 = computeBoardLayout(393, 851, 15, 10, 5, 4);
    expect(layout15x10.rowGutterPx + layout15x10.cellSizePx * 15).toBeLessThanOrEqual(393);
    expect(layout15x10.cellSizePx).toBeGreaterThanOrEqual(18);

    const layout15 = computeBoardLayout(393, 851, 15, 15, 5, 5);
    expect(layout15.rowGutterPx + layout15.cellSizePx * 15).toBeLessThanOrEqual(393);
    expect(layout15.cellSizePx).toBeGreaterThanOrEqual(18);

    const narrow10x15 = computeBoardLayout(360, 640, 10, 15, 4, 5);
    expect(narrow10x15.rowGutterPx + narrow10x15.cellSizePx * 10).toBeLessThanOrEqual(360);
    expect(narrow10x15.colHeaderPx + narrow10x15.cellSizePx * 15).toBeLessThanOrEqual(640 - 216);

    const narrow15 = computeBoardLayout(360, 640, 15, 15, 5, 5);
    expect(narrow15.rowGutterPx + narrow15.cellSizePx * 15).toBeLessThanOrEqual(360);

    expect(isMajorSeparatorIndex(4, 10)).toBe(true);
    expect(isMajorSeparatorIndex(9, 10)).toBe(false);
    expect(isMajorSeparatorIndex(4, 15)).toBe(true);
    expect(isMajorSeparatorIndex(9, 15)).toBe(true);
    expect(isMajorSeparatorIndex(14, 15)).toBe(false);
  });
});

describe('navigation back-route resolution (SC-08)', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
  ) as ManifestData;

  it('routes secrets to parapet slotPosition, unsolved memories home, and giants to piece view', () => {
    const save = createDefaultSaveState('tr');

    const secretRoute = resolveSolveBackRoute(manifest, save, 'secret-01', false);
    expect(secretRoute).toEqual({ screen: 'home', focusSlotX: 0.5 });

    const unsolvedMemRoute = resolveSolveBackRoute(manifest, save, 'mem-10', false);
    expect(unsolvedMemRoute).toEqual({ screen: 'home', focusPieceId: 'mem-10' });

    const giantRoute = resolveSolveBackRoute(manifest, save, 'runner-01', false);
    expect(giantRoute).toEqual({ screen: 'piece', pieceId: 'runner-01' });

    // Completed memory replay returns to PieceScreen inspection view
    save.pieces['mem-10'] = {
      checksum: 'sha256:x',
      solvedTiles: [0],
      discoveredStories: [0],
      completed: true,
      drafts: {},
    };
    expect(resolvePostRinseBackRoute(manifest, 'mem-10', true)).toEqual({
      screen: 'piece',
      pieceId: 'mem-10',
    });
    expect(resolveAppBackRoute({ screen: 'home' }, manifest, save)).toBeNull();
  });
});
