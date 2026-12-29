import { getTileDimensions } from '../engine/nonogram';
import type { PaletteData, PieceData, TileData } from '../types/portfolio';

export interface TextileRenderOptions {
  scale: number;
  solvedTiles: ReadonlySet<number>;
  draftTiles?: ReadonlySet<number>;
  highlightedTiles?: ReadonlySet<number>;
  recommendedTile?: number | null;
  forceFullColor?: boolean;
  seamlessIfComplete?: boolean;
  transparentCutout?: boolean;
}

const RAW_CLOTH_BG = '#efe5d2';
const RAW_CLOTH_GRAIN = '#e4d6bd';
const RAW_CLOTH_SEAM = 'rgba(116, 92, 68, 0.28)';
const DRAFT_MARKER = '#283d4f';
const STORY_OUTLINE = '#d49e46';
const STORY_INNER = '#f4ede0';

function getColorHex(palette: PaletteData, code: string, transparentCutout: boolean): string | null {
  if (code === 'X') {
    return transparentCutout ? null : palette.monochromeSurface.cutout;
  }
  return palette.colors[code]?.hex ?? palette.monochromeSurface.filled;
}

function drawColorTilePixels(
  ctx: CanvasRenderingContext2D,
  colorGrid: readonly string[],
  palette: PaletteData,
  srcX0: number,
  srcY0: number,
  dstPxX: number,
  dstPxY: number,
  tileCols: number,
  tileRows: number,
  scale: number,
  opts: { transparentCutout: boolean; woolGrain?: boolean },
): void {
  const grainBand = opts.woolGrain && scale >= 6 ? Math.max(1, Math.floor(scale * 0.2)) : 0;
  for (let r = 0; r < tileRows; r++) {
    const rowStr = colorGrid[srcY0 + r] ?? '';
    for (let c = 0; c < tileCols; c++) {
      const ch = rowStr[srcX0 + c] ?? 'X';
      const hex = getColorHex(palette, ch, opts.transparentCutout);
      if (hex === null) continue;
      const cellX = dstPxX + c * scale;
      const cellY = dstPxY + r * scale;
      ctx.fillStyle = hex;
      ctx.fillRect(cellX, cellY, scale, scale);

      if (grainBand > 0) {
        const warp = (r + c) % 2 === 0;
        ctx.fillStyle = warp ? 'rgba(255, 250, 240, 0.13)' : 'rgba(255, 250, 240, 0.06)';
        ctx.fillRect(cellX, cellY, scale, grainBand);
        ctx.fillStyle = warp ? 'rgba(36, 26, 20, 0.09)' : 'rgba(36, 26, 20, 0.15)';
        ctx.fillRect(cellX, cellY + scale - grainBand, scale, grainBand);
        ctx.fillStyle = 'rgba(36, 26, 20, 0.08)';
        ctx.fillRect(cellX + scale - 1, cellY, 1, scale);
      }
    }
  }
}

function drawRawClothTile(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tilePxW: number,
  tilePxH: number,
  scale: number,
): void {
  ctx.fillStyle = RAW_CLOTH_BG;
  ctx.fillRect(px, py, tilePxW, tilePxH);

  ctx.fillStyle = RAW_CLOTH_GRAIN;
  const step = Math.max(2, scale * 2);
  const grainW = Math.max(1, scale);
  const grainH = Math.max(1, Math.floor(scale * 0.6));
  for (let gy = 0; gy < tilePxH; gy += step) {
    for (let gx = gy % (step * 2) === 0 ? 0 : scale; gx < tilePxW; gx += step * 2) {
      ctx.fillRect(px + gx, py + gy, grainW, grainH);
    }
  }
}

