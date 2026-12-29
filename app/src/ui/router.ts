import type { AudioEngine } from '../audio/audioEngine';
import type { PortfolioLoader } from '../data/portfolioLoader';
import type { HapticsService } from '../platform/haptics';
import type { RewardedAdOutcome, RewardedAdService } from '../platform/rewardedAds';
import type { GameStore } from '../state/gameStore';
import type { ManifestData, PaletteData, PieceData, PieceKind } from '../types/portfolio';

export type RouteState =
  | { screen: 'home'; focusPieceId?: string; focusSlotX?: number }
  | { screen: 'piece'; pieceId: string }
  | { screen: 'solve'; pieceId: string; tileIndex: number; isReplay: boolean };

export interface OutOfLivesOptions {
  isSingleTile?: boolean;
  gridSize?: number;
  pieceKind?: PieceKind;
  onRestart: () => void;
  onBack: () => void;
  onWatchAdContinue?: (setStatus: (message: string) => void) => Promise<RewardedAdOutcome>;
  onRewarded?: () => void;
}

export interface HintAdOptions {
  gridSize?: number;
  onWatchAdHint: (setStatus: (message: string) => void) => Promise<RewardedAdOutcome>;
  onRewarded?: () => void;
}

export interface SecretUnlockOptions {
  secretId: string;
  orderIndex: number;
  onWatchAdUnlock?: (setStatus: (message: string) => void) => Promise<RewardedAdOutcome>;
  onRewarded?: () => void;
}

export type OverlayCloseHandler = (force?: boolean) => boolean | void;

export interface ScreenView {
  mount(container: HTMLElement): void;
  unmount(): void;
}

export interface AppContext {
  loader: PortfolioLoader;
  palette: PaletteData;
  manifest: ManifestData;
  store: GameStore;
  audio: AudioEngine;
  haptics: HapticsService;
  ads: RewardedAdService;
  overlayRoot: HTMLElement;
  navigate(route: RouteState): void;
  goBack(): boolean;
  hasActiveOverlay(): boolean;
  openSettings(): void;
  openHowToPlay(): void;
  openStoryDiscovery(piece: PieceData, storyIndices: number[], onContinue: () => void): void;
  openPieceHang(piece: PieceData, onHang: () => void): void;
  openOutOfLives(options: OutOfLivesOptions): void;
  openHintAd(options: HintAdOptions): void;
  openSecretUnlock(options: SecretUnlockOptions): void;
  openSecretInspect(piece: PieceData, onReplay: () => void): void;
}

export type ScreenFactory = (route: RouteState, ctx: AppContext) => ScreenView;

export class AppRouter {
  private readonly host: HTMLElement;
  private readonly createScreen: ScreenFactory;
  private ctx!: AppContext;
  private currentRoute: RouteState = { screen: 'home' };
  private currentView: ScreenView | null = null;
  private readonly overlayStack: OverlayCloseHandler[] = [];

  constructor(host: HTMLElement, createScreen: ScreenFactory) {
    this.host = host;
    this.createScreen = createScreen;
  }

  attachContext(ctx: AppContext): void {
    this.ctx = ctx;
  }

  getRoute(): RouteState {
    return this.currentRoute;
  }

  hasActiveOverlay(): boolean {
    return this.overlayStack.length > 0;
  }

  pushOverlay(closeFn: OverlayCloseHandler): void {
    this.overlayStack.push(closeFn);
  }

  removeOverlay(closeFn: OverlayCloseHandler): void {
    const idx = this.overlayStack.lastIndexOf(closeFn);
    if (idx >= 0) {
      this.overlayStack.splice(idx, 1);
    }
  }

  closeAllOverlays(): void {
    const snapshot = [...this.overlayStack].reverse();
    this.overlayStack.length = 0;
    for (const close of snapshot) {
      close(true);
    }
  }

  navigate(route: RouteState): void {
    this.closeAllOverlays();
    void this.ctx.store.flush();
    if (this.currentView) {
      this.currentView.unmount();
      this.currentView = null;
    }
    this.host.innerHTML = '';
    this.currentRoute = route;
    this.ctx.audio.setScene(route.screen === 'solve' ? 'solve' : 'rooftop');
    const view = this.createScreen(route, this.ctx);
    this.currentView = view;
    view.mount(this.host);
  }

  goBack(): boolean {
    if (this.overlayStack.length > 0) {
      const top = this.overlayStack[this.overlayStack.length - 1]!;
      const closed = top(false);
      if (closed !== false) {
        this.removeOverlay(top);
      }
      return true;
    }

    if (this.currentRoute.screen === 'solve') {
      const { pieceId } = this.currentRoute;
      const secretEntry = this.ctx.manifest.secrets?.find((s) => s.id === pieceId);
      if (secretEntry) {
        this.navigate({ screen: 'home', focusSlotX: secretEntry.slotPosition });
        return true;
      }
      const entry = this.ctx.manifest.pieces.find((p) => p.id === pieceId);
      const isCompleted = Boolean(this.ctx.store.getState().pieces[pieceId]?.completed);
      if (entry?.kind === 'memory' && !isCompleted) {
        this.navigate({ screen: 'home', focusPieceId: pieceId });
      } else {
        this.navigate({ screen: 'piece', pieceId });
      }
      return true;
    }

    if (this.currentRoute.screen === 'piece') {
      this.navigate({ screen: 'home', focusPieceId: this.currentRoute.pieceId });
      return true;
    }

    return false;
  }
}
