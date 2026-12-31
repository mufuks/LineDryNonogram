import type { ManifestData, ManifestPieceEntry, PieceData } from '../types/portfolio';
import type { PieceSaveRecord, SaveStateV1 } from '../types/save';
import { extractDraftTileIndices } from './drafts';

export type PieceAccessState = 'locked' | 'active' | 'completed';

export interface SeasonSummary {
  completedPieces: number;
  totalPieces: number;
  solvedTiles: number;
  totalTiles: number;
  isSeasonComplete: boolean;
}

export interface RooftopJournalStats extends SeasonSummary {
  solvedSecrets: number;
  totalSecrets: number;
  discoveredStories: number;
  totalStories: number;
  perfectTiles: number;
  perfectPieces: number;
  perfectSecrets: number;
}

export function getOrderedPieces(manifest: ManifestData): ManifestPieceEntry[] {
  return [...manifest.pieces].sort((a, b) => a.orderIndex - b.orderIndex);
}

export function findManifestEntry(
  manifest: ManifestData,
  pieceId: string,
): ManifestPieceEntry | undefined {
  return (
    manifest.pieces.find((p) => p.id === pieceId) ??
    manifest.secrets?.find((s) => s.id === pieceId)
  );
}

export function getNextPieceId(manifest: ManifestData, pieceId: string): string | null {
  const ordered = getOrderedPieces(manifest);
  const currentIdx = ordered.findIndex((p) => p.id === pieceId);
  if (currentIdx >= 0 && currentIdx + 1 < ordered.length) {
    return ordered[currentIdx + 1]!.id;
  }
  return null;
}

export function computeUnlockedPieceIds(manifest: ManifestData, save: SaveStateV1): Set<string> {
  const ordered = getOrderedPieces(manifest);
  const unlocked = new Set<string>();

  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i]!;
    const record = save.pieces[entry.id];
    const hasProgress = Boolean(
      record && (record.completed || record.solvedTiles.length > 0 || Object.keys(record.drafts).length > 0),
    );

    if (i === 0 || hasProgress) {
      unlocked.add(entry.id);
      continue;
    }

    const prev = ordered[i - 1]!;
    if (save.pieces[prev.id]?.completed) {
      unlocked.add(entry.id);
    }
  }

  return unlocked;
}

export function getPieceAccessState(
  manifest: ManifestData,
  save: SaveStateV1,
  pieceId: string,
  precomputedUnlocked?: ReadonlySet<string>,
): PieceAccessState {
  if (save.pieces[pieceId]?.completed) return 'completed';
  const unlocked = precomputedUnlocked ?? computeUnlockedPieceIds(manifest, save);
  return unlocked.has(pieceId) ? 'active' : 'locked';
}

export function getActivePieceId(manifest: ManifestData, save: SaveStateV1): string {
  const ordered = getOrderedPieces(manifest);
  const unlocked = computeUnlockedPieceIds(manifest, save);
  for (const entry of ordered) {
    if (unlocked.has(entry.id) && !save.pieces[entry.id]?.completed) {
      return entry.id;
    }
  }
  return ordered[ordered.length - 1]?.id ?? ordered[0]?.id ?? '';
}

export function getMemoryOrdinal(manifest: ManifestData, pieceId: string): number {
  const orderedMemories = getOrderedPieces(manifest).filter((p) => p.kind === 'memory');
  const idx = orderedMemories.findIndex((p) => p.id === pieceId);
  return idx >= 0 ? idx + 1 : 1;
}

export function getSecretAccessState(
  save: SaveStateV1,
  secretId: string,
  manifest?: ManifestData,
): PieceAccessState {
  const rec = save.pieces[secretId];
  if (rec?.completed) return 'completed';
  if (save.atelierPackOwned === true || save.unlockedSecrets?.includes(secretId)) return 'active';
  if (rec && (rec.solvedTiles.length > 0 || Object.keys(rec.drafts).length > 0)) return 'active';
  if (manifest) {
    const entry = manifest.secrets?.find((s) => s.id === secretId);
    if (entry?.unlockWithSeasonComplete && computeSeasonSummary(manifest, save).isSeasonComplete) {
      return 'active';
    }
  }
  return 'locked';
}

