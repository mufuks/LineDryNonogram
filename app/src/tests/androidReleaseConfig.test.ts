import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '..');

describe('Android release build & splash screen invariants', () => {
  it('preserves Capacitor bridge, annotations, and JavascriptInterface under R8 minification', () => {
    const buildGradle = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/build.gradle'),
      'utf-8',
    );
    const proguard = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/proguard-rules.pro'),
      'utf-8',
    );

    if (/minifyEnabled\s+true/.test(buildGradle)) {
      expect(proguard).toMatch(/-keepattributes\s+.*\*Annotation\*/);
      expect(proguard).toContain('-keep class com.getcapacitor.**');
      expect(proguard).toContain('-keep class com.capacitorjs.**');
      expect(proguard).toContain('@com.getcapacitor.PluginMethod');
      expect(proguard).toContain('@android.webkit.JavascriptInterface');
    }
  });

  it('enables immediate native splash handoff with launchAutoHide so startup flows directly into the launch intro', () => {
    const capConfig = fs.readFileSync(path.join(APP_ROOT, 'capacitor.config.ts'), 'utf-8');
    expect(capConfig).not.toMatch(/launchAutoHide:\s*false/);
    expect(capConfig).toMatch(/launchAutoHide:\s*true/);
    expect(capConfig).toMatch(/launchShowDuration:\s*0/);
  });

  it('configures iconless warm-linen Android 12+ SplashScreen and cutout-safe light status bar across API levels', () => {
    const stylesXml = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/values/styles.xml'),
      'utf-8',
    );
    const stylesV28 = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/values-v28/styles.xml'),
      'utf-8',
    );
    const stylesV31 = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/values-v31/styles.xml'),
      'utf-8',
    );
    const emptyIcon = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/drawable/splash_empty.xml'),
      'utf-8',
    );

    expect(stylesXml).toContain('name="windowSplashScreenBackground">#efe9dd');
    expect(stylesXml).toContain('name="windowSplashScreenAnimatedIcon">@drawable/splash_empty');
    expect(stylesXml).toContain('name="postSplashScreenTheme"');
    expect(stylesV28).toContain('name="android:windowLayoutInDisplayCutoutMode">shortEdges');
    expect(stylesV28).toContain('name="android:windowLightNavigationBar">true');
    expect(stylesV31).toContain('name="android:windowSplashScreenAnimatedIcon">@drawable/splash_empty');
    expect(stylesV31).toContain('name="android:windowSplashScreenBackground">#efe9dd');
    expect(stylesV31).toContain('name="android:windowLayoutInDisplayCutoutMode">shortEdges');
    expect(emptyIcon).toContain('@android:color/transparent');
  });

  it('keeps package.json and package-lock.json versions synchronized with monotonic SemVer', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package.json'), 'utf-8')) as {
      version: string;
    };
    const lock = JSON.parse(
      fs.readFileSync(path.join(APP_ROOT, 'package-lock.json'), 'utf-8'),
    ) as { version: string; packages: { '': { version: string } } };

    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages[''].version).toBe(pkg.version);
  });

  it('targets Android 16 (API 36), Capacitor 8 toolchain, v1+v2+v3 signing, testOnly=false, and <600dp dynamic portrait lock', () => {
    const varsGradle = fs.readFileSync(path.join(APP_ROOT, 'android/variables.gradle'), 'utf-8');
    const rootGradle = fs.readFileSync(path.join(APP_ROOT, 'android/build.gradle'), 'utf-8');
    const wrapperProps = fs.readFileSync(
      path.join(APP_ROOT, 'android/gradle/wrapper/gradle-wrapper.properties'),
      'utf-8',
    );
    const gradleProps = fs.readFileSync(path.join(APP_ROOT, 'android/gradle.properties'), 'utf-8');
    const appGradle = fs.readFileSync(path.join(APP_ROOT, 'android/app/build.gradle'), 'utf-8');
    const manifest = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf-8',
    );
    const mainActivity = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/java/com/cervocraft/linedry/MainActivity.java'),
      'utf-8',
    );
    const capConfig = fs.readFileSync(path.join(APP_ROOT, 'capacitor.config.ts'), 'utf-8');
    const tokensCss = fs.readFileSync(path.join(APP_ROOT, 'src/ui/styles/tokens.css'), 'utf-8');

    expect(varsGradle).toContain('minSdkVersion = 24');
    expect(varsGradle).toContain('compileSdkVersion = 36');
    expect(varsGradle).toContain('targetSdkVersion = 36');
    expect(rootGradle).toContain('com.android.tools.build:gradle:8.13.0');
    expect(wrapperProps).toContain('gradle-8.14.3-all.zip');
    expect(gradleProps).toContain('android.injected.testOnly=false');
    expect(appGradle).toContain('enableV1Signing = true');
    expect(appGradle).toContain('enableV2Signing = true');
    expect(appGradle).toContain('enableV3Signing = true');

    // CervoCraft standard: never hardcode portrait in AndroidManifest; lock <600dp phones in MainActivity.onCreate
    expect(manifest).not.toContain('android:screenOrientation="portrait"');
    expect(mainActivity).toContain('smallestScreenWidthDp < 600');
    expect(mainActivity).toContain('ActivityInfo.SCREEN_ORIENTATION_PORTRAIT');

    // Capacitor 8 edge-to-edge SystemBars + CSS safe-area vars
    expect(capConfig).toContain('SystemBars:');
    expect(capConfig).toMatch(/insetsHandling:\s*'css'/);
    expect(tokensCss).toContain('var(--safe-area-inset-top');
  });

  it('keeps single-source SemVer versionCode synced via scripts/sync-version.mjs with overflow guards', async () => {
    const mod = await import('../../scripts/sync-version.mjs');

    expect(mod.computeVersionCode('0.4.0')).toBe(400);
    expect(mod.computeVersionCode('1.0.0')).toBe(10000);
    expect(mod.computeVersionCode('1.2.3')).toBe(10203);
    expect(() => mod.computeVersionCode('1.100.0')).toThrow();
    expect(() => mod.computeVersionCode('1.0.100')).toThrow();

    const pkg = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package.json'), 'utf-8')) as {
      version: string;
      versionCode: number;
    };
    const res = mod.syncVersions({ checkOnly: true, silent: true });
    expect(res.version).toBe(pkg.version);
    expect(res.versionCode).toBe(pkg.versionCode);
    expect(pkg.versionCode).toBe(mod.computeVersionCode(pkg.version));
  });

  it('enforces CervoCraft Android CI/CD security, signing verification, and least-privilege permissions', () => {
    const apkYml = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/android-apk.yml'), 'utf-8');
    const relYml = fs.readFileSync(
      path.join(REPO_ROOT, '.github/workflows/release-android.yml'),
      'utf-8',
    );

    expect(apkYml).toMatch(/build-android:[\s\S]*?permissions:\r?\n\s+contents: read/);
    expect(apkYml).toMatch(/publish-github-release:[\s\S]*?permissions:\r?\n\s+contents: write/);
    expect(apkYml).toContain('timeout-minutes:');
    expect(apkYml).toContain('workflow_call:');
    expect(apkYml).toContain('platforms;android-36');
    expect(apkYml).toContain('npm ci');
    expect(apkYml).not.toContain('npm install');
    expect(apkYml).toContain('npm run version:check');
    expect(apkYml).toContain('npm test');
    expect(apkYml).toContain('cancel-in-progress: ${{ !startsWith(github.ref, \'refs/tags/\') }}');
    expect(apkYml).toContain("trap 'rm -f");
    expect(apkYml).toContain('--no-daemon');
    expect(apkYml).toContain('apksigner" verify');
    expect(apkYml).toContain('testOnly');
    expect(apkYml).toContain('jarsigner -verify');
    expect(apkYml).toContain('require_signing:');

    for (const secretKey of [
      'ANDROID_KEYSTORE_BASE64',
      'ANDROID_KEYSTORE_PASSWORD',
      'ANDROID_KEY_ALIAS',
      'ANDROID_KEY_PASSWORD',
    ]) {
      expect(apkYml).toContain(`\${${secretKey}:-}`);
    }

    expect(relYml).toContain('uses: ./.github/workflows/android-apk.yml');
    expect(relYml).toContain('build_aab: true');
    expect(relYml).toContain('require_signing: true');
    expect(relYml).toContain('workflow_dispatch:');
    expect(relYml).toContain('tags:');
    expect(relYml).toContain('secrets: inherit');

    // Secrets must only ever appear in env: assignments, never interpolated directly in run: shell commands
    for (const yml of [apkYml, relYml]) {
      const secretLines = yml.split(/\r?\n/).filter((line) => line.includes('${{ secrets.'));
      for (const line of secretLines) {
        expect(line).toMatch(/^\s+[A-Z0-9_]+:\s*\$\{\{\s*secrets\.[A-Z0-9_]+\s*\}\}\s*$/);
      }
    }
  });

  it('declares Turkish/English/German locales and exposes native Android locale bridge safely', () => {
    const manifest = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf-8',
    );
    const localesConfig = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/xml/locales_config.xml'),
      'utf-8',
    );
    const trStrings = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/values-tr/strings.xml'),
      'utf-8',
    );
    const deStrings = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/res/values-de/strings.xml'),
      'utf-8',
    );
    const mainActivity = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/java/com/cervocraft/linedry/MainActivity.java'),
      'utf-8',
    );

    expect(manifest).toContain('android:localeConfig="@xml/locales_config"');
    expect(localesConfig).toContain('android:name="tr"');
    expect(localesConfig).toContain('android:name="en"');
    expect(localesConfig).toContain('android:name="de"');
    expect(trStrings).toContain('Line Dry');
    expect(deStrings).toContain('Line Dry');
    expect(mainActivity).toContain('LineDryNative');
    expect(mainActivity).toContain('@JavascriptInterface');
    expect(mainActivity).toContain('isDebugBuild()');
    expect(mainActivity).toContain('ApplicationInfo.FLAG_DEBUGGABLE');
    // Must attach JS bridge inside load() BEFORE super.load() so index.html sees it on first page load
    expect(mainActivity.indexOf('addJavascriptInterface')).toBeGreaterThan(-1);
    expect(mainActivity.indexOf('addJavascriptInterface')).toBeLessThan(
      mainActivity.indexOf('super.load()'),
    );
  });

  it('configures AdMob APPLICATION_ID manifest placeholder, ProGuard keep, and non-hanging RewardedAd listeners', () => {
    const manifest = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf-8',
    );
    const buildGradle = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/build.gradle'),
      'utf-8',
    );
    const proguard = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/proguard-rules.pro'),
      'utf-8',
    );
    const rewardedAds = fs.readFileSync(
      path.join(APP_ROOT, 'src/platform/rewardedAds.ts'),
      'utf-8',
    );

    expect(manifest).toContain('com.google.android.gms.ads.APPLICATION_ID');
    expect(manifest).toContain('${admobAppId}');
    expect(buildGradle).toContain('manifestPlaceholders = [admobAppId: admobAppId]');
    expect(proguard).toContain('com.getcapacitor.community.admob.**');
    // Must handle Dismissed & FailedToShow alongside Rewarded so early ad closes never hang
    expect(rewardedAds).toContain('RewardAdPluginEvents.Rewarded');
    expect(rewardedAds).toContain('RewardAdPluginEvents.Dismissed');
    expect(rewardedAds).toContain('RewardAdPluginEvents.FailedToShow');
  });

  it('uses CervoCraft package identifier com.cervocraft.linedry consistently across Android, Capacitor, and ProGuard', () => {
    const capConfig = fs.readFileSync(path.join(APP_ROOT, 'capacitor.config.ts'), 'utf-8');
    const buildGradle = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/build.gradle'),
      'utf-8',
    );
    const proguard = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/proguard-rules.pro'),
      'utf-8',
    );
    const mainActivityPath = path.join(
      APP_ROOT,
      'android/app/src/main/java/com/cervocraft/linedry/MainActivity.java',
    );
    const legacyJavaDir = path.join(APP_ROOT, 'android/app/src/main/java/com/mufuks');

    expect(capConfig).toMatch(/appId:\s*'com\.cervocraft\.linedry'/);
    expect(buildGradle).toMatch(/namespace\s*=?\s*"com\.cervocraft\.linedry"/);
    expect(buildGradle).toContain('applicationId "com.cervocraft.linedry"');
    expect(proguard).toContain('-keep class com.cervocraft.linedry.**');
    expect(proguard).not.toContain('com.mufuks.linedry');

    expect(fs.existsSync(mainActivityPath)).toBe(true);
    expect(fs.readFileSync(mainActivityPath, 'utf-8')).toContain('package com.cervocraft.linedry;');
    expect(fs.existsSync(legacyJavaDir)).toBe(false);

    for (const rel of [
      'android/app/src/main/res/values/strings.xml',
      'android/app/src/main/res/values-tr/strings.xml',
      'android/app/src/main/res/values-de/strings.xml',
    ]) {
      const xml = fs.readFileSync(path.join(APP_ROOT, rel), 'utf-8');
      expect(xml, `${rel} package_name`).toContain(
        '<string name="package_name">com.cervocraft.linedry</string>',
      );
      expect(xml, `${rel} custom_url_scheme`).toContain(
        '<string name="custom_url_scheme">com.cervocraft.linedry</string>',
      );
    }
  });

  it('declares POST_NOTIFICATIONS, strips SCHEDULE_EXACT_ALARM via tools:node="remove", and ships monochrome whisper icon (Review Focus #4)', () => {
    const manifest = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf-8',
    );
    const capConfig = fs.readFileSync(path.join(APP_ROOT, 'capacitor.config.ts'), 'utf-8');
    const smallIconPath = path.join(
      APP_ROOT,
      'android/app/src/main/res/drawable/ic_stat_linedry.xml',
    );

    expect(manifest).toContain('xmlns:tools="http://schemas.android.com/tools"');
    expect(manifest).toContain('android.permission.POST_NOTIFICATIONS');
    expect(manifest).toMatch(
      /<uses-permission\s+android:name="android\.permission\.SCHEDULE_EXACT_ALARM"\s+tools:node="remove"\s*\/>/,
    );
    expect(fs.existsSync(smallIconPath)).toBe(true);
    const iconXml = fs.readFileSync(smallIconPath, 'utf-8');
    expect(iconXml).toContain('<vector');
    expect(iconXml).toContain('#FFFFFFFF');

    expect(capConfig).toContain('LocalNotifications:');
    expect(capConfig).toMatch(/smallIcon:\s*'ic_stat_linedry'/);
    expect(capConfig).toMatch(/iconColor:\s*'#C86B45'/);
  });

  it('declares Google Play BILLING permission and keeps @capgo/native-purchases + BillingClient under R8', () => {
    const manifest = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf-8',
    );
    const proguard = fs.readFileSync(
      path.join(APP_ROOT, 'android/app/proguard-rules.pro'),
      'utf-8',
    );

    expect(manifest).toContain('com.android.vending.BILLING');
    expect(proguard).toContain('ee.forgr.nativepurchases.**');
    expect(proguard).toContain('com.android.billingclient.**');
  });
});
