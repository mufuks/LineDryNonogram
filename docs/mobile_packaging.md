# Line Dry: Nonogram — Android & iOS Mobile Store Packaging Guide

This guide explains how to package **Line Dry: Nonogram** (`com.cervocraft.linedry` · **CervoCraft**) into native **Android (`.apk` / Google Play `.aab`)** and **iOS (App Store `.ipa`)** builds using **Capacitor 8** and **GitHub Actions**.

`app/android/` (Android 16 / API 36, runtime `< 600dp` phone portrait lock / free tablet orientation, pre-populated with Ghibli adaptive launcher icons + `#efe9dd` splash screens, `testOnly=false`, and env-driven `v1+v2+v3` release signing) and `.github/workflows/android-apk.yml` + `.github/workflows/release-android.yml` are already wired into the repository. `app/ios/` is added on macOS (or macOS CI via `--packagemanager CocoaPods`) when preparing the App Store build.

---

## 1. Prerequisites

- **Shared:** Node.js `v22+` and npm (`app/` dependencies installed via `npm install`).
- **Android (Google Play):**
  - Android Studio Otter (`2025.x+`) or newer with Android SDK Platform **36** (Android 16) and Android Build-Tools `36.0.0`.
  - **JDK 21+** (required by Capacitor 8 / Gradle `8.14.3` / AGP `8.13.0`).
- **iOS (App Store):**
  - macOS with Xcode 16+ and Command Line Tools (`xcode-select --install`), OR a cloud macOS CI runner (GitHub Actions `macos-15`, Codemagic, or Ionic Appflow).
  - CocoaPods (`gem install cocoapods` or `brew install cocoapods`).
  - Apple Developer account for provisioning profiles & signing certificates.

---

## 2. Bundle ID & GitHub Actions Secrets

`app/capacitor.config.ts` and `app/android/app/build.gradle` are configured with `com.cervocraft.linedry` (`Line Dry`).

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

Confirm `app/dist/portfolio/` contains `palette.json`, `manifest.json`, all 28 `season-01/*.json`, and all 9 `secrets/*.json` files.

---

## 4. Android Packaging (Google Play `.aab`)

From `app/`:

```powershell
# 1. Install Capacitor 8 Android platform & scaffold native project (first time only)
npm install @capacitor/android@^8
npx cap add android

# 2. Sync web bundle & native plugins into android/
npx cap sync android
```

### Dynamic Orientation (`MainActivity.java` — CervoCraft Android 16 Standard)
Never hardcode `android:screenOrientation="portrait"` in `AndroidManifest.xml` (Android 16 requires large screens `>= 600dp` to remain resizable and rotatable). Instead, `MainActivity.onCreate()` locks portrait **only on phones** (`smallestScreenWidthDp < 600`) while keeping tablets and unfolded devices free to rotate.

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
2. Bump `"version"` in `app/package.json` (using pre-release `0.x.y` before store launch, e.g. `0.4.0` → `0.4.1`, and `1.0.0` for public release) and run `npm run version:sync` in `app/`. This computes monotonic `versionCode` (`major * 10000 + minor * 100 + patch`) and synchronizes `app/package.json`, `app/package-lock.json`, and `README.md`; `app/android/app/build.gradle` and `app/scripts/configure-ios.mjs` derive the exact same code automatically. Tagging `vX.Y.Z` triggers `.github/workflows/release-android.yml` to build and verify both the signed `.apk` and Google Play `.aab`.
3. Select **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)** using your Play App Signing upload keystore (keep keystore files & passwords outside git!).
4. Test on a physical Android device (verifying safe-area status bar `#efe9dd`, hardware Back button routing `Solve → Piece → Home → minimize`, Haptics, and offline airplane-mode launch).

---

## 5. iOS Packaging (Turnkey Zero-Cost Ready + App Store `.ipa`)

`@capacitor/ios@^8`, mobile-safe `ios` WKWebView config (`contentInset: 'never'`, `scrollEnabled: false`, `allowsLinkPreview: false`), Apple's mandatory `app/ios-templates/PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, `UserDefaults` reason `CA92.1`), the automated patcher `app/scripts/configure-ios.mjs`, and the manual-dispatch GitHub Actions workflow `.github/workflows/ios-build.yml` are already wired into the repository.

### A. Zero-Cost iPhone Verification Today (No Apple Developer Account Needed)
1. **iPhone PWA (Instant Safari Test):** Publish `app/dist/` (`npm run build`) to any HTTPS host (e.g. Cloudflare Pages / GitHub Pages) and open on iPhone Safari → **Share → Add to Home Screen** for full-screen notched offline play.
2. **Free macOS Simulator CI Build:** Trigger **GitHub Actions → `Build Line Dry iOS (Simulator / TestFlight)` → Run workflow** manually (`workflow_dispatch` only — zero CI minutes spent on normal pushes). Without Apple signing secrets, it runs `npx cap add ios --packagemanager CocoaPods` + icons/splash + `node scripts/configure-ios.mjs` + `xcodebuild -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO` to verify clean Xcode compilation and uploads a Simulator `.app.zip`.

### B. Turnkey App Store / TestFlight Activation (Once Apple Developer Program Is Active)
Add these GitHub Actions Secrets (**Settings → Secrets and variables → Actions**) and re-run **`Build Line Dry iOS (Simulator / TestFlight)`** with `upload_testflight: true`:

- `IOS_TEAM_ID`: 10-character Apple Developer Team ID
- `IOS_P12_BASE64` & `IOS_P12_PASSWORD`: Base64-encoded Apple Distribution `.p12` certificate & export password
- `IOS_PROVISIONING_PROFILE_BASE64`: Base64-encoded App Store distribution `.mobileprovision` for `com.cervocraft.linedry`
- `ADMOB_IOS_APP_ID` (`ca-app-pub-XXXX~YYYY`) & `ADMOB_IOS_REWARDED_UNIT_ID` (`ca-app-pub-XXXX/ZZZZ`)
- *(For automatic TestFlight upload)* `APP_STORE_CONNECT_API_KEY_ID`, `APP_STORE_CONNECT_API_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY_P8_BASE64`

> **Privacy & ATT Note:** `app/src/platform/rewardedAds.ts` serves non-personalized ads (`npa: true`) with Google UMP GDPR consent and zero cross-app tracking, matching `PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`) and Google's official `SKAdNetworkItems` injected by `app/scripts/configure-ios.mjs`. `configure-ios.mjs` also locks iPhone-only (`TARGETED_DEVICE_FAMILY = 1`), portrait-only orientation, `en/tr/de` localizations, `ITSAppUsesNonExemptEncryption = false`, single-source SemVer versioning from `app/package.json`, and App-target-only Release signing (so CocoaPods resource bundles never collide with provisioning profiles).

### C. Local macOS Workflow (Optional, If Building on a Mac)

```bash
cd app
npm run build:capacitor
npx cap add ios --packagemanager CocoaPods
npx @capacitor/assets generate --ios --iconBackgroundColor "#efe9dd" --splashBackgroundColor "#efe9dd"
npm run cap:sync:ios
npx cap open ios
```

---

## 6. Updating Content After Launch (Safe Checksum Persistence)

When Season 1 pixel art is refined via `tools/build_portfolio.py` (updating a piece's `sha256` `checksum`), rebuild `app/` (`npm run build`) and run `npx cap sync`. Existing player saves automatically reconcile via `app/src/state/persistence.ts`:
- Completed pieces remain marked completed (`completed: true`) without re-locking subsequent pieces.
- In-progress pieces preserve all in-bounds `solvedTiles` while safely discarding only stale partial `10×10` cell drafts.
