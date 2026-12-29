# Thematic Ambient Music — Hybrid Architecture Design

**Date:** 2026-12-29  
**Target:** Line Dry: Nonogram (`v0.3.x` / `v0.4.0`, Android + Web/PWA)  
**Musical Reference:** *Alto's Adventure: The Spirit of the Mountain* (Todd Baker) — ~90 BPM, E minor / D major modal, Steve Reich–inspired minimalist rhythmic pulse, lush breathing ambient pads, and delicate felt-piano / bell motifs.

---

## 1. Intent & Goals
- Give **Line Dry** a warm, meditative rooftop soundtrack that matches its Studio Ghibli watercolor aesthetic and harmonizes naturally with the existing D-major / E-minor pentatonic tactile SFX (`D4, E4, F#4, A4, B4`).
- Remain **100% original and royalty-free** (zero copyright risk for Google Play / App Store).
- Ship immediately with **0 KB audio-file overhead** via a rich procedural Web Audio soundtrack, while keeping a clean swappable backend interface so drop-in `.ogg` / `.m4a` studio tracks can replace or complement it later without touching UI, Settings, or lifecycle code.

### Non-Goals / Anti-Goals
- Never embed or rip copyrighted third-party music.
- Never overwhelm gameplay or clash with tactile fill/cross/rinse SFX.
- Never leak Web Audio nodes or keep timers running while the app is backgrounded or while a rewarded AdMob video is playing.

---

## 2. Approaches Considered

| Option | Summary | Trade-offs | Decision |
|---|---|---|---|
| **A. Generative Web Audio Only** | Multi-layer procedural synth directly inside `ProceduralAudioEngine` | 0 KB, zero copyright, infinite variation; hardcoded to synth if studio audio is later added | Subsumed by C |
| **B. Pre-Recorded `.ogg`/`.mp3` Loop Only** | Bundle external royalty-free/AI-rendered audio loops in `public/audio/` | Highest acoustic realism, but adds 1.5–3 MB/track and blocks launch until external assets are sourced | Deferred to future drop-in |
| **C. Hybrid (`MusicBackend` Interface + Generative Default)** | Define clean `MusicBackend` (`GenerativeMusicBackend` active today + `AudioFileMusicBackend` ready for `.ogg`/`.m4a` drop-in) | Ships rich Alto-inspired soundtrack today at 0 KB, zero copyright, and lets a single audio file swap in later with zero UI/store changes | **Selected by user** |

---

## 3. Architecture & Musical Design

### 3.1 Clean Backend Interface (`app/src/audio/musicEngine.ts`)
- **`MusicScene`**: `'rooftop' | 'solve'`
- **`MusicBackend`** interface:
  - `start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void`
  - `setScene(scene: MusicScene): void`
  - `stop(fadeSec?: number): void`
  - `dispose(): void`
