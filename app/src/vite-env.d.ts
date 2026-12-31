/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ADMOB_ANDROID_REWARDED_ID?: string;
  readonly VITE_ADMOB_IOS_REWARDED_ID?: string;
  readonly VITE_IAP_ATELIER_PACK_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  LineDryNative?: { getLocale?: () => string; isDebugBuild?: () => boolean };
}

declare var LineDryNative:
  | { getLocale?: () => string; isDebugBuild?: () => boolean }
  | undefined;
declare const __APP_VERSION__: string;
