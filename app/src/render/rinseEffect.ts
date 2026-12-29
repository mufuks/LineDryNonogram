import { getTileDimensions } from '../engine/nonogram';
import type { PaletteData, PieceData, TileData } from '../types/portfolio';
import { lerpRgb, parseHex, type Rgb } from './colorUtils';

export interface RinseAnimationController {
  skip(): void;
  cancel(): void;
}

export interface RinseWaveOptions {
  durationMs?: number;
  reducedMotion?: boolean;
  onComplete: () => void;
}

const DEFAULT_RINSE_DURATION_MS = 950;
const REDUCED_RINSE_DURATION_MS = 280;
const MIN_SKIP_ELAPSED_MS = 350;
const WAVE_START_OFFSET = -0.25;
const WAVE_TRAVEL_SPAN = 1.65;
const WAVE_BAND_WIDTH = 0.34;
const SHEEN_PEAK_ALPHA = 0.42;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function playTileRinseWave(
  canvas: HTMLCanvasElement,
  piece: PieceData,
  tile: TileData,
  palette: PaletteData,
  options: RinseWaveOptions,
): RinseAnimationController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    options.onComplete();
    return { skip() {}, cancel() {} };
  }

  const { rows, cols } = getTileDimensions(piece, tile);
  const reduced = Boolean(options.reducedMotion);
  const duration = reduced
    ? REDUCED_RINSE_DURATION_MS
    : (options.durationMs ?? DEFAULT_RINSE_DURATION_MS);
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  const monoFilled = parseHex(palette.monochromeSurface.filled);
  const monoEmpty = parseHex(palette.monochromeSurface.empty);
  const cutoutRgb = parseHex(palette.monochromeSurface.cutout);

  const x0 = tile.tx * cols;
  const y0 = tile.ty * rows;

  const fromGrid: Rgb[][] = [];
  const toGrid: Rgb[][] = [];

  for (let r = 0; r < rows; r++) {
    const maskRow = piece.solveMask[y0 + r] ?? '';
    const colorRow = piece.colorGrid[y0 + r] ?? '';
    const fRow: Rgb[] = [];
    const tRow: Rgb[] = [];
    for (let c = 0; c < cols; c++) {
      const bit = maskRow[x0 + c] === '1';
      const ch = colorRow[x0 + c] ?? 'X';
      fRow.push(bit ? monoFilled : monoEmpty);
      if (ch === 'X') {
        tRow.push(cutoutRgb);
      } else {
        const hex = palette.colors[ch]?.hex ?? palette.monochromeSurface.filled;
        tRow.push(parseHex(hex));
      }
    }
    fromGrid.push(fRow);
    toGrid.push(tRow);
  }

  let rafId: number | null = null;
  let finished = false;
  let cancelled = false;
  const startTime = performance.now();
  const maxDiag = Math.max(1, rows - 1 + (cols - 1));

  const drawFrame = (progress: number) => {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const eased = easeInOutCubic(Math.max(0, Math.min(1, progress)));
    const wavePos = WAVE_START_OFFSET + eased * WAVE_TRAVEL_SPAN;
    const bandWidth = WAVE_BAND_WIDTH;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const diag = (r + c) / maxDiag;
        const blend = reduced
          ? eased
          : Math.max(0, Math.min(1, (wavePos - diag) / bandWidth));

        ctx.fillStyle = lerpRgb(fromGrid[r]![c]!, toGrid[r]![c]!, blend);
        const rx = Math.floor(c * cellW);
        const ry = Math.floor(r * cellH);
        const rw = Math.ceil((c + 1) * cellW) - rx;
        const rh = Math.ceil((r + 1) * cellH) - ry;
        ctx.fillRect(rx, ry, rw, rh);

        // Luminous diagonal water-sheen ribbon riding the crest
        if (!reduced && blend > 0.04 && blend < 0.96) {
          const sheenAlpha = Math.sin(blend * Math.PI) * SHEEN_PEAK_ALPHA;
          ctx.fillStyle = `rgba(244, 237, 224, ${sheenAlpha.toFixed(3)})`;
          ctx.fillRect(rx, ry, rw, rh);
        }
      }
    }
  };

  const finish = () => {
    if (finished || cancelled) return;
    finished = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    drawFrame(1);
    options.onComplete();
  };

  const tick = (now: number) => {
    if (cancelled || finished) return;
    const elapsed = now - startTime;
    const progress = duration > 0 ? elapsed / duration : 1;
    if (progress >= 1) {
      finish();
      return;
    }
    drawFrame(progress);
    rafId = requestAnimationFrame(tick);
  };

  drawFrame(0);
  rafId = requestAnimationFrame(tick);

  return {
    skip() {
      if (cancelled || finished) return;
      if (performance.now() - startTime >= MIN_SKIP_ELAPSED_MS || reduced) {
        finish();
      }
    },
    cancel() {
      cancelled = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
}
