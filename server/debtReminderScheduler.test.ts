import { describe, expect, it } from "vitest";
import { isDebtReminderDue } from "./debtReminderScheduler";
import { isDeferredCreditMethod, isPreviousDebtVoucher } from "./db";

describe("Debt Reminder Scheduler & Previous Debt Helpers", () => {
  it("triggers once monthly on the 1st of the month at/after target Yemen time", () => {
    // 2026-12-01 10:05 Yemen time (UTC+3 => 07:05 UTC)
    const dec1Morning = new Date(Date.UTC(2026, 11, 1, 7, 5, 0));
    expect(
      isDebtReminderDue(
        { isEnabled: true, yemenHour: 10, yemenMinute: 0, lastSentDateYemen: null },
        dec1Morning
      )
    ).toBe(true);
  });

  it("does not trigger on other days (including 15th), when disabled, before target hour, or twice same day", () => {
    const dec15 = new Date(Date.UTC(2026, 11, 15, 7, 0, 0));
    expect(
      isDebtReminderDue(
        { isEnabled: true, yemenHour: 10, yemenMinute: 0, lastSentDateYemen: null },
        dec15
      )
    ).toBe(false);

    const dec1Early = new Date(Date.UTC(2026, 11, 1, 6, 30, 0)); // 09:30 Yemen
    expect(
      isDebtReminderDue(
        { isEnabled: true, yemenHour: 10, yemenMinute: 0, lastSentDateYemen: null },
        dec1Early
      )
    ).toBe(false);

    const dec1 = new Date(Date.UTC(2026, 11, 1, 7, 5, 0));
    expect(
      isDebtReminderDue(
        { isEnabled: false, yemenHour: 10, yemenMinute: 0, lastSentDateYemen: null },
        dec1
      )
    ).toBe(false);

    expect(
      isDebtReminderDue(
        { isEnabled: true, yemenHour: 10, yemenMinute: 0, lastSentDateYemen: "2026-12-01" },
        dec1
      )
    ).toBe(false);
  });

  it("recognizes previous deferred debt vouchers as deferred debt without wallet credit", () => {
    const v = {
      voucherNumber: "PREV-123456-789",
      paymentMethod: "حساب آجل سابق (بدون محفظة)",
    };
    expect(isPreviousDebtVoucher(v)).toBe(true);
    expect(isDeferredCreditMethod(v.paymentMethod)).toBe(true);

    const regularCash = {
      voucherNumber: "DEP-123456-789",
      paymentMethod: "تسليم نقداً / كاش مباشر",
    };
    expect(isPreviousDebtVoucher(regularCash)).toBe(false);
    expect(isDeferredCreditMethod(regularCash.paymentMethod)).toBe(false);
  });
});
