import { App } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const DEFAULT_STATUS_BAR_COLOR = '#efe9dd';

export interface PlatformLifecycleHandlers {
  onBack: () => boolean;
  onBackground: () => void;
  onForeground: () => void;
}

export interface PlatformLifecycleEnv {
  isNative?: boolean;
  document?: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'> | null;
  statusBar?: Pick<typeof StatusBar, 'setStyle' | 'setBackgroundColor'>;
  app?: {
    addListener(
      eventName: 'backButton',
      listenerFunc: () => void,
    ): Promise<PluginListenerHandle>;
    addListener(
      eventName: 'appStateChange',
      listenerFunc: (state: { isActive: boolean }) => void,
    ): Promise<PluginListenerHandle>;
    minimizeApp(): Promise<void>;
  };
}

export interface PlatformLifecycleOptions {
  statusBarColor?: string;
  env?: PlatformLifecycleEnv;
}

export async function initPlatformLifecycle(
  handlers: PlatformLifecycleHandlers,
  options?: PlatformLifecycleOptions,
): Promise<() => void> {
  const cleanups: Array<() => void> = [];
  const doc =
    options?.env && 'document' in options.env
      ? options.env.document
      : typeof document !== 'undefined'
        ? document
        : null;
  const isNative = options?.env?.isNative ?? Capacitor.isNativePlatform();
  const statusBar = options?.env?.statusBar ?? StatusBar;
  const nativeApp = options?.env?.app ?? App;
  const statusBarColor = options?.statusBarColor ?? DEFAULT_STATUS_BAR_COLOR;

  // Coalesce duplicate transitions when WebView visibilitychange and Capacitor appStateChange both fire
  let isForeground = doc ? !doc.hidden : true;
  const emitBackground = () => {
    if (!isForeground) return;
    isForeground = false;
    handlers.onBackground();
  };
  const emitForeground = () => {
    if (isForeground) return;
    isForeground = true;
    handlers.onForeground();
  };

  if (doc) {
    const onVisibility = () => {
      if (doc.hidden) {
        emitBackground();
      } else {
        emitForeground();
      }
    };
    doc.addEventListener('visibilitychange', onVisibility);
    cleanups.push(() => doc.removeEventListener('visibilitychange', onVisibility));
  }

  if (isNative) {
    try {
      await statusBar.setStyle({ style: Style.Light });
      await statusBar.setBackgroundColor({ color: statusBarColor });
    } catch {
      // StatusBar styling is best-effort across iOS/Android API levels
    }

    try {
      const backHandle = await nativeApp.addListener('backButton', () => {
        const handled = handlers.onBack();
        if (!handled) {
          void nativeApp.minimizeApp().catch(() => {});
        }
      });
      cleanups.push(() => {
        void backHandle.remove();
      });
    } catch {
      // Ignore on platforms without hardware back listener
    }

    try {
      const stateHandle = await nativeApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          emitForeground();
        } else {
          emitBackground();
        }
      });
      cleanups.push(() => {
        void stateHandle.remove();
      });
    } catch {
      // Ignore if plugin unavailable
    }
  }

  return () => {
    for (const fn of cleanups) {
      fn();
    }
  };
}

export async function hideNativeSplash(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if splash screen already hidden
  }
}
