import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { deserializeGrid, MAX_FREE_TILE_HINTS, MAX_TILE_MISTAKES } from '../engine/nonogram';
import type { PieceData } from '../types/portfolio';
import type {
  LanguagePreference,
  MusicMood,
  PieceSaveRecord,
  SaveStateV1,
  UserSettings,
} from '../types/save';

export const SAVE_STORAGE_KEY = 'line_dry_save_v1';

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

export function createPlatformStorageAdapter(): StorageAdapter {
  if (Capacitor.isNativePlatform()) {
    return {
      async getItem(key) {
        const res = await withTimeout(Preferences.get({ key }), 2500, { value: null });
        return res.value;
      },
      async setItem(key, value) {
        await withTimeout(Preferences.set({ key, value }), 2500, undefined);
      },
      async removeItem(key) {
        await withTimeout(Preferences.remove({ key }), 2500, undefined);
      },
    };
  }

  return {
    async getItem(key) {
      try {
        return typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(key)
          : null;
      } catch {
        return null;
      }
    },
    async setItem(key, value) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore storage quota or private-mode errors gracefully
      }
    },
    async removeItem(key) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore storage errors gracefully
      }
    },
  };
}

export function createDefaultSettings(lang: LanguagePreference = 'auto'): UserSettings {
  return {
    language: lang,
    musicEnabled: true,
    musicMood: 'calm',
    soundEnabled: true,
    breezeEnabled: true,
    hapticsEnabled: true,
    autoCross: true,
  };
}

export function createDefaultSaveState(lang: LanguagePreference = 'auto'): SaveStateV1 {
  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    settings: createDefaultSettings(lang),
    pieces: {},
  };
}

function sanitizeUniqueIndices(values: unknown, maxExclusive: number): number[] {
  if (!Array.isArray(values)) return [];
  const unique = new Set<number>();
  for (const val of values) {
    if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val < maxExclusive) {
      unique.add(val);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

const DIGIT_KEY_RE = /^\d+$/;
const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function extractDraftTileIndices(
  drafts: Readonly<Record<number, string>> | undefined,
  maxExclusive: number = Number.MAX_SAFE_INTEGER,
): number[] {
  if (!drafts) return [];
  const indices: number[] = [];
  for (const key of Object.keys(drafts)) {
    if (!DIGIT_KEY_RE.test(key)) continue;
    const idx = Number(key);
    if (Number.isInteger(idx) && idx >= 0 && idx < maxExclusive) {
      indices.push(idx);
    }
  }
  return indices.sort((a, b) => a - b);
}

function sanitizeDrafts(
  rawDrafts: unknown,
  maxTileExclusive: number,
  solvedSet: ReadonlySet<number>,
  expectedGridSize?: number,
): Record<number, string> {
  const clean: Record<number, string> = {};
  if (!isPlainObject(rawDrafts)) return clean;
  for (const [key, val] of Object.entries(rawDrafts)) {
    if (!DIGIT_KEY_RE.test(key)) continue;
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx >= maxTileExclusive) continue;
    if (solvedSet.has(idx)) continue;
    if (typeof val !== 'string' || deserializeGrid(val, expectedGridSize) === null) continue;
    clean[idx] = val;
  }
  return clean;
}

function sanitizeTileCounts(
  rawCounts: unknown,
  maxTileExclusive: number,
  solvedSet: ReadonlySet<number>,
  maxValue: number,
): Record<number, number> {
  const clean: Record<number, number> = {};
  if (!isPlainObject(rawCounts)) return clean;
  for (const [key, val] of Object.entries(rawCounts)) {
    if (!DIGIT_KEY_RE.test(key)) continue;
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx >= maxTileExclusive) continue;
    if (solvedSet.has(idx)) continue;
    if (typeof val !== 'number' || !Number.isInteger(val)) continue;
    if (val < 1 || val > maxValue) continue;
    clean[idx] = val;
  }
  return clean;
}

export function reconcilePieceRecord(
  piece: PieceData,
  existing?: PieceSaveRecord,
): PieceSaveRecord {
  const tileCount = piece.tiles.length;
  const storyCount = piece.storyDetails.length;

  if (!existing) {
    return {
      checksum: piece.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: {},
    };
  }

  const checksumMatches = existing.checksum === piece.checksum;

  if (existing.completed) {
    const allTileIndices = Array.from({ length: tileCount }, (_, i) => i);
    const allStoryIndices = Array.from({ length: storyCount }, (_, i) => i);
    return {
      checksum: piece.checksum,
      solvedTiles: allTileIndices,
      discoveredStories: checksumMatches
        ? sanitizeUniqueIndices(existing.discoveredStories, storyCount)
        : allStoryIndices,
      completed: true,
      ...(existing.completedAt ? { completedAt: existing.completedAt } : {}),
      drafts: {},
    };
  }

  const solvedTiles = sanitizeUniqueIndices(existing.solvedTiles, tileCount);
  const solvedSet = new Set(solvedTiles);
  const isNowComplete = tileCount > 0 && solvedTiles.length >= tileCount;
  const discoveredStories = isNowComplete
    ? Array.from({ length: storyCount }, (_, i) => i)
    : sanitizeUniqueIndices(existing.discoveredStories, storyCount);

  const drafts =
    checksumMatches && !isNowComplete
      ? sanitizeDrafts(existing.drafts, tileCount, solvedSet, piece.dimensions.tileSize || 10)
      : {};
  const tileMistakes =
    checksumMatches && !isNowComplete
      ? sanitizeTileCounts(existing.tileMistakes, tileCount, solvedSet, MAX_TILE_MISTAKES)
      : {};
  const tileHintsUsed =
    checksumMatches && !isNowComplete
      ? sanitizeTileCounts(existing.tileHintsUsed, tileCount, solvedSet, MAX_FREE_TILE_HINTS)
      : {};

  return {
    checksum: piece.checksum,
    solvedTiles,
    discoveredStories,
    completed: isNowComplete,
    ...(isNowComplete && existing.completedAt ? { completedAt: existing.completedAt } : {}),
    // On checksum mismatch for an in-progress piece, discard drafts so shifted pixels never corrupt play
    drafts,
    ...(Object.keys(tileMistakes).length > 0 ? { tileMistakes } : {}),
    ...(Object.keys(tileHintsUsed).length > 0 ? { tileHintsUsed } : {}),
  };
}

