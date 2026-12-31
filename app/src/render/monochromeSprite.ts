export interface TileQuadrantRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * In-place BT.601 warm vintage monochrome conversion on RGBA pixel buffers.
 * Preserves alpha verbatim and avoids CanvasRenderingContext2D.filter WebView inconsistencies.
 */
export function toWarmMonochromeRgba(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    if (a === 0) continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    data[i] = lum;
    data[i + 1] = lum;
    data[i + 2] = Math.round(lum * 0.96);
  }
}

/**
 * Produces an offscreen warm black-and-white canvas copy of an RGBA sprite.
 */
export function createMonochromeSpriteCanvas(
  sprite: HTMLImageElement,
  targetW: number,
  targetH: number = targetW,
): HTMLCanvasElement {
  const cw = Math.max(1, Math.round(targetW));
  const ch = Math.max(1, Math.round(targetH));
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const g = off.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(sprite, 0, 0, cw, ch);
    try {
      const imgData = g.getImageData(0, 0, cw, ch);
      toWarmMonochromeRgba(imgData.data);
      g.putImageData(imgData, 0, 0);
    } catch {
      // Fallback safely if canvas is somehow tainted in an exotic environment
    }
  }
  return off;
}

/**
 * Computes the screen/canvas sub-rectangle corresponding to a tile index on a tileCols × tileRows grid.
 */
export function computeTileQuadrantRect(
  tileIndex: number,
  tileCols: number,
  tileRows: number,
  x: number,
  y: number,
  w: number,
  h: number,
): TileQuadrantRect | null {
  if (tileCols <= 0 || tileRows <= 0) return null;
  const total = tileCols * tileRows;
  if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= total) return null;
  const tx = tileIndex % tileCols;
  const ty = Math.floor(tileIndex / tileCols);
  const x0 = Math.round(x + (tx * w) / tileCols);
  const x1 = Math.round(x + ((tx + 1) * w) / tileCols);
  const y0 = Math.round(y + (ty * h) / tileRows);
  const y1 = Math.round(y + ((ty + 1) * h) / tileRows);
  return {
    x: x0,
    y: y0,
    w: x1 - x0,
    h: y1 - y0,
  };
}
