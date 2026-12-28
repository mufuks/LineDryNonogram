# Line Dry: Nonogram — Android & iOS Mobile Store Packaging Guide

This guide explains how to package **Line Dry: Nonogram** (`com.mufuks.linedry`) into native **Android (`.apk` / Google Play `.aab`)** and **iOS (App Store `.ipa`)** builds using **Capacitor 7** and **GitHub Actions**.

`app/android/` (portrait-locked, pre-populated with Ghibli adaptive launcher icons + `#efe9dd` splash screens, and env-driven release signing) and `.github/workflows/android-apk.yml` + `.github/workflows/release-android.yml` are already wired into the repository. `app/ios/` is added on macOS (or macOS CI) when preparing the App Store build.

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

## 2. Bundle ID & GitHub Actions Secrets

`app/capacitor.config.ts` and `app/android/app/build.gradle` are configured with `com.mufuks.linedry` (`Line Dry`).

For automated signed Release APKs and Google Play `.aab` bundles via `.github/workflows/android-apk.yml` (and automatic GitHub Releases on `v*` tags via `release-android.yml`), add these 4 Repository Secrets in GitHub (**Settings → Secrets and variables → Actions**):

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded `.jks` / `.keystore` file
- `ANDROID_KEYSTORE_PASSWORD`: Keystore password
- `ANDROID_KEY_ALIAS`: Key alias
- `ANDROID_KEY_PASSWORD`: Key password

*(When these secrets are not yet configured, GitHub Actions automatically falls back to building a downloadable `LineDry-v<version>-debug.apk` artifact so you can sideload and test immediately on Android!)*

> **Note on Service Worker vs. Native WebViews:** `npm run build` emits `app/dist/sw.js` for offline browser/PWA play, while `npm run build:capacitor` (`vite build --mode capacitor`) omits `dist/sw.js` completely — and `app/src/main.ts` also skips SW registration whenever `Capacitor.isNativePlatform()` is `true`.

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
2. Bump `"version"` in `app/package.json` (using pre-release `0.x.y` before store launch, e.g. `0.1.0` → `0.1.1` → `0.2.0`, and `1.0.0` for public release). `app/android/app/build.gradle` automatically derives `versionName` and monotonic `versionCode` (`major * 10000 + minor * 100 + patch`) directly from `app/package.json`, and GitHub Actions names APK/AAB outputs from the same version.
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
