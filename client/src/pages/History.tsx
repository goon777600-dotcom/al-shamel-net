import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock3,
  FileText,
  Loader2,
  MessageCircle,
  Printer,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";

const formatMoney = (value: string | number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value));

export default function History() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"statement" | "transactions">(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      if (p.get("tab") === "statement") return "statement";
    }
    return "statement";
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      if (p.get("tab") === "transactions") setActiveTab("transactions");
      else if (p.get("tab") === "statement") setActiveTab("statement");
    }
  }, []);

  const { data: transactions = [], isLoading: isLoadingTx } = trpc.transactions.getHistory.useQuery(
    { limit: 100 },
    { enabled: !!user }
  );

  const {
    data: statement,
    isLoading: isLoadingStatement,
    refetch: refetchStatement,
    isFetching: isFetchingStatement,
  } = trpc.wallet.getMyStatement.useQuery(undefined, { enabled: !!user });

  const meta = (type: string) => {
    if (type === "purchase")
      return {
        label: "شراء باقة",
        icon: <ArrowUpRight className="h-5 w-5" />,
        iconBox: "bg-rose-100 text-rose-700",
        amount: "text-rose-700",
        prefix: "-",
      };
    if (type === "topup")
      return {
        label: "شحن محفظة",
        icon: <ArrowDownLeft className="h-5 w-5" />,
        iconBox: "bg-emerald-100 text-emerald-700",
        amount: "text-emerald-700",
        prefix: "+",
      };
    if (type === "refund")
      return {
        label: "استرجاع رصيد",
        icon: <ArrowDownLeft className="h-5 w-5" />,
        iconBox: "bg-blue-100 text-blue-700",
        amount: "text-blue-700",
        prefix: "+",
      };
    return {
      label: "تعديل حساب",
      icon: <WalletCards className="h-5 w-5" />,
      iconBox: "bg-amber-100 text-amber-700",
      amount: "text-amber-700",
      prefix: "±",
    };
  };

  const handlePrintMyStatement = () => {
    if (!statement) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("يرجى السماح بالنوافذ المنبثقة لطباعة كشف الحساب");
      return;
    }

    const appDep = parseFloat(statement.totalAppDeposits || "0");
    const prevDebt = parseFloat(statement.totalPreviousDebt || "0");
    const isZero = statement.isFullySettled;

    const rowsHtml = statement.vouchers
      .map(
        (v: any, idx: number) => `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 12px;">
          <td style="padding: 8px; text-align: center;">${idx + 1}</td>
          <td style="padding: 8px;">${new Date(v.createdAt).toLocaleString("ar-YE")}</td>
          <td style="padding: 8px; font-weight: bold; color: ${
            v.isPreviousDebt ? "#b45309" : v.type === "deposit" ? "#1e40af" : "#15803d"
          };">
            ${v.isPreviousDebt ? "📋 حساب آجل سابق" : v.type === "deposit" ? "➕ إيداع رصيد" : "🧾 سند قبض (سداد)"}
          </td>
          <td style="padding: 8px; font-family: monospace;">${v.voucherNumber}</td>
          <td style="padding: 8px;">${v.paymentMethod || "نقداً"}</td>
          <td style="padding: 8px; font-weight: bold; text-align: left; font-family: monospace;">
            ${parseFloat(v.amount).toLocaleString("ar-YE")} ر.ي
          </td>
          <td style="padding: 8px; color: #64748b;">${v.notes || "-"}</td>
        </tr>`
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="UTF-8">
        <title>كشف حسابي - ${statement.user.name || "عميل الشامل"}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap');
          body { font-family: 'Cairo', Tahoma, sans-serif; margin: 0; padding: 24px; color: #0f172a; background: #fff; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #07346d; padding-bottom: 14px; margin-bottom: 18px; }
          .logo { height: 70px; object-fit: contain; }
          .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 22px; }
          .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 11px; text-align: center; }
          .box-title { font-size: 11px; font-weight: 700; color: #64748b; margin-bottom: 4px; }
          .box-value { font-size: 17px; font-weight: 900; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; }
          th { background: #f1f5f9; padding: 9px 8px; font-size: 12px; font-weight: 900; text-align: right; border-bottom: 2px solid #cbd5e1; }
          @media print { body { padding: 0; } .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin: 0; font-size: 21px; font-weight: 900; color: #07346d;">شبكة الشامل لخدمات الإنترنت</h1>
            <p style="margin: 3px 0 0; font-size: 12px; color: #475569;">كشف حساب العميل التفصيلي</p>
            <p style="margin: 2px 0 0; font-size: 12px; font-weight: bold; color: #07346d;">هاتف الإدارة: 777600474</p>
          </div>
          <img src="/images/al-shamel-logo.png" class="logo" alt="شعار الشامل" onerror="this.style.display='none'">
        </div>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-bottom: 18px; font-size: 12px; display: flex; justify-content: space-between;">
          <div><strong>اسم العميل:</strong> ${statement.user.name || "العميل"}</div>
          <div><strong>رقم الحساب:</strong> <span style="font-family: monospace;">${statement.user.phone || "-"}</span></div>
          <div><strong>التاريخ:</strong> ${new Date().toLocaleDateString("ar-YE")}</div>
        </div>
        <div class="summary-grid">
          <div class="box" style="border-color: #93c5fd; background: #eff6ff;">
            <div class="box-title" style="color: #1e40af;">تم إيداعها لشراء الكروت</div>
            <div class="box-value" style="color: #1e3a8a;">${appDep.toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
          </div>
          ${
            prevDebt > 0
              ? `<div class="box" style="border-color: #fcd34d; background: #fffbeb;">
                  <div class="box-title" style="color: #b45309;">عليك حساب سابق</div>
                  <div class="box-value" style="color: #92400e;">${prevDebt.toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
                </div>`
              : ""
          }
          <div class="box" style="border-color: #86efac; background: #f0fdf4;">
            <div class="box-title" style="color: #15803d;">إجمالي المسدد (سندات القبض)</div>
            <div class="box-value" style="color: #14532d;">${parseFloat(statement.totalReceipts).toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
          </div>
          <div class="box" style="border-color: ${isZero ? "#86efac" : "#fca5a5"}; background: ${isZero ? "#f0fdf4" : "#fff1f2"};">
            <div class="box-title" style="color: ${isZero ? "#15803d" : "#be123c"};">المتبقي المطلوب سداده</div>
            <div class="box-value" style="color: ${isZero ? "#15803d" : "#be123c"};">
              ${isZero ? "0 ر.ي (خالص)" : `${parseFloat(statement.balanceOwed).toLocaleString("ar-YE")} ر.ي`}
            </div>
          </div>
          <div class="box" style="border-color: #fde047; background: #fefce8;">
            <div class="box-title" style="color: #a16207;">رصيد المحفظة الحالي</div>
            <div class="box-value" style="color: #854d0e;">${parseFloat(statement.walletBalance).toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>م</th>
              <th>التاريخ</th>
              <th>البيان</th>
              <th>رقم السند</th>
              <th>الطريقة</th>
              <th style="text-align: left;">المبلغ</th>
              <th>ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || "<tr><td colspan='7' style='text-align: center; padding: 18px;'>لا توجد سندات مسجلة بعد</td></tr>"}
          </tbody>
        </table>
        <div style="margin-top: 24px; text-align: center;" class="no-print">
          <button onclick="window.print()" style="background: #07346d; color: #fff; border: none; padding: 10px 24px; font-size: 14px; font-weight: bold; border-radius: 8px; cursor: pointer;">
            🖨️ طباعة / حفظ كـ PDF
          </button>
        </div>
      </body>
      </html>
    `;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <main className="shamel-premium-shell min-h-screen px-4 pb-28 pt-6">
      <div className="mx-auto max-w-3xl">
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#061a37] via-[#0a3a78] to-[#1269c0] p-5 text-white shadow-xl shadow-blue-950/20">
          <div className="absolute -left-7 -bottom-10 h-32 w-32 rounded-full border border-amber-200/25" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-black tracking-[0.16em] text-amber-200">ACCOUNT STATEMENT & HISTORY</p>
              <h1 className="mt-2 text-2xl font-black">كشف حسابي وسجل المعاملات</h1>
              <p className="mt-2 text-sm leading-6 text-blue-100">
                راجع إيداعات الشراء، الحساب السابق، سندات القبض، وعمليات الشراء بالتفصيل.
              </p>
            </div>
            <span className="rounded-2xl bg-white/10 p-3 text-amber-200">
              <ReceiptText className="h-7 w-7" />
            </span>
          </div>
        </header>

        {!user ? (
          <Card className="mt-5 border border-amber-200 bg-amber-50/70 p-6 text-center">
            <ShieldCheck className="mx-auto mb-3 h-9 w-9 text-amber-700" />
            <h2 className="font-black text-slate-950">كشف وسجل خاص بحسابك</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              سجّل الدخول ليظهر لك كشف حسابك التفصيلي وتاريخ عملياتك المالية بصورة آمنة.
            </p>
          </Card>
        ) : (
          <>
            {/* Sub-Tabs */}
            <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-blue-100 bg-white p-1.5 shadow-sm">
              <button
                type="button"
                onClick={() => setActiveTab("statement")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs sm:text-sm font-black transition cursor-pointer ${
                  activeTab === "statement"
                    ? "bg-[#07346d] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <FileText className="h-4 w-4" />
                كشف حسابي التفصيلي
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("transactions")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs sm:text-sm font-black transition cursor-pointer ${
                  activeTab === "transactions"
                    ? "bg-[#07346d] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <ReceiptText className="h-4 w-4" />
                سجل عمليات المحفظة
              </button>
            </div>

            {activeTab === "statement" ? (
              isLoadingStatement ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-700" />
                </div>
              ) : statement ? (
                <section className="mt-4 space-y-4">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Card className="border-blue-200 bg-blue-50/70 p-3.5 text-right">
                      <p className="text-[11px] font-bold text-blue-800">💳 تم إيداعها لشراء الكروت</p>
                      <p className="mt-1 font-mono text-lg font-black text-blue-950">
                        {formatMoney(statement.totalAppDeposits || "0")} <span className="text-xs">ر.ي</span>
                      </p>
                    </Card>

                    <Card className="border-amber-200 bg-amber-50/80 p-3.5 text-right">
                      <p className="text-[11px] font-bold text-amber-800">📋 عليك حساب سابق</p>
                      <p className="mt-1 font-mono text-lg font-black text-amber-950">
                        {formatMoney(statement.totalPreviousDebt || "0")} <span className="text-xs">ر.ي</span>
                      </p>
                    </Card>

                    <Card className="border-emerald-200 bg-emerald-50/70 p-3.5 text-right">
                      <p className="text-[11px] font-bold text-emerald-800">✅ إجمالي المسدد (سندات)</p>
                      <p className="mt-1 font-mono text-lg font-black text-emerald-950">
                        {formatMoney(statement.totalReceipts || "0")} <span className="text-xs">ر.ي</span>
                      </p>
                    </Card>

                    <Card
                      className={`p-3.5 text-right ${
                        statement.isFullySettled
                          ? "border-emerald-300 bg-emerald-50"
                          : "border-rose-300 bg-rose-50"
                      }`}
                    >
                      <p
                        className={`text-[11px] font-bold ${
                          statement.isFullySettled ? "text-emerald-800" : "text-rose-800"
                        }`}
                      >
                        {statement.isFullySettled ? "✅ وضع السداد" : "⚠️ المتبقي للسداد (عليه)"}
                      </p>
                      <p
                        className={`mt-1 font-mono text-lg font-black ${
                          statement.isFullySettled ? "text-emerald-900" : "text-rose-900"
                        }`}
                      >
                        {statement.isFullySettled
                          ? "0 ر.ي (خالص)"
                          : `${formatMoney(statement.balanceOwed)} ر.ي`}
                      </p>
                    </Card>
                  </div>

                  {/* Current spendable balance + Action buttons */}
                  <Card className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-4 shadow-sm">
                    <div>
                      <p className="text-xs font-bold text-slate-500">رصيدك الحالي المتاح لشراء الكروت</p>
                      <p className="mt-0.5 font-mono text-xl font-black text-slate-950">
                        {formatMoney(statement.walletBalance)} <span className="text-xs font-bold">ر.ي</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handlePrintMyStatement}
                        className="bg-[#07346d] hover:bg-[#052854] text-white font-black text-xs cursor-pointer"
                      >
                        <Printer className="ml-1.5 h-3.5 w-3.5" /> طباعة / PDF
                      </Button>
                      <a
                        href={`https://wa.me/967777600474?text=${encodeURIComponent(
                          `مرحباً إدارة شبكة الشامل نت، بخصوص كشف حسابي (${user.name || ""}) — المتبقي للسداد: ${formatMoney(
                            statement.balanceOwed
                          )} ر.ي`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-black text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> مراجعة الإدارة
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void refetchStatement()}
                        disabled={isFetchingStatement}
                        className="h-8 px-2 text-slate-600 cursor-pointer"
                        title="تحديث كشف الحساب"
                      >
                        <RefreshCw className={`h-4 w-4 ${isFetchingStatement ? "animate-spin" : ""}`} />
                      </Button>
                    </div>
                  </Card>

                  {/* Detailed Vouchers Ledger */}
                  <div className="space-y-2.5">
                    <h2 className="text-sm font-black text-slate-900">
                      تفاصيل السندات والقيود ({statement.vouchers.length}):
                    </h2>
                    {statement.vouchers.length === 0 ? (
                      <Card className="border border-blue-100 bg-white/95 p-8 text-center">
                        <FileText className="mx-auto mb-3 h-10 w-10 text-blue-600/60" />
                        <p className="font-black text-slate-900">لا توجد سندات أو قيود مسجلة بعد</p>
                        <p className="mt-1 text-xs text-slate-500">
                          أي إيداعات مباشرة أو حسابات آجلة أو سندات قبض ستظهر هنا بالرقم والتاريخ.
                        </p>
                      </Card>
                    ) : (
                      statement.vouchers.map((v: any) => (
                        <Card
                          key={v.id}
                          className={`border p-3.5 shadow-sm ${
                            v.isPreviousDebt
                              ? "border-amber-200 bg-amber-50/40"
                              : v.type === "deposit"
                              ? "border-blue-100 bg-white"
                              : "border-emerald-200 bg-emerald-50/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`rounded-xl p-2 shrink-0 ${
                                  v.isPreviousDebt
                                    ? "bg-amber-100 text-amber-700"
                                    : v.type === "deposit"
                                    ? "bg-blue-100 text-blue-700"
                                    : "bg-emerald-100 text-emerald-700"
                                }`}
                              >
                                {v.type === "deposit" ? (
                                  <ArrowDownLeft className="h-4 w-4" />
                                ) : (
                                  <ArrowUpRight className="h-4 w-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="font-black text-sm text-slate-950">
                                    {v.isPreviousDebt
                                      ? "حساب آجل سابق (عليك من قبل)"
                                      : v.type === "deposit"
                                      ? "إيداع رصيد في حسابك"
                                      : "سند قبض (سداد)"}
                                  </p>
                                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                                    {v.voucherNumber}
                                  </code>
                                </div>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  {v.paymentMethod || "نقداً"} · {new Date(v.createdAt).toLocaleString("ar-YE")}
                                </p>
                                {v.notes && <p className="mt-1 text-xs font-medium text-slate-700">💡 {v.notes}</p>}
                              </div>
                            </div>
                            <div className="shrink-0 text-left font-mono">
                              <p
                                className={`text-base font-black ${
                                  v.isPreviousDebt
                                    ? "text-amber-800"
                                    : v.type === "deposit"
                                    ? "text-blue-800"
                                    : "text-emerald-700"
                                }`}
                              >
                                {v.type === "deposit" ? "+" : "-"}
                                {formatMoney(v.amount)} ر.ي
                              </p>
                            </div>
                          </div>
                        </Card>
                      ))
                    )}
                  </div>
                </section>
              ) : null
            ) : isLoadingTx ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-blue-700" />
              </div>
            ) : transactions.length === 0 ? (
              <Card className="mt-5 overflow-hidden border border-blue-100 bg-white/95 p-8 text-center shadow-xl shadow-blue-950/5">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#061a37] to-[#1269c0] text-amber-200">
                  <Clock3 className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-black text-slate-950">لا توجد معاملات بعد</h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-slate-600">
                  عند شحن المحفظة أو شراء باقة، ستظهر التفاصيل هنا بالوقت والمبلغ والرصيد المتبقي.
                </p>
              </Card>
            ) : (
              <section className="mt-4 space-y-3">
                {transactions.map((transaction) => {
                  const style = meta(transaction.type);
                  return (
                    <Card
                      key={transaction.id}
                      className="border border-slate-100 bg-white/95 p-4 shadow-lg shadow-blue-950/[0.04] transition hover:-translate-y-0.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`rounded-2xl p-3 ${style.iconBox}`}>{style.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-black text-slate-950">
                              {transaction.description || style.label}
                            </p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600">
                              {style.label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {new Date(transaction.createdAt).toLocaleString("ar-YE")}
                          </p>
                        </div>
                        <div className="shrink-0 text-left">
                          <p className={`font-black ${style.amount}`}>
                            {style.prefix}
                            {formatMoney(transaction.amount)} ر.ي
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            الرصيد {formatMoney(transaction.balanceAfter)} ر.ي
                          </p>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
