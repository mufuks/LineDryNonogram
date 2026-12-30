import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Google's official public sample iOS AdMob App ID (safe for Simulator / non-production builds)
export const GOOGLE_TEST_IOS_APP_ID = 'ca-app-pub-3940256099942544~1458002511';

// Official Google AdMob SKAdNetwork identifiers (iOS 14+ attribution without IDFA tracking)
export const GOOGLE_SKADNETWORK_IDS = [
  'cstr6suwn9.skadnetwork',
  '4fzdc2evr5.skadnetwork',
  '2fnua5tdw4.skadnetwork',
  'ydx93a7ass.skadnetwork',
  'p78axxw29g.skadnetwork',
  'v72qych5uu.skadnetwork',
  'ludvb6z3bs.skadnetwork',
  'cp8zw746q7.skadnetwork',
  '3sh42y64q3.skadnetwork',
  'c6k4g5qg8m.skadnetwork',
  's39g8k73mm.skadnetwork',
  '3qy4746246.skadnetwork',
  'hs6bdukanm.skadnetwork',
  'mlmmfzh3r3.skadnetwork',
  'v4nxqhlyqp.skadnetwork',
  'wzmmz9fp6w.skadnetwork',
  'su67r6k2v3.skadnetwork',
  'yclnxrl5pm.skadnetwork',
  't38b2kh725.skadnetwork',
  '7ug5zh24hu.skadnetwork',
  'gta9lk7p23.skadnetwork',
  'vutu7akeur.skadnetwork',
  'y5ghdn5j9k.skadnetwork',
  'v9wttpbfk9.skadnetwork',
  'n38lu8286q.skadnetwork',
  '47vhws6wlr.skadnetwork',
  'kbd757ywx3.skadnetwork',
  '9t245vhmpl.skadnetwork',
  'a2p9lx4jpn.skadnetwork',
  '22mmun2rn5.skadnetwork',
  '44jx6755aq.skadnetwork',
  'k674qkevps.skadnetwork',
  '4468km3ulz.skadnetwork',
  '2u9pt9hc89.skadnetwork',
  '8s468mfl3y.skadnetwork',
  'ppxm28t8ap.skadnetwork',
  'uw77j35x4d.skadnetwork',
  '578prtvx9j.skadnetwork',
  '4dzt52r2t5.skadnetwork',
  'tl55sbb4fm.skadnetwork',
  'e5fvkxwrpn.skadnetwork',
  '8c4e2ghe7u.skadnetwork',
  '3rd42ekr43.skadnetwork',
  '97r2b46745.skadnetwork',
  '3qcr597p9d.skadnetwork',
];

const PRIVACY_FILE_REF_ID = 'LD0000000000000000000001';
const PRIVACY_BUILD_FILE_ID = 'LD0000000000000000000002';

/**
 * Mirrors app/android/app/build.gradle monotonic build code calculation:
 * major * 10000 + minor * 100 + patch (e.g. 0.4.0 -> 400, 1.0.0 -> 10000).
 */
export function computeIosBuildNumber(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version).trim());
  if (!match) {
    throw new Error(`Invalid SemVer version string for iOS build number: "${version}"`);
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  return major * 10000 + minor * 100 + patch;
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function setPlistKeyBlock(xml, key, valueXml) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existingRe = new RegExp(
    `[ \\t]*<key>${escapedKey}</key>\\r?\\n[ \\t]*(?:<(?:string|integer|real)>[\\s\\S]*?</(?:string|integer|real)>|<true\\s*/>|<false\\s*/>|<array>[\\s\\S]*?</array>|<dict>[\\s\\S]*?</dict>|<array\\s*/>|<dict\\s*/>)`,
    'm',
  );
  const replacement = `\t<key>${key}</key>\n${valueXml}`;

  if (existingRe.test(xml)) {
    return xml.replace(existingRe, replacement);
  }
  const closingIdx = xml.lastIndexOf('</dict>');
  if (closingIdx === -1) {
    throw new Error('Malformed Info.plist: missing closing </dict>');
  }
  return `${xml.slice(0, closingIdx)}${replacement}\n${xml.slice(closingIdx)}`;
}

function buildStringArrayXml(items) {
  const lines = items.map((item) => `\t\t<string>${escapeXml(item)}</string>`).join('\n');
  return `\t<array>\n${lines}\n\t</array>`;
}

function buildSkAdNetworkArrayXml(ids) {
  const entries = ids
    .map(
      (id) =>
        `\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>${escapeXml(id)}</string>\n\t\t</dict>`,
    )
    .join('\n');
  return `\t<array>\n${entries}\n\t</array>`;
}

