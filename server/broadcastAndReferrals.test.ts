import "dotenv/config";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { recordUserReferral } from "./db";

function makeCtx(role: "user" | "admin", id = 12): TrpcContext {
  return {
    user: {
      id,
      openId: `${role}-user-${id}`,
      name: `${role} User`,
      email: null,
      loginMethod: "manus",
      role,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("Broadcast Promo Notifications & Referrals Security", () => {
  it("forbids non-admin users from fetching broadcast stats or sending broadcast notifications", async () => {
    const userCaller = appRouter.createCaller(makeCtx("user", 12));

    await expect(userCaller.pushNotifications.getBroadcastStats()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await expect(
      userCaller.pushNotifications.sendBroadcast({
        title: "تخفيض 24 ساعة",
        body: "عرض خاص لجميع العملاء",
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("validates broadcast title and body length", async () => {
    const adminCaller = appRouter.createCaller(makeCtx("admin", 1));

    await expect(
      adminCaller.pushNotifications.sendBroadcast({
        title: "a",
        body: "عرض خاص لجميع العملاء",
      })
    ).rejects.toThrow();

    await expect(
      adminCaller.pushNotifications.sendBroadcast({
        title: "عرض خاص",
        body: "قص",
      })
    ).rejects.toThrow();
  });

  it("prevents self-referrals safely", async () => {
    const res = await recordUserReferral(42, 42);
    expect(res.recorded).toBe(false);
  });

  it("returns referral stats for authenticated users", async () => {
    const userCaller = appRouter.createCaller(makeCtx("user", 999999));
    const stats = await userCaller.referrals.getMyStats();
    expect(stats.userId).toBe(999999);
    expect(stats.referralsCount).toBe(0);
    expect(Array.isArray(stats.recentReferrals)).toBe(true);
  }, 15000);
});
