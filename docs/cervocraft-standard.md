# CervoCraft — Shared Studio Architecture & Release Standard (v1.0)

This canonical blueprint defines the shared engineering, brand, versioning, mobile packaging, CI/CD, and AI-agent contracts across **CervoCraft** independent apps (**NokoNotes**, **Line Dry: Nonogram**, and all future releases) — **without** forcing a monorepo or dictating a single frontend framework.

---

## 1. Studio Identity & Portable Brand Kit

| Standard | Canonical Value |
|---|---|
| **Studio Name** | `CervoCraft` (`INDIE APPS & GAMES` / `INDIE STUDIO`) |
| **Package / Bundle ID** | `com.cervocraft.<app>` (e.g. `com.cervocraft.nokonotes`, `com.cervocraft.linedry`) |
| **Support & Privacy Email** | `cervocraft@gmail.com` (`mailto:cervocraft@gmail.com`) |
| **Palette Tokens** | `deepForest: #1E352F` · `warmTerracotta: #C86B45` · `goldenOchre: #D99841` · `softCream: #F4EFEB` · `charcoalEspresso: #2B2321` |
| **High-Res Masters** | Canonical PNG/JPG masters live in `LineDryNonogram/docs/brand/` (1024×1024 monograms, terracotta seal, 16:9 Google Play developer banner). |
| **Runtime WebP Bundle** | Every app ships only the 3 lightweight runtime WebPs (~70 KB total): `cervocraft-monogram-ink-gold.webp`, `cervocraft-monogram-ink.webp`, `cervocraft-seal-terracotta.webp`. |

### Zero-Dependency Brand Module (Two Supported Frontend Paths)
- **Path A — Bundled TypeScript (e.g. Vite + TS + Canvas):** Drop-in `src/brand/cervoCraft.ts` (zero imports) + `public/art/brand/*.webp`.
- **Path B — Zero-Bundler Vanilla JS (e.g. NokoNotes):** Drop-in root `brand.js` (`Object.freeze` constants) + `assets/brand/*.webp` registered in `prepare-web.js` and `sw.js`.

### Required Brand Touchpoints
1. **Launch Signature / Bumper:** Subtle `by CervoCraft` or parchment monogram intro that respects `prefers-reduced-motion`.
2. **Settings / Profile Colophon & Zero-SDK Bug Reporting:** Circular Warm Terracotta seal (`cervocraft-seal-terracotta.webp`) + app version + `by CervoCraft` + clickable `cervocraft@gmail.com` powered by the shared zero-dependency `buildSupportMailto({ appName, version, language, platform, screen })` helper (`%20` RFC encoding, strictly anonymous app/version/language/platform/screen metadata, zero personal data, zero telemetry/crash SDKs).
3. **Branded Privacy Policy:** Standalone static HTML (GitHub Pages ready) displaying the CervoCraft monogram, `by CervoCraft · com.cervocraft.<app>` subtitle, automatic `navigator.language` selection with manual language toggles, and `cervocraft@gmail.com`. New apps use `docs/privacy.html` (existing published URLs like `NokoNotes/docs/privacy-policy.html` are never broken).

---

## 2. Frontend Freedom, Unified Native Floor (Capacitor 8 + Android 16)

Each product picks the leanest frontend architecture suited to its domain (Zero-Bundler Vanilla JS, Vite + TypeScript + Canvas, etc.) while sharing one modern native floor:

- **Capacitor:** `^8.0.0` across `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`, and official/community plugins.
- **Android SDK Matrix:**
  - `minSdkVersion = 24` (**Android 7.0+**, covering ~99%+ of active Play devices)
  - `compileSdkVersion = 36` & `targetSdkVersion = 36` (**Android 16**, Google Play 2026 compliant)
  - **AGP `8.13.0`**, **Gradle `8.14.3`**, **JDK 21 (Temurin)**.
- **Signing & Install Compatibility:**
  - Universal `enableV1Signing = true`, `enableV2Signing = true`, `enableV3Signing = true`.
  - `android.injected.testOnly=false` in `gradle.properties` (prevents Android 13+ / Samsung One UI sideload blocks).
  - R8/ProGuard keep rules for `com.cervocraft.<app>.**`, `com.getcapacitor.**`, `com.capacitorjs.**`, `@PluginMethod`, and `@JavascriptInterface` (when used).
- **Dynamic Orientation Standard (`< 600dp` Phone Lock / Tablet Free):**
  - **Never** hardcode `android:screenOrientation="portrait"` in `AndroidManifest.xml` (Android 16 ignores/flags orientation locks on large screens `>= 600dp`).
  - Lock portrait at runtime in `MainActivity.onCreate()` **only** for phones:
    ```java
    if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }
    ```
- **Edge-to-Edge Safe Areas:** Use `viewport-fit=cover` in HTML, Capacitor 8 `SystemBars` (`insetsHandling: 'css'`), and CSS `var(--safe-area-inset-*, env(safe-area-inset-*, 0px))`.
- **Two Supported Native Shell Patterns (Same Verification Contract):**
  - **Ephemeral Native Shell** *(e.g. NokoNotes)*: `android/` and `ios/` are gitignored and generated/patched deterministically in CI via `scripts/setup-android-assets.sh`, `scripts/configure-android-release.js`, and `scripts/configure-ios.js`.
  - **Committed Native Shell** *(e.g. Line Dry)*: `app/android/` is committed for custom native bridges/resources (`LineDryNative`, `locales_config.xml`, layered `styles.xml`), while `app/ios/` stays ephemeral.

---

## 3. Single-Source SemVer Versioning

