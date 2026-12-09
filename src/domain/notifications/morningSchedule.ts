import { RecoveryStatusType } from "@/types/database";

export interface MorningScheduleInput {
  now: Date;
  hour: number;
  minute: number;
  hasLoggedToday: boolean;
  totalCheckInsCount: number;
  latestStatus?: RecoveryStatusType | null;
  /**
   * When provided (epoch ms), caps the rolling queue at this existing Day-4
   * auto-pause timestamp instead of sliding the pause deadline forward.
   */
  maxEndTimeMs?: number | null;
}

export interface ScheduledMorningItem {
  triggerDate: Date;
  title: string;
  body: string;
  isPauseNotice: boolean;
}

/**
 * Formats 24-hour (hour, minute) into localized 12-hour display (e.g. "7:30 AM").
 */
export function formatReminderTime(hour: number, minute: number): string {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  const safeMinute = ((Math.floor(minute) % 60) + 60) % 60;
  const period = safeHour >= 12 ? "PM" : "AM";
  const displayHour = safeHour % 12 === 0 ? 12 : safeHour % 12;
  const displayMinute = String(safeMinute).padStart(2, "0");
  return `${displayHour}:${displayMinute} ${period}`;
}

/**
 * Computes a same-day snooze timestamp (`now + delayHours`), returning null if
 * the target falls after `maxHour` (default 9:00 PM) or crosses into tomorrow.
 */
export function computeSnoozeTriggerDate(
  now: Date,
  delayHours = 2,
  maxHour = 21
): Date | null {
  const target = new Date(now.getTime() + delayHours * 60 * 60 * 1000);
  const sameDay =
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate();

  if (!sameDay) return null;

  const targetHour = target.getHours();
  const targetMinute = target.getMinutes();
  if (targetHour > maxHour || (targetHour === maxHour && targetMinute > 0)) {
    return null;
  }

  return target;
}

function getFirstReminderCopy(
  totalCheckInsCount: number,
  latestStatus?: RecoveryStatusType | null
): { title: string; body: string } {
  if (totalCheckInsCount === 1) {
    return {
      title: "Day 2 of calibrating your baseline",
      body: "Log today's 4 morning numbers—1 more check-in unlocks your personal baseline.",
    };
  }

  if (totalCheckInsCount === 2) {
    return {
      title: "Day 3 of calibrating your baseline",
      body: "Log today's 4 morning numbers—today establishes your personal 14-day baseline.",
    };
  }

  if (latestStatus === "RECOVER") {
    return {
      title: "Check your recovery",
      body: "See if yesterday's rest brought your HRV and resting heart rate back up.",
    };
  }

  if (latestStatus === "PUSH" || latestStatus === "MODERATE") {
    return {
      title: "Morning check-in",
      body: "How did your body absorb yesterday? Plug in today's HRV, RHR, and sleep.",
    };
  }

  return {
    title: "One clear call for today",
    body: "30 seconds to check in—find out if today is a Push, Moderate, or Recover day.",
  };
}

/**
 * Pure scheduler: builds a 4-day rolling queue of local DATE reminders.
 * - Skips today automatically if today's check-in is already logged or reminder time passed.
 * - Stops after Day 4's gentle pause notice so ignored alarms never spam the lock screen.
 * - Preserves an existing `maxEndTimeMs` pause deadline when rebuilding passively.
 */
export function buildMorningNotificationQueue(
  input: MorningScheduleInput
): ScheduledMorningItem[] {
  const {
    now,
    hour,
    minute,
    hasLoggedToday,
    totalCheckInsCount,
    latestStatus,
    maxEndTimeMs,
  } = input;
  const safeHour = Math.max(0, Math.min(23, Math.floor(hour)));
  const safeMinute = Math.max(0, Math.min(59, Math.floor(minute)));

  const todayTarget = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    safeHour,
    safeMinute,
    0,
    0
  );

  const startOffsetDays =
    hasLoggedToday || now.getTime() >= todayTarget.getTime() ? 1 : 0;

  const firstCopy = getFirstReminderCopy(totalCheckInsCount, latestStatus);

  const normalSteps: Array<{ title: string; body: string }> = [
    firstCopy,
    {
      title: "One clear call for today",
      body: "30 seconds to check in—find out if today is a Push, Moderate, or Recover day.",
    },
    {
      title: "Morning check-in",
      body: "Ready when you are—log sleep, HRV, and resting HR for today's pacing call.",
    },
  ];

  const pauseNoticeCopy = {
    title: "Pausing your morning reminders",
    body: "No pressure—we paused daily nudges so we don't clutter your lock screen. Tap anytime to jump back in.",
  };

  if (typeof maxEndTimeMs === "number" && maxEndTimeMs > now.getTime()) {
    const items: ScheduledMorningItem[] = [];
    for (let i = 0; i < normalSteps.length; i++) {
      const triggerDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + startOffsetDays + i,
        safeHour,
        safeMinute,
        0,
        0
      );
      if (triggerDate.getTime() < maxEndTimeMs - 60_000) {
        items.push({
          triggerDate,
          title: normalSteps[i].title,
          body: normalSteps[i].body,
          isPauseNotice: false,
        });
      }
    }

    items.push({
      triggerDate: new Date(maxEndTimeMs),
      title: pauseNoticeCopy.title,
      body: pauseNoticeCopy.body,
      isPauseNotice: true,
    });
    return items;
  }

  const fullQueue: ScheduledMorningItem[] = normalSteps.map((step, index) => ({
    triggerDate: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + startOffsetDays + index,
      safeHour,
      safeMinute,
      0,
      0
    ),
    title: step.title,
    body: step.body,
    isPauseNotice: false,
  }));

  fullQueue.push({
    triggerDate: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + startOffsetDays + normalSteps.length,
      safeHour,
      safeMinute,
      0,
      0
    ),
    title: pauseNoticeCopy.title,
    body: pauseNoticeCopy.body,
    isPauseNotice: true,
  });

  return fullQueue;
}
