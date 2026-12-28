import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface PlatformLifecycleHandlers {
  onBack: () => boolean;
  onBackground: () => void;
  onForeground: () => void;
}

export async function initPlatformLifecycle(
  handlers: PlatformLifecycleHandlers,
): Promise<() => void> {
  const cleanups: Array<() => void> = [];

  if (typeof document !== 'undefined') {
    const onVisibility = () => {
      if (document.hidden) {
        handlers.onBackground();
      } else {
        handlers.onForeground();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    cleanups.push(() => document.removeEventListener('visibilitychange', onVisibility));
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.setBackgroundColor({ color: '#efe9dd' });
    } catch {
      // StatusBar styling is best-effort across iOS/Android API levels
    }

    try {
      const backHandle = await App.addListener('backButton', () => {
        const handled = handlers.onBack();
        if (!handled) {
          void App.minimizeApp().catch(() => {});
        }
      });
      cleanups.push(() => {
        void backHandle.remove();
      });
    } catch {
      // Ignore on platforms without hardware back listener
    }

    try {
      const stateHandle = await App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          handlers.onForeground();
        } else {
          handlers.onBackground();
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