- **Active Default — `GenerativeMusicBackend`:**
  - **Key & Tempo:** E minor / E Dorian (`E, F#, G, A, B, C, D` — harmonically locked to existing SFX), **90 BPM** (`166.7 ms` 16th / `333.3 ms` 8th step), lookahead Web Audio scheduler (`setInterval` 90 ms scheduling 250 ms ahead on `ctx.currentTime` for rock-solid timing with zero jitter).
  - **Shared Effects Bus (created once per `AudioContext`):**
    - Master music gain (smooth 1.4 s fade-in on start, 0.45 s fade-out on stop/pause).
    - Warm scene low-pass filter (`~2600 Hz` on `'rooftop'`, smoothly glides to `~1550 Hz` on `'solve'` for calmer focus).
    - Synthesized stereo impulse-response **ConvolverNode reverb** (soft 2.2 s warm wooden-rooftop tail, ~28% wet) + **dotted-eighth stereo echo** (`500 ms` feedback `0.26`, low-passed at `1800 Hz`) for the signature *Alto's Adventure* shimmer.
  - **4 Musical Layers:**
    1. **Breathing Pad:** 8-bar evolving chord cycle across 2 alternating progressions (`Em9 → Cmaj7 → G6 → Dadd9` and `Em9 → Am9 → Cmaj7 → Bm7`), slow 1.8 s attack / 2.6 s release, subtle detune (`±4 cents`).
    2. **Minimalist Pulse (Steve Reich Ostinato):** Soft muted-marimba / plucked felt-piano 8th-note rhythmic figure that gently shifts accent pattern every 4 bars and feeds the dotted-eighth delay.
    3. **Delicate Upper Motif:** Sparse, expressive felt-piano / celesta phrases (pentatonic/Aeolian `E4–E6`) with soft velocity humanization and intentional breathing rests (quieter & sparser in `'solve'` scene).
    4. **Grounding Warm Root:** Gentle sub-warm sine (`E2–D3`, high-passed at `60 Hz` so mobile speakers stay clean) anchoring each chord change.
  - **Strict Node Hygiene:** Every scheduled note disconnects its oscillator/gain via `onended`, and `stop()` clears the scheduler timer immediately and disconnects active bus/loop nodes safely.
- **Drop-In Slot — `AudioFileMusicBackend`:**
  - Accepts optional `{ rooftopUrl: string; solveUrl?: string }` config; decodes & loops seamlessly via `AudioBufferSourceNode` (or `<audio>` fallback) with crossfade + scene low-pass/ducking. Unused until a file URL is configured (zero runtime cost when inactive).

### 3.2 Settings, Persistence & Independence
- **`UserSettings`** (`app/src/types/save.ts`, `app/src/state/persistence.ts`):
  - Add `musicEnabled: boolean` (default `true`).
  - Existing saves without `musicEnabled` default cleanly to `true` (backward compatible, `schemaVersion: 1` preserved).
- **Independent Controls:**
  - `musicEnabled` (Müzik / Music / Musik) and `soundEnabled` (Yün ve Su Sesleri / Wool & Water Sounds) operate **independently**: turning off tap SFX does not mute music, and turning off music does not mute SFX or breeze.
  - `AudioContext` wakes on first user gesture whenever `soundEnabled || musicEnabled` is true, and suspends when both are disabled or the app is paused.
- **Settings Sheet (`app/src/ui/overlays.ts` & `app/src/i18n/strings.ts`):**
  - Add **Müzik / Music / Musik** toggle row (with warm concise hint in `tr`, `en`, `de`) right above Sounds & Breeze.

### 3.3 Lifecycle, Scene Transitions & AdMob Polish
- **First-Gesture Unlock (`app/src/main.ts`):** Add a single capture-phase `pointerdown` / `keydown` listener calling `audio.unlock()` so music softly fades in on the very first touch anywhere in the app.
- **Scene Transitions (`app/src/ui/router.ts`):** `router.navigate(route)` calls `audio.setScene(route.screen === 'solve' ? 'solve' : 'rooftop')`.
- **AdMob Rewarded Ads (`app/src/ui/solveScreen.ts`):** Pause audio (`audio.setPaused(true)`) right before `ctx.ads.showRewarded()` and resume (`audio.setPaused(false)`) in `finally` so game music/breeze never plays over video ads.

---

## 4. Verification Plan
- Unit tests (`audioAndHaptics.test.ts`, `persistence.test.ts`):
  - Independent `musicEnabled` vs `soundEnabled` toggling and `AudioContext` suspend/resume logic.
  - `GenerativeMusicBackend` start/stop/scene-change/dispose timer & node cleanup (zero leaked intervals/nodes).
  - Backward-compatible save hydration defaulting missing `musicEnabled` → `true`.
- Build & Android sync (`npm test`, `npm run build`, `npm run cap:sync`).
- Live mobile verification (`393×851`): Settings UI fits cleanly in TR/EN/DE with 0 console errors, music toggle persists across reload, and rooftop → solve transition works smoothly.
