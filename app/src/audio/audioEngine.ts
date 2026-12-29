import type { MusicMood } from '../types/save';
import type { MusicScene } from './musicEngine';

export interface AudioSettings {
  soundEnabled: boolean;
  breezeEnabled: boolean;
  musicEnabled: boolean;
  musicMood?: MusicMood;
}

export interface AudioEngine {
  unlock(): void;
  syncSettings(settings: AudioSettings): void;
  setScene(scene: MusicScene): void;
  setPaused(paused: boolean, reason?: string): void;
  playFill(): void;
  playCross(): void;
  playErase(): void;
  playSoftReject(): void;
  playLineComplete(): void;
  playRinseWave(): void;
  playStoryDiscover(): void;
  playPieceHang(): void;
  dispose(): void;
}
