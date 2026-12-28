import type { Language } from '../types/portfolio';
import type { LanguagePreference } from '../types/save';

const STRINGS = {
  en: {
    appName: 'Line Dry',
    seasonProgressPill: '{pieces}/{totalPieces} pcs · {tiles}/{totalTiles} tiles',
    lockedBundleTitle: 'Unclaimed Bundle #{order}',
    lockedBundleSubtitle: 'Unlocks after the previous piece',
    unsolvedMemoryTitle: 'Memory #{ordinal}',
    unsolvedMemorySubtitle: '10×10 · Waiting to be rinsed',
    activeGiantSubtitle: '{width}×{height} · {solved}/{total} tiles',
    activeGiantSubtitleWithStories: '{width}×{height} · {solved}/{total} tiles · {found}/{stories} details found',
    kindGiant: 'Giant Textile',
    kindMemory: 'Memory',
    btnStart: 'Start',
    btnContinue: 'Continue',
    btnInspect: 'Inspect',
    btnLocked: 'Waiting on the rack',
    btnBackToRooftop: 'Rooftop Line',
    btnBackToTextile: 'Textile',
    btnNextTile: 'Next Tile',
    btnReplayTile: 'Replay Tile',
    btnReplayMemory: 'Replay 10×10',
    btnWatchRinse: 'Watch Rinse Replay',
    btnStopReplay: 'Stop Replay',
    btnZoomIn: 'Zoom 1.6×',
    btnZoomOut: 'Fit 1×',
    btnHint: 'Hint',
    btnUndo: 'Undo',
    btnClear: 'Clear',
    btnClearConfirm: 'Tap again?',
    btnSoftCheck: 'Check',
    btnFill: 'Fill',
    btnCross: 'Mark',
    btnContinueFlow: 'Continue',
    btnHangOnLine: 'Hang on the Line',
    btnClose: 'Close',
    tileCoord: 'Tile ({col}, {row})',
    memoryTileLabel: '10×10 Memory',
    replayBadge: 'Replay',
    tilesCount: '{solved} / {total} tiles',
    discoveredStoriesCount: 'Details {found}/{total}',
    storyDiscoveredHeading: 'Detail Uncovered',
    hemTicketLabel: 'Hem Ticket',
    rinseDoneBanner: 'Rinsed into Classic Wool',
    pieceCompleteKicker: 'Clean & Ready for the Rooftop',
    memoryCompleteKicker: 'Memory Rinsed Clean',
    seasonCompleteTitle: 'Season 1 Complete — Shutter Ready to Close',
    seasonCompleteBody: 'Every unclaimed bundle from the back rack is clean and swaying in the wind. Revisit any textile or replay any square whenever you like.',
    settingsTitle: 'Calm Preferences',
    settingLanguage: 'Language',
    langAuto: 'Auto',
    settingLanguageAutoHint: 'Following phone language (English)',
    settingSound: 'Wool & Water Sounds',
    settingBreeze: 'Gentle Rooftop Breeze',
    settingBreezeHint: 'Quiet ambient wind sound drifting across the rooftop.',
    settingHaptics: 'Soft Haptics',
    settingSolveMode: 'Solving Feel',
    solveModeSoft: 'Soft-Touch',
    solveModeSoftHint: 'Zero penalties; wrong taps gently nudge without breaking flow.',
    solveModePure: 'Paper & Pencil',
    solveModePureHint: 'Silent free drawing; check conflicts manually whenever you wish.',
    settingAutoCross: 'Auto-Cross Finished Lines',
    settingAutoCrossHint: 'Automatically marks empty cells once a row or column is complete.',
    settingReset: 'Reset Season 1 Progress',
    settingResetConfirm: 'Tap again to erase all saved Season 1 progress',
    settingResetCancel: 'Keep Progress',
    tilePopoverNoStory: 'Part of the woven field.',
    softCheckClean: 'Everything filled so far looks clean.',
    softCheckFound: '{count} square(s) softly highlighted.',
    pureMismatchHint: 'Something looks slightly off — tap Check below to spot it.',
    hintApplied: 'A gentle clue settled into place.',
    softTouchFirstTip: 'No fill here — gentle warning with no penalty. Use Mark (×) to mark empty squares.',
    cellAriaLabel: 'Row {row}, Column {col}',
    loadingError: 'Could not load Season 1 portfolio.',
  },
  tr: {
    appName: 'Line Dry',
    seasonProgressPill: '{pieces}/{totalPieces} parça · {tiles}/{totalTiles} kare',
    lockedBundleTitle: 'Bekleyen Bohça #{order}',
    lockedBundleSubtitle: 'Önceki parça tamamlanınca açılır',
    unsolvedMemoryTitle: 'Ara Hatıra #{ordinal}',
    unsolvedMemorySubtitle: '10×10 · Durulanmayı bekliyor',
    activeGiantSubtitle: '{width}×{height} · {solved}/{total} kare',
    activeGiantSubtitleWithStories: '{width}×{height} · {solved}/{total} kare · {found}/{stories} iz keşfedildi',
    kindGiant: 'Dev Tekstil',
    kindMemory: 'Ara Hatıra',
    btnStart: 'Başla',
    btnContinue: 'Devam Et',
    btnInspect: 'İncele',
    btnLocked: 'Askıda bekliyor',
    btnBackToRooftop: 'Çatı İpi',
    btnBackToTextile: 'Tekstil',
    btnNextTile: 'Sıradaki Kare',
    btnReplayTile: 'Tekrar Çöz',
    btnReplayMemory: '10×10 Tekrar Çöz',
    btnWatchRinse: 'Durulama Akışını İzle',
    btnStopReplay: 'Durdur',
    btnZoomIn: 'Yaklaştır 1.6×',
    btnZoomOut: 'Sığdır 1×',
    btnHint: 'İpucu',
    btnUndo: 'Geri Al',
    btnClear: 'Temizle',
    btnClearConfirm: 'Tekrar dokun?',
    btnSoftCheck: 'Kontrol',
    btnFill: 'Doldur',
    btnCross: 'İşaretle',
    btnContinueFlow: 'Devam Et',
    btnHangOnLine: 'Çatı İpine As',
    btnClose: 'Kapat',
    tileCoord: 'Kare ({col}, {row})',
    memoryTileLabel: '10×10 Hatıra',
    replayBadge: 'Tekrar',
    tilesCount: '{solved} / {total} kare',
    discoveredStoriesCount: 'İzler {found}/{total}',
    storyDiscoveredHeading: 'Yeni Bir İz Ortaya Çıktı',
    hemTicketLabel: 'Kenar Künyesi',
    rinseDoneBanner: 'Klasik Yün renklerine durulandı',
    pieceCompleteKicker: 'Tertemiz · İpe Asılmaya Hazır',
    memoryCompleteKicker: 'Hatıra Durulandı',
    seasonCompleteTitle: 'Sezon 1 Tamamlandı — Kepenk İnmeye Hazır',
    seasonCompleteBody: 'Arka askıdaki sahipsiz bohçaların hepsi yıkandı ve çatı rüzgârında sallanıyor. Dilediğin tekstili inceleyebilir ya da istediğin kareyi tekrar çözebilirsin.',
    settingsTitle: 'Sakin Ayarlar',
    settingLanguage: 'Dil / Language',
    langAuto: 'Oto',
    settingLanguageAutoHint: 'Telefon dili kullanılıyor (Türkçe)',
    settingSound: 'Yün ve Su Sesleri',
    settingBreeze: 'Hafif Çatı Rüzgârı',
    settingBreezeHint: 'Arka planda yumuşak çatı rüzgârı ambiyans sesi.',
    settingHaptics: 'Yumuşak Titreşim',
    settingSolveMode: 'Çözüm Hissi',
    solveModeSoft: 'Yumuşak Dokunuş',
    solveModeSoftHint: 'Ceza yok; yanlış dokunuş akışı bozmadan nazikçe uyarır.',
    solveModePure: 'Saf Kâğıt-Kalem',
    solveModePureHint: 'Tamamen serbest çizim; dilediğinde Kontrol ile bakabilirsin.',
    settingAutoCross: 'Biten Satırı Otomatik İşaretle',
    settingAutoCrossHint: 'Tamamlanan satır ve sütunlardaki boş hücrelere otomatik × koyar.',
    settingReset: 'Sezon 1 İlerlemesini Sıfırla',
    settingResetConfirm: 'Kayıtlı tüm Sezon 1 ilerlemesini silmek için tekrar dokun',
    settingResetCancel: 'İlerlemeyi Koru',
    tilePopoverNoStory: 'Dokumanın bir parçası.',
    softCheckClean: 'Şimdiye kadar doldurulan tüm kareler temiz görünüyor.',
    softCheckFound: '{count} kare hafifçe işaretlendi.',
    pureMismatchHint: 'Küçük bir uyumsuzluk var — alttaki Kontrol ile bakabilirsin.',
    hintApplied: 'Küçük bir ipucu yerine yerleşti.',
    softTouchFirstTip: 'Burada boya yok — cezasız uyarır. Boş kareleri işaretlemek için İşaretle (×) aracını kullan.',
    cellAriaLabel: 'Satır {row}, Sütun {col}',
    loadingError: 'Sezon 1 portföyü yüklenemedi.',
  },
  de: {
    appName: 'Line Dry',
    seasonProgressPill: '{pieces}/{totalPieces} Stk. · {tiles}/{totalTiles} Felder',
    lockedBundleTitle: 'Offenes Bündel #{order}',
    lockedBundleSubtitle: 'Wird nach dem vorigen Stück frei',
    unsolvedMemoryTitle: 'Erinnerung #{ordinal}',
    unsolvedMemorySubtitle: '10×10 · Wartet aufs Spülen',
    activeGiantSubtitle: '{width}×{height} · {solved}/{total} Felder',
    activeGiantSubtitleWithStories: '{width}×{height} · {solved}/{total} Felder · {found}/{stories} Spuren entdeckt',
    kindGiant: 'Großes Textil',
    kindMemory: 'Erinnerung',
    btnStart: 'Starten',
    btnContinue: 'Weiter',
    btnInspect: 'Ansehen',
    btnLocked: 'Wartet am Gestell',
    btnBackToRooftop: 'Dachleine',
    btnBackToTextile: 'Textil',
    btnNextTile: 'Nächstes Feld',
    btnReplayTile: 'Neu lösen',
    btnReplayMemory: '10×10 neu lösen',
    btnWatchRinse: 'Spül-Wiedergabe',
    btnStopReplay: 'Stopp',
    btnZoomIn: 'Zoom 1.6×',
    btnZoomOut: 'Einpassen 1×',
    btnHint: 'Tipp',
    btnUndo: 'Zurück',
    btnClear: 'Leeren',
    btnClearConfirm: 'Nochmal tippen?',
    btnSoftCheck: 'Prüfen',
    btnFill: 'Füllen',
    btnCross: 'Markieren',
    btnContinueFlow: 'Weiter',
    btnHangOnLine: 'Auf die Leine hängen',
    btnClose: 'Schließen',
    tileCoord: 'Feld ({col}, {row})',
    memoryTileLabel: '10×10 Erinnerung',
    replayBadge: 'Wiederholung',
    tilesCount: '{solved} / {total} Felder',
    discoveredStoriesCount: 'Spuren {found}/{total}',
    storyDiscoveredHeading: 'Spur entdeckt',
    hemTicketLabel: 'Saumetikett',
    rinseDoneBanner: 'In Klassische Wolle gespült',
    pieceCompleteKicker: 'Sauber · Bereit für die Leine',
    memoryCompleteKicker: 'Erinnerung klar gespült',
    seasonCompleteTitle: 'Staffel 1 fertig — Rollladen bereit',
    seasonCompleteBody: 'Jedes vergessene Bündel vom hinteren Gestell ist sauber und wiegt sich im Dachwind. Schau dir jedes Textil an oder löse ein Feld noch einmal, wann immer du magst.',
    settingsTitle: 'Ruhige Einstellungen',
    settingLanguage: 'Sprache',
    langAuto: 'Auto',
    settingLanguageAutoHint: 'Handysprache aktiv (Deutsch)',
    settingSound: 'Woll- & Wasserklänge',
    settingBreeze: 'Sanfte Dachbrise',
    settingBreezeHint: 'Leiser Windklang, der ruhig übers Dach zieht.',
    settingHaptics: 'Sanfte Haptik',
    settingSolveMode: 'Lösegefühl',
    solveModeSoft: 'Sanfte Hilfe',
    solveModeSoftHint: 'Keine Strafen; falsches Tippen warnt sanft ohne Unterbrechung.',
    solveModePure: 'Stift & Papier',
    solveModePureHint: 'Freies Zeichnen; prüfe Konflikte selbst, wann immer du willst.',
    settingAutoCross: 'Fertige Reihen abhaken',
    settingAutoCrossHint: 'Markiert leere Felder automatisch, sobald eine Reihe fertig ist.',
    settingReset: 'Fortschritt von Staffel 1 löschen',
    settingResetConfirm: 'Nochmal tippen, um allen Fortschritt zu löschen',
    settingResetCancel: 'Fortschritt behalten',
    tilePopoverNoStory: 'Teil des gewebten Musters.',
    softCheckClean: 'Alles Bisherige sieht sauber aus.',
    softCheckFound: '{count} Feld(er) sanft hervorgehoben.',
    pureMismatchHint: 'Hier stimmt etwas nicht ganz — tippe unten auf Prüfen.',
    hintApplied: 'Ein kleiner Hinweis hat sich gesetzt.',
    softTouchFirstTip: 'Hier kommt keine Farbe hin — ohne Strafe. Nutze Markieren (×) für leere Felder.',
    cellAriaLabel: 'Zeile {row}, Spalte {col}',
    loadingError: 'Portfolio von Staffel 1 konnte nicht geladen werden.',
  },
} as const;

