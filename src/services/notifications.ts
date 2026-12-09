import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  buildMorningNotificationQueue,
  computeSnoozeTriggerDate,
} from "@/domain/notifications/morningSchedule";
import { calculateBaseline } from "@/domain/recovery/baseline";
import { calculateRecoveryDecision } from "@/domain/recovery/scoring";
import { getTodayDateString } from "@/lib/date";
import { recoveryService } from "@/services/recoveryService";
import { RecoveryStatusType } from "@/types/database";

const CHANNEL_ID = "morning-check-in";

// Synchronous in-memory mirror avoids a 1ms AsyncStorage write/read race when
// CheckInScreen's beforeRemove runs right as TodayScreen regains focus.
let memorySkippedDate: string | null | undefined = undefined;
let memorySnoozeAt: number | null | undefined = undefined;

const KEYS = {
  enabled: "@recovery_desk:notif_enabled",
  hour: "@recovery_desk:notif_hour",
  minute: "@recovery_desk:notif_minute",
  promptDismissed: "@recovery_desk:notif_prompt_dismissed",
  pauseTriggerAt: "@recovery_desk:notif_pause_trigger_at",
  autoPaused: "@recovery_desk:notif_auto_paused",
  skippedDate: "@recovery_desk:notif_skipped_date",
  snoozeAt: "@recovery_desk:notif_snooze_at",
} as const;

export interface MorningNotificationPreferences {
  enabled: boolean;
  hour: number;
  minute: number;
  promptDismissed: boolean;
  autoPaused: boolean;
  pauseTriggerAt: number | null;
  skippedDate: string | null;
  snoozeAt: number | null;
}

export interface SyncScheduleOptions {
  userId?: string | null;
  hasLoggedToday?: boolean;
  totalCheckInsCount?: number;
  latestStatus?: RecoveryStatusType | null;
  /**
   * Set false for passive foreground opens so backing out without saving does not
   * reset the 3-day auto-pause countdown. Defaults to true for explicit saves/toggles.
   */
  resetPauseClock?: boolean;
}

function isWebRuntime(): boolean {
  return typeof document !== "undefined";
}

function isNotificationsSupported(): boolean {
  return (
    !isWebRuntime() &&
    typeof Notifications?.scheduleNotificationAsync === "function" &&
    typeof Notifications?.cancelAllScheduledNotificationsAsync === "function"
  );
}

/**
 * Configures foreground notification behavior once at app startup.
 */
export function configureNotificationHandler(): void {
  if (!isNotificationsSupported() || typeof Notifications?.setNotificationHandler !== "function") {
    return;
  }
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (err) {
    console.warn("[notifications] Failed to set notification handler:", err);
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (
    !isNotificationsSupported() ||
    typeof Notifications?.setNotificationChannelAsync !== "function"
  ) {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Morning Check-In",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 150],
      lightColor: "#D9480F",
    });
  } catch {
    // No-op on iOS or unsupported runtimes
  }
}

async function safeCancelAll(): Promise<void> {
  if (!isNotificationsSupported()) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (err) {
    console.warn("[notifications] cancelAll failed:", err);
  }
}

