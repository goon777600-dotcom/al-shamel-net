import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import fs from "fs";
import path from "path";

describe("usersAdmin.freeGiftDeposit", () => {
  it("rejects non-admin users with FORBIDDEN", async () => {
    const ctx: TrpcContext = {
      user: {
        id: 12,
        openId: "customer-user",
        name: "Customer User",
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

    await expect(
      appRouter.createCaller(ctx).usersAdmin.freeGiftDeposit({
        userId: 12,
        amount: 1000,
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects non-positive gift amounts", async () => {
    const adminCtx: TrpcContext = {
      user: {
        id: 1,
        openId: "admin-user",
        name: "Admin User",
        email: "admin@example.com",
        loginMethod: "manus",
        role: "admin",
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      },
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    };

    await expect(
      appRouter.createCaller(adminCtx).usersAdmin.freeGiftDeposit({
        userId: 12,
        amount: 0,
      })
    ).rejects.toThrow();

    await expect(
      appRouter.createCaller(adminCtx).usersAdmin.freeGiftDeposit({
        userId: 12,
        amount: -500,
      })
    ).rejects.toThrow();
  });

  it("never writes to topUpRequests or customerVouchers so treasury and customer debt stay unaffected", () => {
    const dbSource = fs.readFileSync(path.join(process.cwd(), "server", "db.ts"), "utf8");
    const fnStart = dbSource.indexOf("export async function createCustomerFreeGiftDeposit");
    const fnEnd = dbSource.indexOf("export async function createCustomerReceiptVoucher", fnStart);
    expect(fnStart).toBeGreaterThan(-1);
    expect(fnEnd).toBeGreaterThan(fnStart);

    const fnBody = dbSource.slice(fnStart, fnEnd);
    expect(fnBody).not.toContain("db.insert(topUpRequests)");
    expect(fnBody).not.toContain("db.insert(customerVouchers)");
    expect(fnBody).toContain("updateWalletBalance");
  });
});
