import type { AudioEngine } from '../audio/audioEngine';
import type { PortfolioLoader } from '../data/portfolioLoader';
import type { HapticsService } from '../platform/haptics';
import type { NotificationService } from '../platform/notifications';
import type { RewardedAdService } from '../platform/rewardedAds';
import type { GameStore } from '../state/gameStore';
import type { ManifestData, PaletteData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import { resolveAppBackRoute } from './navigation';
import type { OverlayController } from './overlays';
import type { PurchaseCoordinator } from './purchaseCoordinator';
import type { WhisperCoordinator } from './whisperCoordinator';

export type RouteState =
  | { screen: 'home'; focusPieceId?: string; focusSlotX?: number }
  | { screen: 'piece'; pieceId: string }
  | { screen: 'solve'; pieceId: string; tileIndex: number; isReplay: boolean };

export type OverlayCloseHandler = (force?: boolean) => boolean | void;

export interface OverlayStack {
  hasActiveOverlay(): boolean;
  isTopOverlay(closeFn: OverlayCloseHandler): boolean;
  pushOverlay(closeFn: OverlayCloseHandler): void;
  removeOverlay(closeFn: OverlayCloseHandler): void;
}

export interface ScreenView {
  mount(container: HTMLElement): void;
  unmount(): void;
}

export interface AppSessionState {
  seasonBannerDismissed: boolean;
  preferPixelArt: boolean;
  pendingWhisperInvite: boolean;
}

export interface AppContext {
  loader: PortfolioLoader;
  palette: PaletteData;
  manifest: ManifestData;
  store: GameStore;
  audio: AudioEngine;
  haptics: HapticsService;
  ads: RewardedAdService;
  purchases: PurchaseCoordinator;
  notifications: NotificationService;
  whispers: WhisperCoordinator;
  overlayRoot: HTMLElement;
  session: AppSessionState;
  navigate(route: RouteState): void;
  goBack(): boolean;
  hasActiveOverlay(): boolean;
  replayLaunchIntro?(): void;
  modals: OverlayController;
}

export type ScreenFactory = (route: RouteState, ctx: AppContext) => ScreenView;
export type BackRouteResolver = (
  route: RouteState,
  manifest: ManifestData,
  save: SaveStateV1,
) => RouteState | null;

export class AppRouter implements OverlayStack {
  private readonly host: HTMLElement;
  private readonly createScreen: ScreenFactory;
  private readonly resolveBackRoute: BackRouteResolver;
  private ctx!: AppContext;
  private currentRoute: RouteState = { screen: 'home' };
  private currentView: ScreenView | null = null;
  private readonly overlayStack: OverlayCloseHandler[] = [];

  constructor(
    host: HTMLElement,
    createScreen: ScreenFactory,
    resolveBackRoute: BackRouteResolver = resolveAppBackRoute,
  ) {
    this.host = host;
    this.createScreen = createScreen;
    this.resolveBackRoute = resolveBackRoute;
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

  isTopOverlay(closeFn: OverlayCloseHandler): boolean {
    return this.overlayStack.length > 0 && this.overlayStack[this.overlayStack.length - 1] === closeFn;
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

    const backTarget = this.resolveBackRoute(
      this.currentRoute,
      this.ctx.manifest,
      this.ctx.store.getState(),
    );
    if (backTarget) {
      this.navigate(backTarget);
      return true;
    }

    return false;
  }
}
