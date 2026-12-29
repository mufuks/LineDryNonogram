import { findManifestEntry } from '../engine/progression';
import type { ManifestData, PaletteData, PieceData } from '../types/portfolio';

function normalizeRelPath(relativePath: string): string {
  return relativePath.replace(/^\.?\/+/, '');
}

export class PortfolioLoader {
  private readonly fetcher: typeof fetch;
  private readonly baseUrl: string;
  private palettePromise: Promise<PaletteData> | null = null;
  private manifestPromise: Promise<ManifestData> | null = null;
  private manifestCache: ManifestData | null = null;
  private readonly piecePromises = new Map<string, Promise<PieceData>>();
  private readonly piecesById = new Map<string, PieceData>();

  constructor(fetcher: typeof fetch = globalThis.fetch.bind(globalThis), baseUrl: string = './portfolio') {
    this.fetcher = fetcher;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async fetchJson<T>(relativePath: string): Promise<T> {
    const cleanRel = normalizeRelPath(relativePath);
    const url = `${this.baseUrl}/${cleanRel}`;
    const res = await this.fetcher(url);
    if (!res.ok) {
      throw new Error(`Failed to load portfolio asset "${url}" (HTTP ${res.status})`);
    }
    return (await res.json()) as T;
  }

  loadPalette(): Promise<PaletteData> {
    if (!this.palettePromise) {
      this.palettePromise = this.fetchJson<PaletteData>('palette.json').catch((err) => {
        this.palettePromise = null;
        throw err;
      });
    }
    return this.palettePromise;
  }

  loadManifest(): Promise<ManifestData> {
    if (!this.manifestPromise) {
      this.manifestPromise = this.fetchJson<ManifestData>('manifest.json')
        .then((data) => {
          this.manifestCache = data;
          return data;
        })
        .catch((err) => {
          this.manifestPromise = null;
          throw err;
        });
    }
    return this.manifestPromise;
  }

  async loadPiece(fileOrId: string): Promise<PieceData> {
    const existingById = this.piecesById.get(fileOrId);
    if (existingById) return existingById;

    let relFile = fileOrId;
    if (!fileOrId.endsWith('.json')) {
      const manifest = this.manifestCache ?? (await this.loadManifest());
      const entry = findManifestEntry(manifest, fileOrId);
      if (!entry) {
        throw new Error(`Unknown piece id "${fileOrId}" in portfolio manifest`);
      }
      relFile = entry.file;
    }

    const cacheKey = normalizeRelPath(relFile);
    let pending = this.piecePromises.get(cacheKey);
    if (!pending) {
      pending = this.fetchJson<PieceData>(cacheKey)
        .then((piece) => {
          this.piecesById.set(piece.id, piece);
          return piece;
        })
        .catch((err) => {
          this.piecePromises.delete(cacheKey);
          throw err;
        });
      this.piecePromises.set(cacheKey, pending);
    }
    return pending;
  }

  getCachedPiece(id: string): PieceData | undefined {
    return this.piecesById.get(id);
  }
}
