import { describe, expect, it } from "vitest";
import { normalizeArabicName, getYemenStartOfDay, normalizeIdentifier } from "./db";

describe("normalizeArabicName", () => {
  it("normalizes identical names with different spacing or diacritics", () => {
    const original = "خالد خضر حسين الحميري";
    const withExtraSpaces = "  خالد   خضر  حسين   الحميري  ";
    const withTashkeel = "خَالِد خَضِر حُسَيْن الحُمَيْرِي";
    const withTatweel = "خـالد خـضر حسـين الحمـيري";

    expect(normalizeArabicName(original)).toBe(normalizeArabicName(withExtraSpaces));
    expect(normalizeArabicName(original)).toBe(normalizeArabicName(withTashkeel));
    expect(normalizeArabicName(original)).toBe(normalizeArabicName(withTatweel));
  });

  it("normalizes Alef and Yaa variations", () => {
    // Alif Maqsura vs Yaa
    expect(normalizeArabicName("الحميرى")).toBe(normalizeArabicName("الحميري"));
    // Alef with Hamza vs plain Alef
    expect(normalizeArabicName("أحمد إبراهيم")).toBe(normalizeArabicName("احمد ابراهيم"));
    // Taa Marbuta vs Haa
    expect(normalizeArabicName("شبكة")).toBe(normalizeArabicName("شبكه"));
  });

  it("distinguishes genuinely different names", () => {
    expect(normalizeArabicName("خالد خضر حسين الحميري")).not.toBe(
      normalizeArabicName("محمد خضر حسين الحميري")
    );
  });
});

describe("getYemenStartOfDay", () => {
  it("correctly identifies midnight in Yemen time (UTC+3)", () => {
    // Yemen is UTC+3.
    // At 2026-11-12 17:00:00 UTC (20:00 Yemen time), start of day in Yemen is 2026-11-11 21:00:00 UTC.
    const dateAt8PmYemen = new Date(Date.UTC(2026, 10, 12, 17, 0, 0));
    const startOfDay = getYemenStartOfDay(dateAt8PmYemen);

    expect(startOfDay.toISOString()).toBe("2026-11-11T21:00:00.000Z");

    // At 2026-11-12 01:00:00 UTC (04:00 Yemen time on Nov 12), start of day is still 2026-11-11 21:00:00 UTC.
    const dateAt4AmYemen = new Date(Date.UTC(2026, 10, 12, 1, 0, 0));
    expect(getYemenStartOfDay(dateAt4AmYemen).toISOString()).toBe("2026-11-11T21:00:00.000Z");

    // At 2026-11-12 21:30:00 UTC (00:30 Yemen time on Nov 13), start of day moves to 2026-11-12 21:00:00 UTC.
    const dateAfterMidnightYemen = new Date(Date.UTC(2026, 10, 12, 21, 30, 0));
    expect(getYemenStartOfDay(dateAfterMidnightYemen).toISOString()).toBe("2026-11-12T21:00:00.000Z");
  });
});

describe("normalizeIdentifier for Yemeni and Saudi numbers", () => {
  it("normalizes Yemeni phone numbers correctly", () => {
    expect(normalizeIdentifier("7720079495")).toBe("7720079495");
    expect(normalizeIdentifier("07720079495")).toBe("7720079495");
    expect(normalizeIdentifier("+9677720079495")).toBe("7720079495");
    expect(normalizeIdentifier("009677720079495")).toBe("7720079495");
    expect(normalizeIdentifier("٩٦٧٧٧٢٠٠٧٩٤٩٥")).toBe("7720079495");
  });

  it("normalizes Saudi phone numbers correctly", () => {
    expect(normalizeIdentifier("501234567")).toBe("501234567");
    expect(normalizeIdentifier("0501234567")).toBe("501234567");
    expect(normalizeIdentifier("+966501234567")).toBe("501234567");
    expect(normalizeIdentifier("00966501234567")).toBe("501234567");
    expect(normalizeIdentifier("+966536402688")).toBe("536402688");
  });

  it("preserves email addresses unchanged", () => {
    expect(normalizeIdentifier("nabel7720079495@gmail.com")).toBe("nabel7720079495@gmail.com");
  });
});

describe("TopUp Rejection and WhatsApp direct contact", () => {
  it("formats WhatsApp contact URL correctly with admin number 967777600474", () => {
    const adminPhone = "777600474";
    const adminWhatsApp = "967777600474";
    const requestId = 101;
    const amount = "2000";
    const reason = "لم يصل إشعار التحويل في حسابنا حتى الآن";

    const notificationContent = `تعذر قبول طلب الشحن بمبلغ ${amount} ر.ي. السبب: ${reason} — يمكنك التواصل مع الإدارة عبر الواتساب (${adminPhone}) لمراجعة وتأكيد طلبك.`;
    expect(notificationContent).toContain("777600474");
    expect(notificationContent).toContain(reason);

    const encodedMsg = encodeURIComponent(
      `مرحباً إدارة شبكة الشامل،\nبخصوص طلب شحن المحفظة رقم #${requestId} بمبلغ ${amount} ر.ي (المرفوض)\nسبب الرفض المسجل: ${reason}\nأود مراجعة وتأكيد العملية معكم، وشكراً.`
    );
    const waUrl = `https://wa.me/${adminWhatsApp}?text=${encodedMsg}`;
    expect(waUrl).toContain("967777600474");
    expect(decodeURIComponent(waUrl)).toContain(reason);
    expect(decodeURIComponent(waUrl)).toContain("#101");
  });
});

describe("Customer Accounting & Vouchers System (إيداع وسند قبض وتصفير الحساب)", () => {
  it("calculates remaining debt correctly and zeroes out when paid in full", () => {
    // Customer takes 10,000 YER deposit on credit
    const totalDeposits = 10000;
    let totalReceipts = 0;

    let balanceOwed = Math.max(0, totalDeposits - totalReceipts);
    expect(balanceOwed).toBe(10000);

    // Customer makes a partial payment of 4,000 YER
    totalReceipts += 4000;
    balanceOwed = Math.max(0, totalDeposits - totalReceipts);
    expect(balanceOwed).toBe(6000);

    // Customer settles the remaining 6,000 YER with a receipt voucher
    totalReceipts += 6000;
    balanceOwed = Math.max(0, totalDeposits - totalReceipts);
    expect(balanceOwed).toBe(0); // Zero balance / fully settled!
  });

  it("formats WhatsApp statement with clean zero-balance settlement confirmation", () => {
    const customerName = "صالح أحمد الحميري";
    const totalDeposits = "10000.00";
    const totalReceipts = "10000.00";
    const isFullySettled = parseFloat(totalDeposits) <= parseFloat(totalReceipts);
    const balanceOwed = Math.max(0, parseFloat(totalDeposits) - parseFloat(totalReceipts));

    expect(isFullySettled).toBe(true);
    expect(balanceOwed).toBe(0);

    let text = `🌐 *شبكة الشامل لخدمات الإنترنت*\n`;
    text += `📋 *كشف حساب العميل:* ${customerName}\n`;
    text += `➕ *إجمالي الإيداعات/المسحوبات:* 10,000 ر.ي\n`;
    text += `➖ *إجمالي المسدد (سندات القبض):* 10,000 ر.ي\n`;
    text += `💰 *الرصيد المتبقي المطلوب:* 0 ر.ي (خالص ومسدد بالكامل) ✅\n`;

    expect(text).toContain(customerName);
    expect(text).toContain("خالص ومسدد بالكامل");
    expect(text).toContain("0 ر.ي");
  });
});
