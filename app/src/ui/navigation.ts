import { findManifestEntry } from '../engine/progression';
import type { ManifestData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import type { RouteState } from './router';

export function resolveSolveBackRoute(
  manifest: ManifestData,
  save: SaveStateV1,
  pieceId: string,
  isReplay: boolean = false,
): RouteState {
  const entry = findManifestEntry(manifest, pieceId);
  if (entry?.kind === 'secret') {
    return entry.tileCount > 1
      ? { screen: 'piece', pieceId }
      : { screen: 'home', focusSlotX: entry.slotPosition };
  }
  const isCompleted = Boolean(save.pieces[pieceId]?.completed);
  if (entry?.kind === 'memory' && (!isCompleted || !isReplay)) {
    // Unsolved memories (and first-solve completions returning directly to rooftop) go home;
    // completed memory replays return to the piece inspection view.
    if (!isCompleted) {
      return { screen: 'home', focusPieceId: pieceId };
    }
  }
  return { screen: 'piece', pieceId };
}

export function resolvePostRinseBackRoute(
  manifest: ManifestData,
  pieceId: string,
  isReplay: boolean,
): RouteState {
  const entry = findManifestEntry(manifest, pieceId);
  if (entry?.kind === 'secret') {
    return entry.tileCount > 1
      ? { screen: 'piece', pieceId }
      : { screen: 'home', focusSlotX: entry.slotPosition };
  }
  if (entry?.kind === 'memory' && !isReplay) {
    return { screen: 'home', focusPieceId: pieceId };
  }
  return { screen: 'piece', pieceId };
}

export function resolveAppBackRoute(
  currentRoute: RouteState,
  manifest: ManifestData,
  save: SaveStateV1,
): RouteState | null {
  if (currentRoute.screen === 'solve') {
    return resolveSolveBackRoute(manifest, save, currentRoute.pieceId, currentRoute.isReplay);
  }
  if (currentRoute.screen === 'piece') {
    const entry = findManifestEntry(manifest, currentRoute.pieceId);
    if (entry?.kind === 'secret') {
      return { screen: 'home', focusSlotX: entry.slotPosition };
    }
    return { screen: 'home', focusPieceId: currentRoute.pieceId };
  }
  return null;
}

export function shouldShowStoryDiscovery(
  piece: { kind: string; tileCount: number },
  newlyDiscoveredStories: readonly number[],
): boolean {
  return newlyDiscoveredStories.length > 0 && piece.tileCount > 1 && piece.kind !== 'memory';
}

export function shouldShowPieceHang(
  piece: { kind: string; tileCount: number },
  pieceJustCompleted: boolean,
  isReplay: boolean,
): boolean {
  if (pieceJustCompleted) return true;
  return piece.tileCount === 1 && (piece.kind === 'memory' || piece.kind === 'secret') && !isReplay;
}

export function computeSecretRevealScale(maxDim: number): number {
  return Math.max(3, Math.floor(108 / Math.max(1, maxDim)));
}

export function computeTimelapseStepMs(tileCount: number): number {
  return tileCount <= 8 ? 380 : 85;
}