export const notificationService = {
  async getPreferences(): Promise<MorningNotificationPreferences> {
    try {
      const entries = await AsyncStorage.multiGet([
        KEYS.enabled,
        KEYS.hour,
        KEYS.minute,
        KEYS.promptDismissed,
        KEYS.pauseTriggerAt,
        KEYS.autoPaused,
        KEYS.skippedDate,
        KEYS.snoozeAt,
      ]);

      const map = new Map<string, string | null>(entries);
      const enabled = map.get(KEYS.enabled) === "true";
      const parsedHour = parseInt(map.get(KEYS.hour) || "7", 10);
      const parsedMinute = parseInt(map.get(KEYS.minute) || "30", 10);
      const hour = Number.isNaN(parsedHour) ? 7 : Math.max(0, Math.min(23, parsedHour));
      const minute = Number.isNaN(parsedMinute) ? 30 : Math.max(0, Math.min(59, parsedMinute));
      const promptDismissed = map.get(KEYS.promptDismissed) === "true";
      const rawPauseAt = map.get(KEYS.pauseTriggerAt);
      const pauseTriggerAt = rawPauseAt ? parseInt(rawPauseAt, 10) : null;
      let autoPaused = map.get(KEYS.autoPaused) === "true";
      const skippedDate =
        memorySkippedDate !== undefined
          ? memorySkippedDate
          : map.get(KEYS.skippedDate) || null;
      const rawSnoozeAt = map.get(KEYS.snoozeAt);
      let snoozeAt: number | null =
        memorySnoozeAt !== undefined
          ? memorySnoozeAt
          : rawSnoozeAt
          ? parseInt(rawSnoozeAt, 10)
          : null;

      if (snoozeAt && (Number.isNaN(snoozeAt) || snoozeAt <= Date.now())) {
        snoozeAt = null;
        await AsyncStorage.removeItem(KEYS.snoozeAt).catch(() => {});
      }

      // If the Day-4 pause alarm timestamp already passed without the user returning,
      // persist autoPaused so reminders stay off until manually resumed.
      if (enabled && !autoPaused && pauseTriggerAt && Date.now() >= pauseTriggerAt) {
        autoPaused = true;
        await AsyncStorage.setItem(KEYS.autoPaused, "true").catch(() => {});
        await safeCancelAll();
      }

      return {
        enabled,
        hour,
        minute,
        promptDismissed,
        autoPaused,
        pauseTriggerAt: Number.isNaN(pauseTriggerAt as number) ? null : pauseTriggerAt,
        skippedDate,
        snoozeAt,
      };
    } catch {
      return {
        enabled: false,
        hour: 7,
        minute: 30,
        promptDismissed: false,
        autoPaused: false,
        pauseTriggerAt: null,
        skippedDate: null,
        snoozeAt: null,
      };
    }
  },

  async dismissOptInPrompt(): Promise<void> {
    await AsyncStorage.setItem(KEYS.promptDismissed, "true").catch(() => {});
  },

  async getPermissionStatus(): Promise<{ granted: boolean; canAskAgain: boolean }> {
    if (!isNotificationsSupported()) {
      return { granted: false, canAskAgain: false };
    }
    try {
      const current = await Notifications.getPermissionsAsync();
      return {
        granted: current.status === "granted",
        canAskAgain: current.canAskAgain ?? true,
      };
    } catch {
      return { granted: false, canAskAgain: true };
    }
  },

  async enableMorningReminders(
    options?: SyncScheduleOptions
  ): Promise<{ granted: boolean; canAskAgain: boolean }> {
    if (!isNotificationsSupported()) {
      return { granted: false, canAskAgain: false };
    }

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;
    let canAskAgain = current.canAskAgain ?? true;

    if (finalStatus !== "granted") {
      if (!canAskAgain) {
        return { granted: false, canAskAgain: false };
      }
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
      canAskAgain = requested.canAskAgain ?? false;
    }

    if (finalStatus !== "granted") {
      return { granted: false, canAskAgain };
    }

    await AsyncStorage.multiSet([
      [KEYS.enabled, "true"],
      [KEYS.autoPaused, "false"],
      [KEYS.promptDismissed, "true"],
    ]).catch(() => {});
    await AsyncStorage.removeItem(KEYS.pauseTriggerAt).catch(() => {});

    await this.syncMorningNotificationSchedule(options);
    return { granted: true, canAskAgain: true };
  },

  async disableMorningReminders(): Promise<void> {
    await safeCancelAll();
    await AsyncStorage.multiSet([
      [KEYS.enabled, "false"],
      [KEYS.autoPaused, "false"],
    ]).catch(() => {});
    await AsyncStorage.removeItem(KEYS.pauseTriggerAt).catch(() => {});
  },

  async updateReminderTime(
    hour: number,
    minute: number,
    options?: SyncScheduleOptions
  ): Promise<void> {
    const safeHour = Math.max(0, Math.min(23, Math.floor(hour)));
    const safeMinute = Math.max(0, Math.min(59, Math.floor(minute)));

    await AsyncStorage.multiSet([
      [KEYS.hour, String(safeHour)],
      [KEYS.minute, String(safeMinute)],
    ]).catch(() => {});

    const prefs = await this.getPreferences();
    if (prefs.enabled && !prefs.autoPaused) {
      await AsyncStorage.removeItem(KEYS.pauseTriggerAt).catch(() => {});
      await this.syncMorningNotificationSchedule(options);
    }
  },

  async markSkippedFromNotification(dateStr: string): Promise<void> {
    memorySkippedDate = dateStr;
    const prefs = await this.getPreferences();
    if (!prefs.enabled || prefs.autoPaused) {
      memorySkippedDate = null;
      return;
    }
    await AsyncStorage.setItem(KEYS.skippedDate, dateStr).catch(() => {});
  },

  async clearSkippedAndSnooze(): Promise<void> {
    memorySkippedDate = null;
    memorySnoozeAt = null;
    await AsyncStorage.multiRemove([KEYS.skippedDate, KEYS.snoozeAt]).catch(() => {});
  },

  async scheduleSameDaySnooze(
    userId?: string | null
  ): Promise<{ scheduledFor: number | null }> {
    if (!isNotificationsSupported()) return { scheduledFor: null };
    const prefs = await this.getPreferences();
    if (!prefs.enabled || prefs.autoPaused) return { scheduledFor: null };

    const triggerDate = computeSnoozeTriggerDate(new Date(), 2);
    if (!triggerDate) return { scheduledFor: null };

    const timestamp = triggerDate.getTime();
    memorySnoozeAt = timestamp;
    memorySkippedDate = null;
    await AsyncStorage.setItem(KEYS.snoozeAt, String(timestamp)).catch(() => {});
    await AsyncStorage.removeItem(KEYS.skippedDate).catch(() => {});

    await this.syncMorningNotificationSchedule({
      userId,
      hasLoggedToday: false,
      resetPauseClock: false,
    });

    return { scheduledFor: timestamp };
  },

  async cancelSameDaySnooze(userId?: string | null): Promise<void> {
    memorySkippedDate = null;
    memorySnoozeAt = null;
    await AsyncStorage.multiRemove([KEYS.skippedDate, KEYS.snoozeAt]).catch(() => {});
    await this.syncMorningNotificationSchedule({
      userId,
      resetPauseClock: false,
    });
  },

  /**
   * Rebuilds the 4-day rolling queue of local notifications based on:
   * - Whether today's check-in is already logged (skips today cleanly)
   * - Current baseline observation count & latest recovery status
   * - Stops after Day 4's anti-spam auto-pause notice
   * - Preserves existing pauseTriggerAt on passive foreground checks
   */
  async syncMorningNotificationSchedule(
    options: SyncScheduleOptions = {}
  ): Promise<void> {
    if (!isNotificationsSupported()) return;

    const prefs = await this.getPreferences();
    if (!prefs.enabled || prefs.autoPaused) {
      await safeCancelAll();
      return;
    }

    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== "granted") {
      await safeCancelAll();
      return;
    }

    const todayDate = getTodayDateString();
    let hasLoggedToday = options.hasLoggedToday ?? false;
    let totalCheckInsCount = options.totalCheckInsCount ?? 0;
    let latestStatus: RecoveryStatusType | null = options.latestStatus ?? null;

    if (
      options.userId &&
      (options.hasLoggedToday === undefined ||
        options.totalCheckInsCount === undefined ||
        options.latestStatus === undefined)
    ) {
      try {
        const metrics = await recoveryService.getRecentMetrics(options.userId, 14);
        totalCheckInsCount = metrics.length;
        const todayEntry = metrics.find((m) => m.date === todayDate) || null;
        hasLoggedToday = Boolean(todayEntry);

        const latestMetric = metrics[0] || null;
        if (latestMetric) {
          const prior = metrics.filter((m) => m.date < latestMetric.date);
          const baseline = calculateBaseline(prior, {
            referenceDate: latestMetric.date,
            windowDays: 14,
          });
          const decision = calculateRecoveryDecision({
            hrv: latestMetric.hrv,
            restingHr: latestMetric.resting_hr,
            sleepHours: latestMetric.sleep_hours,
            activityLoad: latestMetric.activity_load,
            hrvBaseline: baseline.hrvBaseline ?? undefined,
            restingHrBaseline: baseline.restingHrBaseline ?? undefined,
            sleepBaseline: baseline.sleepBaseline ?? undefined,
          });
          latestStatus = decision.status;
        }
      } catch (err) {
        console.warn("[notifications] Failed to load context for copy:", err);
      }
    }

    const now = new Date();
    const shouldResetPauseClock = options.resetPauseClock !== false || hasLoggedToday;
    const maxEndTimeMs =
      !shouldResetPauseClock && prefs.pauseTriggerAt && prefs.pauseTriggerAt > now.getTime()
        ? prefs.pauseTriggerAt
        : null;

    const queue = buildMorningNotificationQueue({
      now,
      hour: prefs.hour,
      minute: prefs.minute,
      hasLoggedToday,
      totalCheckInsCount,
      latestStatus,
      maxEndTimeMs,
    });

    await safeCancelAll();
    await ensureAndroidChannel();

    if (!hasLoggedToday && prefs.snoozeAt && prefs.snoozeAt > now.getTime()) {
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "Still time for today's check-in",
            body: "Takes 30 seconds—add sleep, HRV, and resting HR whenever you're ready.",
            sound: true,
            data: {
              target: "check-in",
              isPauseNotice: false,
              isSnoozeReminder: true,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(prefs.snoozeAt),
            channelId: CHANNEL_ID,
          },
        });
      } catch (err) {
        console.warn("[notifications] snooze schedule error:", err);
      }
    }

    for (const item of queue) {
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: item.title,
            body: item.body,
            sound: true,
            data: {
              target: "check-in",
              isPauseNotice: item.isPauseNotice,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: item.triggerDate,
            channelId: CHANNEL_ID,
          },
        });
      } catch (err) {
        console.warn("[notifications] scheduleNotificationAsync error:", err);
      }
    }

    const pauseItem = queue[queue.length - 1];
    if (pauseItem?.isPauseNotice && !maxEndTimeMs) {
      await AsyncStorage.setItem(
        KEYS.pauseTriggerAt,
        String(pauseItem.triggerDate.getTime())
      ).catch(() => {});
    }
  },

  /**
   * Processes a tapped notification response and returns target route (e.g. "/(app)/check-in").
   */
  async handleNotificationTap(
    response: Notifications.NotificationResponse | null | undefined,
    userId?: string | null
  ): Promise<string | null> {
    const data = response?.notification?.request?.content?.data as
      | { target?: string; isPauseNotice?: boolean; isSnoozeReminder?: boolean }
      | undefined;

    if (!data) return null;

    if (data.isSnoozeReminder) {
      await AsyncStorage.removeItem(KEYS.snoozeAt).catch(() => {});
    }

    if (data.isPauseNotice) {
      await AsyncStorage.setItem(KEYS.autoPaused, "false").catch(() => {});
      await AsyncStorage.removeItem(KEYS.pauseTriggerAt).catch(() => {});
      if (userId) {
        await this.syncMorningNotificationSchedule({
          userId,
          resetPauseClock: true,
        }).catch(() => {});
      }
    }

    if (data.target === "check-in" || data.isPauseNotice) {
      return "/(app)/check-in";
    }

    return null;
  },

  async clearOnSignOut(): Promise<void> {
    memorySkippedDate = null;
    memorySnoozeAt = null;
    await safeCancelAll();
    await AsyncStorage.multiRemove(Object.values(KEYS)).catch(() => {});
  },
};
