import type { ManifestData, ManifestPieceEntry } from '../types/portfolio';
import type { PieceSaveRecord, SaveStateV1 } from '../types/save';
import { extractDraftTileIndices } from './drafts';
import {
  computeSeasonSummary,
  computeSecretSummary,
  computeUnlockedPieceIds,
  getActivePieceId,
  getOrderedPieces,
  getSecretAccessState,
} from './progression';

export const WHISPER_ID_FIRST = 1001;
export const WHISPER_ID_CLOSING = 1002;
export const WHISPER_ID_DEBUG = 1099;

export const WHISPER_FIRST_DELAY_DAYS = 3;
export const WHISPER_CLOSING_DELAY_DAYS = 10;
export const WHISPER_QUIET_HOUR = 19;

export type WhisperKind =
  | 'giant_draft'
  | 'giant_progress'
  | 'workbench_draft'
  | 'balcony_secret'
  | 'rooftop_bundle'
  | 'closing_breeze';

export type WhisperTargetKind = 'piece' | 'secret' | 'rooftop';

export interface PlannedWhisper {
  id: number;
  at: Date;
  kind: WhisperKind;
  targetKind: WhisperTargetKind;
  pieceId?: string;
  focusSlotX?: number;
  solvedCount?: number;
  totalTiles?: number;
}

const NON_EMPTY_CELL_RE = /[12]/;

function hasActiveUnsolvedDraft(
  record: PieceSaveRecord | undefined,
  tileCount: number,
): boolean {
  if (!record || record.completed) return false;
  const solvedSet = new Set(record.solvedTiles);
  const indices = extractDraftTileIndices(record.drafts, tileCount);
  for (const idx of indices) {
    if (solvedSet.has(idx)) continue;
    const raw = record.drafts[idx];
    if (typeof raw === 'string' && NON_EMPTY_CELL_RE.test(raw)) {
      return true;
    }
  }
  return false;
}

export function computeQuietEveningDate(
  now: Date,
  daysAhead: number,
  quietHour: number = WHISPER_QUIET_HOUR,
): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysAhead,
    quietHour,
    0,
    0,
    0,
  );
}

function getOrderedSecrets(manifest: ManifestData): ManifestPieceEntry[] {
  return [...(manifest.secrets ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
}

function selectPrimaryWhisper(
  manifest: ManifestData,
  save: SaveStateV1,
): Omit<PlannedWhisper, 'id' | 'at'> | null {
  const season = computeSeasonSummary(manifest, save);
  const secretsSummary = computeSecretSummary(manifest, save);
  const allSecretsSolved = secretsSummary.solvedSecrets >= secretsSummary.totalSecrets;

  if (season.isSeasonComplete && allSecretsSolved) {
    return null;
  }

  const orderedPieces = getOrderedPieces(manifest);
  const orderedSecrets = getOrderedSecrets(manifest);
  const activePieceId = getActivePieceId(manifest, save);
  const activeEntry = orderedPieces.find((p) => p.id === activePieceId);
  const activeRecord = activeEntry ? save.pieces[activeEntry.id] : undefined;

  // Priority 1 & 2: Active incomplete giant textile with draft or partial progress
  if (activeEntry && activeEntry.kind === 'giant_textile' && !activeRecord?.completed) {
    const solvedCount = Math.min(activeRecord?.solvedTiles.length ?? 0, activeEntry.tileCount);
    if (hasActiveUnsolvedDraft(activeRecord, activeEntry.tileCount)) {
      return {
        kind: 'giant_draft',
        targetKind: 'piece',
        pieceId: activeEntry.id,
        solvedCount,
        totalTiles: activeEntry.tileCount,
      };
    }
    if (solvedCount > 0) {
      return {
        kind: 'giant_progress',
        targetKind: 'piece',
        pieceId: activeEntry.id,
        solvedCount,
        totalTiles: activeEntry.tileCount,
      };
    }
  }

  // Priority 3: Any unlocked, incomplete non-giant (memory or unlocked secret) with a non-blank draft
  const unlockedIds = computeUnlockedPieceIds(manifest, save);
  for (const entry of orderedPieces) {
    if (entry.kind === 'giant_textile') continue;
    if (!unlockedIds.has(entry.id)) continue;
    if (hasActiveUnsolvedDraft(save.pieces[entry.id], entry.tileCount)) {
      return {
        kind: 'workbench_draft',
        targetKind: 'piece',
        pieceId: entry.id,
      };
    }
  }
  for (const secret of orderedSecrets) {
    if (getSecretAccessState(save, secret.id, manifest) !== 'active') continue;
    if (hasActiveUnsolvedDraft(save.pieces[secret.id], secret.tileCount)) {
      return {
        kind: 'workbench_draft',
        targetKind: 'secret',
        pieceId: secret.id,
        focusSlotX: secret.slotPosition,
      };
    }
  }

  // Priority 4: Explicitly unlocked or partially-solved Balcony Secret, or Season 1 done with unsolved secrets remaining
  // (Avoids letting Atelier Pack's blanket secret access hijack Season 1 piece #1 before the player engages a secret)
  const engagedUnsolvedSecret = orderedSecrets.find((s) => {
    const engaged =
      (save.unlockedSecrets?.includes(s.id) ?? false) ||
      (save.pieces[s.id]?.solvedTiles.length ?? 0) > 0;
    return engaged && getSecretAccessState(save, s.id, manifest) === 'active';
  });
  if (engagedUnsolvedSecret) {
    return {
      kind: 'balcony_secret',
      targetKind: 'secret',
      pieceId: engagedUnsolvedSecret.id,
      focusSlotX: engagedUnsolvedSecret.slotPosition,
    };
  }
  if (season.isSeasonComplete && !allSecretsSolved) {
    // Prefer an already-active secret (e.g. free Season-1 gift secret-10, or lowest-order for Atelier Pack owners)
    const nextSecret =
      orderedSecrets.find((s) => getSecretAccessState(save, s.id, manifest) === 'active') ??
      orderedSecrets.find((s) => getSecretAccessState(save, s.id, manifest) !== 'completed');
    if (nextSecret) {
      return {
        kind: 'balcony_secret',
        targetKind: 'secret',
        pieceId: nextSecret.id,
        focusSlotX: nextSecret.slotPosition,
      };
    }
  }

  // Priority 5: Waiting active piece on the rooftop line (spoiler-free)
  return {
    kind: 'rooftop_bundle',
    targetKind: activeEntry ? 'piece' : 'rooftop',
    ...(activeEntry ? { pieceId: activeEntry.id } : {}),
  };
}

export function planRooftopWhispers(
  manifest: ManifestData,
  save: SaveStateV1,
  now: Date = new Date(),
): PlannedWhisper[] {
  const primary = selectPrimaryWhisper(manifest, save);
  if (!primary) return [];

  const firstAt = computeQuietEveningDate(now, WHISPER_FIRST_DELAY_DAYS);
  const closingAt = computeQuietEveningDate(now, WHISPER_CLOSING_DELAY_DAYS);

  const firstWhisper: PlannedWhisper = {
    id: WHISPER_ID_FIRST,
    at: firstAt,
    ...primary,
  };

  const closingWhisper: PlannedWhisper = {
    id: WHISPER_ID_CLOSING,
    at: closingAt,
    kind: 'closing_breeze',
    targetKind: primary.targetKind,
    ...(primary.pieceId !== undefined ? { pieceId: primary.pieceId } : {}),
    ...(primary.focusSlotX !== undefined ? { focusSlotX: primary.focusSlotX } : {}),
  };

  return [firstWhisper, closingWhisper];
}
