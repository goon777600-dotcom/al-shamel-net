import "dotenv/config";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

describe("Customer Statement & Password Security", () => {
  it("rejects unauthenticated requests to getMyStatement and changePassword", async () => {
    const anonCtx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(anonCtx);

    await expect(caller.wallet.getMyStatement()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    await expect(
      caller.auth.changePassword({
        currentPassword: "old",
        newPassword: "newpassword",
      })
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("rejects non-admin attempts to reset another user's password", async () => {
    const customerCtx: TrpcContext = {
      user: {
        id: 88,
        openId: "customer-pwd-security-test",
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

    await expect(
      caller.usersAdmin.resetPassword({
        userId: 1,
        newPassword: "hacked123",
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