/**
 * Idempotently configures Info.plist for portrait-only trilingual iPhone distribution,
 * App Store export compliance, and AdMob SDK initialization.
 */
export function patchInfoPlist(plistXml, options = {}) {
  const appName = options.appName?.trim() || 'Line Dry';
  const rawAdmobId = options.admobAppId?.trim();
  const admobAppId = rawAdmobId && rawAdmobId.length > 0 ? rawAdmobId : GOOGLE_TEST_IOS_APP_ID;

  let out = plistXml.replace(/\r\n/g, '\n');

  out = setPlistKeyBlock(out, 'CFBundleDisplayName', `\t<string>${escapeXml(appName)}</string>`);
  out = setPlistKeyBlock(out, 'CFBundleDevelopmentRegion', '\t<string>en</string>');
  out = setPlistKeyBlock(out, 'CFBundleLocalizations', buildStringArrayXml(['en', 'tr', 'de']));

  const portraitOnly = buildStringArrayXml(['UIInterfaceOrientationPortrait']);
  out = setPlistKeyBlock(out, 'UISupportedInterfaceOrientations', portraitOnly);
  out = setPlistKeyBlock(out, 'UISupportedInterfaceOrientations~ipad', portraitOnly);

  // Declares HTTPS-only standard encryption so TestFlight never blocks on manual export compliance
  out = setPlistKeyBlock(out, 'ITSAppUsesNonExemptEncryption', '\t<false/>');

  // AdMob iOS App ID + official Google SKAdNetwork attribution IDs (non-IDFA compatible)
  out = setPlistKeyBlock(
    out,
    'GADApplicationIdentifier',
    `\t<string>${escapeXml(admobAppId)}</string>`,
  );
  out = setPlistKeyBlock(out, 'SKAdNetworkItems', buildSkAdNetworkArrayXml(GOOGLE_SKADNETWORK_IDS));

  return out;
}

/**
 * Idempotently patches Xcode project.pbxproj:
 * - Syncs MARKETING_VERSION & CURRENT_PROJECT_VERSION with package.json
 * - Sets TARGETED_DEVICE_FAMILY = 1 (iPhone-only)
 * - Registers en/tr/de knownRegions
 * - Adds PrivacyInfo.xcprivacy into App resources so Xcode bundles it into .app / .ipa
 */
