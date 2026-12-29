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
    btnClear: 'Clear',
    btnClearConfirm: 'Tap again?',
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
    settingsTitle: 'Settings',
    settingLanguage: 'Language',
    langAuto: 'Auto',
    settingLanguageAutoHint: 'Following phone language (English)',
    settingMusic: 'Rooftop Music',
    settingMusicHint: 'Soft minimalist melody drifting across the skyline.',
    settingSound: 'Wool & Water Sounds',
    settingBreeze: 'Gentle Rooftop Breeze',
    settingBreezeHint: 'Quiet ambient wind sound drifting across the rooftop.',
    settingHaptics: 'Soft Haptics',
    settingAutoCross: 'Auto-Cross Finished Lines',
    settingAutoCrossHint: 'Automatically marks empty cells once a row or column is complete.',
    settingReset: 'Reset Season 1 Progress',
    settingResetConfirm: 'Tap again to erase all saved Season 1 progress',
    settingResetCancel: 'Keep Progress',
    tilePopoverNoStory: 'Part of the woven field.',
    hintApplied: 'A gentle clue settled into place.',
    hintAdKicker: 'Free Hint Used',
    hintAdTitle: 'Want One More Hint?',
    hintAdBody: 'Watch a short ad to reveal 1 gentle clue on this 10×10 square.',
    btnWatchAdHint: 'Watch Ad · +1 Hint',
    btnCancel: 'Cancel',
    hintAdGranted: 'Rewarded hint settled into place!',
    hintAdNotCompleted: 'Watch the full ad to receive +1 hint.',
    hintExhaustedNoAd: 'Your free hint for this square has been used.',
    livesAriaLabel: 'Remaining lives: {remaining} of {max}',
    mistakeToast: 'Wrong move! {remaining} lives left',
    mistakeLastToast: 'Careful — last life left!',
    outOfLivesKicker: '3 Mistakes Reached',
    outOfLivesTitle: 'Start This Square Fresh?',
    outOfLivesBody: 'Your other solved squares stay safe. Take a breath and try this 10×10 square again.',
    btnRestartTile: 'Restart Square',
    btnWatchAdExtraLife: 'Watch Ad · +1 Life',
    adLoading: 'Loading ad…',
    adTestCountdown: 'Test ad ({sec}s)…',
    adRewardGranted: '+1 life added — keep going!',
    adNotCompleted: 'Watch the full ad to earn +1 life.',
    adUnavailable: 'Ad could not load right now. Check your connection or restart.',
    btnBack: 'Back',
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
    btnClear: 'Temizle',
    btnClearConfirm: 'Tekrar dokun?',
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
    settingsTitle: 'Ayarlar',
    settingLanguage: 'Dil / Language',
    langAuto: 'Oto',
    settingLanguageAutoHint: 'Telefon dili kullanılıyor (Türkçe)',
    settingMusic: 'Çatı Müziği',
    settingMusicHint: 'Çatıdan süzülen sakin, minimalist melodi.',
    settingSound: 'Yün ve Su Sesleri',
    settingBreeze: 'Hafif Çatı Rüzgârı',
    settingBreezeHint: 'Arka planda yumuşak çatı rüzgârı ambiyans sesi.',
    settingHaptics: 'Yumuşak Titreşim',
    settingAutoCross: 'Biten Satırı Otomatik İşaretle',
    settingAutoCrossHint: 'Tamamlanan satır ve sütunlardaki boş hücrelere otomatik × koyar.',
    settingReset: 'Sezon 1 İlerlemesini Sıfırla',
    settingResetConfirm: 'Kayıtlı tüm Sezon 1 ilerlemesini silmek için tekrar dokun',
    settingResetCancel: 'İlerlemeyi Koru',
    tilePopoverNoStory: 'Dokumanın bir parçası.',
    hintApplied: 'Küçük bir ipucu yerine yerleşti.',
    hintAdKicker: 'Ücretsiz İpucu Kullanıldı',
    hintAdTitle: 'Bir İpucu Daha İster misin?',
    hintAdBody: 'Kısa bir reklam izleyerek bu 10×10 karede 1 ipucu daha açabilirsin.',
    btnWatchAdHint: 'Reklam İzle · +1 İpucu',
    btnCancel: 'Vazgeç',
    hintAdGranted: 'Reklam ödülü · 1 ipucu yerine yerleşti!',
    hintAdNotCompleted: '+1 ipucu için reklamı sonuna kadar izlemelisin.',
    hintExhaustedNoAd: 'Bu karedeki ücretsiz ipucu hakkını kullandın.',
    livesAriaLabel: 'Kalan hata hakkı: {remaining} / {max}',
    mistakeToast: 'Yanlış hamle! {remaining} hata hakkı kaldı',
    mistakeLastToast: 'Dikkat — son 1 hata hakkın kaldı!',
    outOfLivesKicker: '3 Hata Hakkı Doldu',
    outOfLivesTitle: 'Bu Kareyi Baştan Alalım mı?',
    outOfLivesBody: 'Çözdüğün diğer kareler güvende. Bu 10×10 kareyi temizden yeniden deneyebilirsin.',
    btnRestartTile: 'Kareyi Yeniden Başlat',
    btnWatchAdExtraLife: 'Reklam İzle · +1 Hak',
    adLoading: 'Reklam yükleniyor…',
    adTestCountdown: 'Test reklamı ({sec} sn)…',
    adRewardGranted: '+1 hata hakkı eklendi — devam!',
    adNotCompleted: '+1 hak için reklamı sonuna kadar izlemelisin.',
    adUnavailable: 'Reklam şu an yüklenemedi. İnternetini kontrol edebilir veya baştan başlayabilirsin.',
    btnBack: 'Geri Dön',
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
    btnClear: 'Leeren',
    btnClearConfirm: 'Nochmal tippen?',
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
    settingsTitle: 'Einstellungen',
    settingLanguage: 'Sprache',
    langAuto: 'Auto',
    settingLanguageAutoHint: 'Handysprache aktiv (Deutsch)',
    settingMusic: 'Dach-Melodie',
    settingMusicHint: 'Sanfte, minimalistische Melodie über den Dächern.',
    settingSound: 'Woll- & Wasserklänge',
    settingBreeze: 'Sanfte Dachbrise',
    settingBreezeHint: 'Leiser Windklang, der ruhig übers Dach zieht.',
    settingHaptics: 'Sanfte Haptik',
    settingAutoCross: 'Fertige Reihen abhaken',
    settingAutoCrossHint: 'Markiert leere Felder automatisch, sobald eine Reihe fertig ist.',
    settingReset: 'Fortschritt von Staffel 1 löschen',
    settingResetConfirm: 'Nochmal tippen, um allen Fortschritt zu löschen',
    settingResetCancel: 'Fortschritt behalten',
    tilePopoverNoStory: 'Teil des gewebten Musters.',
    hintApplied: 'Ein kleiner Hinweis hat sich gesetzt.',
    hintAdKicker: 'Gratis-Tipp genutzt',
    hintAdTitle: 'Noch einen Tipp gefällig?',
    hintAdBody: 'Sieh dir eine kurze Werbung an, um 1 weiteren Hinweis in diesem 10×10-Feld zu erhalten.',
    btnWatchAdHint: 'Werbung · +1 Tipp',
    btnCancel: 'Abbrechen',
    hintAdGranted: 'Belohnungs-Tipp hat sich gesetzt!',
    hintAdNotCompleted: 'Sieh dir die Werbung ganz an für +1 Tipp.',
    hintExhaustedNoAd: 'Dein Gratis-Tipp für dieses Feld wurde bereits genutzt.',
    livesAriaLabel: 'Verbleibende Versuche: {remaining} von {max}',
    mistakeToast: 'Fehler! Noch {remaining} Versuche übrig',
    mistakeLastToast: 'Achtung — letzter Versuch!',
    outOfLivesKicker: '3 Fehler erreicht',
    outOfLivesTitle: 'Dieses Feld neu beginnen?',
    outOfLivesBody: 'Deine anderen gelösten Felder bleiben sicher. Starte dieses 10×10-Feld einfach frisch.',
    btnRestartTile: 'Feld neu starten',
    btnWatchAdExtraLife: 'Werbung · +1 Versuch',
    adLoading: 'Werbung wird geladen…',
    adTestCountdown: 'Testwerbung ({sec}s)…',
    adRewardGranted: '+1 Versuch erhalten — weiter geht’s!',
    adNotCompleted: 'Sieh dir die Werbung ganz an für +1 Versuch.',
    adUnavailable: 'Werbung konnte gerade nicht geladen werden.',
    btnBack: 'Zurück',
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
