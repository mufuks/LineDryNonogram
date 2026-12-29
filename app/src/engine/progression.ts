import { t } from '../i18n/strings';
import { extractDraftTileIndices } from '../state/persistence';
import type { Language, ManifestData, ManifestPieceEntry, PieceData } from '../types/portfolio';
import type { PieceSaveRecord, SaveStateV1 } from '../types/save';

export type PieceAccessState = 'locked' | 'active' | 'completed';

export interface PieceDisplayMetadata {
  title: string;
  subtitle: string;
  showRealArtwork: boolean;
  showHemTicket: boolean;
}

export interface SeasonSummary {
  completedPieces: number;
  totalPieces: number;
  solvedTiles: number;
  totalTiles: number;
  isSeasonComplete: boolean;
}

function getOrderedPieces(manifest: ManifestData): ManifestPieceEntry[] {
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

function getMemoryOrdinal(manifest: ManifestData, pieceId: string): number {
  const orderedMemories = getOrderedPieces(manifest).filter((p) => p.kind === 'memory');
  const idx = orderedMemories.findIndex((p) => p.id === pieceId);
  return idx >= 0 ? idx + 1 : 1;
}

export function getSecretAccessState(
  save: SaveStateV1,
  secretId: string,
): PieceAccessState {
  if (save.pieces[secretId]?.completed) return 'completed';
  if (save.unlockedSecrets?.includes(secretId)) return 'active';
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

export function getDisplayMetadata(
  manifest: ManifestData,
  entry: ManifestPieceEntry,
  save: SaveStateV1,
  lang: Language,
  totalStoryGroups?: number,
): PieceDisplayMetadata {
  if (entry.kind === 'secret') {
    const access = getSecretAccessState(save, entry.id);
    if (access === 'completed') {
      return {
        title: entry.title[lang],
        subtitle: entry.subtitle[lang],
        showRealArtwork: true,
        showHemTicket: true,
      };
    }
    return {
      title: t(lang, 'secretSilhouetteTitle', { order: entry.orderIndex }),
      subtitle: t(lang, 'secretSilhouetteSubtitle'),
      showRealArtwork: false,
      showHemTicket: false,
    };
  }

  const access = getPieceAccessState(manifest, save, entry.id);

  if (access === 'locked') {
    return {
      title: t(lang, 'lockedBundleTitle', { order: entry.orderIndex }),
      subtitle: t(lang, 'lockedBundleSubtitle'),
      showRealArtwork: false,
      showHemTicket: false,
    };
  }

  if (access === 'completed') {
    return {
      title: entry.title[lang],
      subtitle: entry.subtitle[lang],
      showRealArtwork: true,
      showHemTicket: true,
    };
  }

  // Unlocked & in-progress
  if (entry.kind === 'memory') {
    return {
      title: t(lang, 'unsolvedMemoryTitle', { ordinal: getMemoryOrdinal(manifest, entry.id) }),
      subtitle: t(lang, 'unsolvedMemorySubtitle'),
      showRealArtwork: false,
      showHemTicket: false,
    };
  }

  const record = save.pieces[entry.id];
  const solvedCount = Math.min(record?.solvedTiles.length ?? 0, entry.tileCount);
  const foundStories = record?.discoveredStories.length ?? 0;

  const subtitle =
    totalStoryGroups !== undefined && totalStoryGroups > 0
      ? t(lang, 'activeGiantSubtitleWithStories', {
          width: entry.dimensions.width,
          height: entry.dimensions.height,
          solved: solvedCount,
          total: entry.tileCount,
          found: Math.min(foundStories, totalStoryGroups),
          stories: totalStoryGroups,
        })
      : t(lang, 'activeGiantSubtitle', {
          width: entry.dimensions.width,
          height: entry.dimensions.height,
          solved: solvedCount,
          total: entry.tileCount,
        });

  return {
    title: entry.title[lang],
    subtitle,
    showRealArtwork: true,
    showHemTicket: false,
  };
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
