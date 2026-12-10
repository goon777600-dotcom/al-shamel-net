import "dotenv/config";
import { describe, expect, it } from "vitest";
import { isDeferredCreditMethod, getAdminOverview } from "./db";

describe("Deferred Credit vs Cash Treasury Separation", () => {
  it("correctly identifies deferred credit payment methods vs real cash/bank methods", () => {
    expect(isDeferredCreditMethod("حساب آجل / بانتظار السداد")).toBe(true);
    expect(isDeferredCreditMethod("اجل")).toBe(true);
    expect(isDeferredCreditMethod("بانتظار السداد")).toBe(true);

    expect(isDeferredCreditMethod("تسليم نقداً / كاش مباشر")).toBe(false);
    expect(isDeferredCreditMethod("بنك الشمول (010201604501)")).toBe(false);
    expect(isDeferredCreditMethod("ياسر الخضر عفيف-سباح (تسليم نقدا)")).toBe(false);
    expect(isDeferredCreditMethod(null)).toBe(false);
    expect(isDeferredCreditMethod("")).toBe(false);
  });

  it("excludes deferred credit from cash treasury breakdown and tracks deferred owed separately", async () => {
    const overview = await getAdminOverview("all");

    // No deferred method should ever appear inside real cash deposits breakdown
    const hasDeferredInCash = overview.depositsByMethod.some((m) =>
      isDeferredCreditMethod(m.method)
    );
    expect(hasDeferredInCash).toBe(false);

    // Deferred owed fields should be well-formed numeric strings / counts
    expect(Number(overview.totalDeferredOwed)).toBeGreaterThanOrEqual(0);
    expect(overview.deferredCustomersCount).toBeGreaterThanOrEqual(0);
  }, 20000);
});
