# Thematic Ambient Music Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (default per project rules) to implement this plan task-by-task with strict TDD and a fresh-context milestone review before committing.

**Goal:** Add an original *Alto's Adventure*-inspired meditative rooftop soundtrack (E minor, 90 BPM) via a hybrid `MusicBackend` architecture (`GenerativeMusicBackend` live today + `AudioFileMusicBackend` drop-in slot), with an independent **Music** toggle in Settings (`TR/EN/DE`), scene-adaptive focus ducking (`rooftop` vs `solve`), and clean pause/resume on app background and rewarded ads.

**Architecture:** Introduce `app/src/audio/musicEngine.ts` defining `MusicScene`, `MusicBackend`, `GenerativeMusicBackend` (4-layer Web Audio lookahead scheduler + warm reverb/dotted-8th delay bus), and `AudioFileMusicBackend` (drop-in `.ogg`/`.m4a` loop player). Wire it into `ProceduralAudioEngine` alongside existing SFX & breeze with independent `musicEnabled` and `soundEnabled` controls, first-gesture capture unlock in `main.ts`, and automatic scene syncing in `AppRouter.navigate()`.

**Tech Stack:** TypeScript 5, Web Audio API, Vite 6, Vitest 3, Capacitor 7 Android.

**Spec:** `docs/superpowers/specs/2026-12-29-thematic-music-design.md`

## Global Constraints
- 100% original procedural audio (0 KB bundled audio files today; zero copyrighted assets).
- Key: E minor / E Dorian (`E, F#, G, A, B, C, D`) at 90 BPM to harmonize with existing SFX (`D4, E4, F#4, A4, B4`).
- `musicEnabled` (default `true`) and `soundEnabled` MUST work independently; `AudioContext` only suspends/stays idle when both are `false` or paused.
- Backward-compatible `SaveStateV1` (`schemaVersion: 1` preserved; missing `musicEnabled` defaults to `true`).
- English identifiers in code; localized UI strings across `en`, `tr`, `de`.
- Never run `git push` without explicit user instruction.

## Review Focus
1. **Duplicate scheduler / stacked music buses:** Calling `start()` or `unlock()` multiple times must never create duplicate `setInterval` timers or layered buses.
2. **Timer / node leaks on pause or stop:** Pausing (backgrounding or AdMob ad), turning music off, or disposing must clear the lookahead interval immediately so zero oscillators fire afterward.
3. **Partial / older WebView AudioContext implementations:** If `createConvolver`, `createDelay`, or `createStereoPanner` are unavailable, `GenerativeMusicBackend` must fall back cleanly to direct routing without throwing.
4. **Smooth scene transitions without musical reset:** Switching between `'rooftop'` and `'solve'` must glide the filter/gain smoothly without restarting the chord progression or clicking.
5. **Drop-in `AudioFileMusicBackend` failure resilience:** Failed network fetch or audio decode must degrade quietly without unhandled promise rejections.

---

### Task 1: Settings Schema & Backward-Compatible Persistence (`musicEnabled`)

**Files:**
- Modify: `app/src/types/save.ts`
- Modify: `app/src/state/persistence.ts`
- Test: `app/src/tests/persistence.test.ts`

**Interfaces:**
- Produces: `UserSettings.musicEnabled: boolean` (default `true`, hydrated to `true` when absent from legacy v1 saves).

- [ ] **Step 1: Write failing tests in `app/src/tests/persistence.test.ts`**
  - Verify `createDefaultSettings()` sets `musicEnabled: true`.
  - Verify legacy v1 save JSON omitting `settings.musicEnabled` loads with `settings.musicEnabled === true`.
  - Verify saving `musicEnabled: false` persists and reloads as `false`.
- [ ] **Step 2: Run `npm test -- src/tests/persistence.test.ts` — verify RED**
- [ ] **Step 3: Add `musicEnabled: boolean` to `UserSettings` (`save.ts`), `createDefaultSettings()`, and `sanitizeSettings()` (`persistence.ts`)**
- [ ] **Step 4: Run `npm test -- src/tests/persistence.test.ts` — verify GREEN**

---

### Task 2: Hybrid Music Engine (`GenerativeMusicBackend` + `AudioFileMusicBackend`)

**Files:**
- Create: `app/src/audio/musicEngine.ts`
- Test: `app/src/tests/audioAndHaptics.test.ts`

**Interfaces:**
- Produces:
  - `export type MusicScene = 'rooftop' | 'solve';`
  - `export interface MusicBackend { start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void; setScene(scene: MusicScene): void; stop(fadeSec?: number): void; dispose(): void; }`
  - `export class GenerativeMusicBackend implements MusicBackend`
  - `export interface AudioFileMusicConfig { rooftopUrl: string; solveUrl?: string; fetchFn?: typeof fetch; }`
  - `export class AudioFileMusicBackend implements MusicBackend`

- [ ] **Step 1: Write failing unit tests in `app/src/tests/audioAndHaptics.test.ts`**
  - Test `GenerativeMusicBackend` schedules pad/pulse/bass oscillators on start + fake timer advance, transitions smoothly on `setScene('solve')` / `setScene('rooftop')`, ignores duplicate `start()`, stops scheduling immediately after `stop()` / `dispose()`, and works cleanly even when `createConvolver` / `createDelay` / `createStereoPanner` are absent.
  - Test `AudioFileMusicBackend` loads and starts a looping buffer when `fetchFn` + `decodeAudioData` succeed, updates scene filter on `setScene()`, stops cleanly on `stop()`, and swallows fetch/decode failures gracefully without throwing.
