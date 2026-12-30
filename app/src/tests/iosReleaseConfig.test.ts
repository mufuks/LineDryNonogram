import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '..');

const SAMPLE_INFO_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>CFBundleDevelopmentRegion</key>
\t<string>en</string>
\t<key>CFBundleDisplayName</key>
\t<string>My App</string>
\t<key>CFBundleShortVersionString</key>
\t<string>$(MARKETING_VERSION)</string>
\t<key>CFBundleVersion</key>
\t<string>$(CURRENT_PROJECT_VERSION)</string>
\t<key>UISupportedInterfaceOrientations</key>
\t<array>
\t\t<string>UIInterfaceOrientationPortrait</string>
\t\t<string>UIInterfaceOrientationLandscapeLeft</string>
\t\t<string>UIInterfaceOrientationLandscapeRight</string>
\t</array>
\t<key>UISupportedInterfaceOrientations~ipad</key>
\t<array>
\t\t<string>UIInterfaceOrientationPortrait</string>
\t\t<string>UIInterfaceOrientationPortraitUpsideDown</string>
\t\t<string>UIInterfaceOrientationLandscapeLeft</string>
\t\t<string>UIInterfaceOrientationLandscapeRight</string>
\t</array>
\t<key>UIViewControllerBasedStatusBarAppearance</key>
\t<true/>
</dict>
</plist>
`;

const SAMPLE_PBXPROJ = `// !$*UTF8*$!
{
\tobjects = {

/* Begin PBXBuildFile section */
\t\t50B271D11FEDC1A000F3C39B /* public in Resources */ = {isa = PBXBuildFile; fileRef = 50B271D01FEDC1A000F3C39B /* public */; };
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
\t\t504EC3131FED79650016851F /* Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
/* End PBXFileReference section */

/* Begin PBXGroup section */
\t\t504EC3061FED79650016851F /* App */ = {
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
\t\t\t\t504EC3131FED79650016851F /* Info.plist */,
\t\t\t\t50B271D01FEDC1A000F3C39B /* public */,
\t\t\t);
\t\t\tpath = App;
\t\t\tsourceTree = "<group>";
\t\t};
/* End PBXGroup section */

/* Begin PBXProject section */
\t\t504EC2FC1FED79650016851F /* Project object */ = {
\t\t\tisa = PBXProject;
\t\t\tattributes = {
\t\t\t\tTargetAttributes = {
\t\t\t\t\t504EC3031FED79650016851F = {
\t\t\t\t\t\tProvisioningStyle = Automatic;
\t\t\t\t\t};
\t\t\t\t};
\t\t\t};
\t\t\tknownRegions = (
\t\t\t\ten,
\t\t\t\tBase,
\t\t\t);
\t\t};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
\t\t504EC3021FED79650016851F /* Resources */ = {
\t\t\tisa = PBXResourcesBuildPhase;
\t\t\tfiles = (
\t\t\t\t50B271D11FEDC1A000F3C39B /* public in Resources */,
\t\t\t);
\t\t};
/* End PBXResourcesBuildPhase section */

/* Begin XCBuildConfiguration section */
\t\t504EC3171FED79650016851F /* Debug */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbaseConfigurationReference = FC68EB0AF532CFC21C3344DD /* Pods-App.debug.xcconfig */;
\t\t\tbuildSettings = {
\t\t\t\tCODE_SIGN_STYLE = Automatic;
\t\t\t\tCURRENT_PROJECT_VERSION = 1;
\t\t\t\tINFOPLIST_FILE = App/Info.plist;
\t\t\t\tMARKETING_VERSION = 1.0;
\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";
\t\t\t};
\t\t\tname = Debug;
\t\t};
\t\t504EC3181FED79650016851F /* Release */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbaseConfigurationReference = AF51FD2D460BCFE21FA515B2 /* Pods-App.release.xcconfig */;
\t\t\tbuildSettings = {
\t\t\t\tCODE_SIGN_STYLE = Automatic;
\t\t\t\tCURRENT_PROJECT_VERSION = 1;
\t\t\t\tINFOPLIST_FILE = App/Info.plist;
\t\t\t\tMARKETING_VERSION = 1.0;
\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";
\t\t\t};
\t\t\tname = Release;
\t\t};
/* End XCBuildConfiguration section */
\t};
}
`;

describe('iOS readiness, privacy manifest, and turnkey Xcode configuration', () => {
  it('declares Capacitor iOS package, sync script, and mobile-safe WKWebView settings', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package.json'), 'utf-8')) as {
      dependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    const capConfig = fs.readFileSync(path.join(APP_ROOT, 'capacitor.config.ts'), 'utf-8');
    const baseCss = fs.readFileSync(path.join(APP_ROOT, 'src/ui/styles/base.css'), 'utf-8');

    expect(pkg.dependencies['@capacitor/ios']).toMatch(/^\^8\./);
    expect(pkg.scripts['cap:sync:ios']).toContain('cap sync ios');
    expect(pkg.scripts['ios:configure']).toContain('configure-ios.mjs');

    expect(capConfig).toContain('ios: {');
    expect(capConfig).toMatch(/contentInset:\s*'never'/);
    expect(capConfig).toMatch(/scrollEnabled:\s*false/);
    expect(capConfig).toMatch(/allowsLinkPreview:\s*false/);
    expect(capConfig).toMatch(/preferredContentMode:\s*'mobile'/);
    expect(capConfig).toMatch(/zoomEnabled:\s*false/);
    expect(baseCss).toContain('-webkit-touch-callout: none');
  });

  it('ships an Apple-compliant PrivacyInfo.xcprivacy template declaring UserDefaults CA92.1 and no tracking', () => {
    const privacyPath = path.join(APP_ROOT, 'ios-templates/PrivacyInfo.xcprivacy');
    expect(fs.existsSync(privacyPath)).toBe(true);
    const xml = fs.readFileSync(privacyPath, 'utf-8');

    expect(xml).toContain('<key>NSPrivacyTracking</key>');
    expect(xml).toContain('<false/>');
    expect(xml).toContain('<key>NSPrivacyTrackingDomains</key>');
    expect(xml).toContain('NSPrivacyAccessedAPICategoryUserDefaults');
    expect(xml).toContain('<string>CA92.1</string>');
  });

  it('patches Info.plist and project.pbxproj cleanly and idempotently from package.json', async () => {
    const mod = await import('../../scripts/configure-ios.mjs');

    expect(mod.computeIosBuildNumber('0.4.0')).toBe(400);
    expect(mod.computeIosBuildNumber('1.2.3')).toBe(10203);
    expect(() => mod.computeIosBuildNumber('1.100.0')).toThrow();

    const patchedPlist = mod.patchInfoPlist(SAMPLE_INFO_PLIST, { appName: 'Line Dry' });
    expect(patchedPlist).toContain('<key>CFBundleDisplayName</key>\n\t<string>Line Dry</string>');
    expect(patchedPlist).not.toContain('UIInterfaceOrientationLandscapeLeft');
    expect(patchedPlist).not.toContain('UIInterfaceOrientationPortraitUpsideDown');
    expect(patchedPlist).toContain('<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>');
    expect(patchedPlist).toContain('<key>CFBundleLocalizations</key>');
    expect(patchedPlist).toContain('<string>tr</string>');
    expect(patchedPlist).toContain('<string>de</string>');
    // Falls back safely to Google's official public iOS test App ID when no prod secret is passed
    expect(patchedPlist).toContain('ca-app-pub-3940256099942544~1458002511');
    expect(patchedPlist).toContain('<key>SKAdNetworkItems</key>');
    expect(patchedPlist).toContain('cstr6suwn9.skadnetwork');
    // Idempotency
    expect(mod.patchInfoPlist(patchedPlist, { appName: 'Line Dry' })).toBe(patchedPlist);

    // Production AdMob iOS App ID overrides fallback
    const prodPlist = mod.patchInfoPlist(SAMPLE_INFO_PLIST, {
      appName: 'Line Dry',
      admobAppId: 'ca-app-pub-1234567890123456~9876543210',
    });
    expect(prodPlist).toContain('ca-app-pub-1234567890123456~9876543210');
    expect(prodPlist).not.toContain('ca-app-pub-3940256099942544~1458002511');

    // project.pbxproj patching & idempotency
    const patchedPbx = mod.patchPbxproj(SAMPLE_PBXPROJ, {
      marketingVersion: '0.4.0',
      buildNumber: 400,
    });
    expect(patchedPbx).toContain('MARKETING_VERSION = 0.4.0;');
    expect(patchedPbx).toContain('CURRENT_PROJECT_VERSION = 400;');
    expect(patchedPbx).toContain('TARGETED_DEVICE_FAMILY = 1;');
    expect(patchedPbx).not.toContain('TARGETED_DEVICE_FAMILY = "1,2";');
    expect(patchedPbx).toContain('PrivacyInfo.xcprivacy in Resources');
    expect(patchedPbx).toContain('path = PrivacyInfo.xcprivacy');
    expect(patchedPbx).toContain('\t\t\t\ttr,');
    expect(patchedPbx).toContain('\t\t\t\tde,');
    expect(
      mod.patchPbxproj(patchedPbx, { marketingVersion: '0.4.0', buildNumber: 400 }),
    ).toBe(patchedPbx);

    // Optional manual App Store signing patches ONLY the App Release block (leaves Debug Automatic)
    const signedPbx = mod.patchPbxproj(SAMPLE_PBXPROJ, {
      marketingVersion: '1.0.0',
      buildNumber: 10000,
      signing: { teamId: 'TEAM123456', profileUuid: '11111111-2222-3333-4444-555555555555' },
    });
    expect(signedPbx).toContain('ProvisioningStyle = Manual;');
    expect(signedPbx).toContain('CODE_SIGN_STYLE = Manual;');
    expect(signedPbx).toContain('DEVELOPMENT_TEAM = TEAM123456;');
    expect(signedPbx).toContain(
      'PROVISIONING_PROFILE_SPECIFIER = "11111111-2222-3333-4444-555555555555";',
    );
    expect(signedPbx).toContain('CODE_SIGN_IDENTITY = "Apple Distribution";');
    // Debug configuration stays untouched
    expect(signedPbx).toContain('CODE_SIGN_STYLE = Automatic;');
    // Idempotent when re-applied
    expect(
      mod.patchPbxproj(signedPbx, {
        marketingVersion: '1.0.0',
        buildNumber: 10000,
        signing: { teamId: 'TEAM123456', profileUuid: '11111111-2222-3333-4444-555555555555' },
      }),
    ).toBe(signedPbx);

    // End-to-end filesystem smoke test in a temp directory
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'linedry-ios-test-'));
    try {
      const appDir = path.join(tmp, 'App/App');
      const projDir = path.join(tmp, 'App/App.xcodeproj');
      fs.mkdirSync(appDir, { recursive: true });
      fs.mkdirSync(projDir, { recursive: true });
      fs.writeFileSync(path.join(appDir, 'Info.plist'), SAMPLE_INFO_PLIST, 'utf-8');
      fs.writeFileSync(path.join(projDir, 'project.pbxproj'), SAMPLE_PBXPROJ, 'utf-8');

      mod.configureIosProject({
        iosDir: tmp,
        packageJsonPath: path.join(APP_ROOT, 'package.json'),
        privacyTemplatePath: path.join(APP_ROOT, 'ios-templates/PrivacyInfo.xcprivacy'),
      });

      expect(fs.existsSync(path.join(appDir, 'PrivacyInfo.xcprivacy'))).toBe(true);
      expect(fs.readFileSync(path.join(appDir, 'Info.plist'), 'utf-8')).toContain('Line Dry');
      expect(fs.readFileSync(path.join(projDir, 'project.pbxproj'), 'utf-8')).toContain(
        'TARGETED_DEVICE_FAMILY = 1;',
      );
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('wires a manual-dispatch macOS iOS CI workflow with free Simulator build and TestFlight IPA path', () => {
    const workflowPath = path.join(REPO_ROOT, '.github/workflows/ios-build.yml');
    expect(fs.existsSync(workflowPath)).toBe(true);
    const yml = fs.readFileSync(workflowPath, 'utf-8');

    expect(yml).toContain('workflow_dispatch:');
    // Must NOT trigger automatically on push so macOS runner minutes stay $0 until explicitly invoked
    expect(yml).not.toMatch(/^\s*push:/m);
    expect(yml).toContain('macos-15');
    expect(yml).toContain('timeout-minutes:');
    expect(yml).toContain('contents: read');
    expect(yml).toContain('--packagemanager CocoaPods');
    expect(yml).toContain('npm run version:check');
    expect(yml).toContain('scripts/configure-ios.mjs');
    expect(yml).toContain('iphonesimulator');
    expect(yml).toContain('CODE_SIGNING_ALLOWED=NO');
    expect(yml).toContain('IOS_P12_BASE64');
    expect(yml).toContain('Xcode/UserData/Provisioning Profiles');
    expect(yml).toContain('IOS_PROFILE_UUID');
    expect(yml).toContain('APP_STORE_CONNECT_API_KEY_ID');
    expect(yml).toContain('ADMOB_IOS_APP_ID');
    expect(yml).toContain('ADMOB_IOS_REWARDED_UNIT_ID');
    expect(yml).toContain('<key>com.cervocraft.linedry</key>');
    expect(yml).not.toContain('com.mufuks.linedry');
  });
});
