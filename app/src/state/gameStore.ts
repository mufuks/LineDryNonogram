import {
  MAX_FREE_TILE_HINTS,
  MAX_TILE_MISTAKES,
  serializeGrid,
  type Grid10,
} from '../engine/nonogram';
import { getNewlyDiscoveredStories } from '../engine/progression';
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
      .catch(() => {
        // Keep store resilient even if storage fails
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

  ensurePieceReconciled(piece: PieceData): PieceSaveRecord {
    const existing = this.state.pieces[piece.id];
    const reconciled = reconcilePieceRecord(piece, existing);
    const hadExisting = existing !== undefined;
    const changed =
      hadExisting &&
      (existing.checksum !== reconciled.checksum ||
        existing.completed !== reconciled.completed ||
        existing.solvedTiles.length !== reconciled.solvedTiles.length ||
        existing.discoveredStories.length !== reconciled.discoveredStories.length ||
        Object.keys(existing.drafts).length !== Object.keys(reconciled.drafts).length ||
        Object.keys(existing.tileMistakes ?? {}).length !==
          Object.keys(reconciled.tileMistakes ?? {}).length ||
        Object.keys(existing.tileHintsUsed ?? {}).length !==
          Object.keys(reconciled.tileHintsUsed ?? {}).length);

    if (changed) {
      this.state = {
        ...this.state,
        updatedAt: new Date().toISOString(),
        pieces: {
          ...this.state.pieces,
          [piece.id]: reconciled,
        },
      };
      this.emit();
      void this.enqueueImmediateSave();
    }
    return reconciled;
  }

  saveDraftDebounced(piece: PieceData, tileIndex: number, grid: Grid10): void {
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) return;
    const record = reconcilePieceRecord(piece, this.state.pieces[piece.id]);
    if (record.completed || record.solvedTiles.includes(tileIndex)) return;

    const encoded = serializeGrid(grid);
    if (record.drafts[tileIndex] === encoded) return;

    const nextRecord: PieceSaveRecord = {
      ...record,
      drafts: {
        ...record.drafts,
        [tileIndex]: encoded,
      },
    };

    this.state = {
      ...this.state,
      updatedAt: new Date().toISOString(),
      pieces: {
        ...this.state.pieces,
        [piece.id]: nextRecord,
      },
    };
    this.emit();
    this.scheduleDebouncedSave();
  }

  saveTileMistakes(piece: PieceData, tileIndex: number, mistakes: number): void {
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) return;
    const record = reconcilePieceRecord(piece, this.state.pieces[piece.id]);
    if (record.completed || record.solvedTiles.includes(tileIndex)) return;

    const nextMistakes = { ...(record.tileMistakes ?? {}) };
    if (mistakes >= 1 && mistakes <= MAX_TILE_MISTAKES) {
      if (nextMistakes[tileIndex] === mistakes) return;
      nextMistakes[tileIndex] = mistakes;
    } else {
      if (!(tileIndex in nextMistakes)) return;
      delete nextMistakes[tileIndex];
    }

    const nextRecord: PieceSaveRecord = {
      ...record,
      ...(Object.keys(nextMistakes).length > 0
        ? { tileMistakes: nextMistakes }
        : { tileMistakes: undefined }),
    };
    if (nextRecord.tileMistakes === undefined) {
      delete nextRecord.tileMistakes;
    }

    this.state = {
      ...this.state,
      updatedAt: new Date().toISOString(),
      pieces: {
        ...this.state.pieces,
        [piece.id]: nextRecord,
      },
    };
    this.emit();
    void this.enqueueImmediateSave();
  }

  saveTileHintsUsed(piece: PieceData, tileIndex: number, hintsUsed: number): void {
    if (!Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) return;
    const record = reconcilePieceRecord(piece, this.state.pieces[piece.id]);
    if (record.completed || record.solvedTiles.includes(tileIndex)) return;

    const nextHints = { ...(record.tileHintsUsed ?? {}) };
    if (hintsUsed >= 1 && hintsUsed <= MAX_FREE_TILE_HINTS) {
      if (nextHints[tileIndex] === hintsUsed) return;
      nextHints[tileIndex] = hintsUsed;
    } else {
      if (!(tileIndex in nextHints)) return;
      delete nextHints[tileIndex];
    }

    const nextRecord: PieceSaveRecord = {
      ...record,
      ...(Object.keys(nextHints).length > 0
        ? { tileHintsUsed: nextHints }
        : { tileHintsUsed: undefined }),
    };
    if (nextRecord.tileHintsUsed === undefined) {
      delete nextRecord.tileHintsUsed;
    }

    this.state = {
      ...this.state,
      updatedAt: new Date().toISOString(),
      pieces: {
        ...this.state.pieces,
        [piece.id]: nextRecord,
      },
    };
    this.emit();
    void this.enqueueImmediateSave();
  }

  clearDraft(
    piece: PieceData,
    tileIndex: number,
    options?: { resetMistakes?: boolean; resetHints?: boolean },
  ): void {
    const resetMistakes = options?.resetMistakes ?? false;
    const resetHints = options?.resetHints ?? false;
    const record = this.state.pieces[piece.id];
    const hasDraft = Boolean(record && tileIndex in record.drafts);
    const hasMistakes = Boolean(resetMistakes && record?.tileMistakes && tileIndex in record.tileMistakes);
    const hasHints = Boolean(resetHints && record?.tileHintsUsed && tileIndex in record.tileHintsUsed);
    if (!record || (!hasDraft && !hasMistakes && !hasHints)) return;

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

    if (resetHints) {
      const nextHints = { ...(record.tileHintsUsed ?? {}) };
      delete nextHints[tileIndex];
      if (Object.keys(nextHints).length > 0) {
        updatedRecord.tileHintsUsed = nextHints;
      } else {
        delete updatedRecord.tileHintsUsed;
      }
    }

    this.state = {
      ...this.state,
      updatedAt: new Date().toISOString(),
      pieces: {
        ...this.state.pieces,
        [piece.id]: updatedRecord,
      },
    };
    this.emit();
    this.scheduleDebouncedSave();
  }

  markTileSolved(piece: PieceData, tileIndex: number, isReplay: boolean): TileSolvedOutcome {
    if (isReplay || !Number.isInteger(tileIndex) || tileIndex < 0 || tileIndex >= piece.tiles.length) {
      return {
        newlyDiscoveredStories: [],
        pieceJustCompleted: false,
        nextUnlockedPieceId: null,
      };
    }

    const record = this.ensurePieceReconciled(piece);
    if (record.completed || record.solvedTiles.includes(tileIndex)) {
      return {
        newlyDiscoveredStories: [],
        pieceJustCompleted: false,
        nextUnlockedPieceId: null,
      };
    }

    const nextSolved = [...record.solvedTiles, tileIndex].sort((a, b) => a - b);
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

    this.state = {
      ...this.state,
      updatedAt: nowIso,
      pieces: {
        ...this.state.pieces,
        [piece.id]: nextRecord,
      },
    };

    let nextUnlockedPieceId: string | null = null;
    if (pieceJustCompleted && piece.kind !== 'secret') {
      const ordered = [...this.manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);
      const currentIdx = ordered.findIndex((p) => p.id === piece.id);
      if (currentIdx >= 0 && currentIdx + 1 < ordered.length) {
        nextUnlockedPieceId = ordered[currentIdx + 1]!.id;
      }
    }

    this.emit();
    void this.enqueueImmediateSave();

    return {
      newlyDiscoveredStories,
      pieceJustCompleted,
      nextUnlockedPieceId,
    };
  }

  isSecretUnlocked(secretId: string): boolean {
    return (
      Boolean(this.state.pieces[secretId]?.completed) ||
      Boolean(this.state.unlockedSecrets?.includes(secretId))
    );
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

  async resetAllProgress(options?: { includeSecrets?: boolean }): Promise<void> {
    const keepSettings = this.state.settings;
    const includeSecrets = options?.includeSecrets ?? false;
    const fresh = createDefaultSaveState(keepSettings.language);
    if (includeSecrets) {
      this.state = {
        ...fresh,
        settings: keepSettings,
      };
    } else {
      // Preserve permanently ad-unlocked balcony secrets & non-season piece records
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