export type StringKey = keyof typeof STRINGS.en;

function mapLocaleTagToLanguage(tag: string | undefined): Language | null {
  const norm = (tag ?? '').trim().toLowerCase();
  if (!norm) return null;
  if (norm.startsWith('tr')) return 'tr';
  if (norm.startsWith('de')) return 'de';
  return 'en';
}

export function detectDeviceLanguage(overrideLocale?: string): Language {
  if (overrideLocale !== undefined) {
    return mapLocaleTagToLanguage(overrideLocale) ?? 'en';
  }

  // 1. Native Android bridge (authoritative system / per-app locale on Capacitor Android)
  try {
    const nativeBridge = (
      globalThis as { LineDryNative?: { getLocale?: () => string } }
    ).LineDryNative;
    const mapped = mapLocaleTagToLanguage(nativeBridge?.getLocale?.());
    if (mapped) return mapped;
  } catch {
    // Fall through to Web APIs
  }

  // 2. Browser / WebView primary language
  if (typeof navigator !== 'undefined') {
    const primary = mapLocaleTagToLanguage(navigator.language || navigator.languages?.[0]);
    if (primary === 'tr' || primary === 'de') return primary;
  }

  // 3. Intl locale fallback (catches Android WebViews that report generic en-US for navigator.language)
  try {
    const intlMapped = mapLocaleTagToLanguage(Intl.DateTimeFormat().resolvedOptions().locale);
    if (intlMapped === 'tr' || intlMapped === 'de') return intlMapped;
  } catch {
    // Ignore environments without Intl
  }

  return 'en';
}

export function detectInitialLanguage(navLang?: string): Language {
  return detectDeviceLanguage(navLang);
}

export function resolveLanguage(
  pref: LanguagePreference,
  overrideLocale?: string,
): Language {
  if (pref === 'tr' || pref === 'en' || pref === 'de') return pref;
  return detectDeviceLanguage(overrideLocale);
}

export function t(
  lang: Language,
  key: StringKey,
  params?: Record<string, string | number>,
): string {
  const template: string = STRINGS[lang][key] ?? STRINGS.en[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    params[token] !== undefined ? String(params[token]) : `{${token}}`,
  );
}