export function patchPbxproj(pbxproj, options) {
  const { marketingVersion, buildNumber, signing } = options;
  let out = pbxproj.replace(/\r\n/g, '\n');

  out = out.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${marketingVersion};`);
  out = out.replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildNumber};`);
  out = out.replace(/TARGETED_DEVICE_FAMILY = [^;]+;/g, 'TARGETED_DEVICE_FAMILY = 1;');

  // Apply manual App Store signing ONLY to the App target's Release configuration so CocoaPods
  // resource bundles (e.g. GoogleMobileAds privacy bundles) never inherit a provisioning profile.
  const profileSpecifier = signing?.profileUuid ?? signing?.profileName;
  if (signing?.teamId && profileSpecifier) {
    const safeTeam = String(signing.teamId).trim();
    const safeProfile = String(profileSpecifier).trim().replaceAll('"', '\\"');
    out = out.replace(/ProvisioningStyle = Automatic;/g, 'ProvisioningStyle = Manual;');
    out = out.replace(
      /(\/\* Release \*\/ = \{\s*isa = XCBuildConfiguration;\s*(?:baseConfigurationReference = [^;]+;\s*)?buildSettings = \{\n)([\s\S]*?)(\t\t\t\};)/g,
      (full, header, body, footer) => {
        if (!body.includes('INFOPLIST_FILE = App/Info.plist;')) return full;
        let updated = body.replace(/CODE_SIGN_STYLE = [^;]+;/g, 'CODE_SIGN_STYLE = Manual;');
        const upsert = (src, key, val) => {
          const re = new RegExp(`\\t\\t\\t\\t${key} = [^;]+;`);
          if (re.test(src)) return src.replace(re, `\t\t\t\t${key} = ${val};`);
          return `${src}\t\t\t\t${key} = ${val};\n`;
        };
        updated = upsert(updated, 'CODE_SIGN_IDENTITY', '"Apple Distribution"');
        updated = upsert(updated, 'DEVELOPMENT_TEAM', safeTeam);
        updated = upsert(updated, 'PROVISIONING_PROFILE_SPECIFIER', `"${safeProfile}"`);
        return `${header}${updated}${footer}`;
      },
    );
  }

  // Ensure en, tr, de, Base exist in knownRegions
  out = out.replace(/knownRegions = \(\s*([\s\S]*?)\s*\);/, (_match, body) => {
    const existing = body
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set(['en', 'tr', 'de', 'Base', ...existing]));
    const formatted = merged.map((region) => `\t\t\t\t${region},`).join('\n');
    return `knownRegions = (\n${formatted}\n\t\t\t);`;
  });

  // Idempotently register PrivacyInfo.xcprivacy in Xcode project sections
  if (!out.includes('PrivacyInfo.xcprivacy')) {
    out = out.replace(
      '/* Begin PBXBuildFile section */\n',
      `/* Begin PBXBuildFile section */\n\t\t${PRIVACY_BUILD_FILE_ID} /* PrivacyInfo.xcprivacy in Resources */ = {isa = PBXBuildFile; fileRef = ${PRIVACY_FILE_REF_ID} /* PrivacyInfo.xcprivacy */; };\n`,
    );

    out = out.replace(
      '/* Begin PBXFileReference section */\n',
      `/* Begin PBXFileReference section */\n\t\t${PRIVACY_FILE_REF_ID} /* PrivacyInfo.xcprivacy */ = {isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; };\n`,
    );

    out = out.replace(
      /(\/\* App \*\/ = \{\s*isa = PBXGroup;\s*children = \(\n)/,
      `$1\t\t\t\t${PRIVACY_FILE_REF_ID} /* PrivacyInfo.xcprivacy */,\n`,
    );

    out = out.replace(
      /(\/\* Resources \*\/ = \{\s*isa = PBXResourcesBuildPhase;[\s\S]*?files = \(\n)/,
      `$1\t\t\t\t${PRIVACY_BUILD_FILE_ID} /* PrivacyInfo.xcprivacy in Resources */,\n`,
    );
  }

  return out;
}

export function configureIosProject(options = {}) {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const appRoot = path.resolve(scriptDir, '..');
  const iosDir = options.iosDir ?? path.join(appRoot, 'ios');
  const packageJsonPath = options.packageJsonPath ?? path.join(appRoot, 'package.json');
  const privacyTemplatePath =
    options.privacyTemplatePath ?? path.join(appRoot, 'ios-templates', 'PrivacyInfo.xcprivacy');
  const appName = options.appName ?? 'Line Dry';
  const admobAppId = options.admobAppId ?? process.env.ADMOB_IOS_APP_ID;
  const envProfileSpecifier = process.env.IOS_PROFILE_UUID || process.env.IOS_PROFILE_NAME;
  const signing =
    options.signing ??
    (process.env.IOS_TEAM_ID && envProfileSpecifier
      ? {
          teamId: process.env.IOS_TEAM_ID,
          profileUuid: process.env.IOS_PROFILE_UUID || undefined,
          profileName: process.env.IOS_PROFILE_NAME || undefined,
        }
      : undefined);

  const infoPlistPath = path.join(iosDir, 'App', 'App', 'Info.plist');
  const pbxprojPath = path.join(iosDir, 'App', 'App.xcodeproj', 'project.pbxproj');
  const privacyDestPath = path.join(iosDir, 'App', 'App', 'PrivacyInfo.xcprivacy');

  if (!fs.existsSync(infoPlistPath) || !fs.existsSync(pbxprojPath)) {
    throw new Error(
      `iOS project not found at "${iosDir}". Run "npx cap add ios" on macOS first before configuring.`,
    );
  }
  if (!fs.existsSync(privacyTemplatePath)) {
    throw new Error(`Missing PrivacyInfo.xcprivacy template at "${privacyTemplatePath}".`);
  }

  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  const marketingVersion = String(pkg.version);
  const buildNumber = computeIosBuildNumber(marketingVersion);

  const infoPlist = fs.readFileSync(infoPlistPath, 'utf-8');
  fs.writeFileSync(infoPlistPath, patchInfoPlist(infoPlist, { appName, admobAppId }), 'utf-8');

  const pbxproj = fs.readFileSync(pbxprojPath, 'utf-8');
  fs.writeFileSync(
    pbxprojPath,
    patchPbxproj(pbxproj, { marketingVersion, buildNumber, signing }),
    'utf-8',
  );

  fs.copyFileSync(privacyTemplatePath, privacyDestPath);

  return { marketingVersion, buildNumber, infoPlistPath, pbxprojPath, privacyDestPath };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const result = configureIosProject();
  console.log(
    `Configured iOS project: Line Dry v${result.marketingVersion} (build ${result.buildNumber}), portrait-only iPhone, PrivacyInfo.xcprivacy bundled.`,
  );
}
