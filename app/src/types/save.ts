import type { Language } from './portfolio';

export type LanguagePreference = 'auto' | Language;
export type MusicMood = 'calm' | 'lively';

export interface UserSettings {
  language: LanguagePreference;
  musicEnabled: boolean;
  musicMood: MusicMood;
  soundEnabled: boolean;
  breezeEnabled: boolean;
  hapticsEnabled: boolean;
  autoCross: boolean;
}

export interface PieceSaveRecord {
  checksum: string;
  solvedTiles: number[];
  discoveredStories: number[];
  completed: boolean;
  completedAt?: string;
  drafts: Record<number, string>;
  tileMistakes?: Record<number, number>;
  tileHintsUsed?: Record<number, number>;
}

export interface SaveStateV1 {
  schemaVersion: 1;
  updatedAt: string;
  settings: UserSettings;
  pieces: Record<string, PieceSaveRecord>;
  unlockedSecrets?: string[];
}

export type RouteState =
  | { screen: 'home'; focusPieceId?: string; focusSlotX?: number }
  | { screen: 'piece'; pieceId: string }
  | { screen: 'solve'; pieceId: string; tileIndex: number; isReplay: boolean };
