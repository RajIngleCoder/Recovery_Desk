import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { notificationService } from "../notifications";

describe("notificationService", () => {
  beforeEach(async () => {
    await notificationService.clearOnSignOut();
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it("enables morning reminders, schedules 4 notifications, and stores preferences", async () => {
    const res = await notificationService.enableMorningReminders({
      hasLoggedToday: true,
      totalCheckInsCount: 1,
      latestStatus: "MODERATE",
    });

    expect(res).toEqual({ granted: true, canAskAgain: true });
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(4);

    const firstCall = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(firstCall.content.title).toBe("Day 2 of calibrating your baseline");
    expect(firstCall.content.data).toEqual({
      target: "check-in",
      isPauseNotice: false,
    });

    const fourthCall = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[3][0];
    expect(fourthCall.content.title).toBe("Pausing your morning reminders");
    expect(fourthCall.content.data).toEqual({
      target: "check-in",
      isPauseNotice: true,
    });

    const prefs = await notificationService.getPreferences();
    expect(prefs.enabled).toBe(true);
    expect(prefs.hour).toBe(7);
    expect(prefs.minute).toBe(30);
    expect(prefs.autoPaused).toBe(false);
    expect(prefs.pauseTriggerAt).toBeGreaterThan(Date.now());
  });

  it("auto-pauses reminders when Day-4 pause timestamp has already passed", async () => {
    await AsyncStorage.multiSet([
      ["@recovery_desk:notif_enabled", "true"],
      ["@recovery_desk:notif_auto_paused", "false"],
      ["@recovery_desk:notif_pause_trigger_at", String(Date.now() - 60_000)],
    ]);

    const prefs = await notificationService.getPreferences();
    expect(prefs.autoPaused).toBe(true);
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });

  it("returns check-in route and resumes schedule when tapping pause notification", async () => {
    await AsyncStorage.multiSet([
      ["@recovery_desk:notif_enabled", "true"],
      ["@recovery_desk:notif_auto_paused", "true"],
    ]);

    const route = await notificationService.handleNotificationTap({
      actionIdentifier: "default",
      notification: {
        date: Date.now(),
        request: {
          identifier: "pause-id",
          content: {
            title: "Pausing your morning reminders",
            subtitle: null,
            body: "...",
            data: { target: "check-in", isPauseNotice: true },
            sound: "default",
          },
          trigger: null,
        },
      },
    } as any);

    expect(route).toBe("/(app)/check-in");
    const prefs = await notificationService.getPreferences();
    expect(prefs.autoPaused).toBe(false);
  });

  it("disables and clears scheduled notifications cleanly", async () => {
    await notificationService.enableMorningReminders({
      hasLoggedToday: false,
      totalCheckInsCount: 0,
    });
    jest.clearAllMocks();

    await notificationService.disableMorningReminders();
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);

    const prefs = await notificationService.getPreferences();
    expect(prefs.enabled).toBe(false);
  });

  it("reports OS permission status cleanly before prompting", async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: "undetermined",
      canAskAgain: true,
    });
    expect(await notificationService.getPermissionStatus()).toEqual({
      granted: false,
      canAskAgain: true,
    });
  });

  it("preserves pauseTriggerAt when sync runs passively with resetPauseClock: false", async () => {
    await notificationService.enableMorningReminders({
      hasLoggedToday: true,
      totalCheckInsCount: 4,
      latestStatus: "PUSH",
    });

    const initialPrefs = await notificationService.getPreferences();
    const initialPauseAt = initialPrefs.pauseTriggerAt;
    expect(initialPauseAt).toBeTruthy();

    jest.clearAllMocks();
    await notificationService.syncMorningNotificationSchedule({
      hasLoggedToday: false,
      totalCheckInsCount: 4,
      latestStatus: "PUSH",
      resetPauseClock: false,
    });

    const afterPrefs = await notificationService.getPreferences();
    expect(afterPrefs.pauseTriggerAt).toBe(initialPauseAt);
  });

  it("schedules a same-day snooze and cancels it if user logs today", async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 5, 10, 8, 0, 0));
    try {
      await notificationService.enableMorningReminders({
        hasLoggedToday: false,
        totalCheckInsCount: 3,
        latestStatus: "MODERATE",
      });
      await notificationService.markSkippedFromNotification("2026-06-10");
      jest.clearAllMocks();

      const res = await notificationService.scheduleSameDaySnooze();
      expect(res.scheduledFor).toBe(new Date(2026, 5, 10, 10, 0, 0).getTime());

      const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
      const snoozeCall = calls.find(
        (c) => c[0]?.content?.data?.isSnoozeReminder === true
      );
      expect(snoozeCall).toBeDefined();
      expect(snoozeCall[0].content.title).toBe("Still time for today's check-in");

      // Logging today clears snooze and drops it from re-scheduled notifications
      await notificationService.clearSkippedAndSnooze();
      jest.clearAllMocks();
      await notificationService.syncMorningNotificationSchedule({
        hasLoggedToday: true,
        totalCheckInsCount: 4,
        latestStatus: "PUSH",
        resetPauseClock: true,
      });

      const afterCalls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
      expect(
        afterCalls.some((c) => c[0]?.content?.data?.isSnoozeReminder === true)
      ).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});
