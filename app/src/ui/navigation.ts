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
    return { screen: 'home', focusSlotX: entry.slotPosition };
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
    return { screen: 'home', focusSlotX: entry.slotPosition };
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
    return { screen: 'home', focusPieceId: currentRoute.pieceId };
  }
  return null;
}
