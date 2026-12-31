import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getSecretAccessState } from '../engine/progression';
import { detectDeviceLanguage, resolveLanguage, t } from '../i18n/strings';
import { isDebugBuildEnabled } from '../platform/debugMode';
import { GameStore } from '../state/gameStore';
import type { ManifestData, PieceData } from '../types/portfolio';
import {
  SAVE_STORAGE_KEY,
  createDefaultSaveState,
  loadSaveState,
  reconcilePieceRecord,
  saveStateNow,
  type StorageAdapter,
} from '../state/persistence';

const PORTFOLIO_ROOT = path.resolve(__dirname, '../../../portfolio');

function loadRealPiece(id: string): PieceData {
  return JSON.parse(
    fs.readFileSync(path.join(PORTFOLIO_ROOT, 'season-01', `${id}.json`), 'utf-8'),
  ) as PieceData;
}

function createMemoryStorage(initial?: Record<string, string>): StorageAdapter {
  const store = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    async getItem(key) {
      return store.get(key) ?? null;
    },
    async setItem(key, value) {
      store.set(key, value);
    },
    async removeItem(key) {
      store.delete(key);
    },
  };
}

describe('offline persistence & checksum resilience (Review Focus #3)', () => {
  const runner01 = loadRealPiece('runner-01');

  it('round-trips valid SaveStateV1 through StorageAdapter', async () => {
    const adapter = createMemoryStorage();
    const state = createDefaultSaveState('tr');
    state.settings.autoCross = false;
    state.pieces['runner-01'] = {
      checksum: runner01.checksum,
      solvedTiles: [0, 3],
      discoveredStories: [0],
      completed: false,
      drafts: { 2: '1'.repeat(100) },
    };

    await saveStateNow(adapter, state);
    const loaded = await loadSaveState(adapter, 'en');

    expect(loaded.schemaVersion).toBe(1);
    expect(loaded.settings.language).toBe('tr');
    expect(loaded.settings.autoCross).toBe(false);
    expect(loaded.pieces['runner-01']?.solvedTiles).toEqual([0, 3]);
    expect(loaded.pieces['runner-01']?.drafts[2]).toHaveLength(100);
  });

  it('retains valid drafts and strips corrupted drafts when checksum matches', () => {
    const validDraft = '012'.repeat(33) + '0';
    const reconciled = reconcilePieceRecord(runner01, {
      checksum: runner01.checksum,
      solvedTiles: [0, 0, 5, 999, -1],
      discoveredStories: [0, 99],
      completed: false,
      drafts: {
        2: validDraft,
        3: 'short',
        4: '9'.repeat(100),
        99: validDraft,
      },
    });

    expect(reconciled.checksum).toBe(runner01.checksum);
    expect(reconciled.solvedTiles).toEqual([0, 5]);
    expect(reconciled.discoveredStories).toEqual([0]);
    expect(reconciled.drafts).toEqual({ 2: validDraft });
  });

  it('preserves completed status and normalizes solvedTiles on checksum mismatch', () => {
    const reconciled = reconcilePieceRecord(runner01, {
      checksum: 'sha256:old-outdated-checksum',
      solvedTiles: [0, 1, 2],
      discoveredStories: [0, 1],
      completed: true,
      completedAt: '2026-12-27T18:00:00.000Z',
      drafts: { 5: '1'.repeat(100) },
    });

    expect(reconciled.completed).toBe(true);
    expect(reconciled.completedAt).toBe('2026-12-27T18:00:00.000Z');
    expect(reconciled.checksum).toBe(runner01.checksum);
    expect(reconciled.solvedTiles).toHaveLength(runner01.tiles.length);
    expect(reconciled.drafts).toEqual({});
  });

  it('preserves in-bounds solvedTiles but clears stale drafts on checksum mismatch for in-progress piece', () => {
    const reconciled = reconcilePieceRecord(runner01, {
      checksum: 'sha256:old-outdated-checksum',
      solvedTiles: [0, 4, 12, 999],
      discoveredStories: [0],
      completed: false,
      drafts: {
        1: '1'.repeat(100),
        6: '2'.repeat(100),
      },
    });

    expect(reconciled.completed).toBe(false);
    expect(reconciled.checksum).toBe(runner01.checksum);
    expect(reconciled.solvedTiles).toEqual([0, 4, 12]);
    expect(reconciled.discoveredStories).toEqual([0]);
    expect(reconciled.drafts).toEqual({});
  });

  it('recovers gracefully from malformed or incompatible JSON in storage', async () => {
    const corruptAdapter = createMemoryStorage({
      [SAVE_STORAGE_KEY]: '{"schemaVersion":1, broken json',
    });
    const recovered1 = await loadSaveState(corruptAdapter, 'tr');
    expect(recovered1.schemaVersion).toBe(1);
    expect(recovered1.settings.language).toBe('tr');
    expect(recovered1.pieces).toEqual({});

    const wrongVersionAdapter = createMemoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, settings: {} }),
    });
    const recovered2 = await loadSaveState(wrongVersionAdapter, 'en');
    expect(recovered2.schemaVersion).toBe(1);
    expect(recovered2.settings.language).toBe('en');
  });

  it('strips invalid drafts, empty draft keys, and prototype keys on loadSaveState (Review #4)', async () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-28T10:00:00.000Z',
      settings: ['not-an-object'],
      pieces: {
        'family-carpet-06': {
          checksum: 'sha256:abc',
          solvedTiles: [],
          discoveredStories: [],
          completed: false,
          drafts: {
            '': '1'.repeat(100),
            '  ': '1'.repeat(100),
            '0': 'corrupt-draft-string',
          },
        },
        constructor: {
          checksum: 'sha256:evil',
          solvedTiles: [0],
          discoveredStories: [],
          completed: true,
          drafts: {},
        },
      },
    });
    const loaded = await loadSaveState(createMemoryStorage({ [SAVE_STORAGE_KEY]: raw }), 'tr');
    expect(loaded.settings.language).toBe('tr');
    expect(Object.keys(loaded.pieces['family-carpet-06']?.drafts ?? {})).toEqual([]);
    expect(Object.prototype.hasOwnProperty.call(loaded.pieces, 'constructor')).toBe(false);
  });

  afterEach(() => {
    delete (globalThis as { LineDryNative?: unknown }).LineDryNative;
  });

  it('defaults new saves to auto language and resolves Turkish/English from native bridge or locale', async () => {
    const fresh = await loadSaveState(createMemoryStorage());
    expect(fresh.settings.language).toBe('auto');

    expect(resolveLanguage('tr', 'en-US')).toBe('tr');
    expect(resolveLanguage('en', 'tr-TR')).toBe('en');
    expect(resolveLanguage('de', 'en-US')).toBe('de');
    expect(resolveLanguage('auto', 'tr-TR')).toBe('tr');
    expect(resolveLanguage('auto', 'tr')).toBe('tr');
    expect(resolveLanguage('auto', 'de-DE')).toBe('de');
    expect(resolveLanguage('auto', 'de-AT')).toBe('de');
    expect(resolveLanguage('auto', 'de-CH')).toBe('de');
    expect(resolveLanguage('auto', 'en-US')).toBe('en');
    expect(resolveLanguage('auto', 'fr-FR')).toBe('en');

    // Native Android bridge takes authoritative precedence when present
    (globalThis as { LineDryNative?: { getLocale: () => string } }).LineDryNative = {
      getLocale: () => 'tr-TR',
    };
    expect(detectDeviceLanguage()).toBe('tr');
    expect(resolveLanguage('auto')).toBe('tr');

    (globalThis as { LineDryNative?: { getLocale: () => string } }).LineDryNative = {
      getLocale: () => 'de-DE',
    };
    expect(detectDeviceLanguage()).toBe('de');
    expect(resolveLanguage('auto')).toBe('de');

    (globalThis as { LineDryNative?: { getLocale: () => string } }).LineDryNative = {
      getLocale: () => 'en-GB',
    };
    expect(detectDeviceLanguage()).toBe('en');
    expect(resolveLanguage('auto')).toBe('en');
  });

  it('sanitizes and preserves in-progress tileMistakes (1..MAX_TILE_MISTAKES) even without a draft, while stripping invalid entries', () => {
    const validDraft = '012'.repeat(33) + '0';
    const reconciled = reconcilePieceRecord(runner01, {
      checksum: runner01.checksum,
      solvedTiles: [0],
      discoveredStories: [],
      completed: false,
      drafts: { 2: validDraft },
      tileMistakes: {
        0: 2, // already solved -> strip
        1: 2, // valid mistake count even with NO draft cells filled -> keep
        2: 2, // valid in-progress mistake count -> keep
        3: 0, // < 1 -> strip
        4: 3, // === MAX_TILE_MISTAKES (0 lives left, awaiting ad/restart) -> keep
        5: 4, // > MAX_TILE_MISTAKES -> strip
        99: 1, // out of bounds -> strip
      },
    });
    expect(reconciled.tileMistakes).toEqual({ 1: 2, 2: 2, 4: 3 });

    // Checksum mismatch clears both drafts and tileMistakes
    const mismatched = reconcilePieceRecord(runner01, {
      checksum: 'sha256:stale',
      solvedTiles: [0],
      discoveredStories: [],
      completed: false,
      drafts: { 2: validDraft },
      tileMistakes: { 2: 2, 4: 3 },
    });
    expect(mismatched.tileMistakes).toBeUndefined();
  });

  it('GameStore persists 1..3 mistakes (including 3rd mistake without a draft) and clears them on clearDraft', async () => {
    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);

    // 1st, 2nd, and 3rd mistake all persist even when no draft exists yet
    store.saveTileMistakes(runner01, 2, 1);
    store.saveTileMistakes(runner01, 2, 3);
    await store.flush();

    const reloaded = await loadSaveState(adapter, 'tr');
    expect(reloaded.pieces[runner01.id]?.tileMistakes).toEqual({ 2: 3 });

    // Granting +1 ad life sets mistakes back to 2 (1 life remaining)
    store.saveTileMistakes(runner01, 2, 2);
    await store.flush();
    const afterAd = await loadSaveState(adapter, 'tr');
    expect(afterAd.pieces[runner01.id]?.tileMistakes).toEqual({ 2: 2 });

    // Plain clearDraft wipes grid draft ONLY — preserves saved mistakes to prevent Clear exploit (QA-01)
    store.clearDraft(runner01, 2);
    await store.flush();
    const afterClear = await loadSaveState(adapter, 'tr');
    expect(afterClear.pieces[runner01.id]?.tileMistakes).toEqual({ 2: 2 });

    // Explicit resetMistakes (used on 0/3 Restart Tile) resets saved mistakes cleanly
    store.clearDraft(runner01, 2, { resetMistakes: true });
    await store.flush();
    const afterReset = await loadSaveState(adapter, 'tr');
    expect(afterReset.pieces[runner01.id]?.tileMistakes).toBeUndefined();
  });

  it('persists per-tile free hint usage across Clear and Restart, clearing only when tile is solved (QA-01)', async () => {
    const reconciled = reconcilePieceRecord(runner01, {
      checksum: runner01.checksum,
      solvedTiles: [0],
      discoveredStories: [],
      completed: false,
      drafts: {},
      tileHintsUsed: {
        0: 1, // already solved -> strip
        2: 1, // valid used free hint -> keep
        3: 0, // < 1 -> strip
        4: 2, // > MAX_FREE_TILE_HINTS -> strip
        99: 1, // out of bounds -> strip
      },
    });
    expect(reconciled.tileHintsUsed).toEqual({ 2: 1 });

    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);

    store.saveTileHintsUsed(runner01, 2, 1);
    await store.flush();
    const reloaded = await loadSaveState(adapter, 'tr');
    expect(reloaded.pieces[runner01.id]?.tileHintsUsed).toEqual({ 2: 1 });

    // Neither Clear nor Restart-on-0-lives may restore the free hint
    store.clearDraft(runner01, 2);
    store.clearDraft(runner01, 2, { resetMistakes: true });
    await store.flush();
    const stillUsed = await loadSaveState(adapter, 'tr');
    expect(stillUsed.pieces[runner01.id]?.tileHintsUsed).toEqual({ 2: 1 });

    // Solving the tile clears tileHintsUsed cleanly
    store.markTileSolved(runner01, 2, false);
    await store.flush();
    const solved = await loadSaveState(adapter, 'tr');
    expect(solved.pieces[runner01.id]?.tileHintsUsed).toBeUndefined();
  });

  it('defaults musicEnabled to true for fresh & legacy saves and round-trips explicit false', async () => {
    const fresh = createDefaultSaveState('tr');
    expect(fresh.settings.musicEnabled).toBe(true);

    // Legacy v1 save created before musicEnabled existed
    const legacyRaw = JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-28T10:00:00.000Z',
      settings: {
        language: 'tr',
        soundEnabled: false,
        breezeEnabled: true,
        hapticsEnabled: true,
        autoCross: true,
      },
      pieces: {},
    });
    const hydrated = await loadSaveState(createMemoryStorage({ [SAVE_STORAGE_KEY]: legacyRaw }));
    expect(hydrated.settings.musicEnabled).toBe(true);
    expect(hydrated.settings.soundEnabled).toBe(false);

    // Explicit false & lively mood persist across save/load
    const adapter = createMemoryStorage();
    expect(fresh.settings.musicMood).toBe('calm');
    expect(hydrated.settings.musicMood).toBe('calm');
    fresh.settings.musicEnabled = false;
    fresh.settings.musicMood = 'lively';
    await saveStateNow(adapter, fresh);
    const reloaded = await loadSaveState(adapter);
    expect(reloaded.settings.musicEnabled).toBe(false);
    expect(reloaded.settings.musicMood).toBe('lively');
  });

  it('persists unlockedSecrets permanently across reloads and validates 225-char 15x15 drafts', async () => {
    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const secret01 = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'secrets/secret-01.json'), 'utf-8'),
    ) as PieceData;

    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);
    expect(getSecretAccessState(store.getState(), 'secret-01')).toBe('locked');

    store.unlockSecret('secret-01');
    expect(getSecretAccessState(store.getState(), 'secret-01')).toBe('active');
    await store.flush();

    const reloaded = await loadSaveState(adapter, 'tr');
    expect(reloaded.unlockedSecrets).toEqual(['secret-01']);

    // Reconcile accepts valid 225-char 15x15 draft and strips invalid 100-char draft on a 15x15 secret
    const valid225 = '01'.repeat(112) + '0';
    const kept = reconcilePieceRecord(secret01, {
      checksum: secret01.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: valid225 },
    });
    expect(kept.drafts[0]).toBe(valid225);

    const wrongSize = reconcilePieceRecord(secret01, {
      checksum: secret01.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: '0'.repeat(100) },
    });
    expect(wrongSize.drafts[0]).toBeUndefined();
  });

  it('resetAllProgress resets Season 1 pieces while preserving ad-unlocked secrets by default (SC-11)', async () => {
    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const secret01 = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'secrets/secret-01.json'), 'utf-8'),
    ) as PieceData;

    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);
    store.markTileSolved(runner01, 0, false);
    store.unlockSecret('secret-01');
    store.markTileSolved(secret01, 0, false);
    await store.flush();

    // Default Season 1 reset preserves ad-unlocked secret access & solved secret record
    await store.resetAllProgress();
    const afterSeasonReset = store.getState();
    expect(afterSeasonReset.pieces[runner01.id]).toBeUndefined();
    expect(afterSeasonReset.unlockedSecrets).toEqual(['secret-01']);
    expect(afterSeasonReset.pieces['secret-01']?.completed).toBe(true);

    // Explicit includeSecrets: true wipes everything except settings
    await store.resetAllProgress({ includeSecrets: true });
    const afterFullReset = store.getState();
    expect(afterFullReset.pieces).toEqual({});
    expect(afterFullReset.unlockedSecrets).toBeUndefined();
    expect(afterFullReset.settings.language).toBe('tr');
  });

  it('preserves 150-char rectangular memory drafts (10x15 / 15x10) across boot load and piece reconciliation', async () => {
    const adapter = createMemoryStorage();
    const mem09 = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'season-01/mem-09.json'), 'utf-8'),
    ) as PieceData;
    expect(mem09.dimensions.width).toBe(10);
    expect(mem09.dimensions.height).toBe(15);

    const draft150 = '012'.repeat(50);
    await adapter.setItem(
      'line_dry_save_v1',
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        settings: { language: 'tr' },
        pieces: {
          'mem-09': {
            checksum: mem09.checksum,
            solvedTiles: [],
            discoveredStories: [],
            completed: false,
            drafts: { 0: draft150 },
          },
        },
      }),
    );

    const loaded = await loadSaveState(adapter, 'tr');
    expect(loaded.pieces['mem-09']?.drafts[0]).toBe(draft150);

    const reconciled = reconcilePieceRecord(mem09, loaded.pieces['mem-09']);
    expect(reconciled.drafts[0]).toBe(draft150);

    // A stale 100-char draft is rejected when reconciling against a 10x15 memory
    const wrongLen = reconcilePieceRecord(mem09, {
      checksum: mem09.checksum,
      solvedTiles: [],
      discoveredStories: [],
      completed: false,
      drafts: { 0: '0'.repeat(100) },
    });
    expect(wrongLen.drafts[0]).toBeUndefined();
  });

  it('scales persisted tileMistakes limits per tile dimensions (3 for 10x10, 4 for 10x15, 5 for 15x15)', async () => {
    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const mem09 = loadRealPiece('mem-09'); // 10x15 -> max 4
    const deer10 = loadRealPiece('deer-tapestry-10'); // 24 x 15x15 -> max 5
    const secret01 = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'secrets/secret-01.json'), 'utf-8'),
    ) as PieceData; // 15x15 -> max 5

    // Reconcile enforces piece-specific ceilings
    expect(
      reconcilePieceRecord(mem09, {
        checksum: mem09.checksum,
        solvedTiles: [],
        discoveredStories: [],
        completed: false,
        drafts: {},
        tileMistakes: { 0: 4 },
      }).tileMistakes,
    ).toEqual({ 0: 4 });
    expect(
      reconcilePieceRecord(mem09, {
        checksum: mem09.checksum,
        solvedTiles: [],
        discoveredStories: [],
        completed: false,
        drafts: {},
        tileMistakes: { 0: 5 },
      }).tileMistakes,
    ).toBeUndefined();

    expect(
      reconcilePieceRecord(deer10, {
        checksum: deer10.checksum,
        solvedTiles: [],
        discoveredStories: [],
        completed: false,
        drafts: {},
        tileMistakes: { 0: 4, 1: 5, 2: 6 },
      }).tileMistakes,
    ).toEqual({ 0: 4, 1: 5 });

    // GameStore + boot loadSaveState round-trips 4 and 5 mistakes on 10x15 & 15x15 without stripping
    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);
    store.saveTileMistakes(mem09, 0, 4);
    store.saveTileMistakes(secret01, 0, 5);
    store.saveTileMistakes(deer10, 3, 4);
    await store.flush();

    const reloaded = await loadSaveState(adapter, 'tr');
    expect(reloaded.pieces[mem09.id]?.tileMistakes).toEqual({ 0: 4 });
    expect(reloaded.pieces[secret01.id]?.tileMistakes).toEqual({ 0: 5 });
    expect(reloaded.pieces[deer10.id]?.tileMistakes).toEqual({ 3: 4 });

    // Extra life (+1) on 15x15 drops mistakes from 5 -> 4 and persists cleanly
    store.saveTileMistakes(secret01, 0, 4);
    await store.flush();
    const afterAd = await loadSaveState(adapter, 'tr');
    expect(afterAd.pieces[secret01.id]?.tileMistakes).toEqual({ 0: 4 });

    // Localized outOfLivesKicker interpolates dynamic {max} across all 3 languages
    expect(t('en', 'outOfLivesKicker', { max: 5 })).toContain('5');
    expect(t('tr', 'outOfLivesKicker', { max: 5 })).toContain('5');
    expect(t('de', 'outOfLivesKicker', { max: 5 })).toContain('5');
    expect(t('tr', 'outOfLivesKicker', { max: 4 })).toContain('4');
  });

  it('supports debug-only detection and one-shot completeAllForDebug across all 28 pieces + 9 secrets', async () => {
    // Release builds & production web never expose debug tools
    expect(isDebugBuildEnabled(false, undefined)).toBe(false);
    expect(isDebugBuildEnabled(false, { isDebugBuild: () => false })).toBe(false);
    expect(isDebugBuildEnabled(false, { isDebugBuild: () => true })).toBe(true);
    expect(isDebugBuildEnabled(true, undefined)).toBe(true);

    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const allPieces: PieceData[] = [
      ...manifest.pieces.map((p) =>
        JSON.parse(fs.readFileSync(path.join(PORTFOLIO_ROOT, p.file), 'utf-8')) as PieceData,
      ),
      ...(manifest.secrets ?? []).map((s) =>
        JSON.parse(fs.readFileSync(path.join(PORTFOLIO_ROOT, s.file), 'utf-8')) as PieceData,
      ),
    ];

    const initial = createDefaultSaveState('tr');
    initial.settings.musicMood = 'lively';
    const store = new GameStore(manifest, initial, adapter);

    await store.completeAllForDebug(allPieces);
    const reloaded = await loadSaveState(adapter, 'tr');

    expect(reloaded.settings.musicMood).toBe('lively');
    for (const p of manifest.pieces) {
      const rec = reloaded.pieces[p.id];
      expect(rec?.completed).toBe(true);
      expect(rec?.solvedTiles).toHaveLength(p.tileCount);
      expect(rec?.perfectTiles).toHaveLength(p.tileCount);
    }
    for (const s of manifest.secrets ?? []) {
      const rec = reloaded.pieces[s.id];
      expect(rec?.completed).toBe(true);
      expect(rec?.solvedTiles).toHaveLength(s.tileCount);
      expect(rec?.perfectTiles).toHaveLength(s.tileCount);
      expect(reloaded.unlockedSecrets).toContain(s.id);
    }

    // Sanitization strips unsolved & out-of-bounds indices from perfectTiles while keeping solved ones
    const sanitized = reconcilePieceRecord(runner01, {
      checksum: runner01.checksum,
      solvedTiles: [0, 2],
      perfectTiles: [0, 2, 5, 999, -1],
      discoveredStories: [],
      completed: false,
      drafts: {},
    });
    expect(sanitized.perfectTiles).toEqual([0, 2]);
  });

  it('defaults whispersEnabled and whisperPromptShown to false for fresh & legacy v0.4.0 saves and preserves them across normal reset', async () => {
    const fresh = createDefaultSaveState('tr');
    expect(fresh.settings.whispersEnabled).toBe(false);
    expect(fresh.settings.whisperPromptShown).toBe(false);

    const legacyRaw = JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-30T10:00:00.000Z',
      settings: {
        language: 'tr',
        musicEnabled: true,
        musicMood: 'calm',
        soundEnabled: true,
        breezeEnabled: true,
        hapticsEnabled: true,
        autoCross: true,
      },
      pieces: {},
    });
    const migrated = await loadSaveState(createMemoryStorage({ [SAVE_STORAGE_KEY]: legacyRaw }));
    expect(migrated.settings.whispersEnabled).toBe(false);
    expect(migrated.settings.whisperPromptShown).toBe(false);

    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;
    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);
    await store.updateSettings({ whispersEnabled: true, whisperPromptShown: true });
    await store.flush();

    const reloaded = await loadSaveState(adapter, 'en');
    expect(reloaded.settings.whispersEnabled).toBe(true);
    expect(reloaded.settings.whisperPromptShown).toBe(true);

    // Normal Season 1 reset preserves user whisper preference and prompt history
    await store.resetAllProgress();
    expect(store.getState().settings.whispersEnabled).toBe(true);
    expect(store.getState().settings.whisperPromptShown).toBe(true);

    // Debug full reset can explicitly clear whisperPromptShown for re-testing the one-shot invite
    await store.resetAllProgress({ includeSecrets: true, resetWhisperPrompt: true });
    expect(store.getState().settings.whispersEnabled).toBe(true);
    expect(store.getState().settings.whisperPromptShown).toBe(false);
  });

  it('persists atelierPackOwned across reloads and preserves paid entitlement across all progress resets (Review Focus #5)', async () => {
    const adapter = createMemoryStorage();
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PORTFOLIO_ROOT, 'manifest.json'), 'utf-8'),
    ) as ManifestData;

    // Legacy save without atelierPackOwned defaults cleanly to undefined/falsy
    const legacyRaw = JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-30T10:00:00.000Z',
      settings: { language: 'tr' },
      pieces: {},
    });
    const migrated = await loadSaveState(createMemoryStorage({ [SAVE_STORAGE_KEY]: legacyRaw }));
    expect(migrated.atelierPackOwned).toBeUndefined();

    const store = new GameStore(manifest, createDefaultSaveState('tr'), adapter);
    expect(store.getState().atelierPackOwned).toBeUndefined();

    await store.setAtelierPackOwned(true);
    const reloaded = await loadSaveState(adapter, 'en');
    expect(reloaded.atelierPackOwned).toBe(true);

    // Normal Season 1 reset AND full debug reset must both preserve paid Atelier Pack entitlement
    await store.resetAllProgress();
    expect(store.getState().atelierPackOwned).toBe(true);

    await store.resetAllProgress({ includeSecrets: true, resetWhisperPrompt: true });
    expect(store.getState().atelierPackOwned).toBe(true);
    expect((await loadSaveState(adapter, 'en')).atelierPackOwned).toBe(true);

    await store.setAtelierPackOwned(false);
    expect(store.getState().atelierPackOwned).toBeUndefined();
    expect((await loadSaveState(adapter, 'en')).atelierPackOwned).toBeUndefined();
  });
});
