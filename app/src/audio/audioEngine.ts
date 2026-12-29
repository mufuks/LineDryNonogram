import type { MusicMood, UserSettings } from '../types/save';
import type { MusicScene } from './musicEngine';

export interface AudioEngine {
  unlock(): void;
  syncSettings(
    settings: Pick<UserSettings, 'soundEnabled' | 'breezeEnabled' | 'musicEnabled'> & {
      musicMood?: MusicMood;
    },
  ): void;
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