- Edit **only** `"version"` (`X.Y.Z`) in `package.json` (or `app/package.json`) and run `npm run version:sync`.
- **Deterministic Build Code Formula (Android `versionCode` & iOS `CURRENT_PROJECT_VERSION`):**
  ```text
  versionCode = major * 10000 + minor * 100 + patch
  ```
  - Examples: `0.4.0 → 400`, `1.0.0 → 10000`, `1.2.3 → 10203`.
  - Overflow guard: `minor` and `patch` MUST be integers in `0..99` (throw error otherwise).
- Every repo MUST provide `npm run version:sync` and `npm run version:check`, enforced in both unit tests and CI.
- **Release Artifact Naming:**
  - APK: `<AppName>-v<X.Y.Z>-<release|debug>.apk`
  - Google Play AAB: `<AppName>-v<X.Y.Z>-code<versionCode>.aab`

---

## 4. Hardened CI/CD & Release Security Contract

### Standard GitHub Actions Secrets (Android)
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
*(Apps with optional AdMob add `ADMOB_APP_ID` / `ADMOB_REWARDED_UNIT_ID`; ad-free apps strip `AD_ID` via `tools:node="remove"`.)*

### Mandatory Workflow Guarantees
1. **Reusable Engine + Thin Release Caller:**
   - Core workflow supports `workflow_dispatch`, `workflow_call`, and filtered `push` (`paths` or `paths-ignore` for docs/markdown).
   - Release caller triggers on `push: tags: ['v*']` and `workflow_dispatch`, calling the core workflow with `build_aab: true`, `require_signing: true`, `publish_release: true`, `secrets: inherit`.
2. **Least-Privilege Job Split & Timeouts:**
   - `build-android`: `permissions: contents: read`, `timeout-minutes: 25`.
   - `publish-github-release`: separate job (`needs: build-android`), `permissions: contents: write`, `timeout-minutes: 10`.
   - Tag-safe `concurrency`: `cancel-in-progress: ${{ !startsWith(github.ref, 'refs/tags/') }}`.
3. **Quality & Version Gates:**
   - Always run `npm ci` (never `npm install`), `version:check`, full automated test suite, and Git tag (`refs/tags/v*`) ↔ `package.json` version equality check before native builds.
   - Check all 4 `ANDROID_KEYSTORE_*` secrets individually; fail immediately when `build_aab` or `require_signing` is true and any secret is missing.
4. **Secret Hygiene & Ephemeral Keystore Cleanup:**
   - `${{ secrets.* }}` may appear **only** in `env:` assignments, never interpolated inside `run:` shell scripts (verified by automated regex tests).
   - Decode the keystore, run `./gradlew ... --no-daemon`, and delete the temporary keystore in the **same step** using `trap 'rm -f "${KEYSTORE_FILE}"' EXIT`.
5. **Post-Build Binary Verification & Naked Releases:**
   - APK: `apksigner verify --verbose --print-certs`, `zipalign -c 4`, and `aapt2 dump badging` failing if `testOnly` is present.
   - AAB: `jarsigner -verify -verbose -certs` failing unless `jar verified` is present.
   - Publish naked `.apk` + `.aab` directly to GitHub Releases via `gh release create/upload --clobber` (no zip wrapper).
6. **Node 24-Ready GitHub Actions:** Standardized on `actions/checkout@v7`, `actions/setup-node@v7`, `actions/setup-java@v6`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`.

---

## 5. Turnkey Zero-Cost iOS Standard

- Workflow `.github/workflows/ios-build.yml`: **manual `workflow_dispatch` only** (zero macOS runner cost on push), `runs-on: macos-15`, `timeout-minutes: 35`, `permissions: contents: read`.
- Because Capacitor 8 defaults fresh iOS projects to SPM, scaffold explicitly with:
  ```bash
  npx cap add ios --packagemanager CocoaPods
  ```
- Ship `ios-templates/PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, `UserDefaults CA92.1`) and an idempotent `scripts/configure-ios.{js,mjs}` patcher that derives `CURRENT_PROJECT_VERSION` from the shared SemVer formula, sets `ITSAppUsesNonExemptEncryption = false`, registers all app locales, bundles `PrivacyInfo.xcprivacy`, and applies manual Release signing **only** to the `App` target (never CocoaPods resource bundles).
- Without Apple Developer secrets (`IOS_TEAM_ID`, `IOS_P12_BASE64`, `IOS_P12_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`), build an unsigned iOS Simulator `.app.zip` (`CODE_SIGNING_ALLOWED=NO`) for zero-cost Xcode verification; with secrets, archive/export a signed `.ipa` and optionally upload to TestFlight via App Store Connect API keys, cleaning up keychain/profiles under `if: always()`.

---

## 6. New CervoCraft App Bootstrap Checklist

Every repository under CervoCraft MUST ship:
- [ ] Root `README.md`, `CHANGELOG.md` (Keep a Changelog), `SECURITY.md`, and `AGENTS.md`
- [ ] `docs/walkthrough_master.md`, `docs/cervocraft-standard.md`, and branded `docs/privacy.html`
- [ ] `.gitignore` excluding `*.jks`, `*.keystore`, `*.p12`, `*.p8`, `*.mobileprovision`, `*.ipa`, `*.apk`, `*.aab`, `.env`, `.env.*`, `keystore.properties`
- [ ] Zero-dependency brand module + 3 runtime `*.webp` brand assets (~70 KB)
- [ ] `version:sync` / `version:check` script implementing `major * 10000 + minor * 100 + patch` (`minor, patch < 100`)
- [ ] Automated test suite verifying brand integrity, SemVer sync, Android 16 / `< 600dp` orientation, and CI secret/permission security rules
