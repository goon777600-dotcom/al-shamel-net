import { describe, expect, it } from "vitest";
import { getYemenClock, isFridayDuaDue, FRIDAY_DUA_ROTATION } from "./fridayScheduler";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("Friday Auto-Dua Scheduler (Yemen Time UTC+3)", () => {
  it("computes Yemen local day/hour/minute accurately", () => {
    // 2026-12-18 is a Friday! 06:30 UTC === 09:30 Yemen time (UTC+3)
    const fridayMorning = new Date(Date.UTC(2026, 11, 18, 6, 30, 0));
    const clock = getYemenClock(fridayMorning);
    expect(clock.dayOfWeek).toBe(5); // Friday
    expect(clock.hour).toBe(9);
    expect(clock.minute).toBe(30);
    expect(clock.dateKey).toBe("2026-12-18");
  });

  it("triggers ONLY on Friday at or after scheduled Yemen time and never twice on the same day", () => {
    const baseSchedule = {
      isEnabled: true,
      yemenHour: 9,
      yemenMinute: 30,
      lastSentDateYemen: null as string | null,
    };

    // Thursday 10:00 Yemen time -> NOT due
    const thursday = new Date(Date.UTC(2026, 11, 17, 7, 0, 0));
    expect(isFridayDuaDue(baseSchedule, thursday)).toBe(false);

    // Friday 09:00 Yemen time (before 09:30) -> NOT due yet
    const fridayEarly = new Date(Date.UTC(2026, 11, 18, 6, 0, 0));
    expect(isFridayDuaDue(baseSchedule, fridayEarly)).toBe(false);

    // Friday 09:30 Yemen time -> DUE!
    const fridayExact = new Date(Date.UTC(2026, 11, 18, 6, 30, 0));
    expect(isFridayDuaDue(baseSchedule, fridayExact)).toBe(true);

    // Already sent on 2026-12-18 -> NOT due again
    expect(
      isFridayDuaDue({ ...baseSchedule, lastSentDateYemen: "2026-12-18" }, fridayExact)
    ).toBe(false);

    // Disabled -> NOT due
    expect(
      isFridayDuaDue({ ...baseSchedule, isEnabled: false }, fridayExact)
    ).toBe(false);
  });

  it("contains multiple varied Arabic Friday duas", () => {
    expect(FRIDAY_DUA_ROTATION.length).toBeGreaterThanOrEqual(5);
    for (const dua of FRIDAY_DUA_ROTATION) {
      expect(dua.title.length).toBeGreaterThan(5);
      expect(dua.body.length).toBeGreaterThan(20);
    }
  });

  it("forbids non-admin users from reading or updating Friday auto-dua settings", async () => {
    const userCtx: TrpcContext = {
      user: {
        id: 22,
        openId: "customer-22",
        name: "Customer",
        email: null,
        loginMethod: "manus",
        role: "user",
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      },
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };

    const caller = appRouter.createCaller(userCtx);
    await expect(caller.pushNotifications.getFridaySchedule()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      caller.pushNotifications.updateFridaySchedule({
        isEnabled: true,
        yemenHour: 9,
        yemenMinute: 30,
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
