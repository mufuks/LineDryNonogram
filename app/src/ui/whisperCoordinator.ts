import {
  computeSeasonSummary,
  computeSecretSummary,
  findManifestEntry,
  getActivePieceId,
} from '../engine/progression';
import {
  planRooftopWhispers,
  WHISPER_ID_DEBUG,
  type PlannedWhisper,
} from '../engine/whispers';
import { resolveLanguage, t } from '../i18n/strings';
import { formatPlannedWhisper, formatPlannedWhispers } from '../i18n/whisperFormatter';
import type {
  NotificationChannelMeta,
  NotificationService,
  WhisperTapTarget,
} from '../platform/notifications';
import type { GameStore } from '../state/gameStore';
import type { ManifestData } from '../types/portfolio';
import type { SaveStateV1 } from '../types/save';
import type { RouteState } from './router';

export interface WhisperSettingsViewState {
  visible: boolean;
  on: boolean;
  osDenied: boolean;
}

export interface WhisperToggleOutcome {
  enabled: boolean;
  osDenied: boolean;
}

export interface WhisperCoordinator {
  syncForBackground(now?: Date): Promise<void>;
  clearOnForeground(): Promise<void>;
  acceptInvite(): Promise<'granted' | 'denied' | 'busy'>;
  dismissInvite(): Promise<void>;
  toggleInSettings(currentlyOn: boolean): Promise<WhisperToggleOutcome>;
  resolveSettingsViewState(): Promise<WhisperSettingsViewState>;
  scheduleDebugTest(now?: Date): Promise<'scheduled' | 'denied'>;
}

export function shouldOfferWhisperInvite(
  notificationsSupported: boolean,
  manifest: ManifestData,
  save: SaveStateV1,
): boolean {
  if (!notificationsSupported) return false;
  if (save.settings.whisperPromptShown || save.settings.whispersEnabled) return false;
  const season = computeSeasonSummary(manifest, save);
  const secrets = computeSecretSummary(manifest, save);
  const allDone = season.isSeasonComplete && secrets.solvedSecrets >= secrets.totalSecrets;
  return !allDone;
}

export function resolveWhisperTapRoute(
  target: WhisperTapTarget,
  currentRoute: RouteState,
  manifest: ManifestData,
  save: SaveStateV1,
): RouteState | null {
  // Never yank the player out of an active solve or textile screen for the exact same piece
  if (
    target.pieceId &&
    (currentRoute.screen === 'solve' || currentRoute.screen === 'piece') &&
    currentRoute.pieceId === target.pieceId
  ) {
    return null;
  }

  if (target.targetKind === 'secret') {
    if (target.focusSlotX !== undefined && Number.isFinite(target.focusSlotX)) {
      return { screen: 'home', focusSlotX: target.focusSlotX };
    }
    if (target.pieceId) {
      const secretEntry = manifest.secrets?.find((s) => s.id === target.pieceId);
      if (secretEntry) {
        return { screen: 'home', focusSlotX: secretEntry.slotPosition };
      }
    }
  }

  if (target.targetKind === 'piece' && target.pieceId) {
    const entry = findManifestEntry(manifest, target.pieceId);
    if (entry && entry.kind !== 'secret') {
      return { screen: 'home', focusPieceId: entry.id };
    }
  }

  const activePieceId = getActivePieceId(manifest, save);
  return { screen: 'home', ...(activePieceId ? { focusPieceId: activePieceId } : {}) };
}

