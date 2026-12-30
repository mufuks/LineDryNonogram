import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP_ROOT = path.resolve(__dirname, '../..');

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
    expect(buildGradle).toContain('namespace "com.cervocraft.linedry"');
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
});
