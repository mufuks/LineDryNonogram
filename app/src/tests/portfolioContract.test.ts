import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PortfolioLoader } from '../data/portfolioLoader';
import { computeLineClues, extractTargetBits } from '../engine/nonogram';

describe('Phase 1 portfolio contract', () => {
  it('loads palette (20 colors), manifest (28 pieces / 276 tiles), and all piece JSONs', async () => {
    const portfolioRoot = path.resolve(__dirname, '../../../portfolio');
    const mockFetch = (async (input: RequestInfo | URL) => {
      const rel = String(input).replace(/^\.?\/?portfolio\//, '');
      const raw = fs.readFileSync(path.join(portfolioRoot, rel), 'utf-8');
      return new Response(raw, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const loader = new PortfolioLoader(mockFetch, './portfolio');
    const palette = await loader.loadPalette();
    const manifest = await loader.loadManifest();

    expect(Object.keys(palette.colors)).toHaveLength(20);
    expect(palette.monochromeSurface.filled).toBe('#232629');
    expect(palette.monochromeSurface.cutout).toBe('#d2c7b3');
    expect(manifest.totalPieces).toBe(28);
    expect(manifest.totalTiles).toBe(276);
    expect(manifest.pieces).toHaveLength(28);

    let tileSum = 0;
    const seenOrders = new Set<number>();
    for (const entry of manifest.pieces) {
      seenOrders.add(entry.orderIndex);
      const piece = await loader.loadPiece(entry.file);
      expect(piece.id).toBe(entry.id);
      expect(piece.checksum).toBe(entry.checksum);
      expect(piece.checksum.startsWith('sha256:')).toBe(true);
      expect(piece.tiles).toHaveLength(entry.tileCount);
      expect(piece.colorGrid).toHaveLength(piece.dimensions.height);
      expect(piece.solveMask).toHaveLength(piece.dimensions.height);
      expect(piece.hemTicket.en.length).toBeGreaterThan(0);
      expect(piece.hemTicket.tr.length).toBeGreaterThan(0);
      expect(piece.hemTicket.de.length).toBeGreaterThan(0);
      expect(loader.getCachedPiece(piece.id)).toBe(piece);
      for (const tile of piece.tiles) {
        const bits = extractTargetBits(piece, tile);
        const derivedRows = bits.map((row) => computeLineClues(row));
        const derivedCols = Array.from({ length: 10 }, (_, c) =>
          computeLineClues(bits.map((row) => row[c] ?? false)),
        );
        expect(derivedRows).toEqual(tile.rowClues);
        expect(derivedCols).toEqual(tile.colClues);
      }
      tileSum += piece.tiles.length;
    }

    expect(seenOrders.size).toBe(28);
    expect(tileSum).toBe(276);
  });

  it('throws descriptive error when a portfolio JSON request fails', async () => {
    const failingFetch = (async () => new Response('Not Found', { status: 404 })) as typeof fetch;
    const loader = new PortfolioLoader(failingFetch, './portfolio');
    await expect(loader.loadManifest()).rejects.toThrow(/404/);
  });
});
