import "dotenv/config";
import { describe, expect, it } from "vitest";
import { getAdminOverview, getOverviewStart } from "./db";

describe("Treasury Approval Date Filtering", () => {
  it("filters daily treasury deposits by effective approval date (reviewedAt ?? createdAt)", async () => {
    const overview = await getAdminOverview("today");
    const todayStart = getOverviewStart("today")!;

    expect(Array.isArray(overview.recentDeposits)).toBe(true);
    for (const dep of overview.recentDeposits) {
      expect("reviewedAt" in dep).toBe(true);
      expect("userId" in dep).toBe(true);
      const effectiveTs = new Date(dep.reviewedAt ?? dep.createdAt).getTime();
      expect(effectiveTs).toBeGreaterThanOrEqual(todayStart.getTime());
    }
  }, 20000);
});
