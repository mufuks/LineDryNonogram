# Line Dry: Nonogram — Android & iOS Mobile Store Packaging Guide

This guide explains how to package the Phase 2 web runtime (`app/dist/`) into native **Google Play (`.aab`)** and **App Store (`.ipa`)** builds using **Capacitor 7**.

Phase 2 intentionally keeps generated `app/android/` and `app/ios/` folders out of git until you package on a machine with Android Studio / macOS Xcode (or a CI runner), keeping the repository clean and free of untracked platform boilerplate.

---

## 1. Prerequisites

- **Shared:** Node.js `v22+` and npm (`app/` dependencies installed via `npm install`).
- **Android (Google Play):**
  - Android Studio Ladybug (`2024.2.1+`) or newer with Android SDK Platform 35+ and Android Build-Tools.
  - **JDK 21+** (bundled with Android Studio Ladybug+; required by Capacitor 7 / Gradle 8.11 / AGP 8.7).
- **iOS (App Store):**
  - macOS with Xcode 16+ and Command Line Tools (`xcode-select --install`), OR a cloud macOS CI runner (GitHub Actions `macos-15`, Codemagic, or Ionic Appflow).
  - CocoaPods (`gem install cocoapods` or `brew install cocoapods`).
  - Apple Developer account for provisioning profiles & signing certificates.

---

## 2. Customize Store Bundle ID (Before First Native Init)

Edit `app/capacitor.config.ts` and replace the placeholder `appId` with your registered reverse-DNS bundle identifier:

```ts
const config: CapacitorConfig = {
  appId: 'com.yourdomain.linedry', // Replace placeholder 'com.linedry.nonogram'
  appName: 'Line Dry',
  webDir: 'dist',
  // ...
};
```

> **Note on Service Worker vs. Native WebViews:** The production web build emits `app/dist/sw.js` for offline browser/PWA play, and `app/src/main.ts` explicitly skips Service Worker registration whenever `Capacitor.isNativePlatform()` is `true`. Native Android/iOS builds load all bundled `dist/` assets (including all 20 `portfolio/*.json` files) directly from local storage with zero Service Worker interference.

---

## 3. Build Self-Contained Production Assets

Always verify Phase 1 portfolio integrity and run the full Phase 2 build before syncing native shells:

```powershell
# From repository root
python tools/build_portfolio.py --verify

# Build and verify Phase 2 web bundle + portfolio copy + tests
Set-Location app
npm test
npm run build
```

Confirm `app/dist/portfolio/` contains `palette.json`, `manifest.json`, and all 18 `season-01/*.json` files.

---

## 4. Android Packaging (Google Play `.aab`)

From `app/`:

```powershell
# 1. Install Capacitor 7 Android platform & scaffold native project (first time only)
npm install @capacitor/android@^7
npx cap add android

# 2. Sync web bundle & native plugins into android/
npx cap sync android
```

### Lock Portrait Orientation (`app/android/app/src/main/AndroidManifest.xml`)
Inside `<activity android:name=".MainActivity" ...>`, set:

```xml
android:screenOrientation="portrait"
```

### Generate Native Launcher Icons & Splash Screens
The `1024×1024` Studio Ghibli gouache master icons are already pre-generated under `app/assets/` (`app/assets/icon-only.png` for iOS/store and `app/assets/icon-foreground.png` for Android Adaptive safe-zone cropping). Optionally add a `2732×2732` warm linen splash (`#efe9dd`, `app/assets/splash.png`), then run:

```powershell
npx @capacitor/assets generate --android --iconBackgroundColor "#efe9dd" --splashBackgroundColor "#efe9dd"
```

### Build Signed Release `.aab`
1. Open the Android project in Android Studio:
   ```powershell
   npx cap open android
   ```
2. Update `versionCode` and `versionName` in `app/android/app/build.gradle`.
3. Select **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)** using your Play App Signing upload keystore (keep keystore files & passwords outside git!).
4. Test on a physical Android device (verifying safe-area status bar `#efe9dd`, hardware Back button routing `Solve → Piece → Home → minimize`, Haptics, and offline airplane-mode launch).

---

## 5. iOS Packaging (App Store `.ipa`)

Run on **macOS** (or macOS CI) from `app/`:

```bash
# 1. Install Capacitor 7 iOS platform & scaffold native project (first time only)
npm install @capacitor/ios@^7
npx cap add ios

# 2. Sync web bundle & native plugins (runs pod install automatically)
npx cap sync ios

# 3. Generate iOS app icons & splash assets
npx @capacitor/assets generate --ios --iconBackgroundColor "#efe9dd" --splashBackgroundColor "#efe9dd"
```

### Lock Portrait Orientation (`app/ios/App/App/Info.plist`)
Keep only portrait orientation under `UISupportedInterfaceOrientations` (and mirror the same array under `UISupportedInterfaceOrientations~ipad` if shipping as Universal rather than iPhone-only):

```xml
<key>UISupportedInterfaceOrientations</key>
<array>
  <string>UIInterfaceOrientationPortrait</string>
</array>
```

### Archive & Upload to App Store Connect
1. Open the Xcode workspace:
   ```bash
   npx cap open ios
   ```
2. Configure Signing & Capabilities (Team, Bundle Identifier matching `capacitor.config.ts`).
3. Increment **Version** (`CFBundleShortVersionString`) and **Build** (`CFBundleVersion`).
4. Choose **Product → Archive → Distribute App → App Store Connect**.
5. Test via TestFlight on an iPhone verifying notch/Dynamic Island safe areas (`viewport-fit=cover`), silent-switch Web Audio behavior, native Haptics, and offline airplane-mode persistence.

---

## 6. Updating Content After Launch (Safe Checksum Persistence)

When Season 1 pixel art is refined via `tools/build_portfolio.py` (updating a piece's `sha256` `checksum`), rebuild `app/` (`npm run build`) and run `npx cap sync`. Existing player saves automatically reconcile via `app/src/state/persistence.ts`:
- Completed pieces remain marked completed (`completed: true`) without re-locking subsequent pieces.
- In-progress pieces preserve all in-bounds `solvedTiles` while safely discarding only stale partial `10×10` cell drafts.