export function createWhisperCoordinator(deps: {
  manifest: ManifestData;
  store: GameStore;
  notifications: NotificationService;
}): WhisperCoordinator {
  const { manifest, store, notifications } = deps;
  let permissionBusy = false;

  const getChannelMeta = (): NotificationChannelMeta => {
    const lang = resolveLanguage(store.getState().settings.language);
    return {
      name: t(lang, 'whisperChannelName'),
      description: t(lang, 'whisperChannelDesc'),
    };
  };

  return {
    async syncForBackground(now: Date = new Date()): Promise<void> {
      if (!notifications.isSupported()) return;
      const state = store.getState();
      if (!state.settings.whispersEnabled) {
        await notifications.cancelAll({ includeDebug: false });
        return;
      }
      const planned = planRooftopWhispers(manifest, state, now);
      if (planned.length === 0) {
        await notifications.cancelAll({ includeDebug: false });
        return;
      }
      const lang = resolveLanguage(state.settings.language);
      const formatted = formatPlannedWhispers(planned, manifest, lang);
      await notifications.syncWhispers(formatted, getChannelMeta(), { includeDebug: false });
    },

    async clearOnForeground(): Promise<void> {
      if (!notifications.isSupported()) return;
      await notifications.cancelAll();
    },

    async acceptInvite(): Promise<'granted' | 'denied' | 'busy'> {
      if (!notifications.isSupported()) return 'denied';
      if (permissionBusy) return 'busy';
      permissionBusy = true;
      try {
        // Persist whisperPromptShown immediately without blocking the OS permission prompt behind storage I/O
        const promptSave = store.updateSettings({ whisperPromptShown: true });
        const perm = await notifications.requestPermission();
        await promptSave;
        if (perm === 'granted') {
          await store.updateSettings({ whispersEnabled: true, whisperPromptShown: true });
          await notifications.ensureChannel(getChannelMeta());
          return 'granted';
        }
        await store.updateSettings({ whispersEnabled: false, whisperPromptShown: true });
        return 'denied';
      } finally {
        permissionBusy = false;
      }
    },

    async dismissInvite(): Promise<void> {
      await store.updateSettings({ whisperPromptShown: true, whispersEnabled: false });
    },

    async resolveSettingsViewState(): Promise<WhisperSettingsViewState> {
      if (!notifications.isSupported()) {
        return { visible: false, on: false, osDenied: false };
      }
      const settings = store.getState().settings;
      const perm = await notifications.checkPermission();
      const granted = perm === 'granted';
      // On Android 13-16 external OS revocation reports 'prompt' instead of 'denied'
      const osDenied = perm === 'denied' || (settings.whispersEnabled && !granted);
      return {
        visible: true,
        on: settings.whispersEnabled && granted,
        osDenied,
      };
    },

    async toggleInSettings(currentlyOn: boolean): Promise<WhisperToggleOutcome> {
      if (!notifications.isSupported()) {
        return { enabled: false, osDenied: false };
      }
      if (permissionBusy) {
        const cur = store.getState().settings.whispersEnabled;
        const perm = await notifications.checkPermission();
        const granted = perm === 'granted';
        return {
          enabled: cur && granted,
          osDenied: perm === 'denied' || (cur && !granted),
        };
      }

      if (currentlyOn) {
        await store.updateSettings({ whispersEnabled: false });
        await notifications.cancelAll();
        return { enabled: false, osDenied: false };
      }

      permissionBusy = true;
      try {
        const perm = await notifications.requestPermission();
        if (perm === 'granted') {
          await store.updateSettings({ whispersEnabled: true, whisperPromptShown: true });
          await notifications.ensureChannel(getChannelMeta());
          return { enabled: true, osDenied: false };
        }
        await store.updateSettings({ whispersEnabled: false, whisperPromptShown: true });
        return { enabled: false, osDenied: true };
      } finally {
        permissionBusy = false;
      }
    },

    async scheduleDebugTest(now?: Date): Promise<'scheduled' | 'denied'> {
      if (!notifications.isSupported()) return 'denied';
      let perm = await notifications.checkPermission();
      if (perm !== 'granted') {
        perm = await notifications.requestPermission();
      }
      if (perm !== 'granted') return 'denied';

      // Evaluate fire time AFTER any OS permission prompt completes so 5s delay never expires mid-prompt
      const baseNow = now ?? new Date();
      const state = store.getState();
      const lang = resolveLanguage(state.settings.language);
      const planned = planRooftopWhispers(manifest, state, baseNow);
      const activePieceId = getActivePieceId(manifest, state);
      const sample: PlannedWhisper = planned[0]
        ? { ...planned[0], id: WHISPER_ID_DEBUG, at: new Date(baseNow.getTime() + 5000) }
        : {
            id: WHISPER_ID_DEBUG,
            at: new Date(baseNow.getTime() + 5000),
            kind: 'rooftop_bundle',
            targetKind: activePieceId ? 'piece' : 'rooftop',
            ...(activePieceId ? { pieceId: activePieceId } : {}),
          };

      const formatted = formatPlannedWhisper(sample, manifest, lang);
      await notifications.syncWhispers([formatted], getChannelMeta());
      return 'scheduled';
    },
  };
}
