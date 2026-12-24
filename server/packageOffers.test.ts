import "dotenv/config";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getDb, getPackagesByCategory } from "./db";

describe("Package Offers & Security", () => {
  it("rejects non-admin attempts to end offers or broadcast offer notifications", async () => {
    const customerCtx: TrpcContext = {
      user: {
        id: 77,
        openId: "regular-customer-offer-test",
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

    await expect(caller.packages.endOffer({ id: 2 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await expect(
      caller.packages.broadcastOfferNotification({
        packageId: 2,
        title: "عرض غير مصرح",
        body: "لا يجب أن يتمكن العميل من الإرسال",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("ensures promo offer columns exist and active packages can be fetched cleanly", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();

    const cards = await getPackagesByCategory("card");
    expect(Array.isArray(cards)).toBe(true);
    if (cards.length > 0) {
      expect("originalPrice" in cards[0]).toBe(true);
      expect("promoLabel" in cards[0]).toBe(true);
    }
  });
});
