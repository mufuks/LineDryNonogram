import type { MusicMood } from '../types/save';

export type MusicScene = 'rooftop' | 'solve';

export interface MusicBackend {
  start(ctx: AudioContext, destination: AudioNode, scene: MusicScene): void;
  setScene(scene: MusicScene): void;
  setMood(mood: MusicMood): void;
  stop(fadeSec?: number): void;
  dispose(): void;
}

export { GenerativeMusicBackend } from './generativeMusicBackend';
export {
  AudioFileMusicBackend,
  type AudioFileMusicConfig,
  type AudioFileMusicTrack,
} from './audioFileMusicBackend';