export function renderTextileCanvas(
  canvas: HTMLCanvasElement,
  piece: PieceData,
  palette: PaletteData,
  options: TextileRenderOptions,
): void {
  const { width, height, tileCols, tileRows } = piece.dimensions;
  const { rows: tileH, cols: tileW } = getTileDimensions(piece);
  const scale = Math.max(1, Math.round(options.scale));
  const pixelW = width * scale;
  const pixelH = height * scale;

  if (canvas.width !== pixelW || canvas.height !== pixelH) {
    canvas.width = pixelW;
    canvas.height = pixelH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, pixelW, pixelH);

  const solvedLookup = (tx: number, ty: number): boolean => {
    if (options.forceFullColor) return true;
    const idx = ty * tileCols + tx;
    return options.solvedTiles.has(idx);
  };

  const tilePxW = tileW * scale;
  const tilePxH = tileH * scale;

  for (const tile of piece.tiles) {
    const isSolved = options.forceFullColor || options.solvedTiles.has(tile.index);
    const x0 = tile.tx * tileW;
    const y0 = tile.ty * tileH;
    const px = x0 * scale;
    const py = y0 * scale;

    if (isSolved) {
      drawColorTilePixels(ctx, piece.colorGrid, palette, x0, y0, px, py, tileW, tileH, scale, {
        transparentCutout: Boolean(options.transparentCutout),
      });
    } else {
      // Unsolved tile: warm raw unbleached cloth with subtle woven weave grain
      drawRawClothTile(ctx, px, py, tilePxW, tilePxH, scale);

      // Quiet slate corner stitch mark if the player has a saved draft here
      if (options.draftTiles?.has(tile.index)) {
        const dot = Math.max(3, Math.round(scale * 1.6));
        const pad = Math.max(2, Math.round(scale * 0.9));
        ctx.fillStyle = DRAFT_MARKER;
        ctx.fillRect(px + tilePxW - dot - pad, py + pad, dot, dot);
      }
    }
  }

  // Draw stitched tile seams ONLY around unsolved tiles (zero internal grid seams between adjacent solved tiles!)
  const allSolved = options.forceFullColor || options.solvedTiles.size >= piece.tiles.length;
  const hideAllSeams = allSolved && options.seamlessIfComplete !== false;

  if (!hideAllSeams && piece.tiles.length > 1) {
    ctx.strokeStyle = RAW_CLOTH_SEAM;
    ctx.lineWidth = 1;
    for (let ty = 0; ty < tileRows; ty++) {
      for (let tx = 0; tx < tileCols; tx++) {
        const thisSolved = solvedLookup(tx, ty);
        const px = tx * tilePxW;
        const py = ty * tilePxH;

        // Right seam if either side is unsolved
        if (tx + 1 < tileCols && (!thisSolved || !solvedLookup(tx + 1, ty))) {
          ctx.beginPath();
          ctx.moveTo(px + tilePxW - 0.5, py);
          ctx.lineTo(px + tilePxW - 0.5, py + tilePxH);
          ctx.stroke();
        }
        // Bottom seam if either side is unsolved
        if (ty + 1 < tileRows && (!thisSolved || !solvedLookup(tx, ty + 1))) {
          ctx.beginPath();
          ctx.moveTo(px, py + tilePxH - 0.5);
          ctx.lineTo(px + tilePxW, py + tilePxH - 0.5);
          ctx.stroke();
        }
      }
    }
  }

  // Gentle inviting corner frame on the recommended next unsolved tile
  if (
    options.recommendedTile !== undefined &&
    options.recommendedTile !== null &&
    !options.solvedTiles.has(options.recommendedTile)
  ) {
    const recTile = piece.tiles[options.recommendedTile];
    if (recTile) {
      const px = recTile.tx * tilePxW;
      const py = recTile.ty * tilePxH;

      ctx.fillStyle = 'rgba(212, 158, 70, 0.14)';
      ctx.fillRect(px + 1, py + 1, tilePxW - 2, tilePxH - 2);

      ctx.strokeStyle = 'rgba(168, 60, 44, 0.72)';
      ctx.lineWidth = Math.max(1.5, Math.round(scale * 0.32));
      const leg = Math.max(6, Math.round(Math.min(tilePxW, tilePxH) * 0.24));
      const pad = 2;
      ctx.beginPath();
      // Top-left corner bracket
      ctx.moveTo(px + pad, py + pad + leg);
      ctx.lineTo(px + pad, py + pad);
      ctx.lineTo(px + pad + leg, py + pad);
      // Top-right corner bracket
      ctx.moveTo(px + tilePxW - pad - leg, py + pad);
      ctx.lineTo(px + tilePxW - pad, py + pad);
      ctx.lineTo(px + tilePxW - pad, py + pad + leg);
      // Bottom-left corner bracket
      ctx.moveTo(px + pad, py + tilePxH - pad - leg);
      ctx.lineTo(px + pad, py + tilePxH - pad);
      ctx.lineTo(px + pad + leg, py + tilePxH - pad);
      // Bottom-right corner bracket
      ctx.moveTo(px + tilePxW - pad - leg, py + tilePxH - pad);
      ctx.lineTo(px + tilePxW - pad, py + tilePxH - pad);
      ctx.lineTo(px + tilePxW - pad, py + tilePxH - pad - leg);
      ctx.stroke();
    }
  }

  // Highlight discovered living-detail story tiles when selected
  if (options.highlightedTiles && options.highlightedTiles.size > 0) {
    for (const tileIdx of options.highlightedTiles) {
      const tile = piece.tiles[tileIdx];
      if (!tile) continue;
      const px = tile.tx * tilePxW;
      const py = tile.ty * tilePxH;

      ctx.strokeStyle = STORY_OUTLINE;
      ctx.lineWidth = Math.max(2, Math.round(scale * 0.45));
      ctx.strokeRect(px + 1.5, py + 1.5, tilePxW - 3, tilePxH - 3);

      ctx.strokeStyle = STORY_INNER;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 3.5, py + 3.5, tilePxW - 7, tilePxH - 7);
    }
  }
}

