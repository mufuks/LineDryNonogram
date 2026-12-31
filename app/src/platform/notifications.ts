import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  LocalNotifications,
  type ActionPerformed,
  type Channel,
  type DeliveredNotifications,
  type LocalNotificationSchema,
  type PermissionStatus,
  type PendingResult,
  type ScheduleOptions,
  type ScheduleResult,
} from '@capacitor/local-notifications';
import {
  WHISPER_ID_CLOSING,
  WHISPER_ID_DEBUG,
  WHISPER_ID_FIRST,
  type WhisperTargetKind,
} from '../engine/whispers';

export const WHISPER_CHANNEL_ID = 'rooftop_whispers';
export const WHISPER_SMALL_ICON = 'ic_stat_linedry';
export const WHISPER_ICON_COLOR = '#C86B45';

const REGULAR_WHISPER_IDS: readonly number[] = [WHISPER_ID_FIRST, WHISPER_ID_CLOSING];
const ALL_MANAGED_WHISPER_IDS: readonly number[] = [
  WHISPER_ID_FIRST,
  WHISPER_ID_CLOSING,
  WHISPER_ID_DEBUG,
];

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface CancelWhisperOptions {
  includeDebug?: boolean;
}

export interface ScheduledWhisperInput {
  id: number;
  at: Date;
  title: string;
  body: string;
  targetKind: WhisperTargetKind;
  pieceId?: string;
  focusSlotX?: number;
}

export interface WhisperTapTarget {
  targetKind: WhisperTargetKind;
  pieceId?: string;
  focusSlotX?: number;
}

export interface NotificationChannelMeta {
  name: string;
  description: string;
}

export interface NotificationService {
  isSupported(): boolean;
  checkPermission(): Promise<NotificationPermissionState>;
  requestPermission(): Promise<NotificationPermissionState>;
  ensureChannel(meta?: NotificationChannelMeta): Promise<void>;
  syncWhispers(
    items: readonly ScheduledWhisperInput[],
    channelMeta?: NotificationChannelMeta,
    options?: CancelWhisperOptions,
  ): Promise<void>;
  cancelAll(options?: CancelWhisperOptions): Promise<void>;
  onNotificationTap(listener: (target: WhisperTapTarget) => void): Promise<() => void>;
}

export interface LocalNotificationsBridge {
  checkPermissions(): Promise<PermissionStatus>;
  requestPermissions(): Promise<PermissionStatus>;
  createChannel(channel: Channel): Promise<void>;
  schedule(options: ScheduleOptions): Promise<ScheduleResult>;
  cancel(options: { notifications: Array<{ id: number }> }): Promise<void>;
  getPending(): Promise<PendingResult>;
  getDeliveredNotifications(): Promise<DeliveredNotifications>;
  removeDeliveredNotifications(delivered: DeliveredNotifications): Promise<void>;
  addListener(
    eventName: 'localNotificationActionPerformed',
    listenerFunc: (notificationAction: ActionPerformed) => void,
  ): Promise<PluginListenerHandle>;
}

export interface NotificationEnv {
  isNative?: boolean;
  platform?: string;
  plugin?: LocalNotificationsBridge;
}

const DEFAULT_CHANNEL_META: NotificationChannelMeta = {
  name: 'Rooftop Whispers',
  description: 'Gentle, infrequent reminders when days pass between visits.',
};

function normalizePermissionState(display: unknown): NotificationPermissionState {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'prompt';
}

function parseWhisperTapTarget(extra: unknown): WhisperTapTarget {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return { targetKind: 'rooftop' };
  }
  const obj = extra as Record<string, unknown>;
  const targetKind: WhisperTargetKind =
    obj.targetKind === 'piece' || obj.targetKind === 'secret' || obj.targetKind === 'rooftop'
      ? obj.targetKind
      : 'rooftop';
  const pieceId = typeof obj.pieceId === 'string' && obj.pieceId.length > 0 ? obj.pieceId : undefined;
  const focusSlotX =
    typeof obj.focusSlotX === 'number' && Number.isFinite(obj.focusSlotX)
      ? obj.focusSlotX
      : undefined;

  return {
    targetKind,
    ...(pieceId !== undefined ? { pieceId } : {}),
    ...(focusSlotX !== undefined ? { focusSlotX } : {}),
  };
}

function createNoopNotificationService(): NotificationService {
  return {
    isSupported: () => false,
    checkPermission: async () => 'unsupported',
    requestPermission: async () => 'unsupported',
    ensureChannel: async () => {},
    syncWhispers: async () => {},
    cancelAll: async () => {},
    onNotificationTap: async () => () => {},
  };
}

