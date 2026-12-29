import type { AudioEngine } from '../audio/audioEngine';
import type { PortfolioLoader } from '../data/portfolioLoader';
import type { HapticsService } from '../platform/haptics';
import type { RewardedAdOutcome, RewardedAdService } from '../platform/rewardedAds';
import type { GameStore } from '../state/gameStore';
import type { ManifestData, PaletteData, PieceData } from '../types/portfolio';
import type { RouteState } from '../types/save';

export interface OutOfLivesOptions {
  onRestart: () => void;
  onBack: () => void;
  onWatchAdContinue?: (setStatus: (message: string) => void) => Promise<RewardedAdOutcome>;
}

export interface HintAdOptions {
  onWatchAdHint: (setStatus: (message: string) => void) => Promise<RewardedAdOutcome>;
}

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
  openStoryDiscovery(piece: PieceData, storyIndices: number[], onContinue: () => void): void;
  openPieceHang(piece: PieceData, onHang: () => void): void;
  openOutOfLives(options: OutOfLivesOptions): void;
  openHintAd(options: HintAdOptions): void;
}

export type ScreenFactory = (route: RouteState, ctx: AppContext) => ScreenView;

export class AppRouter {
  private readonly host: HTMLElement;
  private readonly createScreen: ScreenFactory;
  private ctx!: AppContext;
  private currentRoute: RouteState = { screen: 'home' };
  private currentView: ScreenView | null = null;
  private readonly overlayStack: Array<() => void> = [];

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

  pushOverlay(closeFn: () => void): void {
    this.overlayStack.push(closeFn);
  }

  removeOverlay(closeFn: () => void): void {
    const idx = this.overlayStack.lastIndexOf(closeFn);
    if (idx >= 0) {
      this.overlayStack.splice(idx, 1);
    }
  }

  closeAllOverlays(): void {
    while (this.overlayStack.length > 0) {
      const close = this.overlayStack.pop();
      close?.();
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
      const close = this.overlayStack.pop();
      close?.();
      return true;
    }

    if (this.currentRoute.screen === 'solve') {
      const { pieceId } = this.currentRoute;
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
