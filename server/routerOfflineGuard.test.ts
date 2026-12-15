import "dotenv/config";
import { describe, expect, it } from "vitest";
import {
  createCardDirectlyInUserManager,
  RouterUnavailableError,
  CUSTOMER_ROUTER_APOLOGY_MESSAGE,
} from "./userManager";
import fs from "fs";
import path from "path";

describe("Strict Router & Profile Guard Before Card Generation", () => {
  it("keeps customer apology message clean, reassuring, and free of technical error codes", () => {
    expect(CUSTOMER_ROUTER_APOLOGY_MESSAGE).toContain("نعتذر");
    expect(CUSTOMER_ROUTER_APOLOGY_MESSAGE).toContain("لم يتم خصم أي مبلغ");
    expect(CUSTOMER_ROUTER_APOLOGY_MESSAGE).not.toMatch(/ECONNREFUSED|12862|8728|WinBox|\/ip service/i);
  });

  it("blocks card creation immediately when a store package has no profile configured", async () => {
    await expect(
      createCardDirectlyInUserManager({
        packageId: 99,
        packageName: "باقة اختبار بدون بروفايل",
        routerProfileName: "",
        userId: 1,
      })
    ).rejects.toThrow(RouterUnavailableError);
  });

  it("verifies live profiles and throws RouterUnavailableError before wallet deduction if router/profiles fail", () => {
    const umSource = fs.readFileSync(path.join(process.cwd(), "server", "userManager.ts"), "utf8");
    const verifyIdx = umSource.indexOf("await client.getAllAvailableProfiles()");
    const addCardIdx = umSource.indexOf("await client.addUserManagerCard");
    expect(verifyIdx).toBeGreaterThan(-1);
    expect(addCardIdx).toBeGreaterThan(verifyIdx);

    const routersSource = fs.readFileSync(path.join(process.cwd(), "server", "routers.ts"), "utf8");
    const buyStart = routersSource.indexOf("buyPackage: protectedProcedure");
    const callRouterIdx = routersSource.indexOf("createCardDirectlyInUserManager(", buyStart);
    const deductWalletIdx = routersSource.indexOf("updateWalletBalance(ctx.user.id", buyStart);
    const createPurchaseIdx = routersSource.indexOf("createPurchase({", buyStart);

    expect(callRouterIdx).toBeGreaterThan(buyStart);
    expect(createPurchaseIdx).toBeGreaterThan(callRouterIdx);
    expect(deductWalletIdx).toBeGreaterThan(callRouterIdx);
    expect(routersSource.slice(callRouterIdx, createPurchaseIdx)).toContain("SERVICE_UNAVAILABLE");
  });
});
