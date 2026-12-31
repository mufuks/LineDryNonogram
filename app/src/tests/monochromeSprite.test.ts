import { describe, expect, it } from 'vitest';
import {
  computeTileQuadrantRect,
  toWarmMonochromeRgba,
} from '../render/monochromeSprite';

describe('monochromeSprite pure helpers', () => {
  it('converts RGBA pixels to warm BT.601 vintage CRT monochrome while preserving alpha', () => {
    // Pixel 0: bright madder red (168, 60, 44, 255) -> l = round(0.299*168 + 0.587*60 + 0.114*44) = 90
    // Pixel 1: fully transparent color (255, 0, 128, 0) -> untouched
    // Pixel 2: semi-transparent warm gold (212, 158, 70, 128) -> l = 164, b = round(164*0.96) = 157, alpha stays 128
    const data = new Uint8ClampedArray([
      168, 60, 44, 255,
      255, 0, 128, 0,
      212, 158, 70, 128,
    ]);

    toWarmMonochromeRgba(data);

    expect(Array.from(data.slice(0, 4))).toEqual([90, 90, 86, 255]);
    expect(Array.from(data.slice(4, 8))).toEqual([255, 0, 128, 0]);
    expect(Array.from(data.slice(8, 12))).toEqual([164, 164, 157, 128]);
  });

  it('computes exact tile quadrant rects for a 2x2 multi-tile secret', () => {
    expect(computeTileQuadrantRect(0, 2, 2, 10, 20, 100, 100)).toEqual({
      x: 10,
      y: 20,
      w: 50,
      h: 50,
    });
    expect(computeTileQuadrantRect(1, 2, 2, 10, 20, 100, 100)).toEqual({
      x: 60,
      y: 20,
      w: 50,
      h: 50,
    });
    expect(computeTileQuadrantRect(2, 2, 2, 10, 20, 100, 100)).toEqual({
      x: 10,
      y: 70,
      w: 50,
      h: 50,
    });
    expect(computeTileQuadrantRect(3, 2, 2, 10, 20, 100, 100)).toEqual({
      x: 60,
      y: 70,
      w: 50,
      h: 50,
    });
    // Out-of-range index returns null safely
    expect(computeTileQuadrantRect(4, 2, 2, 10, 20, 100, 100)).toBeNull();
    expect(computeTileQuadrantRect(-1, 2, 2, 10, 20, 100, 100)).toBeNull();
  });

  it('snaps odd-dimension quadrant boundaries to exact integers with zero fractional hairline gaps', () => {
    const q0 = computeTileQuadrantRect(0, 2, 2, 10, 20, 93, 93)!;
    const q1 = computeTileQuadrantRect(1, 2, 2, 10, 20, 93, 93)!;
    const q2 = computeTileQuadrantRect(2, 2, 2, 10, 20, 93, 93)!;
    const q3 = computeTileQuadrantRect(3, 2, 2, 10, 20, 93, 93)!;

    for (const q of [q0, q1, q2, q3]) {
      expect(Number.isInteger(q.x)).toBe(true);
      expect(Number.isInteger(q.y)).toBe(true);
      expect(Number.isInteger(q.w)).toBe(true);
      expect(Number.isInteger(q.h)).toBe(true);
    }
    expect(q0.x + q0.w).toBe(q1.x);
    expect(q0.w + q1.w).toBe(93);
    expect(q0.y + q0.h).toBe(q2.y);
    expect(q0.h + q2.h).toBe(93);
    expect(q3.x + q3.w).toBe(10 + 93);
    expect(q3.y + q3.h).toBe(20 + 93);
  });
});