function sanitizeSettings(raw: unknown, fallbackLang?: LanguagePreference): UserSettings {
  const defaults = createDefaultSettings(fallbackLang);
  if (!isPlainObject(raw)) return defaults;
  const obj = raw;
  const language: LanguagePreference =
    obj.language === 'auto' ||
    obj.language === 'tr' ||
    obj.language === 'en' ||
    obj.language === 'de'
      ? obj.language
      : defaults.language;

  const musicMood: MusicMood = obj.musicMood === 'lively' ? 'lively' : defaults.musicMood;

  return {
    language,
    musicEnabled: typeof obj.musicEnabled === 'boolean' ? obj.musicEnabled : defaults.musicEnabled,
    musicMood,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : defaults.soundEnabled,
    breezeEnabled: typeof obj.breezeEnabled === 'boolean' ? obj.breezeEnabled : defaults.breezeEnabled,
    hapticsEnabled: typeof obj.hapticsEnabled === 'boolean' ? obj.hapticsEnabled : defaults.hapticsEnabled,
    autoCross: typeof obj.autoCross === 'boolean' ? obj.autoCross : defaults.autoCross,
  };
}

function sanitizeRawPieceRecord(raw: unknown): PieceSaveRecord | null {
  if (!isPlainObject(raw)) return null;
  const obj = raw;
  if (typeof obj.checksum !== 'string') return null;
  const solvedTiles = sanitizeUniqueIndices(obj.solvedTiles, Number.MAX_SAFE_INTEGER);
  const discoveredStories = sanitizeUniqueIndices(obj.discoveredStories, Number.MAX_SAFE_INTEGER);
  const solvedSet = new Set(solvedTiles);
  const drafts = sanitizeDrafts(obj.drafts, Number.MAX_SAFE_INTEGER, solvedSet);
  const tileMistakes = sanitizeTileCounts(
    obj.tileMistakes,
    Number.MAX_SAFE_INTEGER,
    solvedSet,
    MAX_TILE_MISTAKES,
  );
  const tileHintsUsed = sanitizeTileCounts(
    obj.tileHintsUsed,
    Number.MAX_SAFE_INTEGER,
    solvedSet,
    MAX_FREE_TILE_HINTS,
  );

  return {
    checksum: obj.checksum,
    solvedTiles,
    discoveredStories,
    completed: obj.completed === true,
    ...(typeof obj.completedAt === 'string' ? { completedAt: obj.completedAt } : {}),
    drafts,
    ...(Object.keys(tileMistakes).length > 0 ? { tileMistakes } : {}),
    ...(Object.keys(tileHintsUsed).length > 0 ? { tileHintsUsed } : {}),
  };
}

export async function loadSaveState(
  adapter: StorageAdapter,
  fallbackLang?: LanguagePreference,
): Promise<SaveStateV1> {
  try {
    const raw = await adapter.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSaveState(fallbackLang);

    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainObject(parsed)) {
      return createDefaultSaveState(fallbackLang);
    }

    const obj = parsed;
    if (obj.schemaVersion !== 1) {
      return createDefaultSaveState(fallbackLang);
    }

    const pieces: Record<string, PieceSaveRecord> = {};
    if (isPlainObject(obj.pieces)) {
      for (const [pieceId, rawRecord] of Object.entries(obj.pieces)) {
        if (FORBIDDEN_RECORD_KEYS.has(pieceId)) continue;
        const clean = sanitizeRawPieceRecord(rawRecord);
        if (clean) {
          pieces[pieceId] = clean;
        }
      }
    }

    const unlockedSecrets: string[] = [];
    if (Array.isArray(obj.unlockedSecrets)) {
      const seen = new Set<string>();
      for (const item of obj.unlockedSecrets) {
        if (
          typeof item === 'string' &&
          item.length > 0 &&
          !FORBIDDEN_RECORD_KEYS.has(item) &&
          !seen.has(item)
        ) {
          seen.add(item);
          unlockedSecrets.push(item);
        }
      }
    }

    return {
      schemaVersion: 1,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
      settings: sanitizeSettings(obj.settings, fallbackLang),
      pieces,
      ...(unlockedSecrets.length > 0 ? { unlockedSecrets } : {}),
    };
  } catch {
    return createDefaultSaveState(fallbackLang);
  }
}

export async function saveStateNow(adapter: StorageAdapter, state: SaveStateV1): Promise<void> {
  const payload: SaveStateV1 = {
    ...state,
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
  };
  await adapter.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
}