export function computeSecretSummary(
  manifest: ManifestData,
  save: SaveStateV1,
): { solvedSecrets: number; totalSecrets: number } {
  const secrets = manifest.secrets ?? [];
  let solvedSecrets = 0;
  for (const s of secrets) {
    if (save.pieces[s.id]?.completed) solvedSecrets += 1;
  }
  return { solvedSecrets, totalSecrets: secrets.length };
}

export function getNewlyDiscoveredStories(
  piece: PieceData,
  solvedTiles: number[],
  alreadyDiscovered: number[],
): number[] {
  const solvedSet = new Set(solvedTiles);
  const discoveredSet = new Set(alreadyDiscovered);
  const newlyFound: number[] = [];

  for (let i = 0; i < piece.storyDetails.length; i++) {
    if (discoveredSet.has(i)) continue;
    const detail = piece.storyDetails[i]!;
    if (detail.tiles.length > 0 && detail.tiles.every((tileIdx) => solvedSet.has(tileIdx))) {
      newlyFound.push(i);
    }
  }

  return newlyFound;
}

export function pickNextUnsolvedTile(
  piece: PieceData,
  record?: PieceSaveRecord,
): number | null {
  const solvedSet = new Set(record?.solvedTiles ?? []);

  // Prioritize an unsolved tile with a saved in-progress draft
  const draftedIndices = extractDraftTileIndices(record?.drafts, piece.tiles.length).filter(
    (idx) => !solvedSet.has(idx),
  );
  if (draftedIndices.length > 0) {
    return draftedIndices[0]!;
  }

  for (const tile of piece.tiles) {
    if (!solvedSet.has(tile.index)) {
      return tile.index;
    }
  }

  return null;
}

export function computeSeasonSummary(manifest: ManifestData, save: SaveStateV1): SeasonSummary {
  let completedPieces = 0;
  let solvedTiles = 0;

  for (const entry of manifest.pieces) {
    const rec = save.pieces[entry.id];
    if (!rec) continue;
    if (rec.completed) {
      completedPieces += 1;
      solvedTiles += entry.tileCount;
    } else {
      const clamped = Math.min(rec.solvedTiles.length, entry.tileCount);
      solvedTiles += clamped;
    }
  }

  return {
    completedPieces,
    totalPieces: manifest.totalPieces,
    solvedTiles,
    totalTiles: manifest.totalTiles,
    isSeasonComplete: completedPieces >= manifest.totalPieces && manifest.totalPieces > 0,
  };
}

export function isPiecePerfect(
  entry: Pick<ManifestPieceEntry, 'tileCount'>,
  record?: PieceSaveRecord,
): boolean {
  if (!record?.completed || entry.tileCount <= 0) return false;
  return (record.perfectTiles?.length ?? 0) >= entry.tileCount;
}

export function computeRooftopJournalStats(
  manifest: ManifestData,
  save: SaveStateV1,
  storyCountsByPieceId?: ReadonlyMap<string, number>,
): RooftopJournalStats {
  const season = computeSeasonSummary(manifest, save);
  const secrets = computeSecretSummary(manifest, save);

  let discoveredStories = 0;
  let totalStories = 0;
  let perfectTiles = 0;
  let perfectPieces = 0;
  let perfectSecrets = 0;

  for (const entry of manifest.pieces) {
    const rec = save.pieces[entry.id];
    const storyTotal = storyCountsByPieceId?.get(entry.id) ?? 0;
    totalStories += storyTotal;
    if (!rec) continue;

    const rawFound = rec.discoveredStories.length;
    discoveredStories += storyTotal > 0 ? Math.min(rawFound, storyTotal) : rawFound;
    perfectTiles += Math.min(rec.perfectTiles?.length ?? 0, entry.tileCount);
    if (isPiecePerfect(entry, rec)) {
      perfectPieces += 1;
    }
  }

  for (const secret of manifest.secrets ?? []) {
    if (isPiecePerfect(secret, save.pieces[secret.id])) {
      perfectSecrets += 1;
    }
  }

  return {
    ...season,
    ...secrets,
    discoveredStories,
    totalStories,
    perfectTiles,
    perfectPieces,
    perfectSecrets,
  };
}
