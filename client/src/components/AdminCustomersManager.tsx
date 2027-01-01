import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import {
  Ban,
  CheckCircle,
  Clock,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  DollarSign,
  Receipt,
  FileText,
  PlusCircle,
  MessageCircle,
  Printer,
  CheckCircle2,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  X,
  Sparkles,
  Gift,
  BellRing,
  KeyRound,
} from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";

export default function AdminCustomersManager() {
  const utils = trpc.useUtils();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "blocked" | "owed">("all");

  // Selected customer for the full profile modal
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);

  // Active sub-tab inside Customer Profile: "overview" | "deposit" | "previousDebt" | "gift" | "receipt" | "statement"
  const [activeCustomerTab, setActiveCustomerTab] = useState<
    "overview" | "deposit" | "previousDebt" | "gift" | "receipt" | "statement"
  >("overview");

  // Deposit Form State
  const [depositAmount, setDepositAmount] = useState("");
  const [depositMethod, setDepositMethod] = useState("تسليم نقداً / كاش مباشر");
  const [depositNotes, setDepositNotes] = useState("");

  // Previous Debt Form State (Deferred debt only - zero wallet spendable balance / zero treasury)
  const [prevDebtAmount, setPrevDebtAmount] = useState("");
  const [prevDebtNotes, setPrevDebtNotes] = useState("");
  const [prevDebtNotify, setPrevDebtNotify] = useState(true);

  // Admin Reset Customer Password State
  const [resetPwdOpen, setResetPwdOpen] = useState(false);
  const [resetPwdValue, setResetPwdValue] = useState("123456");
  const [lastResetPwd, setLastResetPwd] = useState<string | null>(null);

  // Free Gift Deposit Form State (Manual gift - zero impact on treasury or customer debt)
  const [giftAmount, setGiftAmount] = useState("");
  const [giftNotes, setGiftNotes] = useState("");
  const [lastSentGift, setLastSentGift] = useState<{
    userName: string | null;
    userPhone: string | null;
    amount: number;
    newBalance: string;
    notes?: string;
  } | null>(null);

  // Receipt Form State
  const [receiptAmount, setReceiptAmount] = useState("");
  const [receiptMethod, setReceiptMethod] = useState("تسليم نقداً / كاش مباشر");
  const [receiptRefNumber, setReceiptRefNumber] = useState("");
  const [receiptNotes, setReceiptNotes] = useState("");

  // New Customer Modal
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustCountryCode, setNewCustCountryCode] = useState<"967" | "966">("967");
  const [newCustPassword, setNewCustPassword] = useState("123456");
  const [newCustDeposit, setNewCustDeposit] = useState("");
  const [newCustDepositMethod, setNewCustDepositMethod] = useState("تسليم نقداً / كاش مباشر");
  const [newCustNotes, setNewCustNotes] = useState("");

  const { data: users = [], isLoading, refetch, isFetching } = trpc.usersAdmin.list.useQuery();
  const { data: activePaymentMethods = [] } = trpc.paymentMethods.getAllActive.useQuery();
  const { data: debtSchedule, refetch: refetchDebtSchedule } = trpc.usersAdmin.getDebtReminderSchedule.useQuery();

  // Fetch statement data when a customer is selected
  const {
    data: customerStatement,
    isLoading: isLoadingStatement,
    refetch: refetchStatement,
  } = trpc.usersAdmin.getStatement.useQuery(
    { userId: selectedCustomer?.id || 0 },
    { enabled: Boolean(selectedCustomer?.id) }
  );

  // Keep selectedCustomer updated if users query refetches
  const currentSelected = useMemo(() => {
    if (!selectedCustomer) return null;
    return users.find((u: any) => u.id === selectedCustomer.id) || selectedCustomer;
  }, [users, selectedCustomer]);

  // Mutations
  const deleteMutation = trpc.usersAdmin.delete.useMutation({
    onSuccess: (res) => {
      toast.success(res.message);
      void utils.usersAdmin.list.invalidate();
      void utils.admin.overview.invalidate();
      void utils.notifications.getAdminList.invalidate();
      setSelectedCustomer(null);
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إزالة العميل");
    },
  });

  const blockMutation = trpc.usersAdmin.setBlockStatus.useMutation({
    onSuccess: (res) => {
      toast.success(res.message);
      void utils.usersAdmin.list.invalidate();
      void utils.notifications.getAdminList.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "تعذر تعديل حالة العميل");
    },
  });

  const directDepositMutation = trpc.usersAdmin.directDeposit.useMutation({
    onSuccess: (res) => {
      toast.success(
        `تم إيداع مبلغ ${res.amount.toLocaleString("ar-YE")} ر.ي بنجاح في محفظة (${res.userName || "العميل"}) بسند رقم ${res.voucherNumber}!`
      );
      void utils.usersAdmin.list.invalidate();
      void utils.admin.overview.invalidate();
      void utils.topUp.getAdminRequests.invalidate();
      void refetchStatement();
      setDepositAmount("");
      setDepositNotes("");
      setActiveCustomerTab("overview");
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إتمام الإيداع");
    },
  });

  const freeGiftDepositMutation = trpc.usersAdmin.freeGiftDeposit.useMutation({
    onSuccess: (res) => {
      toast.success(
        `🎁 تم إيداع هدية مجانية بمبلغ ${res.amount.toLocaleString("ar-YE")} ر.ي في محفظة (${res.userName || "العميل"}) بنجاح — ووصل إشعار للعميل في التطبيق!`
      );
      void utils.usersAdmin.list.invalidate();
      void utils.admin.overview.invalidate();
      void refetchStatement();
      setLastSentGift({
        userName: res.userName,
        userPhone: res.userPhone,
        amount: res.amount,
        newBalance: res.newBalance,
        notes: giftNotes.trim() || undefined,
      });
      setGiftAmount("");
      setGiftNotes("");
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إيداع الهدية المجانية");
    },
  });

  const addPreviousDebtMutation = trpc.usersAdmin.addPreviousDebt.useMutation({
    onSuccess: (res) => {
      toast.success(
        `📋 تم تقييد حساب آجل سابق بمبلغ ${res.amount.toLocaleString("ar-YE")} ر.ي على (${res.userName || "العميل"})! إجمالي المطلوب سداده الآن: ${res.newBalanceOwed.toLocaleString("ar-YE")} ر.ي (بدون إضافة لمحفظة الشراء).`
      );
      void utils.usersAdmin.list.invalidate();
      void utils.admin.overview.invalidate();
      void refetchStatement();
      setPrevDebtAmount("");
      setPrevDebtNotes("");
      setActiveCustomerTab("overview");
    },
    onError: (err) => {
      toast.error(err.message || "تعذر تسجيل الحساب الآجل السابق");
    },
  });

  const sendDebtReminderMutation = trpc.usersAdmin.sendDebtReminder.useMutation({
    onSuccess: (res) => {
      toast.success(
        `🔔 تم إرسال تذكير بالسداد للعميل (${res.userName || "العميل"}) بمبلغ ${res.amountOwed.toLocaleString("ar-YE")} ر.ي${res.deliveredPush > 0 ? " (وصل إشعار للجوال فوراً)" : " (حُفظ في إشعارات التطبيق)"}.`
      );
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إرسال التذكير");
    },
  });

  const sendBulkDebtRemindersMutation = trpc.usersAdmin.sendBulkDebtReminders.useMutation({
    onSuccess: (res) => {
      toast.success(
        `📢 تم إرسال تذكير السداد لـ ${res.notifiedCount} عميلاً بإجمالي ${res.totalOwedAmount.toLocaleString("ar-YE")} ر.ي (${res.deliveredPushCount} إشعار شاشة جوال).`
      );
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إرسال التذكير الجماعي");
    },
  });

  const updateDebtScheduleMutation = trpc.usersAdmin.updateDebtReminderSchedule.useMutation({
    onSuccess: (res) => {
      toast.success(
        res.isEnabled
          ? "⏰ تم تفعيل التذكير الشهري التلقائي لأصحاب الآجل (أول كل شهر الساعة 10 صباحاً)."
          : "⏸️ تم إيقاف التذكير الشهري التلقائي لأصحاب الآجل."
      );
      void refetchDebtSchedule();
    },
    onError: (err) => {
      toast.error(err.message || "تعذر تحديث جدول التذكير");
    },
  });

  const resetPasswordMutation = trpc.usersAdmin.resetPassword.useMutation({
    onSuccess: (res) => {
      toast.success(`🔑 تم تعيين كلمة المرور الجديدة للعميل (${res.userName || "العميل"}) بنجاح!`);
      setLastResetPwd(resetPwdValue.trim());
    },
    onError: (err) => {
      toast.error(err.message || "تعذر تعيين كلمة المرور");
    },
  });

  const receiptVoucherMutation = trpc.usersAdmin.receiptVoucher.useMutation({
    onSuccess: (res) => {
      toast.success(
        res.isFullyPaid
          ? `تم تسجيل سند قبض بمبلغ ${res.amount.toLocaleString("ar-YE")} ر.ي للعميل (${res.userName}) وأصبح حسابه الآن (خالص 0 ر.ي)!`
          : `تم تسجيل سند قبض بمبلغ ${res.amount.toLocaleString("ar-YE")} ر.ي بسند رقم ${res.voucherNumber}. المتبقي: ${res.remainingOwed.toLocaleString("ar-YE")} ر.ي.`
      );
      void utils.usersAdmin.list.invalidate();
      void utils.admin.overview.invalidate();
      void refetchStatement();
      setReceiptAmount("");
      setReceiptRefNumber("");
      setReceiptNotes("");
      setActiveCustomerTab("overview");
    },
    onError: (err) => {
      toast.error(err.message || "تعذر تسجيل سند القبض");
    },
  });

  const createAccountMutation = trpc.usersAdmin.createAccount.useMutation({
    onSuccess: (res) => {
      toast.success(res.message);
      void utils.usersAdmin.list.invalidate();
      void utils.admin.overview.invalidate();
      setCreateCustomerOpen(false);
      setNewCustName("");
      setNewCustPhone("");
      setNewCustPassword("123456");
      setNewCustDeposit("");
      setNewCustNotes("");
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إنشاء حساب العميل");
    },
  });

  const handleDelete = (id: number, name: string | null) => {
    const confirmed = confirm(
      `⚠️ هل أنت متأكد تماماً من إزالة العميل (${name || "المحدد"}) نهائياً؟\nسيتم حذف حسابه وكافة عملياته وسجلاته من النظام.`
    );
    if (confirmed) {
      deleteMutation.mutate({ userId: id });
    }
  };

  const handleToggleBlock = (id: number, currentStatus: string, name: string | null) => {
    const isCurrentlyBlocked = currentStatus === "blocked";
    const nextStatus = isCurrentlyBlocked ? "active" : "blocked";
    const actionLabel = isCurrentlyBlocked ? "فك الحظر عن" : "حظر";

    const confirmed = confirm(`هل أنت متأكد من ${actionLabel} العميل (${name || "المحدد"})؟`);
    if (confirmed) {
      blockMutation.mutate({ userId: id, status: nextStatus });
    }
  };

  const handleConfirmDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSelected) return;
    const num = parseFloat(depositAmount);
    if (isNaN(num) || num <= 0) {
      toast.error("يرجى إدخال مبلغ إيداع صحيح");
      return;
    }
    directDepositMutation.mutate({
      userId: currentSelected.id,
      amount: num,
      paymentMethod: depositMethod,
      notes: depositNotes.trim() || undefined,
    });
  };

  const handleConfirmGift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSelected) return;
    const num = parseFloat(giftAmount);
    if (isNaN(num) || num <= 0) {
      toast.error("يرجى إدخال مبلغ هدية صحيح أكبر من صفر");
      return;
    }
    freeGiftDepositMutation.mutate({
      userId: currentSelected.id,
      amount: num,
      notes: giftNotes.trim() || undefined,
    });
  };

  const handleConfirmPreviousDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSelected) return;
    const num = parseFloat(prevDebtAmount);
    if (isNaN(num) || num <= 0) {
      toast.error("يرجى إدخال مبلغ حساب آجل صحيح أكبر من صفر");
      return;
    }
    addPreviousDebtMutation.mutate({
      userId: currentSelected.id,
      amount: num,
      notes: prevDebtNotes.trim() || undefined,
      notifyCustomer: prevDebtNotify,
    });
  };

  const handleWhatsAppDebtReminder = (cust: any) => {
    const owed = Number(cust?.balanceOwed || 0);
    if (!cust || owed <= 0) {
      toast.info("لا يوجد مبلغ مستحق على هذا العميل حالياً");
      return;
    }
    const phone = cust.email || "";
    let cleanTarget = phone.replace(/[^0-9]/g, "");
    if (cleanTarget.startsWith("0")) cleanTarget = cleanTarget.replace(/^0+/, "");
    if (cleanTarget.length === 9) cleanTarget = `967${cleanTarget}`;
    const msg =
      `السلام عليكم أخي *${cust.name || "الكريم"}* 🌹\n` +
      `نذكّرك بلطف من *شبكة الشامل لخدمات الإنترنت* بأن إجمالي المبلغ المستحق للسداد (الآجل) على حسابك حتى اليوم هو:\n` +
      `💰 *${owed.toLocaleString("ar-YE")} ر.ي*\n` +
      `يرجى السداد عند التيسير أو مراسلتنا لتصفية الحساب.\n` +
      `شكراً لتعاملكم الدائم معنا.`;
    const url = cleanTarget
      ? `https://wa.me/${cleanTarget}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  };

  const handleConfirmReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSelected) return;
    const num = parseFloat(receiptAmount);
    if (isNaN(num) || num <= 0) {
      toast.error("يرجى إدخال مبلغ سداد صحيح");
      return;
    }
    receiptVoucherMutation.mutate({
      userId: currentSelected.id,
      amount: num,
      paymentMethod: receiptMethod,
      referenceNumber: receiptRefNumber.trim() || undefined,
      notes: receiptNotes.trim() || undefined,
    });
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCustName.trim();
    if (cleanName.length < 3) {
      toast.error("يرجى إدخال اسم العميل كاملاً (3 أحرف على الأقل)");
      return;
    }
    const cleanPhone = newCustPhone.trim().replace(/^0+/, "");
    if (!cleanPhone || cleanPhone.length < 5) {
      toast.error("يرجى إدخال رقم هاتف صحيح");
      return;
    }

    const fullPhone = newCustCountryCode === "966" ? `+966${cleanPhone}` : `+967${cleanPhone}`;
    const initialDep = parseFloat(newCustDeposit);

    createAccountMutation.mutate({
      name: cleanName,
      phone: fullPhone,
      password: newCustPassword.trim() || "123456",
      initialDeposit: !isNaN(initialDep) && initialDep > 0 ? initialDep : undefined,
      paymentMethod: newCustDepositMethod,
      notes: newCustNotes.trim() || undefined,
    });
  };

  // WhatsApp Statement Share
  const handleWhatsAppShare = () => {
    if (!customerStatement) return;
    const phone = customerStatement.user.phone || "";
    let cleanTarget = phone.replace(/[^0-9]/g, "");
    if (cleanTarget.startsWith("0")) cleanTarget = cleanTarget.replace(/^0+/, "");
    if (cleanTarget.length === 9) cleanTarget = `967${cleanTarget}`;

    const appDepositsVal = parseFloat(
      customerStatement.totalAppDeposits ||
        String(
          Math.max(
            0,
            parseFloat(customerStatement.totalDeposits || "0") - parseFloat(customerStatement.totalPreviousDebt || "0")
          )
        )
    );
    const prevDebtVal = parseFloat(customerStatement.totalPreviousDebt || "0");

    let text = `══════════════════════\n`;
    text += `🌐 *شبكة الشامل لخدمات الإنترنت*\n`;
    text += `📋 *كشف حساب العميل:* ${customerStatement.user.name || "العميل"}\n`;
    if (customerStatement.user.phone) text += `📱 *رقم الحساب:* ${customerStatement.user.phone}\n`;
    text += `📅 *التاريخ:* ${new Date().toLocaleDateString("ar-YE")}\n`;
    text += `══════════════════════\n`;
    text += `💳 *تم إيداعها لشراء الكروت بالتطبيق:* ${appDepositsVal.toLocaleString("ar-YE")} ر.ي\n`;
    if (prevDebtVal > 0) {
      text += `📋 *عليك حساب سابق (قبل التطبيق):* ${prevDebtVal.toLocaleString("ar-YE")} ر.ي\n`;
    }
    text += `➕ *إجمالي الحساب الكلي:* ${parseFloat(customerStatement.totalDeposits).toLocaleString("ar-YE")} ر.ي\n`;
    text += `➖ *إجمالي المسدد (سندات القبض):* ${parseFloat(customerStatement.totalReceipts).toLocaleString("ar-YE")} ر.ي\n`;
    text += `──────────────────────\n`;
    if (customerStatement.isFullySettled) {
      text += `💰 *الرصيد المتبقي المطلوب:* 0 ر.ي (خالص ومسدد بالكامل) ✅\n`;
    } else {
      text += `⚠️ *المتبقي المطلوب سداده:* ${parseFloat(customerStatement.balanceOwed).toLocaleString("ar-YE")} ر.ي\n`;
    }
    text += `💳 *رصيد المحفظة الحالي للتطبيق:* ${parseFloat(customerStatement.walletBalance).toLocaleString("ar-YE")} ر.ي\n`;
    text += `══════════════════════\n`;
    text += `*تفاصيل العمليات والسندات:*\n`;
    customerStatement.vouchers.slice(0, 10).forEach((v: any, idx: number) => {
      const typeLabel = v.isPreviousDebt
        ? "📋 حساب آجل سابق"
        : v.type === "deposit"
        ? "➕ إيداع رصيد"
        : "🧾 سند قبض (سداد)";
      text += `${idx + 1}. [${new Date(v.createdAt).toLocaleDateString("ar-YE")}] ${typeLabel}: ${parseFloat(v.amount).toLocaleString("ar-YE")} ر.ي (${v.paymentMethod || "نقداً"})\n`;
    });
    text += `══════════════════════\n`;
    text += `شكراً لتعاملكم مع شبكة الشامل نت 🌹\n`;
    text += `للتواصل: 777600474`;

    const url = cleanTarget
      ? `https://wa.me/${cleanTarget}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  // Official PDF Print Formatter
  const handlePrintStatement = () => {
    if (!customerStatement) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("يرجى السماح بالنوافذ المنبثقة لطباعة كشف الحساب");
      return;
    }

    const rowsHtml = customerStatement.vouchers
      .map(
        (v: any, idx: number) => `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 12px;">
          <td style="padding: 8px; text-align: center;">${idx + 1}</td>
          <td style="padding: 8px;">${new Date(v.createdAt).toLocaleString("ar-YE")}</td>
          <td style="padding: 8px; font-weight: bold; color: ${v.isPreviousDebt ? "#b45309" : v.type === "deposit" ? "#1e40af" : "#15803d"};">
            ${v.isPreviousDebt ? "📋 حساب آجل سابق" : v.type === "deposit" ? "➕ إيداع رصيد (صرف)" : "🧾 سند قبض (سداد)"}
          </td>
          <td style="padding: 8px; font-family: monospace;">${v.voucherNumber}</td>
          <td style="padding: 8px;">${v.paymentMethod || "نقداً"}</td>
          <td style="padding: 8px; font-weight: bold; text-align: left; font-family: monospace;">
            ${parseFloat(v.amount).toLocaleString("ar-YE")} ر.ي
          </td>
          <td style="padding: 8px; color: #64748b;">${v.notes || "-"}</td>
        </tr>
      `
      )
      .join("");

    const isZero = customerStatement.isFullySettled;
    const appDepositsPdf = parseFloat(
      customerStatement.totalAppDeposits ||
        String(
          Math.max(
            0,
            parseFloat(customerStatement.totalDeposits || "0") - parseFloat(customerStatement.totalPreviousDebt || "0")
          )
        )
    );
    const prevDebtPdf = parseFloat(customerStatement.totalPreviousDebt || "0");

    const html = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="UTF-8">
        <title>كشف حساب رسمي - ${customerStatement.user.name || "العميل"}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap');
          body { font-family: 'Cairo', Tahoma, sans-serif; margin: 0; padding: 25px; color: #0f172a; background: #fff; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #07346d; padding-bottom: 15px; margin-bottom: 20px; }
          .logo { height: 75px; object-fit: contain; }
          .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 25px; }
          .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; text-align: center; }
          .box-title { font-size: 11px; font-weight: 700; color: #64748b; margin-bottom: 4px; }
          .box-value { font-size: 18px; font-weight: 900; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th { background: #f1f5f9; padding: 10px 8px; font-size: 12px; font-weight: 900; text-align: right; border-bottom: 2px solid #cbd5e1; }
          .stamp-box { margin-top: 40px; display: flex; justify-content: space-between; align-items: center; }
          .stamp { border: 2px dashed ${isZero ? "#10b981" : "#f59e0b"}; border-radius: 12px; padding: 12px 24px; text-align: center; font-weight: 900; font-size: 15px; color: ${isZero ? "#047857" : "#b45309"}; }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #07346d;">شبكة الشامل لخدمات الإنترنت</h1>
            <p style="margin: 3px 0 0; font-size: 12px; color: #475569;">سند كشف حساب مالي رسمي معتمد</p>
            <p style="margin: 2px 0 0; font-size: 12px; font-weight: bold; color: #07346d;">هاتف الإدارة: 777600474 - يافع الصعيد</p>
          </div>
          <img src="/images/al-shamel-logo.png" class="logo" alt="شعار الشامل" onerror="this.style.display='none'">
        </div>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 20px; font-size: 12px; display: flex; justify-content: space-between;">
          <div><strong>اسم العميل:</strong> ${customerStatement.user.name || "العميل"}</div>
          <div><strong>رقم الحساب / الهاتف:</strong> <span style="font-family: monospace;">${customerStatement.user.phone || "غير مسجل"}</span></div>
          <div><strong>تاريخ إصدار الكشف:</strong> ${new Date().toLocaleDateString("ar-YE")}</div>
        </div>

        <div class="summary-grid">
          <div class="box" style="border-color: #93c5fd; background: #eff6ff;">
            <div class="box-title" style="color: #1e40af;">تم إيداعها لشراء الكروت</div>
            <div class="box-value" style="color: #1e3a8a;">${appDepositsPdf.toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
          </div>
          ${
            prevDebtPdf > 0
              ? `<div class="box" style="border-color: #fcd34d; background: #fffbeb;">
                  <div class="box-title" style="color: #b45309;">عليك حساب سابق</div>
                  <div class="box-value" style="color: #92400e;">${prevDebtPdf.toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
                </div>`
              : ""
          }
          <div class="box" style="border-color: #86efac; background: #f0fdf4;">
            <div class="box-title" style="color: #15803d;">إجمالي المسدد (سندات القبض)</div>
            <div class="box-value" style="color: #14532d;">${parseFloat(customerStatement.totalReceipts).toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
          </div>
          <div class="box" style="border-color: ${isZero ? "#86efac" : "#fca5a5"}; background: ${isZero ? "#f0fdf4" : "#fff1f2"};">
            <div class="box-title" style="color: ${isZero ? "#15803d" : "#be123c"};">الصافي المتبقي المطلوب</div>
            <div class="box-value" style="color: ${isZero ? "#15803d" : "#be123c"};">
              ${isZero ? "0 ر.ي (خالص ومسدد)" : `${parseFloat(customerStatement.balanceOwed).toLocaleString("ar-YE")} ر.ي`}
            </div>
          </div>
          <div class="box" style="border-color: #fde047; background: #fefce8;">
            <div class="box-title" style="color: #a16207;">رصيد المحفظة الحالي للتطبيق</div>
            <div class="box-value" style="color: #854d0e;">${parseFloat(customerStatement.walletBalance).toLocaleString("ar-YE")} <small style="font-size: 11px;">ر.ي</small></div>
          </div>
        </div>

        <h3 style="margin: 20px 0 8px; font-size: 14px; font-weight: 900; color: #0f172a;">سجل حركة السندات والعمليات بالتفصيل:</h3>
        <table>
          <thead>
            <tr>
              <th style="width: 30px; text-align: center;">م</th>
              <th>التاريخ والوقت</th>
              <th>نوع السند</th>
              <th>رقم السند</th>
              <th>طريقة الاستلام/الدفع</th>
              <th style="text-align: left;">المبلغ</th>
              <th>ملاحظات وبيان العملية</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || "<tr><td colspan='7' style='text-align: center; padding: 20px;'>لا توجد سندات مسجلة بعد لهذا العميل</td></tr>"}
          </tbody>
        </table>

        <div class="stamp-box">
          <div class="stamp">
            ${isZero ? "✅ الحساب خالص ومسدد بالكامل (صفر ر.ي)" : `⚠️ متبقي سداد على العميل: ${parseFloat(customerStatement.balanceOwed).toLocaleString("ar-YE")} ر.ي`}
          </div>
          <div style="text-align: left; font-size: 13px;">
            <p style="margin: 0 0 40px; font-weight: bold;">توقيع وختم الإدارة المعتمد:</p>
            <p style="margin: 0; font-weight: 900; color: #07346d;">إدارة شبكة الشامل نت</p>
          </div>
        </div>

        <div style="margin-top: 30px; text-align: center;" class="no-print">
          <button onclick="window.print()" style="background: #07346d; color: #fff; border: none; padding: 10px 25px; font-size: 14px; font-weight: bold; border-radius: 8px; cursor: pointer;">
            🖨️ طباعة الآن / حفظ كـ PDF
          </button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const filteredUsers = users.filter((u: any) => {
    const matchesSearch =
      (u.name && u.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (u.email && u.email.toLowerCase().includes(searchTerm.toLowerCase()));

    if (statusFilter === "all") return matchesSearch;
    if (statusFilter === "active") return matchesSearch && u.status === "active";
    if (statusFilter === "blocked") return matchesSearch && u.status === "blocked";
    if (statusFilter === "owed") return matchesSearch && Number(u.balanceOwed || 0) > 0;

    return matchesSearch;
  });

  const activeCount = users.filter((u: any) => u.status === "active").length;
  const blockedCount = users.filter((u: any) => u.status === "blocked").length;
  const owedUsers = users.filter((u: any) => u.role !== "admin" && Number(u.balanceOwed || 0) > 0);
  const owedCount = owedUsers.length;
  const totalOwedAll = owedUsers.reduce((acc: number, u: any) => acc + Number(u.balanceOwed || 0), 0);

  const quickAmounts = ["500", "1000", "2000", "5000", "10000", "20000"];

  return (
    <Card className="overflow-hidden border border-blue-200 bg-white/95 p-4 sm:p-7 shadow-xl shadow-blue-950/5">
      {/* Page Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-[#04162f] p-3 text-amber-300">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-slate-950">إدارة ودليل حسابات العملاء</h2>
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-black text-blue-800">
                {users.length} حساب
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              اضغط على اسم أي عميل لفتح ملفه المالي، إيداع رصيد بالمحفظة، وتسجيل سندات القبض ومشاركة الكشف.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setCreateCustomerOpen(true)}
            className="bg-blue-700 hover:bg-blue-800 text-white font-black text-xs h-9 px-3.5 shadow-sm cursor-pointer"
          >
            <PlusCircle className="ml-1.5 h-4 w-4" /> فتح حساب جديد لعميل
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-slate-600"
            title="تحديث القائمة"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث باسم العميل أو رقم الهاتف…"
            className="h-10 pr-9 text-xs font-bold"
          />
          <Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" />
        </div>

        <div className="flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
          <button
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              statusFilter === "all" ? "bg-[#07346d] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            الكل ({users.length})
          </button>
          <button
            onClick={() => setStatusFilter("owed")}
            className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              statusFilter === "owed" ? "bg-amber-500 text-slate-950 font-black shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            عليهم حساب ({owedCount})
          </button>
          <button
            onClick={() => setStatusFilter("active")}
            className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              statusFilter === "active" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            النشطين ({activeCount})
          </button>
          <button
            onClick={() => setStatusFilter("blocked")}
            className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
              statusFilter === "blocked" ? "bg-rose-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            المحظورين ({blockedCount})
          </button>
        </div>
      </div>

      {/* Deferred Debt Bulk Reminders & Auto-Scheduler Bar */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-xs">
            <BellRing className="h-4 w-4" />
          </span>
          <div>
            <p className="font-black text-amber-950">
              تذكير أصحاب الحسابات الآجلة ({owedCount} {owedCount === 1 ? "عميل" : "عملاء"} — إجمالي{" "}
              <span className="font-mono text-rose-700">{totalOwedAll.toLocaleString("ar-YE")} ر.ي</span>)
            </p>
            <p className="text-[11px] text-amber-800">
              تذكير شهري تلقائي أول كل شهر (يوم 1 الساعة 10 صباحاً)، ويمكنك تفعيله أو إيقافه أو الإرسال يدوياً الآن.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={updateDebtScheduleMutation.isPending}
            onClick={() =>
              updateDebtScheduleMutation.mutate({
                isEnabled: !(debtSchedule?.isEnabled ?? true),
              })
            }
            className={`h-8 text-xs font-black cursor-pointer ${
              debtSchedule?.isEnabled ?? true
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {debtSchedule?.isEnabled ?? true ? "✅ التذكير الشهري مفعّل" : "⏸️ التذكير الشهري متوقف"}
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={owedCount === 0 || sendBulkDebtRemindersMutation.isPending}
            onClick={() => {
              if (
                confirm(
                  `هل تريد إرسال إشعار تذكير بالسداد الآن إلى (${owedCount}) عميل من أصحاب الآجل؟\nسيصل كل عميل المبلغ المستحق عليه هو بالضبط.`
                )
              ) {
                sendBulkDebtRemindersMutation.mutate();
              }
            }}
            className="h-8 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-xs cursor-pointer"
          >
            <BellRing className="ml-1.5 h-3.5 w-3.5" />
            {sendBulkDebtRemindersMutation.isPending ? "جارٍ الإرسال…" : "تذكير كل أصحاب الآجل الآن"}
          </Button>
        </div>
      </div>

      {/* Clean Mobile-Friendly Customer List (Click row to open details) */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
          <span className="mr-2 text-xs font-bold text-slate-500">جارٍ تحميل دليل العملاء…</span>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p className="font-black text-slate-700 text-sm">لا يوجد عملاء مطابقين للبحث</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredUsers.map((u: any) => {
            const isAdmin = u.role === "admin" || u.email === "nabel7720079495@gmail.com";
            const isBlocked = u.status === "blocked";
            const balanceOwedNum = Number(u.balanceOwed || 0);

            return (
              <div
                key={u.id}
                onClick={() => {
                  setSelectedCustomer(u);
                  setActiveCustomerTab("overview");
                }}
                className={`group flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.99] select-none ${
                  isBlocked
                    ? "border-rose-200 bg-rose-50/40 hover:bg-rose-50"
                    : balanceOwedNum > 0
                    ? "border-amber-300 bg-amber-50/30 hover:border-amber-400 hover:bg-amber-50/60"
                    : isAdmin
                    ? "border-amber-200 bg-amber-50/20 hover:bg-amber-50/50"
                    : "border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm"
                }`}
              >
                {/* Left: Avatar & Name */}
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`rounded-2xl p-2.5 shrink-0 ${
                      isBlocked
                        ? "bg-rose-100 text-rose-700"
                        : isAdmin
                        ? "bg-amber-100 text-amber-800"
                        : balanceOwedNum > 0
                        ? "bg-amber-100 text-amber-900"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {isBlocked ? (
                      <UserX className="h-5 w-5" />
                    ) : isAdmin ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : (
                      <UserCheck className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-black text-slate-950 text-base truncate group-hover:text-blue-900 transition">
                        {u.name || "عميل بدون اسم"}
                      </p>
                      {isAdmin && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900 border border-amber-300 shrink-0">
                          👑 مدير
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                      {u.email && (
                        <span className="font-mono font-bold text-slate-700">
                          {u.email.includes("@") ? "📧 " : "📱 "}
                          {u.email}
                        </span>
                      )}
                      {Number(u.referralsCount || 0) > 0 && (
                        <span className="rounded-full bg-purple-100 border border-purple-200 px-2 py-0.5 text-[10px] font-black text-purple-900">
                          🤝 دعا {u.referralsCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Balances & Chevron */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className="flex items-center gap-1.5 justify-end">
                      <span className="text-[10px] font-bold text-slate-500 hidden sm:inline">المحفظة:</span>
                      <span className="font-black text-emerald-700 font-mono text-sm sm:text-base">
                        {parseFloat(u.balance).toLocaleString("ar-YE")} <small className="text-[10px]">ر.ي</small>
                      </span>
                    </div>

                    <div className="mt-0.5">
                      {!isAdmin ? (
                        balanceOwedNum > 0 ? (
                          <span className="rounded-full bg-amber-200 text-amber-950 border border-amber-400 px-2 py-0.5 text-[10px] font-black font-mono">
                            ⚠️ عليه: {balanceOwedNum.toLocaleString("ar-YE")} ر.ي
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 text-[10px] font-black">
                            ✅ خالص (0 ر.ي)
                          </span>
                        )
                      ) : null}
                    </div>
                  </div>

                  <ChevronLeft className="h-5 w-5 text-slate-400 group-hover:text-blue-700 group-hover:-translate-x-1 transition" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* Customer Profile & Financial Sheet Modal (عند الضغط على العميل) */}
      {/* ============================================================== */}
      <Dialog
        open={Boolean(currentSelected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedCustomer(null);
            setActiveCustomerTab("overview");
            setResetPwdOpen(false);
            setLastResetPwd(null);
            setLastSentGift(null);
          }
        }}
      >
        <DialogContent dir="rtl" className="max-w-xl max-h-[92vh] overflow-y-auto p-5 sm:p-6">
          {currentSelected && (
            <div className="space-y-4">
              {/* Profile Header */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-blue-100 text-blue-900 p-3">
                    <UserCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-950">{currentSelected.name || "العميل"}</h3>
                    <p className="text-xs text-slate-600 font-mono font-bold mt-0.5">
                      {currentSelected.email ? `📱 ${currentSelected.email}` : "بدون رقم هاتف مسجل"}
                    </p>
                    {Number(currentSelected.referralsCount || 0) > 0 && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-purple-100 border border-purple-200 px-2.5 py-0.5 text-[10px] font-black text-purple-900">
                        🤝 دعا {currentSelected.referralsCount}{" "}
                        {Number(currentSelected.referralsCount) === 1 ? "عميل جديد" : "عملاء جدد"} عبر الواتساب
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-left">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                      currentSelected.status === "blocked"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {currentSelected.status === "blocked" ? "🚫 محظور" : "✅ نشط"}
                  </span>
                </div>
              </div>

              {/* Financial Summary Cards */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-right">
                  <span className="block text-[11px] font-bold text-emerald-800">💰 رصيد المحفظة بالتطبيق</span>
                  <p className="text-2xl font-black text-emerald-950 font-mono mt-0.5">
                    {parseFloat(currentSelected.balance).toLocaleString("ar-YE")}{" "}
                    <span className="text-xs font-normal">ر.ي</span>
                  </p>
                  <span className="text-[10px] text-emerald-700 block mt-0.5 font-bold">جاهز للشراء في هاتفه</span>
                </div>

                <div
                  className={`rounded-2xl border p-3.5 text-right ${
                    Number(currentSelected.balanceOwed || 0) > 0
                      ? "border-amber-300 bg-amber-50"
                      : "border-blue-200 bg-blue-50/70"
                  }`}
                >
                  <span className="block text-[11px] font-bold text-slate-700">📊 الحساب المالي (السداد)</span>
                  <p
                    className={`text-2xl font-black font-mono mt-0.5 ${
                      Number(currentSelected.balanceOwed || 0) > 0 ? "text-amber-900" : "text-blue-950"
                    }`}
                  >
                    {Number(currentSelected.balanceOwed || 0) > 0
                      ? `${Number(currentSelected.balanceOwed).toLocaleString("ar-YE")} ر.ي`
                      : "0 ر.ي"}
                  </p>
                  <span
                    className={`text-[10px] block mt-0.5 font-black ${
                      Number(currentSelected.balanceOwed || 0) > 0 ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    {Number(currentSelected.balanceOwed || 0) > 0 ? "⚠️ عليه متبقي سداد" : "✅ خالص ومسدد بالكامل"}
                  </span>

                  {Number(currentSelected.balanceOwed || 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={sendDebtReminderMutation.isPending}
                        onClick={() => sendDebtReminderMutation.mutate({ userId: currentSelected.id })}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 px-2 py-1 text-[10px] font-black text-white shadow-xs cursor-pointer transition active:scale-95"
                      >
                        <BellRing className="h-3 w-3" />
                        {sendDebtReminderMutation.isPending ? "جارٍ..." : "تذكير بالإشعار"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWhatsAppDebtReminder(currentSelected)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2 py-1 text-[10px] font-black text-white shadow-xs cursor-pointer transition active:scale-95"
                      >
                        <MessageCircle className="h-3 w-3" /> تذكير واتساب
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Sub-Tabs: Fast Actions */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-black">
                <button
                  type="button"
                  onClick={() => setActiveCustomerTab("overview")}
                  className={`rounded-lg py-2 px-1 transition cursor-pointer text-center ${
                    activeCustomerTab === "overview"
                      ? "bg-white text-blue-900 shadow-sm font-black"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  📋 كشف الحساب
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCustomerTab("deposit")}
                  className={`rounded-lg py-2 px-1 transition cursor-pointer text-center ${
                    activeCustomerTab === "deposit"
                      ? "bg-emerald-600 text-white shadow-sm font-black"
                      : "text-emerald-800 hover:bg-emerald-50"
                  }`}
                >
                  💰 إيداع رصيد
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCustomerTab("previousDebt")}
                  className={`rounded-lg py-2 px-1 transition cursor-pointer text-center ${
                    activeCustomerTab === "previousDebt"
                      ? "bg-amber-600 text-white shadow-sm font-black"
                      : "text-amber-800 hover:bg-amber-50"
                  }`}
                >
                  ⏳ رصيد عليه سابق
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCustomerTab("gift")}
                  className={`rounded-lg py-2 px-1 transition cursor-pointer text-center ${
                    activeCustomerTab === "gift"
                      ? "bg-purple-600 text-white shadow-sm font-black"
                      : "text-purple-800 hover:bg-purple-50"
                  }`}
                >
                  🎁 هدية مجانية
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCustomerTab("receipt");
                    setReceiptAmount(
                      Number(currentSelected.balanceOwed || 0) > 0 ? String(currentSelected.balanceOwed) : ""
                    );
                  }}
                  className={`rounded-lg py-2 px-1 transition cursor-pointer text-center ${
                    activeCustomerTab === "receipt"
                      ? "bg-blue-700 text-white shadow-sm font-black"
                      : "text-blue-800 hover:bg-blue-50"
                  }`}
                >
                  🧾 سند قبض
                </button>
              </div>

              {/* 1a. View: Previous Deferred Debt Form (Zero wallet spendable balance / Zero treasury) */}
              {activeCustomerTab === "previousDebt" && (
                <form
                  onSubmit={handleConfirmPreviousDebt}
                  className="rounded-2xl border border-amber-300 bg-amber-50/50 p-4 space-y-3 animate-in fade-in"
                >
                  <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                    <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-amber-600" /> تسجيل حساب آجل سابق (بدون إضافة لمحفظة الشراء)
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCustomerTab("overview")}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-white/90 p-2.5 text-[11px] font-bold text-amber-950 leading-relaxed">
                    🛡️ <span className="font-black">تأكيد الدقة المحاسبية:</span> هذا المبلغ يُضاف على{" "}
                    <span className="underline">المبلغ المستحق للسداد (عليه)</span> فقط لجمع الحساب السابق مع حساب التطبيق —{" "}
                    <span className="text-rose-700">لا يزيد رصيد الشراء بالمحفظة</span> حتى لا يشتري به العميل كروتاً جديدة، ولا يدخل الصندوق إلا عند السداد بسند قبض.
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      مبلغ الحساب الآجل السابق (ريال يمني) <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={prevDebtAmount}
                        onChange={(e) => setPrevDebtAmount(e.target.value)}
                        placeholder="مثال: 10000"
                        className="font-black text-slate-900 pr-9 text-base h-11 bg-white"
                      />
                      <Clock className="absolute right-2.5 top-3 h-4 w-4 text-amber-500" />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {quickAmounts.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setPrevDebtAmount(q)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-black transition cursor-pointer ${
                            prevDebtAmount === q
                              ? "border-amber-600 bg-amber-600 text-white shadow-xs"
                              : "border-amber-200 bg-white text-amber-900 hover:bg-amber-50"
                          }`}
                        >
                          {Number(q).toLocaleString("ar-YE")} ر.ي
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">بيان / ملاحظة (اختياري)</label>
                    <Input
                      value={prevDebtNotes}
                      onChange={(e) => setPrevDebtNotes(e.target.value)}
                      placeholder="مثال: حساب آجل سابق من الدفتر قبل التطبيق"
                      className="text-xs font-bold h-9 bg-white"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prevDebtNotify}
                      onChange={(e) => setPrevDebtNotify(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-amber-600"
                    />
                    إرسال إشعار فوري للعميل بالمبلغ المستحق الإجمالي على جواله
                  </label>

                  <Button
                    type="submit"
                    disabled={addPreviousDebtMutation.isPending || !prevDebtAmount}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-black text-xs h-10 shadow-sm cursor-pointer active:scale-95 transition"
                  >
                    <CheckCircle2 className="ml-1.5 h-4 w-4" />
                    {addPreviousDebtMutation.isPending ? "جارٍ تسجيل الحساب الآجل…" : "تأكيد إضافة الحساب الآجل السابق"}
                  </Button>
                </form>
              )}

              {/* 1b. View: Free Gift Deposit Form (Manual Gift - Zero Treasury / Zero Debt Impact) */}
              {activeCustomerTab === "gift" && (
                <form
                  onSubmit={handleConfirmGift}
                  className="rounded-2xl border border-purple-200 bg-purple-50/40 p-4 space-y-3 animate-in fade-in"
                >
                  <div className="flex items-center justify-between border-b border-purple-200/70 pb-2">
                    <span className="text-xs font-black text-purple-950 flex items-center gap-1.5">
                      <Gift className="h-4 w-4 text-purple-600" /> إيداع هدية مجانية يدوية في محفظة العميل
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCustomerTab("overview")}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className="rounded-xl border border-purple-200 bg-white/80 p-2.5 text-[11px] font-bold text-purple-900 leading-relaxed">
                    🛡️ <span className="font-black">ملاحظة أمان المحاسبة:</span> هذا المبلغ يُضاف كهدية مجانية إلى محفظة العميل فقط — <span className="underline">لا يُحسب في الصندوق النقدي إطلاقاً</span> ولا يُسجّل كدَين في كشف حساب العميل.
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      مبلغ الهدية المجانية (ريال يمني) <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={giftAmount}
                        onChange={(e) => setGiftAmount(e.target.value)}
                        placeholder="أدخل أي مبلغ تريده (مثال: 500 أو 1000 أو 5000)"
                        className="font-black text-slate-900 pr-9 text-base h-11 bg-white"
                      />
                      <Gift className="absolute right-2.5 top-3 h-4 w-4 text-purple-500" />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {["500", "1000", "2000", "5000", "10000"].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setGiftAmount(q)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-black transition cursor-pointer ${
                            giftAmount === q
                              ? "border-purple-600 bg-purple-600 text-white shadow-xs"
                              : "border-purple-200 bg-white text-purple-900 hover:bg-purple-50"
                          }`}
                        >
                          🎁 {Number(q).toLocaleString("ar-YE")} ر.ي
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">سبب الهدية أو ملاحظة (اختياري)</label>
                    <Input
                      value={giftNotes}
                      onChange={(e) => setGiftNotes(e.target.value)}
                      placeholder="مثال: هدية ترحيبية لفتح حساب جديد"
                      className="text-xs font-bold h-9 bg-white"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={freeGiftDepositMutation.isPending || !giftAmount}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black text-xs h-10 shadow-sm cursor-pointer active:scale-95 transition"
                  >
                    <Gift className="ml-1.5 h-4 w-4" />
                    {freeGiftDepositMutation.isPending ? "جارٍ إضافة الهدية…" : "تأكيد إيداع الهدية المجانية فوراً 🎁"}
                  </Button>

                  {lastSentGift && (
                    <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3 space-y-2">
                      <p className="text-xs font-black text-emerald-950">
                        ✅ تم إيداع هدية {lastSentGift.amount.toLocaleString("ar-YE")} ر.ي ووصل إشعار التطبيق للعميل!
                      </p>
                      <Button
                        type="button"
                        onClick={() => {
                          const phone = lastSentGift.userPhone || "";
                          let cleanTarget = phone.replace(/[^0-9]/g, "");
                          if (cleanTarget.startsWith("0")) cleanTarget = cleanTarget.replace(/^0+/, "");
                          if (cleanTarget.length === 9) cleanTarget = `967${cleanTarget}`;
                          const msg =
                            `🎁 *مبروك أخي ${lastSentGift.userName || "الكريم"}!* 🌹\n` +
                            `قدّمت لك إدارة *شبكة الشامل لخدمات الإنترنت* هدية رصيد مجاني بقيمة *${lastSentGift.amount.toLocaleString("ar-YE")} ر.ي* في محفظتك!\n` +
                            (lastSentGift.notes ? `💬 السبب: ${lastSentGift.notes}\n` : "") +
                            `💰 رصيد محفظتك الحالي: *${parseFloat(lastSentGift.newBalance).toLocaleString("ar-YE")} ر.ي*\n` +
                            `يمكنك الشراء بها مباشرة الآن من التطبيق.`;
                          const url = cleanTarget
                            ? `https://wa.me/${cleanTarget}?text=${encodeURIComponent(msg)}`
                            : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                          window.open(url, "_blank");
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-9 cursor-pointer"
                      >
                        <MessageCircle className="ml-1.5 h-4 w-4" /> إرسال رسالة تهنئة الهدية بالواتساب الآن
                      </Button>
                    </div>
                  )}
                </form>
              )}

              {/* 1. View: Deposit Form */}
              {activeCustomerTab === "deposit" && (
                <form
                  onSubmit={handleConfirmDeposit}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-3 animate-in fade-in"
                >
                  <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                    <span className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                      <DollarSign className="h-4 w-4 text-emerald-600" /> إيداع رصيد جديد في محفظة العميل
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCustomerTab("overview")}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">
                      المبلغ المراد إيداعه (ريال يمني) <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type="number"
                        min="50"
                        step="50"
                        required
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(e.target.value)}
                        placeholder="أدخل المبلغ (مثال: 10000)"
                        className="font-black text-slate-900 pr-9 text-base h-11 bg-white"
                      />
                      <DollarSign className="absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {quickAmounts.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setDepositAmount(q)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-black transition cursor-pointer ${
                            depositAmount === q
                              ? "border-emerald-500 bg-emerald-50 text-emerald-900 shadow-xs"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {Number(q).toLocaleString("ar-YE")} ر.ي
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">طريقة الإيداع</label>
                    <select
                      value={depositMethod}
                      onChange={(e) => setDepositMethod(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 outline-none"
                    >
                      <option value="تسليم نقداً / كاش مباشر">💵 تسليم نقداً / كاش مباشر</option>
                      {activePaymentMethods.map((pm) => (
                        <option key={pm.id} value={`${pm.name} (${pm.accountNumber})`}>
                          {pm.icon || "🏦"} {pm.name} - {pm.accountNumber}
                        </option>
                      ))}
                      <option value="حساب آجل / بانتظار السداد">⏳ حساب آجل / بانتظار السداد</option>
                      <option value="حوالة صرافة / أخرى">📄 حوالة صرافة / أخرى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">بيان العملية أو ملاحظة (اختياري)</label>
                    <Input
                      value={depositNotes}
                      onChange={(e) => setDepositNotes(e.target.value)}
                      placeholder="مثال: رصيد بانتظار السداد / إيداع كاش الصعيد"
                      className="text-xs font-bold h-9 bg-white"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={directDepositMutation.isPending || !depositAmount}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-10 shadow-sm cursor-pointer"
                  >
                    <CheckCircle2 className="ml-1.5 h-4 w-4" />
                    {directDepositMutation.isPending ? "جارٍ الإيداع…" : "تأكيد إيداع الرصيد فوراً"}
                  </Button>
                </form>
              )}

              {/* 2. View: Receipt Voucher Form */}
              {activeCustomerTab === "receipt" && (
                <form
                  onSubmit={handleConfirmReceipt}
                  className="rounded-2xl border border-blue-200 bg-blue-50/30 p-4 space-y-3 animate-in fade-in"
                >
                  <div className="flex items-center justify-between border-b border-blue-200/60 pb-2">
                    <span className="text-xs font-black text-blue-950 flex items-center gap-1.5">
                      <Receipt className="h-4 w-4 text-blue-600" /> تسجيل سند قبض وسداد لتصفير الحساب
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCustomerTab("overview")}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-black text-slate-800">
                        مبلغ السداد المقبوض (ريال يمني) <span className="text-rose-600">*</span>
                      </label>
                      {Number(currentSelected.balanceOwed || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setReceiptAmount(String(currentSelected.balanceOwed))}
                          className="text-[11px] font-black text-blue-700 underline cursor-pointer"
                        >
                          سداد كامل الحساب ({Number(currentSelected.balanceOwed).toLocaleString("ar-YE")} ر.ي)
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Input
                        type="number"
                        min="1"
                        step="50"
                        required
                        value={receiptAmount}
                        onChange={(e) => setReceiptAmount(e.target.value)}
                        placeholder="أدخل مبلغ السداد"
                        className="font-black text-slate-900 pr-9 text-base h-11 bg-white"
                      />
                      <Receipt className="absolute right-2.5 top-3 h-4 w-4 text-slate-400" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-black text-slate-800 mb-1">طريقة القبض</label>
                      <select
                        value={receiptMethod}
                        onChange={(e) => setReceiptMethod(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 outline-none"
                      >
                        <option value="تسليم نقداً / كاش مباشر">💵 تسليم كاش مباشر</option>
                        <option value="بنك الشمول">🏦 بنك الشمول</option>
                        <option value="بنك القطيبي">🏦 بنك القطيبي</option>
                        <option value="الكريمي / النجم">📄 الكريمي / النجم</option>
                        <option value="أخرى">أخرى</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-black text-slate-800 mb-1">رقم السند/الحوالة</label>
                      <Input
                        value={receiptRefNumber}
                        onChange={(e) => setReceiptRefNumber(e.target.value)}
                        placeholder="رقم السند إن وجد"
                        className="text-xs font-bold h-10 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-800 mb-1">بيان السند (اختياري)</label>
                    <Input
                      value={receiptNotes}
                      onChange={(e) => setReceiptNotes(e.target.value)}
                      placeholder="مثال: سداد حساب كامل / دفعة كاش"
                      className="text-xs font-bold h-9 bg-white"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={receiptVoucherMutation.isPending || !receiptAmount}
                    className="w-full bg-blue-700 hover:bg-blue-800 text-white font-black text-xs h-10 shadow-sm cursor-pointer"
                  >
                    <CheckCircle2 className="ml-1.5 h-4 w-4" />
                    {receiptVoucherMutation.isPending ? "جارٍ تسجيل السند…" : "تأكيد سند القبض وتصفير الحساب"}
                  </Button>
                </form>
              )}

              {/* 3. View: Statement Overview & History */}
              {activeCustomerTab === "overview" && (
                <div className="space-y-3.5">
                  {/* Share & Print Action Bar */}
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <Button
                      type="button"
                      onClick={handleWhatsAppShare}
                      disabled={isLoadingStatement || !customerStatement}
                      className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-9 shadow-xs cursor-pointer active:scale-95"
                    >
                      <MessageCircle className="ml-1.5 h-4 w-4" />
                      إرسال كشف الحساب عبر الواتساب
                    </Button>

                    <Button
                      type="button"
                      onClick={handlePrintStatement}
                      disabled={isLoadingStatement || !customerStatement}
                      className="w-full sm:flex-1 bg-[#07346d] hover:bg-[#052854] text-white font-black text-xs h-9 shadow-xs cursor-pointer active:scale-95"
                    >
                      <Printer className="ml-1.5 h-4 w-4" />
                      طباعة / كشف رسمي PDF بالشعار
                    </Button>
                  </div>

                  {customerStatement && (
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
                      <div className="rounded-lg bg-white border border-blue-100 px-3 py-2">
                        <span className="block text-[10px] font-bold text-blue-700">💳 تم إيداعها لشراء الكروت</span>
                        <span className="font-mono font-black text-blue-950 text-sm">
                          {parseFloat(customerStatement.totalAppDeposits || "0").toLocaleString("ar-YE")} ر.ي
                        </span>
                      </div>
                      <div className="rounded-lg bg-white border border-amber-200 px-3 py-2">
                        <span className="block text-[10px] font-bold text-amber-800">📋 عليك حساب سابق</span>
                        <span className="font-mono font-black text-amber-950 text-sm">
                          {parseFloat(customerStatement.totalPreviousDebt || "0").toLocaleString("ar-YE")} ر.ي
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Vouchers History List */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-black text-slate-800">
                        سجل العمليات والسندات ({customerStatement?.vouchers.length || 0}):
                      </span>
                      <button
                        type="button"
                        onClick={() => void refetchStatement()}
                        className="text-[11px] font-bold text-blue-700 hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className="h-3 w-3" /> تحديث السجل
                      </button>
                    </div>

                    {isLoadingStatement ? (
                      <div className="py-8 text-center text-xs text-slate-500 font-bold">
                        <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-1 text-blue-600" />
                        جارٍ تحميل حركة السندات…
                      </div>
                    ) : customerStatement && customerStatement.vouchers.length > 0 ? (
                      <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-0.5">
                        {customerStatement.vouchers.map((v: any) => (
                          <div
                            key={v.id}
                            className={`rounded-xl border p-2.5 text-xs flex items-center justify-between transition ${
                              v.isPreviousDebt
                                ? "border-amber-200 bg-amber-50/50"
                                : v.type === "deposit"
                                ? "border-blue-200 bg-blue-50/40"
                                : "border-emerald-200 bg-emerald-50/40"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-lg p-1.5 ${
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
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-black text-slate-900">
                                    {v.isPreviousDebt
                                      ? "حساب آجل سابق (بدون محفظة)"
                                      : v.type === "deposit"
                                      ? "إيداع رصيد (صرف)"
                                      : "سند قبض (سداد)"}
                                  </span>
                                  <code className="text-[10px] bg-white border border-slate-200 px-1 py-0.2 rounded font-mono text-slate-600">
                                    {v.voucherNumber}
                                  </code>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {v.paymentMethod || "نقداً"} {v.referenceNumber ? `(سند #${v.referenceNumber})` : ""} - {new Date(v.createdAt).toLocaleString("ar-YE")}
                                </p>
                                {v.notes && <p className="text-[11px] text-slate-600 font-medium mt-0.5">💡 {v.notes}</p>}
                              </div>
                            </div>

                            <div className="text-left font-mono font-black text-sm">
                              <span
                                className={
                                  v.isPreviousDebt
                                    ? "text-amber-800"
                                    : v.type === "deposit"
                                    ? "text-blue-800"
                                    : "text-emerald-700"
                                }
                              >
                                {v.type === "deposit" ? "+" : "-"}{parseFloat(v.amount).toLocaleString("ar-YE")} ر.ي
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                        لا توجد سندات إيداع أو قبض مسجلة بعد لهذا العميل.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom: Administrative Actions (كلمة المرور / حظر / إزالة) */}
              {currentSelected.role !== "admin" && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
                  {resetPwdOpen && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-indigo-950 flex items-center gap-1.5">
                          <KeyRound className="h-4 w-4 text-indigo-700" /> تعيين كلمة مرور جديدة للعميل
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setResetPwdOpen(false);
                            setLastResetPwd(null);
                          }}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          إغلاق
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Input
                          value={resetPwdValue}
                          onChange={(e) => setResetPwdValue(e.target.value)}
                          placeholder="أدخل كلمة مرور (4 خانات+)"
                          className="h-9 flex-1 bg-white font-mono text-xs font-bold"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setResetPwdValue("123456")}
                          className="h-9 bg-white text-xs font-bold cursor-pointer"
                        >
                          123456
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={resetPasswordMutation.isPending || resetPwdValue.trim().length < 4}
                          onClick={() =>
                            resetPasswordMutation.mutate({
                              userId: currentSelected.id,
                              newPassword: resetPwdValue.trim(),
                            })
                          }
                          className="h-9 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-black cursor-pointer"
                        >
                          {resetPasswordMutation.isPending ? "جارٍ الحفظ…" : "حفظ كلمة المرور"}
                        </Button>
                      </div>
                      {lastResetPwd && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-900">
                          <span>
                            ✅ كلمة المرور الحالية: <code className="font-mono font-black">{lastResetPwd}</code>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const phone = currentSelected.email || "";
                              let cleanTarget = phone.replace(/[^0-9]/g, "");
                              if (cleanTarget.startsWith("0")) cleanTarget = cleanTarget.replace(/^0+/, "");
                              if (cleanTarget.length === 9) cleanTarget = `967${cleanTarget}`;
                              const msg =
                                `مرحباً أخي *${currentSelected.name || "الكريم"}* 🌹\n` +
                                `تم تحديث كلمة مرور حسابك في تطبيق *الشامل لخدمات الإنترنت*:\n` +
                                `📱 رقم الحساب: ${currentSelected.email || "-"}\n` +
                                `🔑 كلمة المرور الجديدة: *${lastResetPwd}*\n` +
                                `يمكنك الدخول الآن وتغييرها في أي وقت من صفحة إعداداتي.`;
                              const url = cleanTarget
                                ? `https://wa.me/${cleanTarget}?text=${encodeURIComponent(msg)}`
                                : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                              window.open(url, "_blank");
                            }}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[10px] font-black text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <MessageCircle className="h-3 w-3" /> إرسالها للعميل واتساب
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setResetPwdOpen((v) => !v);
                          setLastResetPwd(null);
                        }}
                        className="h-8 px-2.5 text-xs font-bold border-indigo-200 text-indigo-800 hover:bg-indigo-50 cursor-pointer"
                      >
                        <KeyRound className="ml-1 h-3.5 w-3.5 text-indigo-600" /> تعيين كلمة مرور
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleBlock(currentSelected.id, currentSelected.status || "active", currentSelected.name)}
                        disabled={blockMutation.isPending}
                        className={`h-8 px-2.5 text-xs font-bold ${
                          currentSelected.status === "blocked"
                            ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            : "border-amber-300 text-amber-800 hover:bg-amber-50"
                        }`}
                      >
                        {currentSelected.status === "blocked" ? (
                          <>
                            <CheckCircle className="ml-1 h-3.5 w-3.5 text-emerald-600" /> فك الحظر عن العميل
                          </>
                        ) : (
                          <>
                            <Ban className="ml-1 h-3.5 w-3.5 text-amber-600" /> حظر حساب العميل
                          </>
                        )}
                      </Button>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(currentSelected.id, currentSelected.name)}
                      disabled={deleteMutation.isPending}
                      className="h-8 px-2.5 text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="ml-1 h-3.5 w-3.5 text-rose-600" /> إزالة العميل نهائياً
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ============================================================== */}
      {/* Modal: Create New Customer Account (فتح حساب جديد لعميل)       */}
      {/* ============================================================== */}
      <Dialog open={createCustomerOpen} onOpenChange={setCreateCustomerOpen}>
        <DialogContent dir="rtl" className="max-w-md p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-right text-base font-black text-slate-950 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700 text-sm shadow-xs">
                👤
              </span>
              <span>فتح حساب جديد لعميل في النظام</span>
            </DialogTitle>
            <DialogDescription className="text-right text-xs text-slate-500">
              تسجيل حساب للعميل بيدك ليدخل تطبيقه مباشرة، مع إمكانية إيداع رصيد أولي له فوراً.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCustomer} className="space-y-3 my-2">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1">
                اسم العميل كاملاً <span className="text-rose-600">*</span>
              </label>
              <Input
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="مثال: صالح أحمد حسين الحميري"
                className="text-xs font-bold h-10"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-800 mb-1">
                رقم الهاتف / الحساب <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-2">
                <select
                  value={newCustCountryCode}
                  onChange={(e) => setNewCustCountryCode(e.target.value as any)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-900 outline-none shrink-0"
                >
                  <option value="967">🇾🇪 اليمن (+967)</option>
                  <option value="966">🇸🇦 السعودية (+966)</option>
                </select>
                <Input
                  required
                  type="tel"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder={newCustCountryCode === "966" ? "مثال: 501234567" : "مثال: 777600474"}
                  className="text-xs font-bold font-mono h-10 flex-1"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-800 mb-1">كلمة المرور الأولية للعميل</label>
              <Input
                value={newCustPassword}
                onChange={(e) => setNewCustPassword(e.target.value)}
                placeholder="افتراضياً: 123456"
                className="text-xs font-mono font-bold h-10"
              />
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
              <label className="block text-xs font-black text-emerald-950">
                💰 إيداع رصيد أولي فوري في محفظته (اختياري)
              </label>
              <Input
                type="number"
                min="0"
                step="50"
                value={newCustDeposit}
                onChange={(e) => setNewCustDeposit(e.target.value)}
                placeholder="مثال: 10000 أو اتركه فارغاً"
                className="text-xs font-black font-mono h-10 bg-white"
              />
              {newCustDeposit && Number(newCustDeposit) > 0 && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">طريقة استلام الإيداع</label>
                  <select
                    value={newCustDepositMethod}
                    onChange={(e) => setNewCustDepositMethod(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 outline-none"
                  >
                    <option value="تسليم نقداً / كاش مباشر">💵 تسليم كاش مباشر</option>
                    <option value="حساب آجل / بانتظار السداد">⏳ حساب آجل / بانتظار السداد</option>
                    <option value="بنك الشمول">🏦 بنك الشمول</option>
                    <option value="بنك القطيبي">🏦 بنك القطيبي</option>
                  </select>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-2 flex-row sm:justify-start pt-2">
              <Button
                type="submit"
                disabled={createAccountMutation.isPending}
                className="flex-1 bg-blue-700 hover:bg-blue-800 text-white font-black text-xs h-10 cursor-pointer"
              >
                <UserCheck className="ml-1.5 h-4 w-4" />
                {createAccountMutation.isPending ? "جارٍ إنشاء الحساب…" : "إنشاء الحساب وتفعيله فوراً"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateCustomerOpen(false)}
                disabled={createAccountMutation.isPending}
                className="text-xs font-bold h-10 cursor-pointer"
              >
                إلغاء
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}