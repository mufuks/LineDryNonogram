import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export interface HapticsService {
  setEnabled(enabled: boolean): void;
  tapLight(): void;
  softReject(): void;
  lineComplete(): void;
  success(): void;
}

export interface HapticsEnvOptions {
  isNative?: boolean;
  vibrate?: ((pattern: number | number[]) => boolean) | undefined;
}

export function createHapticsService(
  initialEnabled: boolean,
  env?: HapticsEnvOptions,
): HapticsService {
  let enabled = initialEnabled;
  const isNative = env?.isNative ?? Capacitor.isNativePlatform();
  const webVibrate =
    env && 'vibrate' in env
      ? env.vibrate
      : typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
        ? navigator.vibrate.bind(navigator)
        : undefined;

  const pulseWeb = (pattern: number | number[]) => {
    if (!webVibrate) return;
    try {
      webVibrate(pattern);
    } catch {
      // Ignore browser gesture-policy errors
    }
  };

  return {
    setEnabled(next: boolean) {
      enabled = next;
    },
    tapLight() {
      if (!enabled) return;
      if (isNative) {
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      } else {
        pulseWeb(8);
      }
    },
    softReject() {
      if (!enabled) return;
      if (isNative) {
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        setTimeout(() => {
          if (enabled) {
            void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
          }
        }, 45);
      } else {
        pulseWeb([10, 24, 10]);
      }
    },
    lineComplete() {
      if (!enabled) return;
      if (isNative) {
        void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
      } else {
        pulseWeb(14);
      }
    },
    success() {
      if (!enabled) return;
      if (isNative) {
        void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
      } else {
        pulseWeb([14, 30, 22]);
      }
    },
  };
}
