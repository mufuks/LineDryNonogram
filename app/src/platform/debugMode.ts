export interface NativeDebugBridge {
  isDebugBuild?: () => boolean;
}

/**
 * Returns true ONLY in local Vite dev mode or debuggable Android APK builds
 * (`ApplicationInfo.FLAG_DEBUGGABLE`). Always returns false in signed release APKs,
 * Google Play AABs, and production web bundles.
 */
export function isDebugBuildEnabled(
  envDev: boolean = Boolean(import.meta.env?.DEV),
  nativeBridge: NativeDebugBridge | undefined = globalThis.LineDryNative,
): boolean {
  if (envDev) return true;
  try {
    return nativeBridge?.isDebugBuild?.() === true;
  } catch {
    return false;
  }
}
