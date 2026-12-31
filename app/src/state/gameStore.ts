import {
  getPieceMaxTileMistakes,
  MAX_FREE_TILE_HINTS,
  serializeGrid,
  type PuzzleGrid,
} from '../engine/nonogram';
import { getNewlyDiscoveredStories, getNextPieceId } from '../engine/progression';
import type { ManifestData, PieceData } from '../types/portfolio';
import type { PieceSaveRecord, SaveStateV1, UserSettings } from '../types/save';
import {
  createDefaultSaveState,
  reconcilePieceRecord,
  saveStateNow,
  type StorageAdapter,
} from './persistence';

export interface TileSolvedOutcome {
  newlyDiscoveredStories: number[];
  pieceJustCompleted: boolean;
  nextUnlockedPieceId: string | null;
}

function arraysEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function numberRecordEqual<T extends string | number>(
  a: Readonly<Record<number, T>> | undefined,
  b: Readonly<Record<number, T>> | undefined,
): boolean {
  const recA = (a ?? {}) as Record<string, T>;
  const recB = (b ?? {}) as Record<string, T>;
  const keysA = Object.keys(recA);
  const keysB = Object.keys(recB);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!Object.prototype.hasOwnProperty.call(recB, k) || recA[k] !== recB[k]) return false;
  }
  return true;
}

function pieceRecordsEqual(a: PieceSaveRecord, b: PieceSaveRecord): boolean {
  return (
    a.checksum === b.checksum &&
    a.completed === b.completed &&
    a.completedAt === b.completedAt &&
    arraysEqual(a.solvedTiles, b.solvedTiles) &&
    arraysEqual(a.perfectTiles ?? [], b.perfectTiles ?? []) &&
    arraysEqual(a.discoveredStories, b.discoveredStories) &&
    numberRecordEqual(a.drafts, b.drafts) &&
    numberRecordEqual(a.tileMistakes, b.tileMistakes) &&
    numberRecordEqual(a.tileHintsUsed, b.tileHintsUsed)
  );
}

export class GameStore {
  private readonly manifest: ManifestData;
  private readonly adapter: StorageAdapter;
  private state: SaveStateV1;
  private readonly listeners = new Set<(state: SaveStateV1) => void>();
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingWrite: Promise<void> = Promise.resolve();

  constructor(manifest: ManifestData, initialSave: SaveStateV1, adapter: StorageAdapter) {
    this.manifest = manifest;
    this.state = initialSave;
    this.adapter = adapter;
  }

  getState(): SaveStateV1 {
    return this.state;
  }

