import {
  buildMorningNotificationQueue,
  computeSnoozeTriggerDate,
  formatReminderTime,
} from "../morningSchedule";

describe("formatReminderTime", () => {
  it("formats morning, noon, and midnight hours cleanly", () => {
    expect(formatReminderTime(7, 30)).toBe("7:30 AM");
    expect(formatReminderTime(0, 5)).toBe("12:05 AM");
    expect(formatReminderTime(12, 0)).toBe("12:00 PM");
    expect(formatReminderTime(18, 45)).toBe("6:45 PM");
  });
});

describe("buildMorningNotificationQueue", () => {
  it("schedules starting today when before reminder time and not logged today", () => {
    const now = new Date(2026, 5, 10, 6, 30, 0); // 6:30 AM
    const queue = buildMorningNotificationQueue({
      now,
      hour: 7,
      minute: 30,
      hasLoggedToday: false,
      totalCheckInsCount: 0,
      latestStatus: null,
    });

    expect(queue).toHaveLength(4);
    expect(queue[0].triggerDate.getDate()).toBe(10);
    expect(queue[0].triggerDate.getHours()).toBe(7);
    expect(queue[0].triggerDate.getMinutes()).toBe(30);
    expect(queue[0].title).toBe("One clear call for today");
    expect(queue[3].isPauseNotice).toBe(true);
    expect(queue[3].triggerDate.getDate()).toBe(13);
  });

  it("cancels today and starts tomorrow when today is already logged early (Rule B)", () => {
    const now = new Date(2026, 5, 10, 6, 30, 0); // 6:30 AM, before 7:30 AM reminder
    const queue = buildMorningNotificationQueue({
      now,
      hour: 7,
      minute: 30,
      hasLoggedToday: true,
      totalCheckInsCount: 5,
      latestStatus: "PUSH",
    });

    expect(queue[0].triggerDate.getDate()).toBe(11);
    expect(queue[0].title).toBe("Morning check-in");
    expect(queue[0].body).toContain("How did your body absorb yesterday?");
  });

  it("starts tomorrow when current time is already at or past reminder time", () => {
    const now = new Date(2026, 5, 10, 8, 0, 0); // 8:00 AM > 7:30 AM
    const queue = buildMorningNotificationQueue({
      now,
      hour: 7,
      minute: 30,
      hasLoggedToday: false,
      totalCheckInsCount: 4,
      latestStatus: "RECOVER",
    });

    expect(queue[0].triggerDate.getDate()).toBe(11);
    expect(queue[0].title).toBe("Check your recovery");
  });

  it("uses baseline learning copy on days 1 and 2", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);

    const day2 = buildMorningNotificationQueue({
      now,
      hour: 7,
      minute: 30,
      hasLoggedToday: true,
      totalCheckInsCount: 1,
      latestStatus: "MODERATE",
    });
    expect(day2[0].title).toBe("Day 2 of calibrating your baseline");

    const day3 = buildMorningNotificationQueue({
      now,
      hour: 7,
      minute: 30,
      hasLoggedToday: true,
      totalCheckInsCount: 2,
      latestStatus: "PUSH",
    });
    expect(day3[0].title).toBe("Day 3 of calibrating your baseline");
  });

  it("ends queue on Day 4 with auto-pause final notice (Rule D)", () => {
    const now = new Date(2026, 5, 10, 9, 0, 0);
    const queue = buildMorningNotificationQueue({
      now,
      hour: 7,
      minute: 30,
      hasLoggedToday: true,
      totalCheckInsCount: 6,
      latestStatus: "MODERATE",
    });

    expect(queue[0].isPauseNotice).toBe(false);
    expect(queue[1].isPauseNotice).toBe(false);
    expect(queue[2].isPauseNotice).toBe(false);
    expect(queue[3].isPauseNotice).toBe(true);
    expect(queue[3].title).toBe("Pausing your morning reminders");
  });

  it("pins the pause deadline when maxEndTimeMs is provided", () => {
    const existingPauseAt = new Date(2026, 5, 13, 7, 30, 0).getTime();
    const nowDay2 = new Date(2026, 5, 11, 7, 35, 0); // Day 2 after opening & backing out

    const queue = buildMorningNotificationQueue({
      now: nowDay2,
      hour: 7,
      minute: 30,
      hasLoggedToday: false,
      totalCheckInsCount: 4,
      latestStatus: "MODERATE",
      maxEndTimeMs: existingPauseAt,
    });

    // Should only schedule Day 3 normal + Day 4 pause notice (never Day 5+)
    expect(queue).toHaveLength(2);
    expect(queue[0].triggerDate.getDate()).toBe(12);
    expect(queue[0].isPauseNotice).toBe(false);
    expect(queue[1].triggerDate.getTime()).toBe(existingPauseAt);
    expect(queue[1].isPauseNotice).toBe(true);
  });
});

describe("computeSnoozeTriggerDate", () => {
  it("returns now + 2 hours during daytime before 9:00 PM", () => {
    const morning = new Date(2026, 5, 10, 7, 35, 0);
    const result = computeSnoozeTriggerDate(morning, 2);
    expect(result).not.toBeNull();
    expect(result!.getHours()).toBe(9);
    expect(result!.getMinutes()).toBe(35);
  });

  it("returns null when 2 hours later exceeds 9:00 PM or crosses midnight", () => {
    const evening = new Date(2026, 5, 10, 19, 15, 0); // 7:15 PM -> 9:15 PM
    expect(computeSnoozeTriggerDate(evening, 2)).toBeNull();

    const lateNight = new Date(2026, 5, 10, 22, 30, 0); // 10:30 PM -> tomorrow
    expect(computeSnoozeTriggerDate(lateNight, 2)).toBeNull();
  });
});
