import { describe, expect, it } from 'vitest';
import { t, STRINGS, type StringKey } from '../i18n/strings';
import { lerpHex, lerpRgb, parseHex } from '../render/colorUtils';
import { isSupportedLanguage, SUPPORTED_LANGUAGES } from '../types/portfolio';

describe('Wave 3 color utilities & i18n contracts', () => {
  it('parses and interpolates hex/RGB colors with clamping', () => {
    expect(parseHex('#2f3a48')).toEqual({ r: 47, g: 58, b: 72 });
    expect(parseHex('ffffff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(lerpRgb({ r: 0, g: 100, b: 200 }, { r: 100, g: 200, b: 100 }, 0.5)).toBe(
      'rgb(50, 150, 150)',
    );
    expect(lerpHex('#000000', '#ffffff', -0.5)).toBe('rgb(0, 0, 0)');
    expect(lerpHex('#000000', '#ffffff', 1.5)).toBe('rgb(255, 255, 255)');
  });

  it('validates supported languages via isSupportedLanguage', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(isSupportedLanguage(lang)).toBe(true);
    }
    expect(isSupportedLanguage('auto')).toBe(false);
    expect(isSupportedLanguage('fr')).toBe(false);
    expect(isSupportedLanguage(null)).toBe(false);
    expect(isSupportedLanguage(123)).toBe(false);
  });

  it('keeps identical non-empty string keys across all supported languages and interpolates {season}', () => {
    const enKeys = Object.keys(STRINGS.en).sort() as StringKey[];
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(Object.keys(STRINGS[lang]).sort()).toEqual(enKeys);
      for (const key of enKeys) {
        expect(STRINGS[lang][key].trim().length).toBeGreaterThan(0);
      }
      expect(t(lang, 'seasonCompleteTitle', { season: 2 })).toContain('2');
      expect(t(lang, 'settingReset', { season: 2 })).toContain('2');
      expect(t(lang, 'settingResetConfirm', { season: 2 })).toContain('2');
      expect(t(lang, 'zoomInBadge').length).toBeGreaterThan(0);
    }
  });
});