export function renderTileColorCanvas(
  canvas: HTMLCanvasElement,
  piece: PieceData,
  tile: TileData,
  palette: PaletteData,
  scale: number,
): void {
  const { rows: tileH, cols: tileW } = getTileDimensions(piece, tile);
  const s = Math.max(1, Math.round(scale));
  const w = tileW * s;
  const h = tileH * s;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  drawColorTilePixels(
    ctx,
    piece.colorGrid,
    palette,
    tile.tx * tileW,
    tile.ty * tileH,
    0,
    0,
    tileW,
    tileH,
    s,
    { transparentCutout: false },
  );
}

export function renderStoryCropCanvas(
  canvas: HTMLCanvasElement,
  piece: PieceData,
  tileIndices: number[],
  palette: PaletteData,
  maxDisplayPx: number,
  revealedTiles?: ReadonlySet<number>,
): void {
  const validTiles = tileIndices
    .map((idx) => piece.tiles[idx])
    .filter((t): t is TileData => t !== undefined);
  if (validTiles.length === 0) return;

  const allowedSet = revealedTiles ?? new Set(tileIndices);

  let minTx = Infinity;
  let maxTx = -Infinity;
  let minTy = Infinity;
  let maxTy = -Infinity;
  for (const t of validTiles) {
    if (t.tx < minTx) minTx = t.tx;
    if (t.tx > maxTx) maxTx = t.tx;
    if (t.ty < minTy) minTy = t.ty;
    if (t.ty > maxTy) maxTy = t.ty;
  }

  const tileCols = piece.dimensions.tileCols;
  const { rows: tileH, cols: tileW } = getTileDimensions(piece);
  const cropW = (maxTx - minTx + 1) * tileW;
  const cropH = (maxTy - minTy + 1) * tileH;
  const scale = Math.max(2, Math.floor(maxDisplayPx / Math.max(cropW, cropH)));

  canvas.width = cropW * scale;
  canvas.height = cropH * scale;
  canvas.style.width = `${cropW * scale}px`;
  canvas.style.height = `${cropH * scale}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const tilePxW = tileW * scale;
  const tilePxH = tileH * scale;

  // Render tile-by-tile so unsolved intermediate tiles in disjoint bounding boxes never spoil art
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tileIdx = ty * tileCols + tx;
      const localPxX = (tx - minTx) * tilePxW;
      const localPxY = (ty - minTy) * tilePxH;

      if (allowedSet.has(tileIdx)) {
        drawColorTilePixels(
          ctx,
          piece.colorGrid,
          palette,
          tx * tileW,
          ty * tileH,
          localPxX,
          localPxY,
          tileW,
          tileH,
          scale,
          { transparentCutout: false, woolGrain: true },
        );
      } else {
        drawRawClothTile(ctx, localPxX, localPxY, tilePxW, tilePxH, scale);
      }
    }
  }
}
