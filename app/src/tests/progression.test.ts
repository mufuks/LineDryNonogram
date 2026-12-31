import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { ManifestData, PieceData } from '../types/portfolio';
import {
  computeRooftopJournalStats,
  computeSeasonSummary,
  computeUnlockedPieceIds,
  getActivePieceId,
  getNewlyDiscoveredStories,
  getPieceAccessState,
  getSecretAccessState,
  isPiecePerfect,
  pickNextUnsolvedTile,
} from '../engine/progression';
import { getDisplayMetadata } from '../ui/pieceDisplay';
import { createDefaultSaveState, type StorageAdapter } from '../state/persistence';
import { GameStore } from '../state/gameStore';

const PORTFOLIO_ROOT = path.resolve(__dirname, '../../../portfolio');

function loadRealManifest(): ManifestData {
  return JSON.parse(fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8')) as ManifestData;
}

function loadRealPiece(id: string): PieceData {
  return JSON.parse(
    fs.readFileSync(path.join(PORTFOLIO_ROOT, 'season-01', `${id}.json`), 'utf-8'),
  ) as PieceData;
}

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    async getItem(key) {
      return map.get(key) ?? null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
    async removeItem(key) {
      map.delete(key);
    },
  };
}

describe('progression, spoiler-free copy gating, and replay isolation', () => {
  const manifest = loadRealManifest();

  it('unlocks pieces sequentially starting at mem-10 (orderIndex 1) with 2-small-per-giant pacing', () => {
    const save = createDefaultSaveState('tr');
    const unlocked0 = computeUnlockedPieceIds(manifest, save);

    expect(Array.from(unlocked0)).toEqual(['mem-10']);
    expect(getPieceAccessState(manifest, save, 'mem-10')).toBe('active');
    expect(getPieceAccessState(manifest, save, 'mem-01')).toBe('locked');
    expect(getPieceAccessState(manifest, save, 'runner-01')).toBe('locked');
    expect(getPieceAccessState(manifest, save, 'family-carpet-06')).toBe('locked');
    expect(getActivePieceId(manifest, save)).toBe('mem-10');

    // Complete mem-10 -> unlocks runner-01 (symmetric • ■ • cadence: giant centered between 2 memories)
    save.pieces['mem-10'] = {
      checksum: manifest.pieces[0]!.checksum,
      solvedTiles: [0],
      discoveredStories: [0],
      completed: true,
      completedAt: '2026-12-28T10:00:00.000Z',
      drafts: {},
    };

    const unlocked1 = computeUnlockedPieceIds(manifest, save);
    expect(unlocked1.has('mem-10')).toBe(true);
    expect(unlocked1.has('runner-01')).toBe(true);
    expect(unlocked1.has('mem-01')).toBe(false);
    expect(getPieceAccessState(manifest, save, 'mem-10')).toBe('completed');
    expect(getPieceAccessState(manifest, save, 'runner-01')).toBe('active');
    expect(getActivePieceId(manifest, save)).toBe('runner-01');
  });

  it('enforces 3-stage spoiler-free display metadata across locked, active, and completed pieces (Review Focus #4)', () => {
    const save = createDefaultSaveState('tr');

    // 1. Locked parlor carpet piece (orderIndex 26): never leaks title or subtitle
    const familyEntry = manifest.pieces.find((p) => p.id === 'family-carpet-06')!;
    const lockedTr = getDisplayMetadata(manifest, familyEntry, save, 'tr');
    const lockedEn = getDisplayMetadata(manifest, familyEntry, save, 'en');
    const lockedDe = getDisplayMetadata(manifest, familyEntry, save, 'de');
    expect(lockedTr.title).toBe('Bekleyen Bohça #26');
    expect(lockedEn.title).toBe('Unclaimed Bundle #26');
    expect(lockedDe.title).toBe('Offenes Bündel #26');
    expect(lockedTr.showRealArtwork).toBe(false);
    expect(lockedTr.showHemTicket).toBe(false);

    // Unlock up through folded-rug-04 (orderIndex 11)
    for (const p of manifest.pieces) {
      if (p.orderIndex < 11) {
        save.pieces[p.id] = {
          checksum: p.checksum,
          solvedTiles: Array.from({ length: p.tileCount }, (_, i) => i),
          discoveredStories: [],
          completed: true,
          drafts: {},
        };
      }
    }

    // 2a. Unlocked unfinished giant textile: real title, masked progress subtitle (no spoilers!)
    const foldedEntry = manifest.pieces.find((p) => p.id === 'folded-rug-04')!;
    const activeGiantTr = getDisplayMetadata(manifest, foldedEntry, save, 'tr', 1);
    const activeGiantEn = getDisplayMetadata(manifest, foldedEntry, save, 'en', 1);
    expect(activeGiantTr.title).toBe('Kıvrık Köşeli Kilim');
    expect(activeGiantTr.subtitle.toLowerCase()).not.toContain('anahtar');
    expect(activeGiantTr.subtitle.toLowerCase()).not.toContain('zarf');
    expect(activeGiantTr.subtitle).toContain('40×60');
    expect(activeGiantEn.title).toBe('Turned-Corner Kilim');
    expect(activeGiantEn.subtitle.toLowerCase()).not.toContain('key');
    expect(activeGiantEn.subtitle.toLowerCase()).not.toContain('envelope');
    expect(activeGiantTr.showRealArtwork).toBe(true);
    expect(activeGiantTr.showHemTicket).toBe(false);

    // 2b. Unlocked unsolved 10x10 memory (mem-01 is Memory #2 after completing mem-10 & runner-01)
    const memSave = createDefaultSaveState('tr');
    const runnerEntry = manifest.pieces.find((p) => p.id === 'runner-01')!;
    memSave.pieces['mem-10'] = {
      checksum: manifest.pieces[0]!.checksum,
      solvedTiles: [0],
      discoveredStories: [0],
      completed: true,
      drafts: {},
    };
    memSave.pieces['runner-01'] = {
      checksum: runnerEntry.checksum,
      solvedTiles: Array.from({ length: runnerEntry.tileCount }, (_, i) => i),
      discoveredStories: [],
      completed: true,
      drafts: {},
    };
    const mem01Entry = manifest.pieces.find((p) => p.id === 'mem-01')!;
    const activeMemTr = getDisplayMetadata(manifest, mem01Entry, memSave, 'tr');
    const activeMemEn = getDisplayMetadata(manifest, mem01Entry, memSave, 'en');
    expect(activeMemTr.title).toBe('Hatıra #2');
    expect(activeMemTr.title.toLowerCase()).not.toContain('sinema');
    expect(activeMemEn.title).toBe('Memory #2');
    expect(activeMemEn.title.toLowerCase()).not.toContain('cinema');
    expect(activeMemTr.showRealArtwork).toBe(false);
    expect(activeMemTr.showHemTicket).toBe(false);

    // 3. Completed memory reveals real title, real subtitle, and hemTicket
    memSave.pieces['mem-01'] = {
      checksum: mem01Entry.checksum,
      solvedTiles: [0],
      discoveredStories: [0],
      completed: true,
      drafts: {},
    };
    const doneMemTr = getDisplayMetadata(manifest, mem01Entry, memSave, 'tr');
    expect(doneMemTr.title).toBe('Yazlık Sinema Bileti');
    expect(doneMemTr.subtitle).toBe('Cebinden çıkan bilet');
    expect(doneMemTr.showRealArtwork).toBe(true);
    expect(doneMemTr.showHemTicket).toBe(true);
  });

  it('triggers multi-tile storyDetails discovery only when all tiles of the group are solved', () => {
    const familyPiece = loadRealPiece('family-carpet-06');
    // Story group 1 (Parked House Slippers) spans tiles [33, 34]
    expect(getNewlyDiscoveredStories(familyPiece, [33], [])).toEqual([]);
    expect(getNewlyDiscoveredStories(familyPiece, [33, 34], [])).toEqual([1]);
    expect(getNewlyDiscoveredStories(familyPiece, [33, 34], [1])).toEqual([]);
    // Story group 0 (Concrete Pillar Cutout) is single tile [4]
    expect(getNewlyDiscoveredStories(familyPiece, [4, 33, 34], [1])).toEqual([0]);
  });

  it('picks drafted unsolved tile first, then lowest unsolved tile, and returns null when complete', () => {
    const folded = loadRealPiece('folded-rug-04');
    expect(pickNextUnsolvedTile(folded, undefined)).toBe(0);
    expect(
      pickNextUnsolvedTile(folded, {
        checksum: folded.checksum,
        solvedTiles: [0, 1],
        discoveredStories: [],
        completed: false,
        drafts: { 7: '1' + '0'.repeat(99) },
      }),
    ).toBe(7);
    expect(
      pickNextUnsolvedTile(folded, {
        checksum: folded.checksum,
        solvedTiles: Array.from({ length: folded.tiles.length }, (_, i) => i),
        discoveredStories: [],
        completed: true,
        drafts: {},
      }),
    ).toBeNull();
  });

  it('keeps replay isolated from saved progress and computes accurate season summary (Review Focus #4)', async () => {
    const mem10 = loadRealPiece('mem-10');
    const runner01 = loadRealPiece('runner-01');
    const mem01 = loadRealPiece('mem-01');
    const initial = createDefaultSaveState('en');
    initial.pieces['mem-10'] = {
      checksum: mem10.checksum,
      solvedTiles: [0],
      discoveredStories: [0],
      completed: true,
      completedAt: '2026-12-28T09:00:00.000Z',
      drafts: {},
    };
    initial.pieces['runner-01'] = {
      checksum: runner01.checksum,
      solvedTiles: Array.from({ length: runner01.tiles.length }, (_, i) => i),
      discoveredStories: [0, 1],
      completed: true,
      completedAt: '2026-12-28T09:30:00.000Z',
      drafts: {},
    };

    const store = new GameStore(manifest, initial, createMemoryStorage());

    // Solving mem-01 normally completes it and unlocks mem-11 (orderIndex 4)
    const solveResult = store.markTileSolved(mem01, 0, false);
    expect(solveResult.pieceJustCompleted).toBe(true);
    expect(solveResult.newlyDiscoveredStories).toEqual([0]);
    expect(solveResult.nextUnlockedPieceId).toBe('mem-11');

    const completedAtBefore = store.getState().pieces['mem-01']?.completedAt;
    expect(completedAtBefore).toBeTruthy();

    // Replaying mem-01 never regresses progress or re-triggers completion
    const replayResult = store.markTileSolved(mem01, 0, true);
    expect(replayResult.pieceJustCompleted).toBe(false);
    expect(replayResult.newlyDiscoveredStories).toEqual([]);
    expect(replayResult.nextUnlockedPieceId).toBeNull();
    expect(store.getState().pieces['mem-01']?.completed).toBe(true);
    expect(store.getState().pieces['mem-01']?.completedAt).toBe(completedAtBefore);

    const summary = computeSeasonSummary(manifest, store.getState());
    expect(summary.completedPieces).toBe(3);
    expect(summary.totalPieces).toBe(28);
    expect(summary.solvedTiles).toBe(26);
    expect(summary.totalTiles).toBe(299);
    expect(summary.isSeasonComplete).toBe(false);

    // Out-of-bounds tileIndex guard (Review #6): invalid index must not mark cat-rug-02 solved
    const catRug02 = loadRealPiece('cat-rug-02');
    const badRes = store.markTileSolved(catRug02, 999, false);
    expect(badRes.pieceJustCompleted).toBe(false);
    expect(store.getState().pieces['cat-rug-02']?.solvedTiles ?? []).toEqual([]);
  });

  it('tracks zero-mistake perfect tiles/pieces and computes Rooftop Journal statistics cleanly', () => {
    const mem10 = loadRealPiece('mem-10');
    const runner01 = loadRealPiece('runner-01');
    const mem01 = loadRealPiece('mem-01');
    const secret01 = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'secrets/secret-01.json'), 'utf-8'),
    ) as PieceData;

    const store = new GameStore(manifest, createDefaultSaveState('tr'), createMemoryStorage());

    // Solve mem-10 with 0 mistakes -> earns perfect tile + perfect piece!
    store.markTileSolved(mem10, 0, false, { mistakes: 0 });
    expect(isPiecePerfect(manifest.pieces[0]!, store.getState().pieces['mem-10'])).toBe(true);

    // Solve runner-01 tile 0 with 1 mistake (not perfect), tile 1 with 0 mistakes (perfect)
    store.markTileSolved(runner01, 0, false, { mistakes: 1 });
    store.markTileSolved(runner01, 1, false, { mistakes: 0 });
    expect(store.getState().pieces['runner-01']?.perfectTiles).toEqual([1]);

    // Replay runner-01 tile 0 cleanly with 0 mistakes -> upgrades tile 0 into perfectTiles!
    const upgradeRes = store.markTileSolved(runner01, 0, true, { mistakes: 0 });
    expect(upgradeRes.pieceJustCompleted).toBe(false);
    expect(store.getState().pieces['runner-01']?.perfectTiles).toEqual([0, 1]);

    // Replaying an already-perfect tile with mistakes must NEVER revoke its earned perfect badge
    store.markTileSolved(mem10, 0, true, { mistakes: 2 });
    expect(store.getState().pieces['mem-10']?.perfectTiles).toEqual([0]);

    // Solve mem-01 with 1 mistake -> completed, NOT perfect
    store.markTileSolved(mem01, 0, false, { mistakes: 1 });
    const mem01Entry = manifest.pieces.find((p) => p.id === 'mem-01')!;
    expect(isPiecePerfect(mem01Entry, store.getState().pieces['mem-01'])).toBe(false);

    // Solve secret-01 with 0 mistakes -> perfect secret!
    store.unlockSecret('secret-01');
    store.markTileSolved(secret01, 0, false, { mistakes: 0 });

    const storyCounts = new Map<string, number>([
      ['mem-10', mem10.storyDetails.length],
      ['runner-01', runner01.storyDetails.length],
      ['mem-01', mem01.storyDetails.length],
    ]);
    const stats = computeRooftopJournalStats(manifest, store.getState(), storyCounts);
    expect(stats.completedPieces).toBe(2);
    expect(stats.totalPieces).toBe(28);
    expect(stats.solvedTiles).toBe(4);
    expect(stats.totalTiles).toBe(299);
    expect(stats.solvedSecrets).toBe(1);
    expect(stats.totalSecrets).toBe(10);
    expect(stats.perfectTiles).toBe(3); // mem-10[0] + runner-01[0,1]
    expect(stats.perfectPieces).toBe(1); // mem-10 only (mem-01 had 1 mistake)
    expect(stats.perfectSecrets).toBe(1); // secret-01
    const runnerStories = store.getState().pieces['runner-01']?.discoveredStories.length ?? 0;
    expect(stats.discoveredStories).toBe(2 + runnerStories); // mem-10 + mem-01 + any story uncovered on runner-01 tiles 0..1
    expect(stats.totalStories).toBe(
      mem10.storyDetails.length + runner01.storyDetails.length + mem01.storyDetails.length,
    );
    expect(stats.isSeasonComplete).toBe(false);
  });

  it('unlocks all 10 Balcony Secrets immediately as active when atelierPackOwned is true while preserving completed state', () => {
    const save = createDefaultSaveState('tr');
    expect(getSecretAccessState(save, 'secret-01', manifest)).toBe('locked');
    expect(getSecretAccessState(save, 'secret-10', manifest)).toBe('locked');

    save.atelierPackOwned = true;
    for (const secret of manifest.secrets ?? []) {
      expect(getSecretAccessState(save, secret.id, manifest)).toBe('active');
    }

    const secret01 = manifest.secrets![0]!;
    save.pieces[secret01.id] = {
      checksum: secret01.checksum,
      solvedTiles: [0],
      discoveredStories: [],
      completed: true,
      drafts: {},
    };
    expect(getSecretAccessState(save, 'secret-01', manifest)).toBe('completed');
    expect(getSecretAccessState(save, 'secret-02', manifest)).toBe('active');
  });

  it('auto-unlocks secret-10 for free on Season 1 completion, preserves partial progress, and tracks 4-tile flawless completion', () => {
    const save = createDefaultSaveState('tr');
    const tvEntry = manifest.secrets!.find((s) => s.id === 'secret-10')!;

    // Before Season 1 complete: locked
    expect(getSecretAccessState(save, 'secret-10', manifest)).toBe('locked');

    // Defensive partial progress (e.g. solved tile or draft without unlockedSecrets) keeps it active
    save.pieces['secret-10'] = {
      checksum: tvEntry.checksum,
      solvedTiles: [0],
      discoveredStories: [0],
      completed: false,
      drafts: {},
    };
    expect(getSecretAccessState(save, 'secret-10', manifest)).toBe('active');

    // Fresh save completing Season 1 (all 28 pieces) auto-unlocks secret-10 while secret-01 stays locked
    const seasonDoneSave = createDefaultSaveState('en');
    for (const p of manifest.pieces) {
      seasonDoneSave.pieces[p.id] = {
        checksum: p.checksum,
        solvedTiles: Array.from({ length: p.tileCount }, (_, i) => i),
        discoveredStories: [],
        completed: true,
        drafts: {},
      };
    }
    expect(getSecretAccessState(seasonDoneSave, 'secret-10', manifest)).toBe('active');
    expect(getSecretAccessState(seasonDoneSave, 'secret-01', manifest)).toBe('locked');

    // Solving 3/4 tiles is not completed; solving 4/4 with all perfect tiles earns perfectSecrets
    const tvPiece = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'secrets/secret-10.json'), 'utf-8'),
    ) as PieceData;
    const store = new GameStore(manifest, seasonDoneSave, createMemoryStorage());
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const res = store.markTileSolved(tvPiece, tIdx, false, { mistakes: 0 });
      expect(res.pieceJustCompleted).toBe(false);
      expect(res.newlyDiscoveredStories).toEqual([tIdx]);
      expect(getSecretAccessState(store.getState(), 'secret-10', manifest)).toBe('active');
    }
    const finalRes = store.markTileSolved(tvPiece, 3, false, { mistakes: 0 });
    expect(finalRes.pieceJustCompleted).toBe(true);
    expect(finalRes.newlyDiscoveredStories).toEqual([3]);
    expect(getSecretAccessState(store.getState(), 'secret-10', manifest)).toBe('completed');
    expect(computeRooftopJournalStats(manifest, store.getState()).perfectSecrets).toBe(1);
  });

  it('masks multi-tile secret-10 title with live progress while incomplete and reveals real title & hem ticket upon completion', () => {
    const tvEntry = manifest.secrets!.find((s) => s.id === 'secret-10')!;

    // 1. Locked: spoiler-free title + multi-tile locked subtitle (30x30, NOT 15x15)
    const lockedSave = createDefaultSaveState('tr');
    const lockedMeta = getDisplayMetadata(manifest, tvEntry, lockedSave, 'tr');
    expect(lockedMeta.title).toBe('Balkon Sırrı #10');
    expect(lockedMeta.subtitle).toContain('30×30');
    expect(lockedMeta.subtitle).not.toContain('15×15');
    expect(lockedMeta.showHemTicket).toBe(false);

    // 2. Active (2/4 solved): spoiler-free title + 30x30 progress subtitle
    const activeSave = createDefaultSaveState('en');
    activeSave.unlockedSecrets = ['secret-10'];
    activeSave.pieces['secret-10'] = {
      checksum: tvEntry.checksum,
      solvedTiles: [0, 1],
      discoveredStories: [0, 1],
      completed: false,
      drafts: {},
    };
    const activeMeta = getDisplayMetadata(manifest, tvEntry, activeSave, 'en', 4);
    expect(activeMeta.title).toBe('Balcony Secret #10');
    expect(activeMeta.title.toLowerCase()).not.toContain('tv');
    expect(activeMeta.subtitle).toContain('30×30');
    expect(activeMeta.subtitle).toContain('2/4');
    expect(activeMeta.showHemTicket).toBe(false);

    // 3. Completed (4/4): full reveal + hem ticket
    activeSave.pieces['secret-10'].solvedTiles = [0, 1, 2, 3];
    activeSave.pieces['secret-10'].completed = true;
    const doneMeta = getDisplayMetadata(manifest, tvEntry, activeSave, 'tr', 4);
    expect(doneMeta.title).toBe("90'lar Renkli Televizyon");
    expect(doneMeta.showRealArtwork).toBe(true);
    expect(doneMeta.showHemTicket).toBe(true);
  });

  it('keeps multi-tile secret unlock copy strictly spoiler-free across en, tr, and de (never leaks #28 title)', async () => {
    const { t } = await import('../i18n/strings');
    const forbidden = ['geyikli', 'stag', 'hirsch', 'tapestry', 'teppich'];
    for (const lang of ['en', 'tr', 'de'] as const) {
      const body = t(lang, 'secretUnlockMultiBody', { dims: '30×30', total: 4 }).toLowerCase();
      const noAdBody = t(lang, 'secretUnlockMultiNoAdBody', { dims: '30×30', total: 4 }).toLowerCase();
      for (const word of forbidden) {
        expect(body, `${lang} secretUnlockMultiBody leaked "${word}"`).not.toContain(word);
        expect(noAdBody, `${lang} secretUnlockMultiNoAdBody leaked "${word}"`).not.toContain(word);
      }
    }
  });
});
