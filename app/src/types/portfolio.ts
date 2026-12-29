export type Language = 'en' | 'tr' | 'de';

export interface BilingualText {
  en: string;
  tr: string;
  de: string;
}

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
  name: BilingualText;
  colors: Record<string, PaletteColor>;
  monochromeSurface: MonochromeSurface;
}

export interface Dimensions {
  width: number;
  height: number;
  tileCols: number;
  tileRows: number;
  tileSize: number;
}

export type PieceKind = 'giant_textile' | 'memory' | 'secret';

export interface ManifestPieceEntry {
  id: string;
  orderIndex: number;
  slotPosition?: number;
  kind: PieceKind;
  category: string;
  title: BilingualText;
  subtitle: BilingualText;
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
  label: BilingualText;
  description: BilingualText;
  tiles: number[];
}

export interface TileData {
  index: number;
  tx: number;
  ty: number;
  rowClues: number[][];
  colClues: number[][];
  fillPercent: number;
  solverTier: string;
  isStoryTile: boolean;
}

export interface PieceData {
  schemaVersion: string;
  id: string;
  season: number;
  orderIndex: number;
  slotPosition?: number;
  kind: PieceKind;
  category: string;
  title: BilingualText;
  subtitle: BilingualText;
  hemTicket: BilingualText;
  storyDetails: StoryDetail[];
  dimensions: Dimensions;
  colorGrid: string[];
  solveMask: string[];
  tiles: TileData[];
  checksum: string;
}
