import { eq } from "drizzle-orm";
import { broadcastSchedules } from "../drizzle/schema";
import { getDb, recordBroadcastCampaign } from "./db";
import { broadcastPushToAllUsers } from "./pushService";

export const FRIDAY_DUA_KEY = "friday_dua";

export interface FridayDuaTemplate {
  title: string;
  body: string;
}

export const FRIDAY_DUA_ROTATION: FridayDuaTemplate[] = [
  {
    title: "🕌 جمعة مباركة من الشامل لخدمات الإنترنت",
    body: "اللهم في يوم الجمعة اكتب لعملائنا الكرام الرزق الواسع، والشفاء العاجل، والفرج القريب، وبارك لهم في أهاليهم وأعمالهم. لا تنسوا سورة الكهف والصلاة على النبي ﷺ 🤲",
  },
  {
    title: "✨ نور ما بين الجمعتين",
    body: "تذكير لطيف من الشامل: قراءة سورة الكهف والإكثار من الصلاة على الحبيب محمد ﷺ في يوم الجمعة المبارك. جمعة طيبة ومباركة للجميع 🌿",
  },
  {
    title: "🤲 دعاء يوم الجمعة المبارك",
    body: "اللهم صلِّ وسلم على نبينا محمد، اللهم اغفر لنا ذنوبنا، ووسّع لنا في أرزاقنا، واجعل يومنا هذا خير وبركة وسكينة لنا ولكم. جمعة مباركة من فريق الشامل 🕌",
  },
  {
    title: "🌿 جمعة طيبة ومباركة",
    body: "أسعد الله جمعتكم بكل خير! اللهم ارزقنا وإياكم السعادة في الدارين، وتقبل منا ومنكم صالح الأعمال والدعاء. لا تنسوا الإكثار من الصلاة على النبي ﷺ ✨",
  },
  {
    title: "🕌 تذكير الجمعة وساعة الاستجابة",
    body: "في يوم الجمعة ساعة لا يوافقها عبد مسلم يسأل الله شيئاً إلا أعطاه إياه — اغتنموا هذا اليوم المبارك بالذكر والدعاء وقراءة سورة الكهف. تقبل الله من الجميع 🤲",
  },
  {
    title: "✨ اللهم بارك لنا في يوم الجمعة",
    body: "اللهم في هذه الجمعة المباركة فرّج همّ كل مهموم، واشفِ كل مريض، وارزقنا رزقاً حلالاً طيباً مباركاً فيه. جمعة مباركة لعملاء الشامل الكرام 🌙",
  },
];

/**
 * Compute strict Yemen local clock (UTC+3, no DST).
 * dayOfWeek: 0=Sunday ... 5=Friday ... 6=Saturday
 */
export function getYemenClock(now = new Date()): {
  dayOfWeek: number;
  hour: number;
  minute: number;
  dateKey: string;
} {
  const yemenMs = now.getTime() + 3 * 60 * 60 * 1000;
  const y = new Date(yemenMs);
  const year = y.getUTCFullYear();
  const month = String(y.getUTCMonth() + 1).padStart(2, "0");
  const day = String(y.getUTCDate()).padStart(2, "0");

  return {
    dayOfWeek: y.getUTCDay(),
    hour: y.getUTCHours(),
    minute: y.getUTCMinutes(),
    dateKey: `${year}-${month}-${day}`,
  };
}

export function isFridayDuaDue(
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
  // 5 === Friday
  if (clock.dayOfWeek !== 5) return false;
  if (schedule.lastSentDateYemen === clock.dateKey) return false;

  const currentMins = clock.hour * 60 + clock.minute;
  const targetMins = schedule.yemenHour * 60 + schedule.yemenMinute;
  // Trigger anytime from target time up to 22:59 Yemen time on Friday
  return currentMins >= targetMins && currentMins < 23 * 60;
}

export async function getFridayDuaSchedule() {
  const db = await getDb();
  const fallback = {
    scheduleKey: FRIDAY_DUA_KEY,
    isEnabled: false,
    yemenHour: 9,
    yemenMinute: 30,
    rotationIndex: 0,
    customTitle: null as string | null,
    customBody: null as string | null,
    lastSentDateYemen: null as string | null,
    nextPreview: FRIDAY_DUA_ROTATION[0],
  };

  if (!db) return fallback;

  const [existing] = await db
    .select()
    .from(broadcastSchedules)
    .where(eq(broadcastSchedules.scheduleKey, FRIDAY_DUA_KEY))
    .limit(1);

  if (!existing) {
    try {
      await db.insert(broadcastSchedules).values({
        scheduleKey: FRIDAY_DUA_KEY,
        isEnabled: false,
        yemenHour: 9,
        yemenMinute: 30,
        rotationIndex: 0,
      });
    } catch {}
    return fallback;
  }

  const nextDefault =
    FRIDAY_DUA_ROTATION[existing.rotationIndex % FRIDAY_DUA_ROTATION.length];
  const nextPreview =
    existing.customTitle && existing.customBody
      ? { title: existing.customTitle, body: existing.customBody }
      : nextDefault;

  return {
    scheduleKey: existing.scheduleKey,
    isEnabled: Boolean(existing.isEnabled),
    yemenHour: existing.yemenHour,
    yemenMinute: existing.yemenMinute,
    rotationIndex: existing.rotationIndex,
    customTitle: existing.customTitle,
    customBody: existing.customBody,
    lastSentDateYemen: existing.lastSentDateYemen,
    nextPreview,
  };
}

