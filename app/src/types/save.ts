import type { Language } from './portfolio';

export type LanguagePreference = 'auto' | Language;

export type SolveMode = 'soft' | 'pure';

export interface UserSettings {
  language: LanguagePreference;
  soundEnabled: boolean;
  breezeEnabled: boolean;
  hapticsEnabled: boolean;
  solveMode: SolveMode;
  autoCross: boolean;
}

export interface PieceSaveRecord {
  checksum: string;
  solvedTiles: number[];
  discoveredStories: number[];
  completed: boolean;
  completedAt?: string;
  drafts: Record<number, string>;
}

export interface SaveStateV1 {
  schemaVersion: 1;
  updatedAt: string;
  settings: UserSettings;
  pieces: Record<string, PieceSaveRecord>;
}

export type RouteState =
  | { screen: 'home'; focusPieceId?: string }
  | { screen: 'piece'; pieceId: string }
  | { screen: 'solve'; pieceId: string; tileIndex: number; isReplay: boolean };
