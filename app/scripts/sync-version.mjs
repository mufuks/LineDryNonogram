import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(APP_ROOT, '..');

/**
 * Canonical CervoCraft deterministic SemVer -> Android versionCode / iOS build number formula:
 * major * 10000 + minor * 100 + patch (e.g. 0.4.0 -> 400, 1.0.0 -> 10000, 1.2.3 -> 10203).
 */
export function computeVersionCode(version) {
  const clean = String(version ?? '').trim().split(/[-+]/)[0];
  const parts = clean.split('.');
  if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p))) {
    throw new Error(`Invalid SemVer version in app/package.json (expected X.Y.Z): "${version}"`);
  }
  const [major, minor, patch] = parts.map(Number);
  if (minor >= 100 || patch >= 100) {
    throw new Error(`SemVer minor and patch must be in 0..99 range: "${version}"`);
  }
  return major * 10000 + minor * 100 + patch;
}

export function syncVersions({
  checkOnly = false,
  silent = false,
  appRoot = APP_ROOT,
  repoRoot = REPO_ROOT,
} = {}) {
  const pkgPath = path.join(appRoot, 'package.json');
  const pkgOriginal = fs.readFileSync(pkgPath, 'utf-8');
  const pkg = JSON.parse(pkgOriginal);
  const version = String(pkg.version ?? '').trim();
  const versionCode = computeVersionCode(version);

  const drifted = [];
  const updated = [];

  // 1. Sync versionCode in app/package.json
  if (!/"versionCode"\s*:\s*\d+/.test(pkgOriginal)) {
    throw new Error('Missing "versionCode" field in app/package.json.');
  }
  const nextPkg = pkgOriginal.replace(/("versionCode"\s*:\s*)\d+/, `$1${versionCode}`);
  if (nextPkg !== pkgOriginal) {
    if (checkOnly) {
      drifted.push('app/package.json');
    } else {
      fs.writeFileSync(pkgPath, nextPkg, 'utf-8');
      updated.push('app/package.json');
    }
  }

  // 2. Sync root version fields in app/package-lock.json
  const lockPath = path.join(appRoot, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lockOriginal = fs.readFileSync(lockPath, 'utf-8');
    const lockObj = JSON.parse(lockOriginal);
    const lockDrifted =
      lockObj.version !== version ||
      (lockObj.packages && lockObj.packages[''] && lockObj.packages[''].version !== version);

    if (lockDrifted) {
      if (checkOnly) {
        drifted.push('app/package-lock.json');
      } else {
        lockObj.version = version;
        if (lockObj.packages && lockObj.packages['']) {
          lockObj.packages[''].version = version;
        }
        const eol = lockOriginal.includes('\r\n') ? '\r\n' : '\n';
        const serialized = JSON.stringify(lockObj, null, 2).replace(/\n/g, eol) + eol;
        fs.writeFileSync(lockPath, serialized, 'utf-8');
        updated.push('app/package-lock.json');
      }
    }
  }

  // 3. Sync README.md version badge
  const readmePath = path.join(repoRoot, 'README.md');
  if (fs.existsSync(readmePath)) {
    const readmeOriginal = fs.readFileSync(readmePath, 'utf-8');
    const badgeRe = /(img\.shields\.io\/badge\/version-)([0-9]+\.[0-9]+\.[0-9]+)(-)/;
    if (!badgeRe.test(readmeOriginal)) {
      throw new Error('Could not find version badge pattern in README.md.');
    }
    const nextReadme = readmeOriginal.replace(badgeRe, `$1${version}$3`);
    if (nextReadme !== readmeOriginal) {
      if (checkOnly) {
        drifted.push('README.md');
      } else {
        fs.writeFileSync(readmePath, nextReadme, 'utf-8');
        updated.push('README.md');
      }
    }
  }

  if (checkOnly && drifted.length > 0) {
    throw new Error(
      `Version drift detected (app/package.json v${version} / code ${versionCode}): ` +
        `${drifted.join(', ')}. Run "npm run version:sync" in app/.`,
    );
  }

  if (!silent) {
    if (checkOnly) {
      console.log(`Version sync OK: v${version} (versionCode ${versionCode})`);
    } else if (updated.length > 0) {
      console.log(`Synced v${version} (code ${versionCode}): ${updated.join(', ')}`);
    } else {
      console.log(`All version targets already synced at v${version} (code ${versionCode}).`);
    }
  }

  return { version, versionCode, updated, drifted };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const checkOnly = process.argv.includes('--check');
  try {
    syncVersions({ checkOnly });
  } catch (err) {
    console.error(`ERROR: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
