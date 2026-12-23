import { eq } from "drizzle-orm";
import { broadcastSchedules } from "../drizzle/schema";
import { getDb, sendBulkDebtReminders } from "./db";
import { getYemenClock } from "./fridayScheduler";

export const DEBT_REMINDER_KEY = "debt_reminder";

export function isDebtReminderDue(
  schedule: {
    isEnabled: boolean;
    yemenHour: number;
    yemenMinute: number;
    lastSentDateYemen: string | null;
  },
  now = new Date()
): boolean {
  if (!schedule.isEnabled) return false;
  const clock = getYemenClock(now);
  // Extract day of month from YYYY-MM-DD in Yemen time
  const dayOfMonth = Number(clock.dateKey.slice(8, 10));
  // Run twice a month: 1st and 15th
  if (dayOfMonth !== 1 && dayOfMonth !== 15) return false;
  if (schedule.lastSentDateYemen === clock.dateKey) return false;

  const currentMins = clock.hour * 60 + clock.minute;
  const targetMins = schedule.yemenHour * 60 + schedule.yemenMinute;
  return currentMins >= targetMins && currentMins < 23 * 60;
}

export async function getDebtReminderSchedule() {
  const db = await getDb();
  const fallback = {
    scheduleKey: DEBT_REMINDER_KEY,
    isEnabled: true,
    yemenHour: 10,
    yemenMinute: 0,
    lastSentDateYemen: null as string | null,
  };

  if (!db) return fallback;

  const [existing] = await db
    .select()
    .from(broadcastSchedules)
    .where(eq(broadcastSchedules.scheduleKey, DEBT_REMINDER_KEY))
    .limit(1);

  if (!existing) {
    try {
      await db.insert(broadcastSchedules).values({
        scheduleKey: DEBT_REMINDER_KEY,
        isEnabled: true,
        yemenHour: 10,
        yemenMinute: 0,
        rotationIndex: 0,
      });
    } catch {}
    return fallback;
  }

  return {
    scheduleKey: existing.scheduleKey,
    isEnabled: Boolean(existing.isEnabled),
    yemenHour: existing.yemenHour,
    yemenMinute: existing.yemenMinute,
    lastSentDateYemen: existing.lastSentDateYemen,
  };
}

export async function updateDebtReminderSchedule(input: {
  isEnabled: boolean;
  yemenHour?: number;
  yemenMinute?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [existing] = await db
    .select()
    .from(broadcastSchedules)
    .where(eq(broadcastSchedules.scheduleKey, DEBT_REMINDER_KEY))
    .limit(1);

  const hour = input.yemenHour ?? 10;
  const minute = input.yemenMinute ?? 0;

  if (existing) {
    await db
      .update(broadcastSchedules)
      .set({
        isEnabled: input.isEnabled,
        yemenHour: hour,
        yemenMinute: minute,
      })
      .where(eq(broadcastSchedules.scheduleKey, DEBT_REMINDER_KEY));
  } else {
    await db.insert(broadcastSchedules).values({
      scheduleKey: DEBT_REMINDER_KEY,
      isEnabled: input.isEnabled,
      yemenHour: hour,
      yemenMinute: minute,
      rotationIndex: 0,
    });
  }

  return await getDebtReminderSchedule();
}

let isRunningDebtCheck = false;

export async function checkAndRunDebtRemindersIfDue(now = new Date()): Promise<{
  sent: boolean;
  reason?: string;
  notifiedCount?: number;
}> {
  if (isRunningDebtCheck) return { sent: false, reason: "busy" };
  isRunningDebtCheck = true;

  try {
    const db = await getDb();
    if (!db) return { sent: false, reason: "no_db" };

    const schedule = await getDebtReminderSchedule();
    if (!isDebtReminderDue(schedule, now)) {
      return { sent: false, reason: "not_due" };
    }

    const clock = getYemenClock(now);
    // Mark date FIRST so restarts / concurrent ticks never double-notify
    await db
      .update(broadcastSchedules)
      .set({ lastSentDateYemen: clock.dateKey })
      .where(eq(broadcastSchedules.scheduleKey, DEBT_REMINDER_KEY));

    const result = await sendBulkDebtReminders({ adminId: 0, isAutomatic: true });
    console.log(
      `[DebtReminderScheduler] Auto-reminded ${result.notifiedCount} debtors (${result.deliveredPushCount} push) on ${clock.dateKey}`
    );
    return { sent: true, notifiedCount: result.notifiedCount };
  } catch (err: any) {
    console.warn("[DebtReminderScheduler] Check error:", err?.message || err);
    return { sent: false, reason: "error" };
  } finally {
    isRunningDebtCheck = false;
  }
}

export function startDebtReminderScheduler(): void {
  const initialTimer = setTimeout(() => {
    void checkAndRunDebtRemindersIfDue();
  }, 45_000);
  initialTimer.unref?.();

  const intervalTimer = setInterval(() => {
    void checkAndRunDebtRemindersIfDue();
  }, 10 * 60 * 1000);
  intervalTimer.unref?.();
}
