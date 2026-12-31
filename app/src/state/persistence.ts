import {
  deserializeGrid,
  getPieceMaxTileMistakes,
  getTileDimensions,
  isValidDraftString,
  MAX_ALLOWED_TILE_MISTAKES,
  MAX_FREE_TILE_HINTS,
  type TileDimensions,
} from '../engine/nonogram';
import { isSupportedLanguage, type PieceData } from '../types/portfolio';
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

export function createDefaultSettings(lang: LanguagePreference = 'auto'): UserSettings {
  return {
    language: lang,
    musicEnabled: true,
    musicMood: 'calm',
    soundEnabled: true,
    breezeEnabled: true,
    hapticsEnabled: true,
    autoCross: true,
    whispersEnabled: false,
    whisperPromptShown: false,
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

function sanitizeDrafts(
  rawDrafts: unknown,
  maxTileExclusive: number,
  solvedSet: ReadonlySet<number>,
  expectedDims?: TileDimensions,
): Record<number, string> {
  const clean: Record<number, string> = {};
  if (!isPlainObject(rawDrafts)) return clean;
  for (const [key, val] of Object.entries(rawDrafts)) {
    if (!DIGIT_KEY_RE.test(key)) continue;
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx >= maxTileExclusive) continue;
    if (solvedSet.has(idx)) continue;
    if (typeof val !== 'string') continue;
    const valid = expectedDims
      ? deserializeGrid(val, expectedDims.rows, expectedDims.cols) !== null
      : isValidDraftString(val);
    if (!valid) continue;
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
    const perfectTiles = sanitizeUniqueIndices(existing.perfectTiles, tileCount);
    return {
      checksum: piece.checksum,
      solvedTiles: allTileIndices,
      ...(perfectTiles.length > 0 ? { perfectTiles } : {}),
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
  const perfectTiles = sanitizeUniqueIndices(existing.perfectTiles, tileCount).filter((idx) =>
    solvedSet.has(idx),
  );
  const isNowComplete = tileCount > 0 && solvedTiles.length >= tileCount;
  const discoveredStories = isNowComplete
    ? Array.from({ length: storyCount }, (_, i) => i)
    : sanitizeUniqueIndices(existing.discoveredStories, storyCount);

  const drafts =
    checksumMatches && !isNowComplete
      ? sanitizeDrafts(existing.drafts, tileCount, solvedSet, getTileDimensions(piece))
      : {};
  const tileMistakes =
    checksumMatches && !isNowComplete
      ? sanitizeTileCounts(
          existing.tileMistakes,
          tileCount,
          solvedSet,
          getPieceMaxTileMistakes(piece),
        )
      : {};
  const tileHintsUsed =
    checksumMatches && !isNowComplete
      ? sanitizeTileCounts(existing.tileHintsUsed, tileCount, solvedSet, MAX_FREE_TILE_HINTS)
      : {};

  return {
    checksum: piece.checksum,
    solvedTiles,
    ...(perfectTiles.length > 0 ? { perfectTiles } : {}),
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
    obj.language === 'auto' || isSupportedLanguage(obj.language)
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
    whispersEnabled:
      typeof obj.whispersEnabled === 'boolean' ? obj.whispersEnabled : defaults.whispersEnabled,
    whisperPromptShown:
      typeof obj.whisperPromptShown === 'boolean'
        ? obj.whisperPromptShown
        : defaults.whisperPromptShown,
  };
}

function sanitizeRawPieceRecord(raw: unknown): PieceSaveRecord | null {
  if (!isPlainObject(raw)) return null;
  const obj = raw;
  if (typeof obj.checksum !== 'string') return null;
  const solvedTiles = sanitizeUniqueIndices(obj.solvedTiles, Number.MAX_SAFE_INTEGER);
  const discoveredStories = sanitizeUniqueIndices(obj.discoveredStories, Number.MAX_SAFE_INTEGER);
  const solvedSet = new Set(solvedTiles);
  const perfectTiles = sanitizeUniqueIndices(obj.perfectTiles, Number.MAX_SAFE_INTEGER).filter(
    (idx) => obj.completed === true || solvedSet.has(idx),
  );
  const drafts = sanitizeDrafts(obj.drafts, Number.MAX_SAFE_INTEGER, solvedSet);
  const tileMistakes = sanitizeTileCounts(
    obj.tileMistakes,
    Number.MAX_SAFE_INTEGER,
    solvedSet,
    MAX_ALLOWED_TILE_MISTAKES,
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
    ...(perfectTiles.length > 0 ? { perfectTiles } : {}),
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
      ...(obj.atelierPackOwned === true ? { atelierPackOwned: true } : {}),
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