export function createNotificationService(env?: NotificationEnv): NotificationService {
  const isNative = env?.isNative ?? Capacitor.isNativePlatform();
  if (!isNative) {
    return createNoopNotificationService();
  }

  const platform = env?.platform ?? Capacitor.getPlatform();
  const plugin: LocalNotificationsBridge =
    env?.plugin ?? (LocalNotifications as unknown as LocalNotificationsBridge);
  let syncEpoch = 0;

  const checkPermission = async (): Promise<NotificationPermissionState> => {
    try {
      const status = await plugin.checkPermissions();
      return normalizePermissionState(status?.display);
    } catch {
      return 'denied';
    }
  };

  const requestPermission = async (): Promise<NotificationPermissionState> => {
    try {
      const status = await plugin.requestPermissions();
      return normalizePermissionState(status?.display);
    } catch {
      return 'denied';
    }
  };

  const ensureChannel = async (meta?: NotificationChannelMeta): Promise<void> => {
    if (platform !== 'android') return;
    const channelMeta = meta ?? DEFAULT_CHANNEL_META;
    try {
      await plugin.createChannel({
        id: WHISPER_CHANNEL_ID,
        name: channelMeta.name,
        description: channelMeta.description,
        importance: 3, // IMPORTANCE_DEFAULT: visible in shade/lockscreen without intrusive heads-up banners
        visibility: 1, // VISIBILITY_PUBLIC
        lights: false,
        vibration: false,
      });
    } catch {
      // Channel creation is best-effort on older Android APIs (< 26)
    }
  };

  const resolveTargetIds = (options?: CancelWhisperOptions): readonly number[] =>
    options?.includeDebug === false ? REGULAR_WHISPER_IDS : ALL_MANAGED_WHISPER_IDS;

  const cancelManagedIds = async (targetIds: readonly number[]): Promise<void> => {
    const idSet = new Set<number>(targetIds);
    try {
      await plugin.cancel({
        notifications: targetIds.map((id) => ({ id })),
      });
    } catch {
      // Ignore cancellation errors if plugin unavailable
    }

    try {
      const delivered = await plugin.getDeliveredNotifications();
      const managedDelivered = (delivered?.notifications ?? []).filter((n) => idSet.has(n.id));
      if (managedDelivered.length > 0) {
        await plugin.removeDeliveredNotifications({ notifications: managedDelivered });
      }
    } catch {
      // Clearing delivered notifications is best-effort
    }
  };

  const cancelAll = async (options?: CancelWhisperOptions): Promise<void> => {
    syncEpoch += 1;
    await cancelManagedIds(resolveTargetIds(options));
  };

  const syncWhispers = async (
    items: readonly ScheduledWhisperInput[],
    channelMeta?: NotificationChannelMeta,
    options?: CancelWhisperOptions,
  ): Promise<void> => {
    const epoch = ++syncEpoch;
    const targetIds = resolveTargetIds(options);

    const permission = await checkPermission();
    if (epoch !== syncEpoch) return;
    if (permission !== 'granted') {
      await cancelManagedIds(targetIds);
      return;
    }

    await ensureChannel(channelMeta);
    if (epoch !== syncEpoch) return;

    await cancelManagedIds(targetIds);
    if (epoch !== syncEpoch) return;

    const nowMs = Date.now();
    const futureItems = items.filter((item) => item.at.getTime() > nowMs);
    if (futureItems.length === 0) return;

    const notifications: LocalNotificationSchema[] = futureItems.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      channelId: WHISPER_CHANNEL_ID,
      smallIcon: WHISPER_SMALL_ICON,
      iconColor: WHISPER_ICON_COLOR,
      autoCancel: true,
      // Explicitly opt out of Android exact alarms (v8.3+ defaults isExactNotification to true and opens Settings)
      isExactNotification: false,
      schedule: { at: item.at },
      extra: {
        targetKind: item.targetKind,
        ...(item.pieceId !== undefined ? { pieceId: item.pieceId } : {}),
        ...(item.focusSlotX !== undefined ? { focusSlotX: item.focusSlotX } : {}),
      },
    }));

    try {
      await plugin.schedule({ notifications });
    } catch {
      // Never block app backgrounding if OS rejects notification scheduling
    }
  };

  const onNotificationTap = async (
    listener: (target: WhisperTapTarget) => void,
  ): Promise<() => void> => {
    try {
      const handle = await plugin.addListener('localNotificationActionPerformed', (action) => {
        listener(parseWhisperTapTarget(action?.notification?.extra));
      });
      return () => {
        void handle.remove().catch(() => {});
      };
    } catch {
      return () => {};
    }
  };

  return {
    isSupported: () => true,
    checkPermission,
    requestPermission,
    ensureChannel,
    syncWhispers,
    cancelAll,
    onNotificationTap,
  };
}
