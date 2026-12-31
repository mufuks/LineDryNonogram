import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeQuietEveningDate,
  planRooftopWhispers,
  WHISPER_CLOSING_DELAY_DAYS,
  WHISPER_FIRST_DELAY_DAYS,
  WHISPER_ID_CLOSING,
  WHISPER_ID_FIRST,
  WHISPER_QUIET_HOUR,
} from '../engine/whispers';
import { formatPlannedWhisper, formatPlannedWhispers } from '../i18n/whisperFormatter';
import { createDefaultSaveState } from '../state/persistence';
import { SUPPORTED_LANGUAGES, type ManifestData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';

const PORTFOLIO_ROOT = path.resolve(__dirname, '../../../portfolio');
const MANIFEST = JSON.parse(
  fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
) as ManifestData;

function completePieceInSave(save: SaveStateV1, pieceId: string): void {
  const entry =
    MANIFEST.pieces.find((p) => p.id === pieceId) ??
    MANIFEST.secrets?.find((s) => s.id === pieceId);
  if (!entry) throw new Error(`Unknown piece ${pieceId}`);
  save.pieces[pieceId] = {
    checksum: entry.checksum,
    solvedTiles: Array.from({ length: entry.tileCount }, (_, i) => i),
    discoveredStories: [],
    completed: true,
    completedAt: '2026-12-30T12:00:00.000Z',
    drafts: {},
  };
}

function completeAllSeasonPieces(save: SaveStateV1): void {
  for (const piece of MANIFEST.pieces) {
    completePieceInSave(save, piece.id);
  }
}

function completeAllSecrets(save: SaveStateV1): void {
  const secretIds: string[] = [];
  for (const secret of MANIFEST.secrets ?? []) {
    secretIds.push(secret.id);
    completePieceInSave(save, secret.id);
  }
  save.unlockedSecrets = secretIds;
}

describe('pure rooftop whisper planner & quiet evening anchor', () => {
  it('anchors +3d and +10d whispers to 19:00 local time across late-night, morning, and year rollover edges', () => {
    const cases = [
      { now: new Date(2026, 11, 30, 0, 15, 0), d3: [2027, 0, 2], d10: [2027, 0, 9] },
      { now: new Date(2026, 11, 30, 8, 0, 0), d3: [2027, 0, 2], d10: [2027, 0, 9] },
      { now: new Date(2026, 11, 30, 18, 59, 0), d3: [2027, 0, 2], d10: [2027, 0, 9] },
      { now: new Date(2026, 11, 30, 19, 1, 0), d3: [2027, 0, 2], d10: [2027, 0, 9] },
      { now: new Date(2026, 11, 30, 23, 45, 0), d3: [2027, 0, 2], d10: [2027, 0, 9] },
    ];

    for (const c of cases) {
      const first = computeQuietEveningDate(c.now, WHISPER_FIRST_DELAY_DAYS);
      const closing = computeQuietEveningDate(c.now, WHISPER_CLOSING_DELAY_DAYS);

      expect([first.getFullYear(), first.getMonth(), first.getDate()]).toEqual(c.d3);
      expect(first.getHours()).toBe(WHISPER_QUIET_HOUR);
      expect(first.getMinutes()).toBe(0);
      expect(first.getSeconds()).toBe(0);

      expect([closing.getFullYear(), closing.getMonth(), closing.getDate()]).toEqual(c.d10);
      expect(closing.getHours()).toBe(WHISPER_QUIET_HOUR);
      expect(closing.getMinutes()).toBe(0);
      expect(closing.getTime()).toBeGreaterThan(first.getTime());
    }
  });

  it('returns an empty plan once all 28 Season 1 pieces and all 10 Balcony Secrets are complete', () => {
    const save = createDefaultSaveState('tr');
    completeAllSeasonPieces(save);
    completeAllSecrets(save);

    const planned = planRooftopWhispers(MANIFEST, save, new Date(2026, 11, 31, 14, 0, 0));
    expect(planned).toEqual([]);
  });

  it('prioritizes giant_draft (#1) when active giant textile has a non-blank unsolved draft', () => {
    const save = createDefaultSaveState('tr');
    completePieceInSave(save, 'mem-10'); // unlocks #2 runner-01 (giant_textile, 24 tiles)
    const runner = MANIFEST.pieces.find((p) => p.id === 'runner-01')!;
    save.pieces['runner-01'] = {
      checksum: runner.checksum,
      solvedTiles: [0, 1],
      discoveredStories: [],
      completed: false,
      drafts: { 2: '1' + '0'.repeat(99) },
    };

    const now = new Date(2026, 11, 31, 22, 30, 0);
    const planned = planRooftopWhispers(MANIFEST, save, now);

    expect(planned).toHaveLength(2);
    expect(planned[0]).toMatchObject({
      id: WHISPER_ID_FIRST,
      kind: 'giant_draft',
      targetKind: 'piece',
      pieceId: 'runner-01',
      solvedCount: 2,
      totalTiles: runner.tileCount,
    });
    expect(planned[1]).toMatchObject({
      id: WHISPER_ID_CLOSING,
      kind: 'closing_breeze',
      targetKind: 'piece',
      pieceId: 'runner-01',
    });
  });

  it('ignores blank drafts and drafts on already-solved tiles (Review Focus #1)', () => {
    const save = createDefaultSaveState('tr');
    completePieceInSave(save, 'mem-10');
    const runner = MANIFEST.pieces.find((p) => p.id === 'runner-01')!;
    save.pieces['runner-01'] = {
      checksum: runner.checksum,
      solvedTiles: [0, 1, 2],
      discoveredStories: [],
      completed: false,
      drafts: {
        0: '1'.repeat(100), // already solved tile -> ignore
        3: '0'.repeat(100), // blank all-zero draft -> ignore
      },
    };

    const planned = planRooftopWhispers(MANIFEST, save, new Date(2026, 11, 31, 10, 0, 0));
    expect(planned).toHaveLength(2);
    expect(planned[0]?.kind).toBe('giant_progress');
    expect(planned[0]?.solvedCount).toBe(3);
    expect(planned[0]?.totalTiles).toBe(runner.tileCount);

    // If solvedTiles is empty too, falls all the way back to rooftop_bundle
    save.pieces['runner-01'].solvedTiles = [];
    save.pieces['runner-01'].drafts = { 0: '0'.repeat(100) };
    const fallback = planRooftopWhispers(MANIFEST, save, new Date(2026, 11, 31, 10, 0, 0));
    expect(fallback[0]?.kind).toBe('rooftop_bundle');
    expect(fallback[0]?.pieceId).toBe('runner-01');
  });

  it('selects workbench_draft (#3) when an unlocked memory or secret has a non-blank draft', () => {
    const memSave = createDefaultSaveState('en');
    const mem10 = MANIFEST.pieces.find((p) => p.id === 'mem-10')!;
    memSave.pieces['mem-10'] = {
      checksum: mem10.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: '2' + '0'.repeat(99) },
    };
    const memPlanned = planRooftopWhispers(MANIFEST, memSave, new Date(2026, 11, 31, 11, 0, 0));
    expect(memPlanned[0]).toMatchObject({
      kind: 'workbench_draft',
      targetKind: 'piece',
      pieceId: 'mem-10',
    });

    const secSave = createDefaultSaveState('en');
    const secret01 = MANIFEST.secrets![0]!;
    secSave.unlockedSecrets = [secret01.id];
    secSave.pieces[secret01.id] = {
      checksum: secret01.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: '1' + '0'.repeat(224) },
    };
    const secPlanned = planRooftopWhispers(MANIFEST, secSave, new Date(2026, 11, 31, 11, 0, 0));
    expect(secPlanned[0]).toMatchObject({
      kind: 'workbench_draft',
      targetKind: 'secret',
      pieceId: secret01.id,
      focusSlotX: secret01.slotPosition,
    });
  });

  it('selects balcony_secret (#4) for unlocked unsolved secret or when Season 1 is done with remaining secrets', () => {
    const secret02 = MANIFEST.secrets![1]!;
    const unlockedSave = createDefaultSaveState('de');
    unlockedSave.unlockedSecrets = [secret02.id];
    const unlockedPlanned = planRooftopWhispers(
      MANIFEST,
      unlockedSave,
      new Date(2026, 11, 31, 15, 0, 0),
    );
    expect(unlockedPlanned[0]).toMatchObject({
      kind: 'balcony_secret',
      targetKind: 'secret',
      pieceId: secret02.id,
      focusSlotX: secret02.slotPosition,
    });

    // Free player completing Season 1 auto-unlocks secret-10 (free finale gift), so whispers point there first!
    const seasonDoneSave = createDefaultSaveState('tr');
    completeAllSeasonPieces(seasonDoneSave);
    const finaleSecret = MANIFEST.secrets!.find((s) => s.id === 'secret-10')!;
    const seasonDonePlanned = planRooftopWhispers(
      MANIFEST,
      seasonDoneSave,
      new Date(2026, 11, 31, 15, 0, 0),
    );
    expect(seasonDonePlanned).toHaveLength(2);
    expect(seasonDonePlanned[0]).toMatchObject({
      kind: 'balcony_secret',
      targetKind: 'secret',
      pieceId: finaleSecret.id,
      focusSlotX: finaleSecret.slotPosition,
    });

    // Once free secret-10 is completed, falls back to lowest-order remaining locked secret (secret-01)
    seasonDoneSave.pieces[finaleSecret.id] = {
      checksum: finaleSecret.checksum,
      solvedTiles: [0, 1, 2, 3],
      discoveredStories: [0, 1, 2, 3],
      completed: true,
      drafts: {},
    };
    const firstSecret = [...(MANIFEST.secrets ?? [])].sort((a, b) => a.orderIndex - b.orderIndex)[0]!;
    const afterFinalePlanned = planRooftopWhispers(
      MANIFEST,
      seasonDoneSave,
      new Date(2026, 11, 31, 15, 0, 0),
    );
    expect(afterFinalePlanned[0]).toMatchObject({
      kind: 'balcony_secret',
      targetKind: 'secret',
      pieceId: firstSecret.id,
      focusSlotX: firstSecret.slotPosition,
    });

    // Atelier Pack owner finishing Season 1 (all 10 secrets active) still sweeps from secret-01 onward
    const atelierSeasonDone = createDefaultSaveState('en');
    atelierSeasonDone.atelierPackOwned = true;
    completeAllSeasonPieces(atelierSeasonDone);
    const atelierPlanned = planRooftopWhispers(
      MANIFEST,
      atelierSeasonDone,
      new Date(2026, 11, 31, 15, 0, 0),
    );
    expect(atelierPlanned[0]).toMatchObject({
      kind: 'balcony_secret',
      targetKind: 'secret',
      pieceId: firstSecret.id,
      focusSlotX: firstSecret.slotPosition,
    });
  });

  it('recognizes partially solved multi-tile secret-10 as an engaged Priority 4 balcony secret without hijacking unstarted Atelier Pack saves', () => {
    const now = new Date(2026, 11, 31, 15, 0, 0);
    const finaleSecret = MANIFEST.secrets!.find((s) => s.id === 'secret-10')!;
    const save = createDefaultSaveState('tr');
    save.atelierPackOwned = true;
    save.pieces[finaleSecret.id] = {
      checksum: finaleSecret.checksum,
      solvedTiles: [0],
      discoveredStories: [0],
      completed: false,
      drafts: {},
    };

    const planned = planRooftopWhispers(MANIFEST, save, now);
    expect(planned[0]).toMatchObject({
      kind: 'balcony_secret',
      targetKind: 'secret',
      pieceId: finaleSecret.id,
      focusSlotX: finaleSecret.slotPosition,
    });
  });

  it('falls back to rooftop_bundle (#5) for a fresh unstarted save and never schedules more than 2 whispers', () => {
    const save = createDefaultSaveState('tr');
    const planned = planRooftopWhispers(MANIFEST, save, new Date(2026, 11, 31, 12, 0, 0));
    expect(planned).toHaveLength(2);
    expect(planned.map((p) => p.id)).toEqual([WHISPER_ID_FIRST, WHISPER_ID_CLOSING]);
    expect(planned[0]).toMatchObject({
      kind: 'rooftop_bundle',
      targetKind: 'piece',
      pieceId: 'mem-10',
    });
    expect(planned[1]?.kind).toBe('closing_breeze');
  });

  it('formats trilingual whispers spoiler-free for memories & secrets while showing active giant titles', () => {
    const runner = MANIFEST.pieces.find((p) => p.id === 'runner-01')!;
    const mem10 = MANIFEST.pieces.find((p) => p.id === 'mem-10')!;
    const secret01 = MANIFEST.secrets![0]!;

    const giantSave = createDefaultSaveState('tr');
    completePieceInSave(giantSave, 'mem-10');
    giantSave.pieces['runner-01'] = {
      checksum: runner.checksum,
      solvedTiles: [0, 1, 2, 3],
      discoveredStories: [],
      completed: false,
      drafts: {},
    };
    const giantPlan = planRooftopWhispers(MANIFEST, giantSave, new Date(2026, 11, 31, 10, 0, 0));

    const memSave = createDefaultSaveState('tr');
    memSave.pieces['mem-10'] = {
      checksum: mem10.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: '1' + '0'.repeat(99) },
    };
    const memPlan = planRooftopWhispers(MANIFEST, memSave, new Date(2026, 11, 31, 10, 0, 0));

    const secSave = createDefaultSaveState('tr');
    secSave.unlockedSecrets = [secret01.id];
    const secPlan = planRooftopWhispers(MANIFEST, secSave, new Date(2026, 11, 31, 10, 0, 0));

    const bundlePlan = planRooftopWhispers(
      MANIFEST,
      createDefaultSaveState('tr'),
      new Date(2026, 11, 31, 10, 0, 0),
    );

    for (const lang of SUPPORTED_LANGUAGES) {
      const formattedGiant = formatPlannedWhispers(giantPlan, MANIFEST, lang);
      expect(formattedGiant[0]!.title).toContain(runner.title[lang]);
      expect(formattedGiant[0]!.body).toContain(`4/${runner.tileCount}`);

      const formattedMem = formatPlannedWhispers(memPlan, MANIFEST, lang);
      for (const item of formattedMem) {
        expect(item.title).not.toContain(mem10.title[lang]);
        expect(item.body).not.toContain(mem10.title[lang]);
      }

      const formattedSec = formatPlannedWhispers(secPlan, MANIFEST, lang);
      for (const item of formattedSec) {
        expect(item.title).not.toContain(secret01.title[lang]);
        expect(item.body).not.toContain(secret01.title[lang]);
      }

      const formattedBundle = formatPlannedWhispers(bundlePlan, MANIFEST, lang);
      for (const item of formattedBundle) {
        expect(item.title).not.toContain(mem10.title[lang]);
        expect(item.body).not.toContain(mem10.title[lang]);
      }

      // Guard: even if giant_draft is passed a non-giant pieceId defensively, formatter never leaks its title
      const defensive = formatPlannedWhisper(
        {
          id: WHISPER_ID_FIRST,
          at: new Date(2027, 0, 3, 19, 0, 0),
          kind: 'giant_draft',
          targetKind: 'piece',
          pieceId: mem10.id,
        },
        MANIFEST,
        lang,
      );
      expect(defensive.title).not.toContain(mem10.title[lang]);
      expect(defensive.body).not.toContain(mem10.title[lang]);
    }
  });

  it('keeps engine/whispers.ts strictly pure (zero state/i18n/ui/capacitor imports)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../engine/whispers.ts'), 'utf-8');
    expect(src).not.toMatch(/from\s+['"]\.\.\/(state|i18n|ui|platform)\//);
    expect(src).not.toContain('@capacitor/');
  });

  it('does not hijack Season 1 piece #1 with balcony_secret solely because atelierPackOwned is true (Review Focus #5)', () => {
    const now = new Date(2026, 11, 31, 12, 0, 0);
    const freshOwned = createDefaultSaveState('tr');
    freshOwned.atelierPackOwned = true;

    const planned = planRooftopWhispers(MANIFEST, freshOwned, now);
    expect(planned).toHaveLength(2);
    expect(planned[0]).toMatchObject({
      kind: 'rooftop_bundle',
      targetKind: 'piece',
      pieceId: 'mem-10',
    });

    // If the Atelier Pack owner actively drafts a secret, Priority 3 (workbench_draft) DOES catch it
    const secret01 = MANIFEST.secrets![0]!;
    freshOwned.pieces[secret01.id] = {
      checksum: secret01.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: '1' + '0'.repeat(224) },
    };
    const draftedPlanned = planRooftopWhispers(MANIFEST, freshOwned, now);
    expect(draftedPlanned[0]).toMatchObject({
      kind: 'workbench_draft',
      targetKind: 'secret',
      pieceId: secret01.id,
      focusSlotX: secret01.slotPosition,
    });

    // Once Season 1 is 100% done, unsolved secrets surface via balcony_secret
    const seasonDoneOwned = createDefaultSaveState('tr');
    seasonDoneOwned.atelierPackOwned = true;
    completeAllSeasonPieces(seasonDoneOwned);
    const postSeason = planRooftopWhispers(MANIFEST, seasonDoneOwned, now);
    expect(postSeason[0]?.kind).toBe('balcony_secret');
  });
});
