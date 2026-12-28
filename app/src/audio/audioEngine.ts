import type { UserSettings } from '../types/save';

export interface AudioEngine {
  unlock(): void;
  syncSettings(settings: Pick<UserSettings, 'soundEnabled' | 'breezeEnabled'>): void;
  setPaused(paused: boolean): void;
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
