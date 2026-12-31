import { formatGridDims } from '../engine/nonogram';
import {
  getMemoryOrdinal,
  getPieceAccessState,
  getSecretAccessState,
} from '../engine/progression';
import { t } from '../i18n/strings';
import type { Language, ManifestData, ManifestPieceEntry } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';

export interface PieceDisplayMetadata {
  title: string;
  subtitle: string;
  showRealArtwork: boolean;
  showHemTicket: boolean;
}

export function getDisplayMetadata(
  manifest: ManifestData,
  entry: ManifestPieceEntry,
  save: SaveStateV1,
  lang: Language,
  totalStoryGroups?: number,
): PieceDisplayMetadata {
  if (entry.kind === 'secret') {
    const access = getSecretAccessState(save, entry.id, manifest);
    if (access === 'completed') {
      return {
        title: entry.title[lang],
        subtitle: entry.subtitle[lang],
        showRealArtwork: true,
        showHemTicket: true,
      };
    }
    if (entry.tileCount > 1) {
      const dims = formatGridDims(entry.dimensions.width, entry.dimensions.height);
      if (access === 'active') {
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
          title: t(lang, 'secretSilhouetteTitle', { order: entry.orderIndex }),
          subtitle,
          showRealArtwork: false,
          showHemTicket: false,
        };
      }
      return {
        title: t(lang, 'secretSilhouetteTitle', { order: entry.orderIndex }),
        subtitle: t(lang, 'secretMultiSilhouetteSubtitle', {
          dims,
          total: entry.tileCount,
        }),
        showRealArtwork: false,
        showHemTicket: false,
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
    const dims = formatGridDims(entry.dimensions.width, entry.dimensions.height);
    return {
      title: t(lang, 'unsolvedMemoryTitle', { ordinal: getMemoryOrdinal(manifest, entry.id) }),
      subtitle: t(lang, 'unsolvedMemorySubtitle', { dims }),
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
