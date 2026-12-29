import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Landmark,
  ArrowDownLeft,
  CircleDollarSign,
  Wallet,
  Building2,
  Copy,
  Check,
  Scale,
  Calendar,
  Receipt,
  Search,
  Download,
  ChevronDown,
  ChevronLeft,
  Clock,
  Users,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

type PeriodKey = "today" | "week" | "month" | "all";

interface MethodStat {
  method: string;
  total: string;
  count: number;
}

interface DepositRow {
  id: number;
  userId?: number;
  amount: string;
  method: string;
  referenceNumber: string | null;
  senderName: string | null;
  createdAt: string | Date;
  reviewedAt?: string | Date | null;
  userName: string | null;
  userPhone: string | null;
}

interface TreasuryProps {
  period: PeriodKey;
  periodLabel: string;
  onPeriodChange?: (next: PeriodKey) => void;
  isRefreshing?: boolean;
  totalDeposits: string | number;
  depositsCount: number;
  totalDeferredOwed?: string | number;
  deferredCustomersCount?: number;
  totalSales: string | number;
  circulatingBalance: string | number;
  depositsByMethod?: MethodStat[];
  recentDeposits?: DepositRow[];
}

const PERIOD_OPTIONS: Array<{ key: PeriodKey; label: string }> = [
  { key: "today", label: "اليوم" },
  { key: "week", label: "هذا الأسبوع" },
  { key: "month", label: "هذا الشهر" },
  { key: "all", label: "الكل" },
];

function getEffectiveDate(dep: DepositRow): Date {
  return new Date(dep.reviewedAt || dep.createdAt);
}

function hasDifferentRequestDay(dep: DepositRow): boolean {
  if (!dep.reviewedAt) return false;
  const rev = new Date(dep.reviewedAt);
  const req = new Date(dep.createdAt);
  return Math.abs(rev.getTime() - req.getTime()) > 10 * 60 * 1000 && rev.toDateString() !== req.toDateString();
}

