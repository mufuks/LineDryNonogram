import type { PaletteData, PieceData, TileData } from '../types/portfolio';

export interface RinseAnimationController {
  skip(): void;
  cancel(): void;
}

export interface RinseWaveOptions {
  durationMs?: number;
  reducedMotion?: boolean;
  onComplete: () => void;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function lerpRgb(a: Rgb, b: Rgb, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(a.r + (b.r - a.r) * clamped);
  const g = Math.round(a.g + (b.g - a.g) * clamped);
  const bl = Math.round(a.b + (b.b - a.b) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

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

  const tileSize = piece.dimensions.tileSize || tile.rowClues.length || 10;
  const reduced = Boolean(options.reducedMotion);
  const duration = reduced ? 280 : (options.durationMs ?? 950);
  const cellW = canvas.width / tileSize;
  const cellH = canvas.height / tileSize;

  const monoFilled = parseHex(palette.monochromeSurface.filled);
  const monoEmpty = parseHex(palette.monochromeSurface.empty);
  const cutoutRgb = parseHex(palette.monochromeSurface.cutout);

  const x0 = tile.tx * tileSize;
  const y0 = tile.ty * tileSize;

  const fromGrid: Rgb[][] = [];
  const toGrid: Rgb[][] = [];

  for (let r = 0; r < tileSize; r++) {
    const maskRow = piece.solveMask[y0 + r] ?? '';
    const colorRow = piece.colorGrid[y0 + r] ?? '';
    const fRow: Rgb[] = [];
    const tRow: Rgb[] = [];
    for (let c = 0; c < tileSize; c++) {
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
  const maxDiag = Math.max(1, (tileSize - 1) * 2);

  const drawFrame = (progress: number) => {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const eased = easeInOutCubic(Math.max(0, Math.min(1, progress)));
    const wavePos = -0.25 + eased * 1.65; // Sweeps cleanly across diagonal [0..1]
    const bandWidth = 0.34;

    for (let r = 0; r < tileSize; r++) {
      for (let c = 0; c < tileSize; c++) {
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
          const sheenAlpha = Math.sin(blend * Math.PI) * 0.42;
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
      if (performance.now() - startTime >= 350 || reduced) {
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