- [ ] **Step 2: Run `npm test -- src/tests/audioAndHaptics.test.ts` — verify RED**
- [ ] **Step 3: Implement `app/src/audio/musicEngine.ts`**
  - 90 BPM E-minor / E-Dorian lookahead scheduler (`90 ms` tick, `250 ms` lookahead):
    - Warm stereo impulse-response reverb (`ConvolverNode`, 2.2 s soft rooftop decay) + dotted-eighth stereo delay (`0.5 s` feedback `0.26`, low-passed at `1800 Hz`), graceful fallback when optional Web Audio nodes are missing.
    - Scene low-pass filter (`rooftop`: `2600 Hz`, gain `0.22`; `solve`: `1550 Hz`, gain `0.15`) gliding smoothly over `0.8 s`.
    - Layer 1 (Breathing Pad): 2 alternating 4-bar chord progressions (`Em9 → Cmaj7 → G6 → Dadd9` and `Em9 → Am9 → Cmaj7 → Bm7`), detuned warm triangle/sine pair with slow envelope.
    - Layer 2 (Minimalist Steve Reich Pulse): 8th-note muted felt-harp/marimba arpeggio cycling gently between 2 complementary rhythmic accent patterns and feeding the dotted-8th echo.
    - Layer 3 (Delicate Felt-Piano / Celesta Motif): sparse pentatonic/Aeolian phrases (`E4–E6`) with warm soft-hammer harmonic envelope and intentional rest bars (sparser & softer in `'solve'`).
    - Layer 4 (Grounding Root): warm sine root (`E2–D3`) routed through `60 Hz` high-pass filter so mobile phone speakers stay clean.
  - `AudioFileMusicBackend`: seamless buffer loop with fade-in/out and scene low-pass/gain glide.
- [ ] **Step 4: Run `npm test -- src/tests/audioAndHaptics.test.ts` — verify GREEN**

---

### Task 3: `AudioEngine` & `ProceduralAudioEngine` Integration

**Files:**
- Modify: `app/src/audio/audioEngine.ts`
- Modify: `app/src/audio/proceduralAudio.ts`
- Test: `app/src/tests/audioAndHaptics.test.ts`

**Interfaces:**
- Consumes: `MusicBackend`, `MusicScene`, `GenerativeMusicBackend` from `app/src/audio/musicEngine.ts`; `UserSettings` (`soundEnabled`, `breezeEnabled`, `musicEnabled`).
- Produces:
  - `AudioEngine.syncSettings(settings: Pick<UserSettings, 'soundEnabled' | 'breezeEnabled' | 'musicEnabled'>): void`
  - `AudioEngine.setScene(scene: MusicScene): void`
  - `ProceduralAudioOptions` extended with `musicEnabled?: boolean` and optional `musicBackend?: MusicBackend`.

- [ ] **Step 1: Write failing tests in `app/src/tests/audioAndHaptics.test.ts`**
  - Verify `musicEnabled: true, soundEnabled: false` unlocks `AudioContext`, starts music backend, and keeps SFX/breeze silent.
  - Verify `musicEnabled: false, soundEnabled: true` unlocks `AudioContext`, plays SFX/breeze, and never starts music backend.
  - Verify both `false` never creates `AudioContext` on `unlock()`, and turning both off suspends `AudioContext`.
  - Verify `setPaused(true/false)` stops/restarts music and suspends/resumes context cleanly, and `setScene('solve')` forwards to the music backend.
- [ ] **Step 2: Run `npm test -- src/tests/audioAndHaptics.test.ts` — verify RED**
- [ ] **Step 3: Update `audioEngine.ts` and `proceduralAudio.ts`**
- [ ] **Step 4: Run `npm test` (full suite) — verify GREEN**

---

### Task 4: Settings UI (TR/EN/DE), First-Gesture Unlock, Router Scene Sync & Verification

**Files:**
- Modify: `app/src/i18n/strings.ts`
- Modify: `app/src/ui/overlays.ts`
- Modify: `app/src/ui/router.ts`
- Modify: `app/src/main.ts`
- Modify: `docs/walkthrough_master.md`

**Interfaces:**
- Consumes: `ctx.audio.syncSettings({ soundEnabled, breezeEnabled, musicEnabled })`, `ctx.audio.setScene(...)`, `t(lang, 'settingMusic')`, `t(lang, 'settingMusicHint')`.

- [ ] **Step 1: Add `settingMusic` and `settingMusicHint` to `en`, `tr`, `de` in `app/src/i18n/strings.ts`**
- [ ] **Step 2: Add **Music** toggle row (`#toggle-music`) in `openSettingsSheet` (`app/src/ui/overlays.ts`) and sync all 3 audio settings on `#toggle-music`, `#toggle-sound`, and `#toggle-breeze`**
- [ ] **Step 3: Wire `ctx.audio.setScene(route.screen === 'solve' ? 'solve' : 'rooftop')` in `AppRouter.navigate()` (`app/src/ui/router.ts`)**
- [ ] **Step 4: Pass `musicEnabled: initialSave.settings.musicEnabled` into `ProceduralAudioEngine` and add capture-phase first-gesture unlock listener (`pointerdown` + `keydown`) in `app/src/main.ts`**
- [ ] **Step 5: Run full verification: `npm test`, `npm run build`, `npm run cap:sync`, live mobile (`393×851`) verification, and fresh-context independent code review (`research` subagent); update `docs/walkthrough_master.md`**
