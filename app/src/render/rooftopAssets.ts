import type { PieceAccessState } from '../engine/progression';
import type { ManifestPieceEntry, PaletteData, PieceData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import { createMonochromeSpriteCanvas } from './monochromeSprite';
import { renderTextileCanvas } from './textileCanvas';

export type PoleStyle =
  | 'antenna-bird'
  | 'antenna-plain'
  | 'pole-iron'
  | 'pole-wood'
  | 'pole-bougainvillea'
  | 'pole-lamp-post'
  | 'pole-scroll-iron'
  | 'pole-weathervane'
  | 'pole-timber-pouch'
  | 'pole-windchime'
  | 'pole-birdhouse-end';

export type PoleMountKind = 'coping' | 'wall-clamp';

export interface PoleCatalogEntry {
  readonly url: string;
  readonly mastXRatio: number;
  readonly wireYRatio: number;
  readonly mount: PoleMountKind;
  readonly needsBaseFlange: boolean;
  readonly fallbackStyle: PoleStyle;
}

/** Single declarative source of truth for all rooftop pole sprites and mount geometry (OCP). */
export const POLE_CATALOG: Record<PoleStyle, PoleCatalogEntry> = {
  'antenna-bird': {
    url: './art/poles/antenna-bird.png',
    mastXRatio: 0.446,
    wireYRatio: 0.235,
    mount: 'coping',
    needsBaseFlange: true,
    fallbackStyle: 'antenna-plain',
  },
  'antenna-plain': {
    url: './art/poles/antenna-plain.png',
    mastXRatio: 0.446,
    wireYRatio: 0.235,
    mount: 'coping',
    needsBaseFlange: true,
    fallbackStyle: 'antenna-bird',
  },
  'pole-iron': {
    url: './art/poles/pole-iron-post.png',
    mastXRatio: 0.506,
    wireYRatio: 0.205,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'antenna-plain',
  },
  'pole-wood': {
    url: './art/poles/pole-wood-post.png',
    mastXRatio: 0.488,
    wireYRatio: 0.25,
    mount: 'wall-clamp',
    needsBaseFlange: false,
    fallbackStyle: 'antenna-plain',
  },
  'pole-bougainvillea': {
    url: './art/poles/pole-bougainvillea.png',
    mastXRatio: 0.488,
    wireYRatio: 0.195,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'pole-iron',
  },
  'pole-lamp-post': {
    url: './art/poles/pole-lamp-post.png',
    mastXRatio: 0.679,
    wireYRatio: 0.218,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'pole-iron',
  },
  'pole-scroll-iron': {
    url: './art/poles/pole-scroll-iron.png',
    mastXRatio: 0.636,
    wireYRatio: 0.215,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'pole-iron',
  },
  'pole-weathervane': {
    url: './art/poles/pole-weathervane.png',
    mastXRatio: 0.506,
    wireYRatio: 0.268,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'pole-iron',
  },
  'pole-timber-pouch': {
    url: './art/poles/pole-timber-pouch.png',
    mastXRatio: 0.314,
    wireYRatio: 0.245,
    mount: 'wall-clamp',
    needsBaseFlange: false,
    fallbackStyle: 'pole-wood',
  },
  'pole-windchime': {
    url: './art/poles/pole-windchime.png',
    mastXRatio: 0.6,
    wireYRatio: 0.2,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'pole-iron',
  },
  'pole-birdhouse-end': {
    url: './art/poles/pole-birdhouse-end.png',
    mastXRatio: 0.51,
    wireYRatio: 0.227,
    mount: 'coping',
    needsBaseFlange: false,
    fallbackStyle: 'pole-scroll-iron',
  },
};

export interface PolePlacement {
  readonly style: PoleStyle;
  readonly flipX: boolean;
}

export interface RooftopThemeConfig {
  readonly panoramaUrl: string;
  readonly clothespinUrl: string;
  readonly lockedBundleUrl: string;
  readonly homecomingRobinUrl: string;
  readonly secretArtDir: string;
  readonly endPoleStyle: PoleStyle;
  readonly rightEndPoleStyle?: PoleStyle;
  readonly intermediatePoles: readonly PolePlacement[];
  readonly poleStartSlot: number;
  readonly poleCadenceSlots: number;
  readonly fallbackSkyStart: readonly [string, string];
  readonly fallbackSkyEnd: readonly [string, string];
  readonly duskGlazeRgb: readonly [string, string, string];
}

export const DEFAULT_ROOFTOP_THEME: RooftopThemeConfig = {
  panoramaUrl: './art/backgrounds/rooftop-panorama.webp',
  clothespinUrl: './art/props/clothespin.png',
  lockedBundleUrl: './art/props/locked-bundle.png',
  homecomingRobinUrl: './art/props/robin-homecoming.png',
  secretArtDir: './art/secrets',
  endPoleStyle: 'antenna-bird',
  rightEndPoleStyle: 'pole-birdhouse-end',
  // 9 unique intermediate Mediterranean poles across Season 1 (11/11 total poles, zero repetition)
  intermediatePoles: [
    { style: 'pole-iron', flipX: false },
    { style: 'pole-wood', flipX: false },
    { style: 'pole-bougainvillea', flipX: false },
    { style: 'antenna-plain', flipX: true },
    { style: 'pole-lamp-post', flipX: false },
    { style: 'pole-scroll-iron', flipX: false },
    { style: 'pole-weathervane', flipX: false },
    { style: 'pole-timber-pouch', flipX: false },
    { style: 'pole-windchime', flipX: false },
  ],
  poleStartSlot: 2.5,
  poleCadenceSlots: 3,
  fallbackSkyStart: ['#ece4d4', '#dfc9ad'],
  fallbackSkyEnd: ['#f5efe3', '#e8d4bc'],
  duskGlazeRgb: ['110, 68, 92', '212, 134, 78', '40, 61, 79'],
};

export interface RooftopLineLayout {
  readonly pieceSlots: number[];
  readonly poleSlots: number[];
  readonly dedicatedBayIndices: ReadonlySet<number>;
}

export function buildPoleSlots(pieceCount: number, theme: RooftopThemeConfig): number[] {
  const lastSlot = Math.max(0, pieceCount - 1);
  const poles: number[] = [-0.82];
  for (let s = theme.poleStartSlot; s <= lastSlot - 1.5; s += theme.poleCadenceSlots) {
    poles.push(s);
  }
  poles.push(lastSlot + 0.82);
  return poles;
}

/**
 * Computes piece slot coordinates and pole coordinates along the rooftop clothesline.
 * Standard triplets (`2 memories + 1 giant`) occupy integer slots separated by poles every 3 slots;
 * a standalone panoramic giant finale (`aspect > 1.2`) after a complete cadence receives its own
 * wide gallery bay framed symmetrically between two dedicated poles.
 */
export function buildRooftopLayout(
  orderedEntries: readonly ManifestPieceEntry[],
  theme: RooftopThemeConfig,
): RooftopLineLayout {
  const n = orderedEntries.length;
  if (n === 0) {
    return { pieceSlots: [], poleSlots: [-0.82, 0.82], dedicatedBayIndices: new Set() };
  }

  const lastIdx = n - 1;
  const lastEntry = orderedEntries[lastIdx]!;
  const lastAspect = lastEntry.dimensions.width / Math.max(1, lastEntry.dimensions.height);
  const hasDedicatedFinaleBay =
    lastIdx > 0 &&
    lastIdx % theme.poleCadenceSlots === 0 &&
    lastEntry.kind === 'giant_textile' &&
    lastAspect > 1.2;

  if (!hasDedicatedFinaleBay) {
    return {
      pieceSlots: Array.from({ length: n }, (_, i) => i),
      poleSlots: buildPoleSlots(n, theme),
      dedicatedBayIndices: new Set(),
    };
  }

  const pieceSlots = Array.from({ length: n }, (_, i) => i);
  const prevSlot = lastIdx - 1; // End of final standard triplet (e.g. slot 26 for #27)
  const leftFinalePole = prevSlot + 0.62;
  const bayHalfSpan = 1.18; // ~179px each side -> 359px bay framed inside 393px viewport
  const finaleCenterSlot = leftFinalePole + bayHalfSpan;
  const rightFinalePole = finaleCenterSlot + bayHalfSpan;
  pieceSlots[lastIdx] = finaleCenterSlot;

  const poleSlots: number[] = [-0.82];
  for (let s = theme.poleStartSlot; s <= prevSlot - 0.5; s += theme.poleCadenceSlots) {
    poleSlots.push(s);
  }
  poleSlots.push(leftFinalePole);
  poleSlots.push(rightFinalePole);

  return {
    pieceSlots,
    poleSlots,
    dedicatedBayIndices: new Set([lastIdx]),
  };
}

export function resolvePolePlacement(
  poleIndex: number,
  totalPoles: number,
  theme: RooftopThemeConfig,
): PolePlacement {
  if (poleIndex === 0) return { style: theme.endPoleStyle, flipX: false };
  if (poleIndex === totalPoles - 1) {
    if (theme.rightEndPoleStyle) {
      return { style: theme.rightEndPoleStyle, flipX: false };
    }
    return { style: theme.endPoleStyle, flipX: true };
  }
  return theme.intermediatePoles[(poleIndex - 1) % theme.intermediatePoles.length]!;
}

interface SlotVisualCache {
  key: string;
  canvas: HTMLCanvasElement;
}

/**
 * Owns rooftop image decoding, offscreen thumbnail/silhouette/atmosphere caches,
 * and destroyed-lifecycle guarding against late image settles.
 */
export class RooftopAssetStore {
  private readonly theme: RooftopThemeConfig;
  private readonly palette: PaletteData;
  private readonly onAssetReady: () => void;
  private destroyed = false;

  panorama: HTMLImageElement | null = null;
  clothespin: HTMLImageElement | null = null;
  lockedBundle: HTMLImageElement | null = null;
  homecomingRobin: HTMLImageElement | null = null;
  private readonly poleSprites = new Map<PoleStyle, HTMLImageElement>();
  private readonly secretSprites = new Map<string, HTMLImageElement>();
  private readonly secretSilhouettes = new Map<string, HTMLCanvasElement>();
  private readonly secretMonochromes = new Map<string, HTMLCanvasElement>();
  private readonly completedArtSprites = new Map<string, HTMLImageElement>();
  private readonly completedArtPending = new Set<string>();
  private readonly completedArtCanvases = new Map<string, HTMLCanvasElement>();
  private readonly thumbCache = new Map<string, SlotVisualCache>();
  private readonly unsolvedClothCache = new Map<string, HTMLCanvasElement>();
  private cloudPuffSprite: HTMLCanvasElement | null = null;
  private moteHaloSprite: HTMLCanvasElement | null = null;
  private lampGlowSprite: HTMLCanvasElement | null = null;

  constructor(
    theme: RooftopThemeConfig,
    palette: PaletteData,
    secretEntries: readonly ManifestPieceEntry[],
    onAssetReady: () => void,
  ) {
    this.theme = theme;
    this.palette = palette;
    this.onAssetReady = onAssetReady;
    this.loadAll(secretEntries);
  }

  private loadImage(src: string, onLoad: (img: HTMLImageElement) => void): void {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (this.destroyed) return;
      onLoad(img);
      this.onAssetReady();
    };
    img.src = src;
  }

  private loadAll(secretEntries: readonly ManifestPieceEntry[]): void {
    this.loadImage(this.theme.panoramaUrl, (img) => {
      this.panorama = img;
    });
    this.loadImage(this.theme.clothespinUrl, (img) => {
      this.clothespin = img;
    });
    this.loadImage(this.theme.lockedBundleUrl, (img) => {
      this.lockedBundle = img;
    });
    this.loadImage(this.theme.homecomingRobinUrl, (img) => {
      this.homecomingRobin = img;
    });

    for (const [style, entry] of Object.entries(POLE_CATALOG) as Array<
      [PoleStyle, PoleCatalogEntry]
    >) {
      this.loadImage(entry.url, (img) => {
        this.poleSprites.set(style, img);
      });
    }

    for (const secret of secretEntries) {
      this.loadImage(`${this.theme.secretArtDir}/${secret.id}.png`, (img) => {
        this.secretSprites.set(secret.id, img);
        this.secretSilhouettes.delete(secret.id);
        this.secretMonochromes.delete(secret.id);
      });
    }
  }

  getExactPoleSprite(style: PoleStyle): HTMLImageElement | null {
    const direct = this.poleSprites.get(style);
    return direct && direct.naturalWidth > 0 ? direct : null;
  }

  getPoleVisual(style: PoleStyle): { sprite: HTMLImageElement; spec: PoleCatalogEntry } | null {
    const direct = this.getExactPoleSprite(style);
    if (direct) return { sprite: direct, spec: POLE_CATALOG[style] };
    const fallbackStyle = POLE_CATALOG[style].fallbackStyle;
    const fallback = this.getExactPoleSprite(fallbackStyle);
    return fallback ? { sprite: fallback, spec: POLE_CATALOG[fallbackStyle] } : null;
  }

  getSecretSprite(secretId: string): HTMLImageElement | undefined {
    return this.secretSprites.get(secretId);
  }

  getSecretSilhouetteCanvas(secretId: string, sprite: HTMLImageElement): HTMLCanvasElement {
    const cached = this.secretSilhouettes.get(secretId);
    if (cached) return cached;
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 160;
    const g = off.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(sprite, 0, 0, 160, 160);
      g.globalCompositeOperation = 'source-in';
      const grad = g.createLinearGradient(0, 18, 0, 150);
      grad.addColorStop(0, '#78624f');
      grad.addColorStop(1, '#503f31');
      g.fillStyle = grad;
      g.fillRect(0, 0, 160, 160);
    }
    this.secretSilhouettes.set(secretId, off);
    return off;
  }

  getSecretMonochromeCanvas(secretId: string, sprite: HTMLImageElement): HTMLCanvasElement {
    const cached = this.secretMonochromes.get(secretId);
    if (cached) return cached;
    const off = createMonochromeSpriteCanvas(sprite, 220, 220);
    this.secretMonochromes.set(secretId, off);
    return off;
  }

  getCompletedArtCanvas(entry: ManifestPieceEntry): HTMLCanvasElement | null {
    const relPath = entry.completedArt;
    if (!relPath) return null;

    const cached = this.completedArtCanvases.get(entry.id);
    if (cached) return cached;

    const sprite = this.completedArtSprites.get(entry.id);
    if (sprite && sprite.naturalWidth > 0 && sprite.naturalHeight > 0) {
      const aspect = entry.dimensions.width / Math.max(1, entry.dimensions.height);
      const maxDim = entry.kind === 'memory' ? 220 : 540;
      const cw = aspect >= 1 ? maxDim : Math.max(1, Math.round(maxDim * aspect));
      const ch = aspect >= 1 ? Math.max(1, Math.round(maxDim / aspect)) : maxDim;
      const off = document.createElement('canvas');
      off.width = cw;
      off.height = ch;
      const g = off.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(sprite, 0, 0, cw, ch);
      }
      this.completedArtCanvases.set(entry.id, off);
      return off;
    }

    if (!this.completedArtPending.has(entry.id)) {
      this.completedArtPending.add(entry.id);
      this.loadImage(`./${relPath}`, (img) => {
        this.completedArtSprites.set(entry.id, img);
        this.completedArtCanvases.delete(entry.id);
      });
    }
    return null;
  }

  getSlotMiniCanvas(
    entry: ManifestPieceEntry,
    access: PieceAccessState,
    piece: PieceData | undefined,
    save: SaveStateV1 | null,
  ): HTMLCanvasElement | null {
    if (!piece) return null;
    if (access === 'locked') return null;
    if (entry.kind === 'memory' && access !== 'completed') return null;

    const rec = save?.pieces[entry.id];
    const solvedKey = access === 'completed' ? 'full' : (rec?.solvedTiles ?? []).join(',');
    const cacheKey = `${piece.checksum}:${access}:${solvedKey}`;
    const cached = this.thumbCache.get(entry.id);
    if (cached && cached.key === cacheKey) {
      return cached.canvas;
    }

    const offscreen = document.createElement('canvas');
    const solvedSet = new Set(rec?.solvedTiles ?? []);
    const scale = entry.kind === 'memory' ? 4 : 2;
    renderTextileCanvas(offscreen, piece, this.palette, {
      scale,
      solvedTiles: solvedSet,
      forceFullColor: access === 'completed',
      seamlessIfComplete: true,
      transparentCutout: true,
    });
    this.thumbCache.set(entry.id, { key: cacheKey, canvas: offscreen });
    return offscreen;
  }

  getUnsolvedMemoryCanvas(isFocused: boolean, aspect: number = 1): HTMLCanvasElement {
    const shape = aspect > 1.1 ? 'wide' : aspect < 0.9 ? 'tall' : 'square';
    const key = `${shape}:${isFocused ? '1' : '0'}`;
    const cached = this.unsolvedClothCache.get(key);
    if (cached) return cached;

    const w = shape === 'wide' ? 120 : shape === 'tall' ? 80 : 96;
    const h = shape === 'tall' ? 120 : shape === 'wide' ? 80 : 96;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#f2eadb';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = isFocused ? '#d49e46' : '#b8aa92';
      g.lineWidth = isFocused ? 3 : 2;
      g.strokeRect(1.5, 1.5, w - 3, h - 3);
      g.strokeStyle = 'rgba(40, 61, 79, 0.34)';
      g.lineWidth = 1.5;
      g.setLineDash([4, 4]);
      g.strokeRect(12, 12, w - 24, h - 24);
      g.setLineDash([]);
      g.fillStyle = '#a83c2c';
      g.beginPath();
      g.arc(w / 2, h / 2, 5.2, 0, Math.PI * 2);
      g.fill();
    }
    this.unsolvedClothCache.set(key, c);
    return c;
  }

  /** Pre-baked radial cloud puff (eliminates 15 CanvasGradient allocations per frame). */
  getCloudPuffSprite(): HTMLCanvasElement {
    if (!this.cloudPuffSprite) {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      if (g) {
        const half = size / 2;
        const grad = g.createRadialGradient(half, half * 0.88, half * 0.1, half, half, half);
        grad.addColorStop(0, 'rgba(255, 250, 238, 1)');
        grad.addColorStop(0.55, 'rgba(252, 242, 224, 0.52)');
        grad.addColorStop(1, 'rgba(252, 242, 224, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
      }
      this.cloudPuffSprite = c;
    }
    return this.cloudPuffSprite;
  }

  /** Pre-baked radial sunlit mote halo (eliminates 7 CanvasGradient allocations per frame). */
  getMoteHaloSprite(): HTMLCanvasElement {
    if (!this.moteHaloSprite) {
      const size = 32;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      if (g) {
        const half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, 'rgba(255, 251, 234, 0.85)');
        grad.addColorStop(0.45, 'rgba(255, 236, 178, 0.42)');
        grad.addColorStop(1, 'rgba(255, 236, 178, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
      }
      this.moteHaloSprite = c;
    }
    return this.moteHaloSprite;
  }

  /** Pre-baked radial warm Edison bulb glow (eliminates per-frame CanvasGradient allocations). */
  getLampGlowSprite(): HTMLCanvasElement {
    if (!this.lampGlowSprite) {
      const size = 96;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      if (g) {
        const half = size / 2;
        const grad = g.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, 'rgba(255, 248, 212, 0.95)');
        grad.addColorStop(0.28, 'rgba(255, 216, 128, 0.62)');
        grad.addColorStop(0.62, 'rgba(246, 182, 86, 0.22)');
        grad.addColorStop(1, 'rgba(246, 182, 86, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
      }
      this.lampGlowSprite = c;
    }
    return this.lampGlowSprite;
  }

  destroy(): void {
    this.destroyed = true;
    this.panorama = null;
    this.clothespin = null;
    this.lockedBundle = null;
    this.homecomingRobin = null;
    this.poleSprites.clear();
    this.secretSprites.clear();
    this.secretSilhouettes.clear();
    this.secretMonochromes.clear();
    this.completedArtSprites.clear();
    this.completedArtPending.clear();
    this.completedArtCanvases.clear();
    this.thumbCache.clear();
    this.unsolvedClothCache.clear();
    this.cloudPuffSprite = null;
    this.moteHaloSprite = null;
    this.lampGlowSprite = null;
  }
}
