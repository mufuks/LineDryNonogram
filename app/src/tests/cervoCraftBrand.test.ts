import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildSupportMailto,
  CERVOCRAFT_ASSETS,
  CERVOCRAFT_BRAND,
  CERVOCRAFT_PALETTE,
  cervoCraftMonogramImg,
  cervoCraftSealImg,
} from '../brand/cervoCraft';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '..');

describe('CervoCraft portable studio brand kit', () => {
  it('exports canonical CervoCraft studio constants and color palette tokens', () => {
    expect(CERVOCRAFT_BRAND.name).toBe('CervoCraft');
    expect(CERVOCRAFT_BRAND.tagline).toBe('INDIE APPS & GAMES');
    expect(CERVOCRAFT_BRAND.sealTagline).toBe('INDIE STUDIO');
    expect(CERVOCRAFT_BRAND.byline).toBe('by CervoCraft');
    expect(CERVOCRAFT_BRAND.email).toBe('cervocraft@gmail.com');
    expect(CERVOCRAFT_BRAND.mailtoHref).toBe('mailto:cervocraft@gmail.com');

    expect(CERVOCRAFT_PALETTE).toEqual({
      deepForest: '#1E352F',
      warmTerracotta: '#C86B45',
      goldenOchre: '#D99841',
      softCream: '#F4EFEB',
      charcoalEspresso: '#2B2321',
    });
  });

  it('builds safe decorative HTML image markup for monograms and circular terracotta seal', () => {
    const bumperLogo = cervoCraftMonogramImg({
      variant: 'ink-gold',
      size: 88,
      className: 'launch-intro-studio-logo',
      eager: true,
    });
    expect(bumperLogo).toContain(`src="${CERVOCRAFT_ASSETS.monogramInkGold}"`);
    expect(bumperLogo).toContain('width="88"');
    expect(bumperLogo).toContain('height="88"');
    expect(bumperLogo).toContain('class="launch-intro-studio-logo"');
    expect(bumperLogo).toContain('alt=""');
    expect(bumperLogo).toContain('aria-hidden="true"');
    expect(bumperLogo).toContain('decoding="sync"');

    const inkLogo = cervoCraftMonogramImg({ variant: 'ink', size: 32 });
    expect(inkLogo).toContain(`src="${CERVOCRAFT_ASSETS.monogramInk}"`);
    expect(inkLogo).toContain('width="32"');
    expect(inkLogo).toContain('height="32"');

    const seal = cervoCraftSealImg({ size: 70, className: 'settings-studio-seal' });
    expect(seal).toContain(`src="${CERVOCRAFT_ASSETS.sealTerracotta}"`);
    expect(seal).toContain('width="70"');
    expect(seal).toContain('height="70"');
    expect(seal).toContain('class="settings-studio-seal"');
    expect(seal).toContain('alt=""');
    expect(seal).toContain('aria-hidden="true"');
  });

  it('ships all runtime WebP brand assets and full-resolution docs/brand PNG masters on disk', () => {
    const runtimeAssets = [
      'public/art/brand/cervocraft-monogram-ink-gold.webp',
      'public/art/brand/cervocraft-monogram-ink.webp',
      'public/art/brand/cervocraft-seal-terracotta.webp',
    ];
    for (const rel of runtimeAssets) {
      const fullPath = path.join(APP_ROOT, rel);
      expect(fs.existsSync(fullPath), `Missing runtime asset ${rel}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(3_000);
    }

    const docMasters = [
      'docs/brand/cervocraft-identity-sheet.jpg',
      'docs/brand/cervocraft-monogram-forest.png',
      'docs/brand/cervocraft-monogram-terracotta.png',
      'docs/brand/cervocraft-monogram-cream.png',
      'docs/brand/cervocraft-monogram-ink-gold.png',
      'docs/brand/cervocraft-monogram-ink.png',
      'docs/brand/cervocraft-seal-terracotta.png',
      'docs/brand/cervocraft-play-banner.png',
      'docs/brand/README.md',
    ];
    for (const rel of docMasters) {
      const fullPath = path.join(REPO_ROOT, rel);
      expect(fs.existsSync(fullPath), `Missing docs/brand master ${rel}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(1_000);
    }
  });

  it('builds privacy-safe pre-filled support mailto links using %20 encoding', () => {
    const trHref = buildSupportMailto({
      appName: 'Line Dry: Nonogram',
      version: '0.4.0',
      language: 'tr',
      platform: 'android',
      screen: '393x851',
    });
    expect(trHref.startsWith('mailto:cervocraft@gmail.com?subject=')).toBe(true);
    expect(trHref).not.toContain('+');
    expect(decodeURIComponent(trHref)).toContain('[Line Dry: Nonogram v0.4.0] Feedback / Bug');
    expect(decodeURIComponent(trHref)).toContain('Merhaba CervoCraft');
    expect(decodeURIComponent(trHref)).toContain('Platform: android');
    expect(decodeURIComponent(trHref)).toContain('Screen: 393x851');

    for (const [langCode, expectedGreeting] of [
      ['de', 'Hallo CervoCraft'],
      ['fr', 'Bonjour CervoCraft'],
      ['es', 'Hola CervoCraft'],
      ['it', 'Ciao CervoCraft'],
      ['ja', 'CervoCraft様'],
      ['en-GB', 'Hi CervoCraft'],
      ['ko', 'Hi CervoCraft'],
    ]) {
      const href = buildSupportMailto({ appName: 'Line Dry', version: '0.4.0', language: langCode });
      expect(decodeURIComponent(href)).toContain(expectedGreeting);
    }

    const overlaysSrc = fs.readFileSync(path.join(APP_ROOT, 'src/ui/overlays.ts'), 'utf-8');
    expect(overlaysSrc).toContain('buildSupportMailto(');
  });

  it('keeps app/src/brand/cervoCraft.ts zero-dependency for drop-in reuse in NokoNotes', () => {
    const source = fs.readFileSync(path.join(APP_ROOT, 'src/brand/cervoCraft.ts'), 'utf-8');
    expect(source).not.toMatch(/^\s*import\s+/m);
  });

  it('ships required CervoCraft root & architecture documentation files without legacy com.mufuks IDs', () => {
    for (const rel of [
      'README.md',
      'CHANGELOG.md',
      'SECURITY.md',
      'AGENTS.md',
      'docs/walkthrough_master.md',
      'docs/cervocraft-standard.md',
      'docs/privacy.html',
    ]) {
      const fullPath = path.join(REPO_ROOT, rel);
      expect(fs.existsSync(fullPath), `Missing CervoCraft doc ${rel}`).toBe(true);
      const content = fs.readFileSync(fullPath, 'utf-8');
      expect(content, `Legacy com.mufuks.linedry found in ${rel}`).not.toContain('com.mufuks.linedry');
    }
  });
});
