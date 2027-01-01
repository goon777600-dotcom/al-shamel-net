import "dotenv/config";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("Customer Notifications Inbox Security", () => {
  it("rejects unauthenticated access to markMyAsRead and markAllMyAsRead", async () => {
    const anonCtx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(anonCtx);

    await expect(caller.notifications.markMyAsRead({ id: 1 })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    await expect(caller.notifications.markAllMyAsRead()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("blocks regular customer from calling admin notifications.markAllAsRead", async () => {
    const customerCtx: TrpcContext = {
      user: {
        id: 91,
        openId: "customer-notif-security-test",
        name: "Regular Customer",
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
    const caller = appRouter.createCaller(customerCtx);

    await expect(caller.notifications.markAllAsRead()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
