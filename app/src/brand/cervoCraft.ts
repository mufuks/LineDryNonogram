/**
 * Portable CervoCraft Indie Studio Brand Kit.
 *
 * Intentionally zero-dependency (no imports from host app modules) so this file
 * and `public/art/brand/*.webp` can be dropped verbatim into Line Dry, NokoNotes,
 * and future CervoCraft apps.
 */

export const CERVOCRAFT_BRAND = {
  name: 'CervoCraft',
  tagline: 'INDIE APPS & GAMES',
  sealTagline: 'INDIE STUDIO',
  byline: 'by CervoCraft',
  email: 'cervocraft@gmail.com',
  mailtoHref: 'mailto:cervocraft@gmail.com',
} as const;

export const CERVOCRAFT_PALETTE = {
  deepForest: '#1E352F',
  warmTerracotta: '#C86B45',
  goldenOchre: '#D99841',
  softCream: '#F4EFEB',
  charcoalEspresso: '#2B2321',
} as const;

export const CERVOCRAFT_ASSETS = {
  monogramInkGold: './art/brand/cervocraft-monogram-ink-gold.webp',
  monogramInk: './art/brand/cervocraft-monogram-ink.webp',
  sealTerracotta: './art/brand/cervocraft-seal-terracotta.webp',
} as const;

export type CervoCraftMonogramVariant = 'ink-gold' | 'ink';

export interface CervoCraftMonogramOptions {
  readonly variant?: CervoCraftMonogramVariant;
  readonly size?: number;
  readonly className?: string;
  readonly eager?: boolean;
}

export interface CervoCraftSealOptions {
  readonly size?: number;
  readonly className?: string;
}

export interface CervoCraftSupportMailtoOptions {
  readonly appName: string;
  readonly version?: string;
  readonly language?: string;
  readonly platform?: string;
  readonly screen?: string;
}

const SUPPORT_PROMPTS: Record<string, string> = {
  tr: 'Merhaba CervoCraft,\n(Yaşadığınız sorunu veya önerinizi buraya yazabilirsiniz.)',
  en: 'Hi CervoCraft,\n(Describe your feedback or issue here.)',
  de: 'Hallo CervoCraft,\n(Beschreibe hier kurz dein Feedback oder Problem.)',
  fr: 'Bonjour CervoCraft,\n(Décrivez ici votre retour ou le problème rencontré.)',
  es: 'Hola CervoCraft,\n(Describe aquí tu comentario o el problema encontrado.)',
  it: 'Ciao CervoCraft,\n(Descrivi qui il tuo feedback o il problema riscontrato.)',
  ja: 'CervoCraft様、\n（ご意見や不具合の内容をこちらにご記入ください。）',
};

/**
 * Builds a privacy-safe, RFC-compliant `mailto:` URI (`%20` spaces, never `+`)
 * pre-filled with strictly anonymous diagnostic metadata (app, version, language,
 * platform, viewport) so players can report bugs without any telemetry SDK.
 */
export function buildSupportMailto(options: CervoCraftSupportMailtoOptions): string {
  const appName = options.appName.trim() || CERVOCRAFT_BRAND.name;
  const version = options.version?.trim().replace(/^v/i, '');
  const versionTag = version ? ` v${version}` : '';
  const langKey = (options.language ?? 'en').trim().toLowerCase().slice(0, 2);
  const prompt = SUPPORT_PROMPTS[langKey] ?? SUPPORT_PROMPTS.en;

  const subject = `[${appName}${versionTag}] Feedback / Bug`;
  const metaLines = [`App: ${appName}${versionTag}`];
  if (options.language?.trim()) metaLines.push(`Language: ${options.language.trim()}`);
  if (options.platform?.trim()) metaLines.push(`Platform: ${options.platform.trim()}`);
  if (options.screen?.trim()) metaLines.push(`Screen: ${options.screen.trim()}`);

  const body = `${prompt}\n\n---\n${metaLines.join('\n')}`;
  return `${CERVOCRAFT_BRAND.mailtoHref}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Renders decorative HTML markup for the transparent CervoCraft shield monogram.
 * Defaults to the Charcoal Espresso + Golden Ochre olive-sprig parchment edition.
 */
export function cervoCraftMonogramImg(options: CervoCraftMonogramOptions = {}): string {
  const variant = options.variant ?? 'ink-gold';
  const size = Math.max(16, Math.round(options.size ?? 72));
  const src =
    variant === 'ink' ? CERVOCRAFT_ASSETS.monogramInk : CERVOCRAFT_ASSETS.monogramInkGold;
  const classAttr = options.className ? ` class="${escapeAttr(options.className)}"` : '';
  const decoding = options.eager ? 'sync' : 'async';
  return `<img${classAttr} src="${src}" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="${decoding}" />`;
}

/**
 * Renders decorative HTML markup for the transparent Warm Terracotta
 * `CERVOCRAFT • INDIE STUDIO •` circular studio seal.
 */
export function cervoCraftSealImg(options: CervoCraftSealOptions = {}): string {
  const size = Math.max(24, Math.round(options.size ?? 68));
  const classAttr = options.className ? ` class="${escapeAttr(options.className)}"` : '';
  return `<img${classAttr} src="${CERVOCRAFT_ASSETS.sealTerracotta}" width="${size}" height="${size}" alt="" aria-hidden="true" decoding="async" />`;
}