export default function AdminTreasuryManager({
  period,
  periodLabel,
  onPeriodChange,
  isRefreshing = false,
  totalDeposits,
  depositsCount,
  totalDeferredOwed = 0,
  deferredCustomersCount = 0,
  totalSales,
  circulatingBalance,
  depositsByMethod = [],
  recentDeposits = [],
}: TreasuryProps) {
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMethod, setSelectedMethod] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState<number>(20);

  // Interactive Bank Box Drill-Down State
  const [activeBankBox, setActiveBankBox] = useState<string | null>(null);
  const [bankSearchQuery, setBankSearchQuery] = useState("");
  const [selectedDepositorKey, setSelectedDepositorKey] = useState<string | null>(null);

  // Available unique methods from data
  const availableMethods = useMemo(() => {
    const set = new Set<string>();
    recentDeposits.forEach((r) => {
      if (r.method) set.add(r.method);
    });
    return Array.from(set);
  }, [recentDeposits]);

  // Filtered deposits for the bottom main ledger
  const filteredDeposits = useMemo(() => {
    return recentDeposits.filter((dep) => {
      if (selectedMethod !== "all" && dep.method !== selectedMethod) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const nameMatch = dep.userName?.toLowerCase().includes(q);
        const phoneMatch = dep.userPhone?.toLowerCase().includes(q);
        const refMatch = dep.referenceNumber?.toLowerCase().includes(q);
        const methodMatch = dep.method?.toLowerCase().includes(q);
        const senderMatch = dep.senderName?.toLowerCase().includes(q);
        if (!nameMatch && !phoneMatch && !refMatch && !methodMatch && !senderMatch) {
          return false;
        }
      }
      return true;
    });
  }, [recentDeposits, selectedMethod, searchQuery]);

  const filteredTotal = useMemo(() => {
    return filteredDeposits.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  }, [filteredDeposits]);

  const displayedDeposits = useMemo(() => {
    return filteredDeposits.slice(0, visibleCount);
  }, [filteredDeposits, visibleCount]);

  // Active Bank Box Data (Deposits & Grouped Depositors for the clicked Bank Card)
  const bankBoxDeposits = useMemo(() => {
    if (!activeBankBox) return [];
    return recentDeposits.filter((dep) => dep.method === activeBankBox);
  }, [recentDeposits, activeBankBox]);

  const bankBoxTotal = useMemo(() => {
    return bankBoxDeposits.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  }, [bankBoxDeposits]);

  const bankDepositors = useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        userName: string;
        userPhone: string | null;
        totalAmount: number;
        count: number;
        latestDate: Date;
        rows: DepositRow[];
      }
    >();

    for (const dep of bankBoxDeposits) {
      const key = dep.userId ? `u-${dep.userId}` : `n-${dep.userName || dep.senderName || dep.id}`;
      const displayName = dep.userName || dep.senderName || "عميل";
      const effDate = getEffectiveDate(dep);
      const existing = groups.get(key);
      if (existing) {
        existing.totalAmount += Number(dep.amount) || 0;
        existing.count += 1;
        if (effDate > existing.latestDate) existing.latestDate = effDate;
        existing.rows.push(dep);
      } else {
        groups.set(key, {
          key,
          userName: displayName,
          userPhone: dep.userPhone,
          totalAmount: Number(dep.amount) || 0,
          count: 1,
          latestDate: effDate,
          rows: [dep],
        });
      }
    }

    let list = Array.from(groups.values()).sort((a, b) => b.totalAmount - a.totalAmount);
    if (bankSearchQuery.trim()) {
      const q = bankSearchQuery.trim().toLowerCase();
      list = list.filter(
        (g) =>
          g.userName.toLowerCase().includes(q) ||
          (g.userPhone && g.userPhone.toLowerCase().includes(q)) ||
          g.rows.some(
            (r) =>
              (r.referenceNumber && r.referenceNumber.toLowerCase().includes(q)) ||
              (r.senderName && r.senderName.toLowerCase().includes(q))
          )
      );
    }
    return list;
  }, [bankBoxDeposits, bankSearchQuery]);

  const selectedDepositor = useMemo(() => {
    if (!selectedDepositorKey) return null;
    return bankDepositors.find((d) => d.key === selectedDepositorKey) || null;
  }, [bankDepositors, selectedDepositorKey]);

  const exportCsvRows = (rowsToExport: DepositRow[], filePrefix: string) => {
    if (rowsToExport.length === 0) {
      toast.error("لا توجد عمليات للتصدير في هذه الفترة");
      return;
    }
    const headers = [
      "م",
      "تاريخ القبول الفعلي",
      "تاريخ الطلب الأصلي",
      "اسم العميل",
      "رقم الهاتف",
      "طريقة الدفع",
      "رقم السند/الإشعار",
      "المبلغ المودع (ر.ي)",
    ];
    const rows = rowsToExport.map((dep, idx) => [
      idx + 1,
      `"${getEffectiveDate(dep).toLocaleString("ar-YE")}"`,
      `"${new Date(dep.createdAt).toLocaleString("ar-YE")}"`,
      `"${(dep.userName || "عميل").replace(/"/g, '""')}"`,
      `"${(dep.userPhone || "").replace(/"/g, '""')}"`,
      `"${dep.method.replace(/"/g, '""')}"`,
      `"${(dep.referenceNumber || "").replace(/"/g, '""')}"`,
      dep.amount,
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${filePrefix}_${period}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("تم تصدير كشف العمليات بنجاح (جاهز لبرنامج Excel)");
  };

  const formatMoney = (val: string | number) =>
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(val));

  const handleCopy = (refText: string) => {
    try {
      navigator.clipboard?.writeText(refText);
      setCopiedRef(refText);
      toast.success("تم نسخ رقم السند / الإشعار");
      setTimeout(() => setCopiedRef(null), 2000);
    } catch {
      toast.error("تعذر النسخ");
    }
  };

  const depositsNum = Number(totalDeposits) || 0;
  const deferredNum = Number(totalDeferredOwed) || 0;
  const salesNum = Number(totalSales) || 0;
  const circulatingNum = Number(circulatingBalance) || 0;

  return (
    <Card className="overflow-hidden border border-emerald-200 bg-white/95 p-5 shadow-xl shadow-blue-950/5 sm:p-7">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 p-3 text-white shadow-md shadow-emerald-950/20">
            <Landmark className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-slate-950">صندوق النقدية وحركة الإيداعات والمطابقة</h2>
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-black text-emerald-800">
                تقرير {periodLabel}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              متابعة ومطابقة المبالغ النقدية الواصلة للتطبيق حسب تاريخ القبول الفعلي، مع تقارير كل بنك ومودعيه.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700">
            <Calendar className="h-4 w-4 text-emerald-600" />
            فترة الحساب: <span className="font-black text-slate-950">{periodLabel}</span>
          </div>
        </div>
      </div>

      {/* 4 Core Treasury Metrics (Cash vs Deferred Credit clearly separated) */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Real Cash / Bank Inflow */}
        <div className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-emerald-800">إجمالي الكاش والبنوك بالصندوق</p>
            <span className="rounded-xl bg-emerald-100 p-2 text-emerald-700">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-900 tabular-nums sm:text-3xl">
            {formatMoney(depositsNum)} <span className="text-sm font-bold">ر.ي</span>
          </p>
          <p className="mt-1.5 text-[11px] font-bold text-slate-500">
            {depositsCount} عملية مقبولة ({periodLabel}) — بتاريخ القبول الفعلي
          </p>
        </div>

        {/* Deferred Credit / Unpaid Owed by Customers */}
        <div className="relative overflow-hidden rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-orange-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-rose-800">⏳ إجمالي الآجل (لم يُقبض بعد)</p>
            <span className="rounded-xl bg-rose-100 p-2 text-rose-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-rose-900 tabular-nums sm:text-3xl">
            {formatMoney(deferredNum)} <span className="text-sm font-bold">ر.ي</span>
          </p>
          <p className="mt-1.5 text-[11px] font-bold text-slate-500">
            لدى {deferredCustomersCount} {deferredCustomersCount === 1 ? "عميل" : "عملاء"} — يدخل الصندوق عند سند القبض
          </p>
        </div>

        {/* Total Outflow / Consumed Cards */}
        <div className="relative overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-sky-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-blue-800">المبيعات المستهلكة (كروت)</p>
            <span className="rounded-xl bg-blue-100 p-2 text-blue-700">
              <CircleDollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-blue-900 tabular-nums sm:text-3xl">
            {formatMoney(salesNum)} <span className="text-sm font-bold">ر.ي</span>
          </p>
          <p className="mt-1.5 text-[11px] font-bold text-slate-500">
            صافي مبيعات الكروت الصادرة من المايكروتك
          </p>
        </div>

        {/* Circulating / Unspent Balance */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-amber-800">الرصيد المتبقي بمحافظ الزبائن</p>
            <span className="rounded-xl bg-amber-100 p-2 text-amber-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-amber-900 tabular-nums sm:text-3xl">
            {formatMoney(circulatingNum)} <span className="text-sm font-bold">ر.ي</span>
          </p>
          <p className="mt-1.5 text-[11px] font-bold text-slate-500">
            رصيد مودع لدى الزبائن لم يُشترَ به كروت بعد
          </p>
        </div>
      </div>

      {/* Accounting Reconciliation Tip Bar */}
      <div className="mb-6 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-950 via-[#063326] to-[#0a4837] p-4 text-white shadow-md">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Scale className="h-5 w-5 text-amber-300 shrink-0" />
            <div>
              <p className="text-xs font-black text-amber-200">مطابقة الصندوق النقدي (كاش وبنك حقيقي 100%):</p>
              <p className="text-xs text-emerald-100 leading-relaxed">
                الكاش والبنوك المقبوضة فعلياً ({formatMoney(depositsNum)} ر.ي) مفصولة تماماً عن الآجل عند العملاء ({formatMoney(deferredNum)} ر.ي) — وتُنسب تلقائياً إلى تاريخ قبول الحوالة الفعلي.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white/10 px-3 py-1 text-xs font-bold text-amber-300">
            ✓ فصل تام للكاش والآجل
          </span>
        </div>
      </div>

      {/* Interactive Bank / Payment Method Boxes */}
      <div className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Building2 className="h-4 w-4 text-emerald-700" />
            توزيع المبالغ حسب البنك / قناة الدفع — <span className="text-emerald-700">اضغط على أي مربع لعرض تفاصيل المودعين والتقارير:</span>
          </h3>
        </div>

        {depositsByMethod.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-bold text-slate-500">
            لا توجد إيداعات معتمدة ضمن ({periodLabel}). ستظهر هنا مربعات البنوك فور اعتماد أي طلب أو إيداع.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {depositsByMethod.map((item, idx) => {
              const amountNum = Number(item.total) || 0;
              const percentage = depositsNum > 0 ? Math.round((amountNum / depositsNum) * 100) : 0;
              const isBank = item.method.includes("بنك") || item.method.includes("الشمول");
              const isCash = item.method.includes("كاش");

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveBankBox(item.method);
                    setSelectedMethod(item.method);
                    setBankSearchQuery("");
                    setSelectedDepositorKey(null);
                  }}
                  className="group w-full rounded-2xl border-2 border-slate-200 bg-white p-4 text-right shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl shrink-0">{isBank ? "🏦" : isCash ? "💵" : "🔄"}</span>
                      <p className="font-black text-slate-900 text-sm truncate group-hover:text-emerald-800">
                        {item.method}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 shrink-0">
                      {percentage}%
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between">
                    <p className="text-xl font-black text-emerald-700 tabular-nums">
                      {formatMoney(amountNum)} <span className="text-xs font-bold">ر.ي</span>
                    </p>
                    <span className="text-xs font-bold text-slate-500">{item.count} عمليات</span>
                  </div>

                  {/* Visual progress bar */}
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(5, percentage))}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] font-black text-emerald-700">
                    <span>دخول لمربع البنك والمودعين</span>
                    <ChevronLeft className="h-4 w-4 transition group-hover:-translate-x-1" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Approved Deposits Table Section */}
      <div className="mt-8 border-t border-slate-200/80 pt-6">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="flex items-center gap-2 text-base font-black text-slate-950">
                <Receipt className="h-5 w-5 text-emerald-700" />
                سجل كافة الإيداعات المعتمدة في الصندوق
              </h3>
              <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-xs font-black text-emerald-900">
                تقرير {periodLabel}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              مرتبة ومفلترة حسب تاريخ القبول الفعلي للاستلام والمطابقة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-black text-emerald-900">
              <span>الإجمالي:</span>
              <span className="font-mono text-sm">{formatMoney(filteredTotal)}</span>
              <span>ر.ي</span>
              <span className="text-[11px] font-bold text-emerald-700">({filteredDeposits.length} عملية)</span>
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportCsvRows(filteredDeposits, "كشف_إيداعات_الشامل")}
              className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              تصدير كشف (Excel)
            </Button>
          </div>
        </div>

        {/* Search & Method Filter Bar */}
        <div className="mb-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم العميل، الهاتف، رقم السند..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-9 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
            <Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute left-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            )}
          </div>

          <div>
            <select
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
            >
              <option value="all">جميع قنوات الدفع ({recentDeposits.length})</option>
              {availableMethods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1 sm:col-span-2 lg:col-span-1">
            <span>
              عرض {displayedDeposits.length} من أصل {filteredDeposits.length} عملية
            </span>
            {filteredDeposits.length > 20 && (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => (prev >= filteredDeposits.length ? 20 : filteredDeposits.length))}
                className="text-emerald-700 hover:underline font-black cursor-pointer"
              >
                {visibleCount >= filteredDeposits.length ? "عرض أول 20 فقط" : `عرض الكل (${filteredDeposits.length})`}
              </button>
            )}
          </div>
        </div>

        {filteredDeposits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs font-bold text-slate-500">
            {searchQuery || selectedMethod !== "all"
              ? "لا توجد عمليات إيداع مطابقة لخيارات البحث المحددة."
              : `لا توجد عمليات إيداع معتمدة مسجلة ضمن (${periodLabel}). ستظهر هنا كل العمليات فور اعتمادها.`}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-100/80 text-slate-700 font-black">
                <tr>
                  <th className="p-3 w-10 text-center">#</th>
                  <th className="p-3">تاريخ القبول الفعلي</th>
                  <th className="p-3">العميل</th>
                  <th className="p-3">طريقة الدفع</th>
                  <th className="p-3">رقم السند / الإشعار</th>
                  <th className="p-3 text-left">المبلغ المودع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedDeposits.map((dep, idx) => {
                  const isBank = dep.method.includes("بنك") || dep.method.includes("الشمول");
                  const isCash = dep.method.includes("كاش");
                  const effDate = getEffectiveDate(dep);
                  const showOldReq = hasDifferentRequestDay(dep);

                  return (
                    <tr key={dep.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 text-center text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                      <td className="p-3 font-mono text-slate-700">
                        <div>{effDate.toLocaleString("ar-YE")}</div>
                        {showOldReq && (
                          <div className="text-[10px] text-amber-700 font-sans font-bold mt-0.5">
                            (طلب سابق: {new Date(dep.createdAt).toLocaleDateString("ar-YE")})
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <p className="font-black text-slate-950">{dep.userName || "عميل"}</p>
                        {dep.userPhone && <p className="font-mono text-[11px] text-slate-500">{dep.userPhone}</p>}
                        {dep.senderName && dep.senderName !== dep.userName && (
                          <p className="text-[10px] text-slate-400">المحول: {dep.senderName}</p>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${
                            isBank
                              ? "bg-blue-50 text-blue-900 border border-blue-200"
                              : isCash
                              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          <span>{isBank ? "🏦" : isCash ? "💵" : "🔄"}</span>
                          <span>{dep.method}</span>
                        </span>
                      </td>
                      <td className="p-3">
                        {dep.referenceNumber ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(dep.referenceNumber!)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono font-bold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/50 cursor-pointer transition"
                            title="اضغط للنسخ"
                          >
                            {copiedRef === dep.referenceNumber ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 text-slate-400" />
                            )}
                            {dep.referenceNumber}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-3 text-left">
                        <span className="font-black text-emerald-700 font-mono text-sm">
                          +{formatMoney(dep.amount)} ر.ي
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Show More / Show All Controls */}
        {filteredDeposits.length > displayedDeposits.length && (
          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <span className="text-xs font-bold text-slate-600">
              يتم حالياً عرض {displayedDeposits.length} عملية من أصل {filteredDeposits.length} عملية في تقرير ({periodLabel})
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((prev) => prev + 25)}
                className="text-xs font-bold border-slate-300"
              >
                <ChevronDown className="h-3.5 w-3.5 ml-1" />
                عرض المزيد (+25 عملية)
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setVisibleCount(filteredDeposits.length)}
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black"
              >
                عرض كل العمليات ({filteredDeposits.length})
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* Interactive Bank / Method Report Modal (داخل مربع البنك المحدد)     */}
      {/* ================================================================= */}
      <Dialog
        open={Boolean(activeBankBox)}
        onOpenChange={(open) => {
          if (!open) {
            setActiveBankBox(null);
            setSelectedDepositorKey(null);
            setBankSearchQuery("");
          }
        }}
      >
        <DialogContent dir="rtl" className="max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6">
          {activeBankBox && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-right text-lg font-black text-slate-950 flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-lg">
                    {activeBankBox.includes("بنك") || activeBankBox.includes("الشمول")
                      ? "🏦"
                      : activeBankBox.includes("كاش")
                      ? "💵"
                      : "🔄"}
                  </span>
                  <span className="truncate">{activeBankBox}</span>
                </DialogTitle>
                <DialogDescription className="text-right text-xs text-slate-600">
                  تقرير تفصيلي للمودعين والحوالات المعتمدة في هذه القناة (بحسب تاريخ القبول الفعلي).
                </DialogDescription>
              </DialogHeader>

              {/* Period Selector directly inside the Bank Box */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  {PERIOD_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setSelectedDepositorKey(null);
                        onPeriodChange?.(opt.key);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                        period === opt.key
                          ? "bg-emerald-700 text-white shadow-xs"
                          : "text-slate-700 hover:bg-white hover:text-slate-950"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {isRefreshing && <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-700 mr-1" />}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => exportCsvRows(bankBoxDeposits, `تقرير_${activeBankBox}`)}
                  className="h-8 border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-black cursor-pointer"
                >
                  <Download className="ml-1 h-3.5 w-3.5" /> تصدير Excel
                </Button>
              </div>

              {/* Bank Summary KPI Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-right">
                  <span className="text-[11px] font-bold text-emerald-800 block">إجمالي المبلغ ({periodLabel})</span>
                  <span className="font-mono text-lg sm:text-xl font-black text-emerald-950">
                    {formatMoney(bankBoxTotal)} <small className="text-xs font-bold">ر.ي</small>
                  </span>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-right">
                  <span className="text-[11px] font-bold text-blue-800 block">عدد المودعين</span>
                  <span className="font-mono text-lg sm:text-xl font-black text-blue-950">
                    {bankDepositors.length} <small className="text-xs font-bold">مودع</small>
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-right">
                  <span className="text-[11px] font-bold text-slate-600 block">عدد العمليات</span>
                  <span className="font-mono text-lg sm:text-xl font-black text-slate-900">
                    {bankBoxDeposits.length} <small className="text-xs font-bold">عملية</small>
                  </span>
                </div>
              </div>

              {/* Search within this Bank Box */}
              <div className="relative">
                <input
                  type="text"
                  value={bankSearchQuery}
                  onChange={(e) => setBankSearchQuery(e.target.value)}
                  placeholder="ابحث باسم المودع (مثال: خالد الملا) أو رقم السند…"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-9 text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" />
                {bankSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setBankSearchQuery("")}
                    className="absolute left-3 top-2.5 text-xs font-bold text-slate-400 hover:text-slate-700"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Grouped Depositors List (Click any depositor to inspect their transfers) */}
              {bankDepositors.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs font-bold text-slate-500">
                  لا توجد إيداعات في ({activeBankBox}) خلال فترة ({periodLabel}). جرّب اختيار "هذا الأسبوع" أو "الكل".
                </div>
              ) : (
                <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-0.5">
                  <p className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-emerald-700" />
                    المودعون ({bankDepositors.length}) — اضغط على اسم أي مودع لعرض تفاصيل حوالاته:
                  </p>

                  {bankDepositors.map((depGroup) => {
                    const isOpen = selectedDepositor?.key === depGroup.key;
                    return (
                      <div
                        key={depGroup.key}
                        className={`rounded-2xl border transition ${
                          isOpen ? "border-emerald-400 bg-emerald-50/40 shadow-xs" : "border-slate-200 bg-white"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedDepositorKey(isOpen ? null : depGroup.key)}
                          className="flex w-full items-center justify-between gap-3 p-3.5 text-right cursor-pointer hover:bg-slate-50/70 rounded-2xl"
                        >
                          <div className="min-w-0">
                            <p className="font-black text-sm text-slate-950 truncate">{depGroup.userName}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {depGroup.userPhone ? `📱 ${depGroup.userPhone} · ` : ""}
                              {depGroup.count} {depGroup.count === 1 ? "عملية" : "عمليات"} · آخر قبول:{" "}
                              {depGroup.latestDate.toLocaleDateString("ar-YE")}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="rounded-xl bg-emerald-100 px-3 py-1 font-mono text-sm font-black text-emerald-900">
                              {formatMoney(depGroup.totalAmount)} ر.ي
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-slate-500 transition-transform ${
                                isOpen ? "rotate-180 text-emerald-700" : ""
                              }`}
                            />
                          </div>
                        </button>

                        {isOpen && (
                          <div className="border-t border-emerald-200/70 px-3.5 pb-3.5 pt-2.5 space-y-2">
                            {depGroup.rows.map((row) => (
                              <div
                                key={row.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-white p-2.5 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <p className="font-mono font-bold text-slate-800">
                                    📅 القبول: {getEffectiveDate(row).toLocaleString("ar-YE")}
                                  </p>
                                  {hasDifferentRequestDay(row) && (
                                    <p className="text-[10px] font-bold text-amber-700">
                                      (تاريخ الطلب السابق: {new Date(row.createdAt).toLocaleString("ar-YE")})
                                    </p>
                                  )}
                                  {row.senderName && row.senderName !== depGroup.userName && (
                                    <p className="text-[11px] text-slate-500">المحوّل: {row.senderName}</p>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  {row.referenceNumber && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(row.referenceNumber!)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-bold text-slate-700 hover:border-emerald-400 cursor-pointer"
                                    >
                                      {copiedRef === row.referenceNumber ? (
                                        <Check className="h-3 w-3 text-emerald-600" />
                                      ) : (
                                        <Copy className="h-3 w-3 text-slate-400" />
                                      )}
                                      {row.referenceNumber}
                                    </button>
                                  )}
                                  <span className="font-mono text-sm font-black text-emerald-700">
                                    +{formatMoney(row.amount)} ر.ي
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