  subscribe(listener: (state: SaveStateV1) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private enqueueImmediateSave(): Promise<void> {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    const snapshot = this.state;
    this.pendingWrite = this.pendingWrite
      .then(() => saveStateNow(this.adapter, snapshot))
      .catch((err) => {
        if (import.meta.env?.DEV) {
          console.warn('Line Dry save write failed:', err);
        }
      });
    return this.pendingWrite;
  }

  private scheduleDebouncedSave(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.enqueueImmediateSave();
    }, 250);
  }

  private commitPiece(
    pieceId: string,
    record: PieceSaveRecord,
    saveMode: 'immediate' | 'debounced',
    updatedAt: string = new Date().toISOString(),
  ): void {
    this.state = {
      ...this.state,
      updatedAt,
      pieces: {
        ...this.state.pieces,
        [pieceId]: record,
      },
    };
    this.emit();
    if (saveMode === 'immediate') {
      void this.enqueueImmediateSave();
    } else {
      this.scheduleDebouncedSave();
    }
  }

  private setTileCounter(
    piece: PieceData,
    tileIndex: number,
    field: 'tileMistakes' | 'tileHintsUsed',
    value: number,
    maxValue: number,
  ): void {
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) return;
    const record = reconcilePieceRecord(piece, this.state.pieces[piece.id]);
    if (record.completed || record.solvedTiles.includes(tileIndex)) return;

    const nextMap = { ...(record[field] ?? {}) };
    if (value >= 1 && value <= maxValue) {
      if (nextMap[tileIndex] === value) return;
      nextMap[tileIndex] = value;
    } else {
      if (!(tileIndex in nextMap)) return;
      delete nextMap[tileIndex];
    }

    const nextRecord: PieceSaveRecord = { ...record };
    if (Object.keys(nextMap).length > 0) {
      nextRecord[field] = nextMap;
    } else {
      delete nextRecord[field];
    }

    this.commitPiece(piece.id, nextRecord, 'immediate');
  }

  ensurePieceReconciled(piece: PieceData): PieceSaveRecord {
    const existing = this.state.pieces[piece.id];
    const reconciled = reconcilePieceRecord(piece, existing);
    if (existing !== undefined && !pieceRecordsEqual(existing, reconciled)) {
      this.commitPiece(piece.id, reconciled, 'immediate');
    }
    return reconciled;
  }

  saveDraftDebounced(piece: PieceData, tileIndex: number, grid: PuzzleGrid): void {
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) return;
    const record = reconcilePieceRecord(piece, this.state.pieces[piece.id]);
    if (record.completed || record.solvedTiles.includes(tileIndex)) return;

    const encoded = serializeGrid(grid);
    if (record.drafts[tileIndex] === encoded) return;

    this.commitPiece(
      piece.id,
      {
        ...record,
        drafts: {
          ...record.drafts,
          [tileIndex]: encoded,
        },
      },
      'debounced',
    );
  }

  saveTileMistakes(piece: PieceData, tileIndex: number, mistakes: number): void {
    this.setTileCounter(
      piece,
      tileIndex,
      'tileMistakes',
      mistakes,
      getPieceMaxTileMistakes(piece, piece.tiles[tileIndex]),
    );
  }

  saveTileHintsUsed(piece: PieceData, tileIndex: number, hintsUsed: number): void {
    this.setTileCounter(piece, tileIndex, 'tileHintsUsed', hintsUsed, MAX_FREE_TILE_HINTS);
  }

  clearDraft(
    piece: PieceData,
    tileIndex: number,
    options?: { resetMistakes?: boolean },
  ): void {
    const resetMistakes = options?.resetMistakes ?? false;
    const record = this.state.pieces[piece.id];
    const hasDraft = Boolean(record && tileIndex in record.drafts);
    const hasMistakes = Boolean(
      resetMistakes && record?.tileMistakes && tileIndex in record.tileMistakes,
    );
    if (!record || (!hasDraft && !hasMistakes)) return;

    const nextDrafts = { ...record.drafts };
    delete nextDrafts[tileIndex];

    const updatedRecord: PieceSaveRecord = {
      ...record,
      drafts: nextDrafts,
    };

    if (resetMistakes) {
      const nextMistakes = { ...(record.tileMistakes ?? {}) };
      delete nextMistakes[tileIndex];
      if (Object.keys(nextMistakes).length > 0) {
        updatedRecord.tileMistakes = nextMistakes;
      } else {
        delete updatedRecord.tileMistakes;
      }
    }

    this.commitPiece(piece.id, updatedRecord, 'debounced');
  }

  markTileSolved(
    piece: PieceData,
    tileIndex: number,
    isReplay: boolean,
    options?: { mistakes?: number },
  ): TileSolvedOutcome {
    const emptyOutcome: TileSolvedOutcome = {
      newlyDiscoveredStories: [],
      pieceJustCompleted: false,
      nextUnlockedPieceId: null,
    };
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) {
      return emptyOutcome;
    }

    const isFlawless = (options?.mistakes ?? 0) === 0;
    const record = this.ensurePieceReconciled(piece);

    if (isReplay) {
      // Allow players to earn the zero-mistake badge on replay without revoking earned badges or re-triggering ceremonies
      const alreadySolved = record.completed || record.solvedTiles.includes(tileIndex);
      const existingPerfect = record.perfectTiles ?? [];
      if (isFlawless && alreadySolved && !existingPerfect.includes(tileIndex)) {
        const nextPerfect = [...existingPerfect, tileIndex].sort((a, b) => a - b);
        this.commitPiece(piece.id, { ...record, perfectTiles: nextPerfect }, 'immediate');
      }
      return emptyOutcome;
    }

    if (record.completed || record.solvedTiles.includes(tileIndex)) {
      return emptyOutcome;
    }

    const nextSolved = [...record.solvedTiles, tileIndex].sort((a, b) => a - b);
    const existingPerfect = record.perfectTiles ?? [];
    const nextPerfect =
      isFlawless && !existingPerfect.includes(tileIndex)
        ? [...existingPerfect, tileIndex].sort((a, b) => a - b)
        : existingPerfect;
    const newlyDiscoveredStories = getNewlyDiscoveredStories(
      piece,
      nextSolved,
      record.discoveredStories,
    );
    const nextDiscovered = [...record.discoveredStories, ...newlyDiscoveredStories].sort(
      (a, b) => a - b,
    );

    const nextDrafts = { ...record.drafts };
    delete nextDrafts[tileIndex];
    const nextMistakes = { ...(record.tileMistakes ?? {}) };
    delete nextMistakes[tileIndex];
    const nextHints = { ...(record.tileHintsUsed ?? {}) };
    delete nextHints[tileIndex];

    const pieceJustCompleted = nextSolved.length >= piece.tiles.length;
    const nowIso = new Date().toISOString();

    const nextRecord: PieceSaveRecord = {
      checksum: piece.checksum,
      solvedTiles: nextSolved,
      ...(nextPerfect.length > 0 ? { perfectTiles: nextPerfect } : {}),
      discoveredStories: nextDiscovered,
      completed: pieceJustCompleted,
      ...(pieceJustCompleted ? { completedAt: nowIso } : {}),
      drafts: pieceJustCompleted ? {} : nextDrafts,
      ...(!pieceJustCompleted && Object.keys(nextMistakes).length > 0
        ? { tileMistakes: nextMistakes }
        : {}),
      ...(!pieceJustCompleted && Object.keys(nextHints).length > 0
        ? { tileHintsUsed: nextHints }
        : {}),
    };

    const nextUnlockedPieceId =
      pieceJustCompleted && piece.kind !== 'secret'
        ? getNextPieceId(this.manifest, piece.id)
        : null;

    this.commitPiece(piece.id, nextRecord, 'immediate', nowIso);

    return {
      newlyDiscoveredStories,
      pieceJustCompleted,
      nextUnlockedPieceId,
    };
  }

  unlockSecret(secretId: string): void {
    if (!secretId) return;
    const current = this.state.unlockedSecrets ?? [];
    if (current.includes(secretId)) return;
    this.state = {
      ...this.state,
      updatedAt: new Date().toISOString(),
      unlockedSecrets: [...current, secretId],
    };
    this.emit();
    void this.enqueueImmediateSave();
  }

  async updateSettings(patch: Partial<UserSettings>): Promise<void> {
    this.state = {
      ...this.state,
      updatedAt: new Date().toISOString(),
      settings: {
        ...this.state.settings,
        ...patch,
      },
    };
    this.emit();
    await this.enqueueImmediateSave();
  }

  async setAtelierPackOwned(owned: boolean): Promise<void> {
    if (Boolean(this.state.atelierPackOwned) === owned) return;
    const nextState: SaveStateV1 = {
      ...this.state,
      updatedAt: new Date().toISOString(),
    };
    if (owned) {
      nextState.atelierPackOwned = true;
    } else {
      delete nextState.atelierPackOwned;
    }
    this.state = nextState;
    this.emit();
    await this.enqueueImmediateSave();
  }

  async completeAllForDebug(loadedPieces?: readonly PieceData[]): Promise<void> {
    const pieceMap = new Map<string, PieceData>();
    for (const piece of loadedPieces ?? []) {
      pieceMap.set(piece.id, piece);
    }

    const nowIso = new Date().toISOString();
    const nextPieces: Record<string, PieceSaveRecord> = { ...this.state.pieces };
    const allEntries = [...this.manifest.pieces, ...(this.manifest.secrets ?? [])];
    for (const entry of allEntries) {
      const loaded = pieceMap.get(entry.id);
      const tileCount = loaded ? loaded.tiles.length : entry.tileCount;
      const storyCount = loaded ? loaded.storyDetails.length : 0;
      nextPieces[entry.id] = {
        checksum: loaded?.checksum ?? entry.checksum,
        solvedTiles: Array.from({ length: tileCount }, (_, i) => i),
        perfectTiles: Array.from({ length: tileCount }, (_, i) => i),
        discoveredStories: Array.from({ length: storyCount }, (_, i) => i),
        completed: true,
        completedAt: nowIso,
        drafts: {},
      };
    }

    const allSecretIds = (this.manifest.secrets ?? []).map((s) => s.id);
    this.state = {
      ...this.state,
      updatedAt: nowIso,
      pieces: nextPieces,
      ...(allSecretIds.length > 0 ? { unlockedSecrets: allSecretIds } : {}),
    };
    this.emit();
    await this.enqueueImmediateSave();
  }

  async resetAllProgress(options?: {
    includeSecrets?: boolean;
    resetWhisperPrompt?: boolean;
  }): Promise<void> {
    const keepSettings: UserSettings = options?.resetWhisperPrompt
      ? { ...this.state.settings, whisperPromptShown: false }
      : this.state.settings;
    const keepAtelier = this.state.atelierPackOwned === true;
    const includeSecrets = options?.includeSecrets ?? false;
    const fresh = createDefaultSaveState(keepSettings.language);
    if (includeSecrets) {
      this.state = {
        ...fresh,
        settings: keepSettings,
        ...(keepAtelier ? { atelierPackOwned: true } : {}),
      };
    } else {
      // Preserve permanently ad-unlocked balcony secrets, paid Atelier Pack, & non-season piece records
      const seasonPieceIds = new Set(this.manifest.pieces.map((p) => p.id));
      const keptPieces: Record<string, PieceSaveRecord> = {};
      for (const [id, rec] of Object.entries(this.state.pieces)) {
        if (!seasonPieceIds.has(id)) {
          keptPieces[id] = rec;
        }
      }
      this.state = {
        ...fresh,
        settings: keepSettings,
        pieces: keptPieces,
        ...(this.state.unlockedSecrets && this.state.unlockedSecrets.length > 0
          ? { unlockedSecrets: [...this.state.unlockedSecrets] }
          : {}),
        ...(keepAtelier ? { atelierPackOwned: true } : {}),
      };
    }
    this.emit();
    await this.enqueueImmediateSave();
  }

  notifyLocaleChange(): void {
    if (this.state.settings.language === 'auto') {
      this.emit();
    }
  }

  async flush(): Promise<void> {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
      await this.enqueueImmediateSave();
    } else {
      await this.pendingWrite;
    }
  }
}
