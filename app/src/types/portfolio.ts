export const SUPPORTED_LANGUAGES = ['en', 'tr', 'de'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export type LocalizedText = Record<Language, string>;

export interface PaletteColor {
  name: string;
  hex: string;
  role: string;
}

export interface MonochromeSurface {
  filled: string;
  empty: string;
  ground: string;
  cutout: string;
}

export interface PaletteData {
  schemaVersion: string;
  id: string;
  name: LocalizedText;
  colors: Record<string, PaletteColor>;
  monochromeSurface: MonochromeSurface;
}

export interface Dimensions {
  width: number;
  height: number;
  tileCols: number;
  tileRows: number;
  tileSize: number;
  tileWidth?: number;
  tileHeight?: number;
}

export type PieceKind = 'giant_textile' | 'memory' | 'secret';
export type PieceCategory =
  | 'runner'
  | 'carpet'
  | 'lace'
  | 'kilim'
  | 'quilt'
  | 'embroidery'
  | 'memory'
  | 'secret';
export type SolverTier = 'line_logic';

export type SecretRevealStyle = 'bw_to_color';

export interface ManifestPieceEntry {
  id: string;
  orderIndex: number;
  slotPosition?: number;
  completedArt?: string;
  unlockWithSeasonComplete?: boolean;
  revealStyle?: SecretRevealStyle;
  kind: PieceKind;
  category: PieceCategory;
  title: LocalizedText;
  subtitle: LocalizedText;
  dimensions: Dimensions;
  tileCount: number;
  storyTileCount: number;
  file: string;
  checksum: string;
}

export interface ManifestData {
  schemaVersion: string;
  appTitle: string;
  shortTitle: string;
  season: number;
  totalPieces: number;
  totalTiles: number;
  totalSecrets?: number;
  paletteFile: string;
  pieces: ManifestPieceEntry[];
  secrets?: ManifestPieceEntry[];
}

export interface StoryDetail {
  label: LocalizedText;
  description: LocalizedText;
  tiles: number[];
}

export interface TileData {
  index: number;
  tx: number;
  ty: number;
  rowClues: number[][];
  colClues: number[][];
  fillPercent: number;
  solverTier: SolverTier;
  isStoryTile: boolean;
}

export interface PieceData {
  schemaVersion: string;
  id: string;
  season: number;
  orderIndex: number;
  slotPosition?: number;
  completedArt?: string;
  unlockWithSeasonComplete?: boolean;
  revealStyle?: SecretRevealStyle;
  kind: PieceKind;
  category: PieceCategory;
  title: LocalizedText;
  subtitle: LocalizedText;
  hemTicket: LocalizedText;
  storyDetails: StoryDetail[];
  dimensions: Dimensions;
  colorGrid: string[];
  solveMask: string[];
  tiles: TileData[];
  checksum: string;
}