export async function updateFridayDuaSchedule(input: {
  isEnabled: boolean;
  yemenHour: number;
  yemenMinute: number;
  customTitle?: string | null;
  customBody?: string | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("قاعدة البيانات غير متاحة");

  const [existing] = await db
    .select()
    .from(broadcastSchedules)
    .where(eq(broadcastSchedules.scheduleKey, FRIDAY_DUA_KEY))
    .limit(1);

  const cleanTitle = input.customTitle?.trim() || null;
  const cleanBody = input.customBody?.trim() || null;

  if (existing) {
    await db
      .update(broadcastSchedules)
      .set({
        isEnabled: input.isEnabled,
        yemenHour: input.yemenHour,
        yemenMinute: input.yemenMinute,
        customTitle: cleanTitle,
        customBody: cleanBody,
      })
      .where(eq(broadcastSchedules.scheduleKey, FRIDAY_DUA_KEY));
  } else {
    await db.insert(broadcastSchedules).values({
      scheduleKey: FRIDAY_DUA_KEY,
      isEnabled: input.isEnabled,
      yemenHour: input.yemenHour,
      yemenMinute: input.yemenMinute,
      rotationIndex: 0,
      customTitle: cleanTitle,
      customBody: cleanBody,
    });
  }

  return await getFridayDuaSchedule();
}

let isRunningFridayCheck = false;

export async function checkAndRunFridayDuaIfDue(now = new Date()): Promise<{
  sent: boolean;
  reason?: string;
  deliveredPushCount?: number;
}> {
  if (isRunningFridayCheck) return { sent: false, reason: "busy" };
  isRunningFridayCheck = true;

  try {
    const db = await getDb();
    if (!db) return { sent: false, reason: "no_db" };

    const schedule = await getFridayDuaSchedule();
    if (!isFridayDuaDue(schedule, now)) {
      return { sent: false, reason: "not_due" };
    }

    const clock = getYemenClock(now);
    const nextDua =
      schedule.customTitle && schedule.customBody
        ? { title: schedule.customTitle, body: schedule.customBody }
        : FRIDAY_DUA_ROTATION[schedule.rotationIndex % FRIDAY_DUA_ROTATION.length];

    // Mark as sent FIRST to prevent any duplicate send across restarts or overlapping ticks
    await db
      .update(broadcastSchedules)
      .set({
        lastSentDateYemen: clock.dateKey,
        rotationIndex: schedule.rotationIndex + 1,
      })
      .where(eq(broadcastSchedules.scheduleKey, FRIDAY_DUA_KEY));

    const pushResult = await broadcastPushToAllUsers(
      {
        title: nextDua.title,
        body: nextDua.body,
        url: "/",
        tag: `friday-dua-${clock.dateKey}`,
        data: { type: "friday_dua_auto", date: clock.dateKey },
      },
      true
    );

    await recordBroadcastCampaign({
      adminId: 0,
      title: `${nextDua.title} (تلقائي)`,
      body: nextDua.body,
      url: "/",
      deliveredPushCount: pushResult.deliveredCount,
      totalDevices: pushResult.totalDevices,
    });

    console.log(
      `[FridayScheduler] Sent automatic Friday dua for ${clock.dateKey} -> ${pushResult.deliveredCount}/${pushResult.totalDevices} devices`
    );

    return {
      sent: true,
      deliveredPushCount: pushResult.deliveredCount,
    };
  } catch (err: any) {
    console.warn("[FridayScheduler] Check error:", err?.message || err);
    return { sent: false, reason: "error" };
  } finally {
    isRunningFridayCheck = false;
  }
}

export function startFridayDuaScheduler(): void {
  // Check 30 seconds after startup, then every 5 minutes
  const initialTimer = setTimeout(() => {
    void checkAndRunFridayDuaIfDue();
  }, 30_000);
  initialTimer.unref?.();

  const intervalTimer = setInterval(() => {
    void checkAndRunFridayDuaIfDue();
  }, 5 * 60 * 1000);
  intervalTimer.unref?.();
}
