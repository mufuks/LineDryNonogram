import type { PlannedWhisper, WhisperTargetKind } from '../engine/whispers';
import type { Language, ManifestData } from '../types/portfolio';
import { t } from './strings';

export interface FormattedWhisper {
  id: number;
  at: Date;
  title: string;
  body: string;
  targetKind: WhisperTargetKind;
  pieceId?: string;
  focusSlotX?: number;
}

function resolveGiantTitle(
  manifest: ManifestData,
  pieceId: string | undefined,
  lang: Language,
): string | null {
  if (!pieceId) return null;
  const entry = manifest.pieces.find((p) => p.id === pieceId);
  if (!entry || entry.kind !== 'giant_textile') return null;
  return entry.title[lang] ?? entry.title.en ?? null;
}

export function formatPlannedWhisper(
  planned: PlannedWhisper,
  manifest: ManifestData,
  lang: Language,
): FormattedWhisper {
  let title: string;
  let body: string;

  switch (planned.kind) {
    case 'giant_draft': {
      const giantTitle = resolveGiantTitle(manifest, planned.pieceId, lang);
      if (giantTitle) {
        title = t(lang, 'whisperGiantDraftTitle');
        body = t(lang, 'whisperGiantDraftBody', { title: giantTitle });
      } else {
        title = t(lang, 'whisperWorkbenchDraftTitle');
        body = t(lang, 'whisperWorkbenchDraftBody');
      }
      break;
    }
    case 'giant_progress': {
      const giantTitle = resolveGiantTitle(manifest, planned.pieceId, lang);
      if (
        giantTitle &&
        planned.solvedCount !== undefined &&
        planned.totalTiles !== undefined &&
        planned.totalTiles > 0
      ) {
        title = t(lang, 'whisperGiantProgressTitle', { title: giantTitle });
        body = t(lang, 'whisperGiantProgressBody', {
          solved: planned.solvedCount,
          total: planned.totalTiles,
        });
      } else {
        title = t(lang, 'whisperBundleTitle');
        body = t(lang, 'whisperBundleBody');
      }
      break;
    }
    case 'workbench_draft':
      title = t(lang, 'whisperWorkbenchDraftTitle');
      body = t(lang, 'whisperWorkbenchDraftBody');
      break;
    case 'balcony_secret':
      title = t(lang, 'whisperSecretTitle');
      body = t(lang, 'whisperSecretBody');
      break;
    case 'closing_breeze':
      title = t(lang, 'whisperClosingTitle');
      body = t(lang, 'whisperClosingBody');
      break;
    case 'rooftop_bundle':
    default:
      title = t(lang, 'whisperBundleTitle');
      body = t(lang, 'whisperBundleBody');
      break;
  }

  return {
    id: planned.id,
    at: planned.at,
    title,
    body,
    targetKind: planned.targetKind,
    ...(planned.pieceId !== undefined ? { pieceId: planned.pieceId } : {}),
    ...(planned.focusSlotX !== undefined ? { focusSlotX: planned.focusSlotX } : {}),
  };
}

export function formatPlannedWhispers(
  plannedList: readonly PlannedWhisper[],
  manifest: ManifestData,
  lang: Language,
): FormattedWhisper[] {
  return plannedList.map((item) => formatPlannedWhisper(item, manifest, lang));
}
