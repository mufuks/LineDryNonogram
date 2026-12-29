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

function drawRawClothTile(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tilePx: number,
  scale: number,
): void {
  ctx.fillStyle = RAW_CLOTH_BG;
  ctx.fillRect(px, py, tilePx, tilePx);

  ctx.fillStyle = RAW_CLOTH_GRAIN;
  const step = Math.max(2, scale * 2);
  const grainW = Math.max(1, scale);
  const grainH = Math.max(1, Math.floor(scale * 0.6));
  for (let gy = 0; gy < tilePx; gy += step) {
    for (let gx = gy % (step * 2) === 0 ? 0 : scale; gx < tilePx; gx += step * 2) {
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
  const tileSize = piece.dimensions.tileSize || 10;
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

  for (const tile of piece.tiles) {
    const isSolved = options.forceFullColor || options.solvedTiles.has(tile.index);
    const x0 = tile.tx * tileSize;
    const y0 = tile.ty * tileSize;
    const px = x0 * scale;
    const py = y0 * scale;
    const tilePx = tileSize * scale;

    if (isSolved) {
      for (let r = 0; r < tileSize; r++) {
        const rowStr = piece.colorGrid[y0 + r] ?? '';
        for (let c = 0; c < tileSize; c++) {
          const ch = rowStr[x0 + c] ?? 'X';
          const hex = getColorHex(palette, ch, Boolean(options.transparentCutout));
          if (hex === null) continue;
          ctx.fillStyle = hex;
          ctx.fillRect((x0 + c) * scale, (y0 + r) * scale, scale, scale);
        }
      }
    } else {
      // Unsolved tile: warm raw unbleached cloth with subtle woven weave grain
      drawRawClothTile(ctx, px, py, tilePx, scale);

      // Quiet slate corner stitch mark if the player has a saved draft here
      if (options.draftTiles?.has(tile.index)) {
        const dot = Math.max(3, Math.round(scale * 1.6));
        const pad = Math.max(2, Math.round(scale * 0.9));
        ctx.fillStyle = DRAFT_MARKER;
        ctx.fillRect(px + tilePx - dot - pad, py + pad, dot, dot);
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
        const px = tx * tileSize * scale;
        const py = ty * tileSize * scale;
        const tilePx = tileSize * scale;

        // Right seam if either side is unsolved
        if (tx + 1 < tileCols && (!thisSolved || !solvedLookup(tx + 1, ty))) {
          ctx.beginPath();
          ctx.moveTo(px + tilePx - 0.5, py);
          ctx.lineTo(px + tilePx - 0.5, py + tilePx);
          ctx.stroke();
        }
        // Bottom seam if either side is unsolved
        if (ty + 1 < tileRows && (!thisSolved || !solvedLookup(tx, ty + 1))) {
          ctx.beginPath();
          ctx.moveTo(px, py + tilePx - 0.5);
          ctx.lineTo(px + tilePx, py + tilePx - 0.5);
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
      const px = recTile.tx * tileSize * scale;
      const py = recTile.ty * tileSize * scale;
      const tilePx = tileSize * scale;

      ctx.fillStyle = 'rgba(212, 158, 70, 0.14)';
      ctx.fillRect(px + 1, py + 1, tilePx - 2, tilePx - 2);

      ctx.strokeStyle = 'rgba(168, 60, 44, 0.72)';
      ctx.lineWidth = Math.max(1.5, Math.round(scale * 0.32));
      const leg = Math.max(6, Math.round(tilePx * 0.24));
      const pad = 2;
      ctx.beginPath();
      // Top-left corner bracket
      ctx.moveTo(px + pad, py + pad + leg);
      ctx.lineTo(px + pad, py + pad);
      ctx.lineTo(px + pad + leg, py + pad);
      // Top-right corner bracket
      ctx.moveTo(px + tilePx - pad - leg, py + pad);
      ctx.lineTo(px + tilePx - pad, py + pad);
      ctx.lineTo(px + tilePx - pad, py + pad + leg);
      // Bottom-left corner bracket
      ctx.moveTo(px + pad, py + tilePx - pad - leg);
      ctx.lineTo(px + pad, py + tilePx - pad);
      ctx.lineTo(px + pad + leg, py + tilePx - pad);
      // Bottom-right corner bracket
      ctx.moveTo(px + tilePx - pad - leg, py + tilePx - pad);
      ctx.lineTo(px + tilePx - pad, py + tilePx - pad);
      ctx.lineTo(px + tilePx - pad, py + tilePx - pad - leg);
      ctx.stroke();
    }
  }

  // Highlight discovered living-detail story tiles when selected
  if (options.highlightedTiles && options.highlightedTiles.size > 0) {
    for (const tileIdx of options.highlightedTiles) {
      const tile = piece.tiles[tileIdx];
      if (!tile) continue;
      const px = tile.tx * tileSize * scale;
      const py = tile.ty * tileSize * scale;
      const tilePx = tileSize * scale;

      ctx.strokeStyle = STORY_OUTLINE;
      ctx.lineWidth = Math.max(2, Math.round(scale * 0.45));
      ctx.strokeRect(px + 1.5, py + 1.5, tilePx - 3, tilePx - 3);

      ctx.strokeStyle = STORY_INNER;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 3.5, py + 3.5, tilePx - 7, tilePx - 7);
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
  const tileSize = piece.dimensions.tileSize || tile.rowClues.length || 10;
  const s = Math.max(1, Math.round(scale));
  const size = tileSize * s;
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  const x0 = tile.tx * tileSize;
  const y0 = tile.ty * tileSize;
  for (let r = 0; r < tileSize; r++) {
    const rowStr = piece.colorGrid[y0 + r] ?? '';
    for (let c = 0; c < tileSize; c++) {
      const ch = rowStr[x0 + c] ?? 'X';
      const hex = getColorHex(palette, ch, false) ?? palette.monochromeSurface.cutout;
      ctx.fillStyle = hex;
      ctx.fillRect(c * s, r * s, s, s);
    }
  }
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
  const tileSize = piece.dimensions.tileSize || 10;
  const cropW = (maxTx - minTx + 1) * tileSize;
  const cropH = (maxTy - minTy + 1) * tileSize;
  const scale = Math.max(2, Math.floor(maxDisplayPx / Math.max(cropW, cropH)));

  canvas.width = cropW * scale;
  canvas.height = cropH * scale;
  canvas.style.width = `${cropW * scale}px`;
  canvas.style.height = `${cropH * scale}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Render tile-by-tile so unsolved intermediate tiles in disjoint bounding boxes never spoil art
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tileIdx = ty * tileCols + tx;
      const localPxX = (tx - minTx) * tileSize * scale;
      const localPxY = (ty - minTy) * tileSize * scale;
      const tilePx = tileSize * scale;

      if (allowedSet.has(tileIdx)) {
        const x0 = tx * tileSize;
        const y0 = ty * tileSize;
        for (let r = 0; r < tileSize; r++) {
          const rowStr = piece.colorGrid[y0 + r] ?? '';
          for (let c = 0; c < tileSize; c++) {
            const ch = rowStr[x0 + c] ?? 'X';
            const hex = getColorHex(palette, ch, false) ?? palette.monochromeSurface.cutout;
            const cellX = localPxX + c * scale;
            const cellY = localPxY + r * scale;
            ctx.fillStyle = hex;
            ctx.fillRect(cellX, cellY, scale, scale);

            // Tactile woven wool yarn grain on zoomed story discovery previews
            if (scale >= 6) {
              const warp = (r + c) % 2 === 0;
              ctx.fillStyle = warp ? 'rgba(255, 250, 240, 0.13)' : 'rgba(255, 250, 240, 0.06)';
              ctx.fillRect(cellX, cellY, scale, Math.max(1, Math.floor(scale * 0.2)));
              ctx.fillStyle = warp ? 'rgba(36, 26, 20, 0.09)' : 'rgba(36, 26, 20, 0.15)';
              ctx.fillRect(
                cellX,
                cellY + scale - Math.max(1, Math.floor(scale * 0.2)),
                scale,
                Math.max(1, Math.floor(scale * 0.2)),
              );
              ctx.fillStyle = 'rgba(36, 26, 20, 0.08)';
              ctx.fillRect(cellX + scale - 1, cellY, 1, scale);
            }
          }
        }
      } else {
        drawRawClothTile(ctx, localPxX, localPxY, tilePx, scale);
      }
    }
  }
}
