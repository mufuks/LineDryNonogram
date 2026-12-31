import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PortfolioLoader } from '../data/portfolioLoader';
import { computeLineClues, extractTargetBits } from '../engine/nonogram';

describe('Phase 1 portfolio contract', () => {
  it('loads palette (20 colors), manifest (28 pieces / 299 tiles), and all piece JSONs', async () => {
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
    expect(manifest.totalTiles).toBe(299);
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
        const colCount = bits[0]?.length ?? 10;
        const derivedRows = bits.map((row) => computeLineClues(row));
        const derivedCols = Array.from({ length: colCount }, (_, c) =>
          computeLineClues(bits.map((row) => row[c] ?? false)),
        );
        expect(derivedRows).toEqual(tile.rowClues);
        expect(derivedCols).toEqual(tile.colClues);
      }
      tileSum += piece.tiles.length;
    }

    expect(seenOrders.size).toBe(28);
    expect(tileSum).toBe(299);

    // Verify all 28 Season 1 pieces have hand-painted completedArt WebP files in app/public/art/pieces/
    const publicRoot = path.resolve(__dirname, '../../public');
    const artRoot = path.join(publicRoot, 'art');
    for (const entry of manifest.pieces) {
      expect(entry.completedArt, `missing completedArt on ${entry.id}`).toBeTruthy();
      expect(fs.existsSync(path.join(publicRoot, entry.completedArt!))).toBe(true);
    }
    const finaleEntry = manifest.pieces.find((p) => p.id === 'deer-tapestry-10');
    expect(finaleEntry?.completedArt).toBe('art/pieces/deer-tapestry-10.webp');
    expect(finaleEntry?.dimensions.width).toBe(90);
    expect(finaleEntry?.dimensions.height).toBe(60);
    expect(finaleEntry?.tileCount).toBe(24);
    for (const rel of [
      'backgrounds/rooftop-panorama.webp',
      'backgrounds/workbench-bg.webp',
      'poles/antenna-bird.png',
      'poles/antenna-plain.png',
      'poles/pole-iron-post.png',
      'poles/pole-wood-post.png',
      'poles/pole-bougainvillea.png',
      'poles/pole-lamp-post.png',
      'poles/pole-scroll-iron.png',
      'poles/pole-weathervane.png',
      'poles/pole-timber-pouch.png',
      'props/clothespin.png',
      'props/locked-bundle.png',
      'icons/icon-clear.png',
      'icons/icon-cross.png',
      'icons/icon-fill.png',
      'icons/icon-hint.png',
      'icons/icon-settings.png',
    ]) {
      expect(fs.existsSync(path.join(artRoot, rel))).toBe(true);
    }

    // Verify all 10 Balcony Secrets (9 x 15x15 + 1 x 30x30 90s TV finale) & hand-painted PNG props
    expect(manifest.totalSecrets).toBe(10);
    expect(manifest.secrets).toHaveLength(10);
    const artSecretsDir = path.resolve(__dirname, '../../public/art/secrets');
    for (const secretEntry of manifest.secrets ?? []) {
      expect(secretEntry.kind).toBe('secret');
      expect(secretEntry.dimensions.tileSize).toBe(15);
      expect(typeof secretEntry.slotPosition).toBe('number');
      expect(fs.existsSync(path.join(artSecretsDir, `${secretEntry.id}.png`))).toBe(true);

      const secretPiece = await loader.loadPiece(secretEntry.id);
      expect(secretPiece.id).toBe(secretEntry.id);
      expect(secretPiece.checksum).toBe(secretEntry.checksum);
      expect(secretPiece.tiles).toHaveLength(secretEntry.tileCount);

      if (secretEntry.id === 'secret-10') {
        expect(secretEntry.dimensions.width).toBe(30);
        expect(secretEntry.dimensions.height).toBe(30);
        expect(secretEntry.tileCount).toBe(4);
        expect(secretEntry.slotPosition).toBeCloseTo(27.8, 2);
        expect(secretEntry.completedArt).toBe('art/secrets/secret-10.png');
        expect(secretEntry.unlockWithSeasonComplete).toBe(true);
        expect(secretEntry.revealStyle).toBe('bw_to_color');
        expect(secretPiece.storyDetails).toHaveLength(4);
      } else {
        expect(secretEntry.dimensions.width).toBe(15);
        expect(secretEntry.dimensions.height).toBe(15);
        expect(secretEntry.tileCount).toBe(1);
      }

      for (const tile of secretPiece.tiles) {
        const bits = extractTargetBits(secretPiece, tile);
        expect(bits).toHaveLength(15);
        const derivedRows = bits.map((row) => computeLineClues(row));
        const derivedCols = Array.from({ length: 15 }, (_, c) =>
          computeLineClues(bits.map((row) => row[c] ?? false)),
        );
        expect(derivedRows).toEqual(tile.rowClues);
        expect(derivedCols).toEqual(tile.colClues);
      }
    }
  });

  it('throws descriptive error when a portfolio JSON request fails', async () => {
    const failingFetch = (async () => new Response('Not Found', { status: 404 })) as typeof fetch;
    const loader = new PortfolioLoader(failingFetch, './portfolio');
    await expect(loader.loadManifest()).rejects.toThrow(/404/);
  });
});
