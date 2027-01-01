import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { COOKIE_NAME } from "@shared/const";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  AlertCircle,
  ArrowUpLeft,
  BarChart3,
  Boxes,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Layers,
  LogOut,
  Megaphone,
  PackageCheck,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Save,
  Send,
  MessageCircle,
  Server,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
  Bell,
  CreditCard,
  Landmark,
  Wallet,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import AdminNotifications from "@/components/AdminNotifications";
import AdminBroadcastPromo from "@/components/AdminBroadcastPromo";
import AdminTopUpRequests from "@/components/AdminTopUpRequests";
import AdminTreasuryManager from "@/components/AdminTreasuryManager";
import AdminCustomersManager from "@/components/AdminCustomersManager";
import AdminPaymentMethodsManager from "@/components/AdminPaymentMethodsManager";
import UserManagerSettings from "@/components/UserManagerSettings";

const logoUrl = "/images/al-shamel-logo.png";
const periodLabel = {
  today: "اليوم",
  week: "آخر 7 أيام",
  month: "هذا الشهر",
  all: "كل الفترات",
} as const;

function AdminGate({ onBack }: { onBack: () => void }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const utils = trpc.useUtils();

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      if (data.sessionToken) {
        try {
          sessionStorage.setItem("auth_token", data.sessionToken);
          localStorage.setItem("auth_token", data.sessionToken);
          sessionStorage.setItem("manus-cookie", `${COOKIE_NAME}=${data.sessionToken}`);
          localStorage.setItem("manus-cookie", `${COOKIE_NAME}=${data.sessionToken}`);
        } catch {}
      }
      utils.auth.me.setData(undefined, data.user);
      void utils.auth.me.invalidate();

      if (data.user?.role === "admin") {
        toast.success("تم فتح لوحة تحكم المدير بنجاح!");
        setTimeout(() => {
          window.location.reload();
        }, 300);
      } else {
        toast.error("هذا الحساب ليس لديه صلاحيات مدير.");
      }
    },
    onError: (err) => {
      toast.error(err.message || "بيانات الدخول غير صحيحة.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error("يرجى إدخال البريد الإلكتروني أو رقم الهاتف وكلمة المرور.");
      return;
    }
    loginMutation.mutate({ identifier: identifier.trim(), password });
  };

  return (
    <div className="shamel-premium-shell flex min-h-screen items-center justify-center p-4 pb-24">
      <Card className="w-full max-w-md border-amber-200 bg-white/95 p-8 shadow-xl shadow-blue-950/10">
        <div className="text-center">
          <ShieldCheck className="mx-auto mb-3 h-14 w-14 text-amber-600" />
          <h2 className="text-2xl font-black text-slate-950">منطقة الإدارة والتحكم</h2>
          <p className="mt-1 text-sm text-slate-600">
            أدخل بيانات حساب المدير للوصول إلى لوحة التحكم وإعدادات اليوزرمانجر.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-black text-slate-700">
              البريد الإلكتروني أو رقم الهاتف
            </label>
            <Input
              placeholder="أدخل البريد أو رقم الهاتف"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="h-11 text-right font-medium"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-black text-slate-700">كلمة المرور</label>
            <Input
              type="password"
              placeholder="أدخل كلمة المرور"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11"
            />
          </div>

          <Button
            type="submit"
            disabled={loginMutation.isPending}
            className="h-11 w-full bg-blue-700 font-black text-white hover:bg-blue-800"
          >
            {loginMutation.isPending ? "جارٍ التحقق…" : "دخول لوحة التحكم"}
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={onBack}
            className="w-full text-xs font-bold text-slate-500 hover:text-slate-900"
          >
            العودة إلى المتجر
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default function AdminDashboard() {
  const { user, loading, logout } = useAuth();
  const [, navigate] = useLocation();
  const [period, setPeriod] = useState<"today" | "week" | "month" | "all">("today");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { data: overview, isLoading, refetch, isFetching } = trpc.admin.overview.useQuery(period, {
    enabled: user?.role === "admin",
  });
  const { data: routerConfig } = trpc.userManager.getConfig.useQuery(undefined, {
    enabled: user?.role === "admin",
  });

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/");
      toast.success("تم تسجيل الخروج بنجاح.");
    } catch {
      navigate("/");
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="shamel-premium-shell flex min-h-screen items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-700" />
          <p className="text-sm font-bold text-slate-600">جارٍ التحقق من صلاحيات المدير…</p>
        </div>
      </div>
    );
  }

  if (user?.role !== "admin") {
    return <AdminGate onBack={() => navigate("/")} />;
  }

  const formatNumber = (value: number | string) =>
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value));

  const metrics = [
    {
      label: "صندوق النقدية والإيداعات",
      value: `${formatNumber(overview?.totalDeposits ?? 0)} ر.ي`,
      note: `${overview?.depositsCount ?? 0} عملية شحن (${periodLabel[period]})`,
      icon: Landmark,
      tint: "from-emerald-950 via-emerald-800 to-teal-700",
      iconClass: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "إجمالي مبيعات الكروت",
      value: `${formatNumber(overview?.totalSales ?? 0)} ر.ي`,
      note: `${formatNumber(overview?.totalOrders ?? 0)} كرت مستهلك (${periodLabel[period]})`,
      icon: CircleDollarSign,
      tint: "from-blue-950 via-blue-800 to-blue-600",
      iconClass: "bg-blue-100 text-blue-700",
    },
    {
      label: "رصيد المحافظ المتبقي",
      value: `${formatNumber(overview?.circulatingBalance ?? 0)} ر.ي`,
      note: "رصيد مودع لم يُشترَ به كروت بعد",
      icon: Wallet,
      tint: "from-amber-950 via-amber-800 to-amber-600",
      iconClass: "bg-amber-100 text-amber-700",
    },
    {
      label: "العملاء المسجلين",
      value: formatNumber(overview?.totalUsers ?? 0),
      note: "حسابات العملاء بالشبكة",
      icon: Users,
      tint: "from-violet-950 via-violet-800 to-violet-600",
      iconClass: "bg-violet-100 text-violet-700",
    },
  ];

  return (
    <div className="shamel-premium-shell min-h-screen p-4 pb-28">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-col gap-5 rounded-3xl border border-white/15 bg-gradient-to-l from-[#04162f] via-[#07346d] to-[#1069bf] p-5 text-white shadow-2xl shadow-blue-950/25 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-center gap-4">
            <img
              src={logoUrl}
              alt="شعار الشامل نت"
              className="h-16 w-24 rounded-xl border border-amber-200/70 bg-white object-contain p-1.5 shadow-lg"
            />
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-black text-amber-200">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" /> منطقة المدير المحمية
                </span>
                {routerConfig && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      routerConfig.status === "online"
                        ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                        : "border border-rose-400/40 bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        routerConfig.status === "online" ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
                      }`}
                    />
                    {routerConfig.status === "online"
                      ? `متصل بالميكروتك (${routerConfig.systemIdentity || "User Manager"})`
                      : "الميكروتك غير متصل"}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-black sm:text-3xl">لوحة تحكم الشامل نت</h1>
              <p className="mt-1 text-sm text-blue-100">مرحباً {user.name || "مدير الشبكة"}، إدارة المتجر واليوزرمانجر المباشر.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => window.location.assign("/")}
              className="bg-amber-400 font-black text-slate-950 hover:bg-amber-300 shadow-sm"
            >
              <ShoppingBag className="ml-1.5 h-4 w-4" /> الانتقال إلى المتجر
            </Button>
            <Button
              variant="secondary"
              onClick={() => refetch()}
              disabled={isFetching}
              className="bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw className={`ml-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> تحديث
            </Button>
            <Button
              variant="outline"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="border-white/25 bg-white/10 text-white hover:bg-rose-500 hover:text-white cursor-pointer"
            >
              <LogOut className="ml-2 h-4 w-4" /> {isLoggingOut ? "جاري الخروج..." : "خروج"}
            </Button>
          </div>
        </header>

        {/* User Manager Status Banner */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-900 to-[#07346d] p-4 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/10 p-2.5 text-amber-300">
              <Server className="h-6 w-6" />
            </div>
            <div>
              <p className="font-black text-white">الربط المباشر مع ميكروتك User Manager</p>
              <p className="mt-0.5 text-xs text-blue-100">
                السيرفر الحالي: <span className="font-mono text-amber-200">{routerConfig?.host || "لم يُحدد بعد"}</span> · المنفذ:{" "}
                <span className="font-mono text-amber-200">{routerConfig?.apiPort || 8728}</span>
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => document.getElementById("usermanager-settings")?.scrollIntoView({ behavior: "smooth" })}
            className="shrink-0 bg-amber-400 font-black text-slate-950 hover:bg-amber-300"
          >
            <Settings2 className="ml-2 h-4 w-4" /> إعدادات الربط
          </Button>
        </div>

        <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-blue-100 bg-white/85 p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800">
            <span className="rounded-xl bg-blue-50 p-2 text-blue-700">
              <CalendarDays className="h-4 w-4" />
            </span>{" "}
            عرض الأداء حسب الفترة
          </div>
          <div className="grid grid-cols-4 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-black">
            {(["today", "week", "month", "all"] as const).map(value => (
              <button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                className={`rounded-lg px-2 py-2 transition ${
                  period === value ? "bg-[#07346d] text-white shadow-sm" : "text-slate-600 hover:bg-white"
                }`}
              >
                {periodLabel[value]}
              </button>
            ))}
          </div>
        </section>

        <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(metric => {
            const Icon = metric.icon;
            return (
              <Card
                key={metric.label}
                className={`overflow-hidden border-0 bg-gradient-to-br p-5 text-white shadow-lg shadow-blue-950/10 ${metric.tint}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white/75">{metric.label}</p>
                    <p className="mt-3 text-3xl font-black tabular-nums">{isLoading ? "—" : metric.value}</p>
                    <p className="mt-2 text-xs text-white/70">{metric.note}</p>
                  </div>
                  <div className={`rounded-2xl p-3 shadow-sm ${metric.iconClass}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
              </Card>
            );
          })}
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.5fr_0.8fr]">
          <Card className="border-blue-950/10 bg-white/90 p-5 shadow-xl shadow-blue-950/5 sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-black tracking-[0.16em] text-amber-700">OPERATIONS</p>
                <h2 className="mt-1 text-xl font-black text-slate-950">آخر عمليات الشراء المباشرة</h2>
              </div>
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                <Activity className="h-5 w-5" />
              </div>
            </div>
            {isLoading ? (
              <div className="py-12 text-center text-slate-500">جاري تحميل العمليات…</div>
            ) : overview?.recentOrders.length ? (
              <div className="divide-y divide-slate-100">
                {overview.recentOrders.map(order => (
                  <div key={order.id} className="flex items-center justify-between gap-4 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                        <ArrowUpLeft className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-black text-slate-900">{order.packageName}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(order.createdAt).toLocaleString("ar-YE")}
                        </p>
                      </div>
                    </div>
                    <p className="shrink-0 font-black text-emerald-700">{formatNumber(order.amount)} ر.ي</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/70 px-5 py-12 text-center">
                <Boxes className="mx-auto mb-3 h-9 w-9 text-blue-500" />
                <p className="font-black text-slate-800">لا توجد عمليات شراء مسجلة بعد</p>
                <p className="mt-1 text-sm text-slate-500">ستظهر هنا المشتريات الحقيقية فور تنفيذها من العملاء.</p>
              </div>
            )}
          </Card>

          <Card className="border-amber-200/70 bg-gradient-to-b from-amber-50 via-white to-blue-50 p-5 shadow-xl shadow-blue-950/5 sm:p-6">
            <div className="rounded-2xl bg-[#071f43] p-4 text-white shadow-lg">
              <BarChart3 className="mb-4 h-8 w-8 text-amber-300" />
              <p className="text-sm font-bold text-blue-100">مركز الإدارة والتحكم</p>
              <h2 className="mt-1 text-xl font-black">ربط مباشر وسريع</h2>
              <p className="mt-3 text-sm leading-7 text-blue-100">
                التطبيق يخاطب اليوزر مانجر مباشرة لإصدار الكروت وإدارتها فورياً.
              </p>
            </div>
            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => document.getElementById("usermanager-settings")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-blue-400 hover:bg-white"
              >
                <span className="rounded-xl bg-blue-50 p-2 text-blue-700">
                  <Server className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">إعدادات اليوزرمانجر والميكروتك</span>
                  <span className="mt-1 block text-xs text-slate-500">الرابط، كلمة السر، وفحص الاتصال الحي</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("package-manager")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-blue-400 hover:bg-white"
              >
                <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
                  <PackageCheck className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">إدارة الباقات والبروفايلات</span>
                  <span className="mt-1 block text-xs text-slate-500">ربط باقات المتجر ببروفايلات الميكروتك</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("announcement-manager")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-blue-400 hover:bg-white"
              >
                <span className="rounded-xl bg-amber-50 p-2 text-amber-700">
                  <Megaphone className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">رسائل المتجر والإعلانات</span>
                  <span className="mt-1 block text-xs text-slate-500">نشر عروض وتنبيهات الشبكة للعملاء</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => document.getElementById("admin-treasury")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-right transition hover:border-emerald-400 hover:bg-emerald-50"
              >
                <span className="rounded-xl bg-emerald-600 p-2 text-white">
                  <Landmark className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-emerald-950">صندوق النقدية والإيداعات</span>
                  <span className="mt-1 block text-xs text-emerald-700">حركة المبالغ الواصلة ومطابقة بنك الشمول والكاش</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("admin-notifications")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-blue-400 hover:bg-white"
              >
                <span className="rounded-xl bg-blue-50 p-2 text-blue-700">
                  <Bell className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">مركز الإشعارات الحية</span>
                  <span className="mt-1 block text-xs text-slate-500">متابعة تسجيل العملاء وعمليات الشراء فورياً</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("admin-topup-requests")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-amber-400 hover:bg-white"
              >
                <span className="rounded-xl bg-amber-50 p-2 text-amber-700">
                  <CreditCard className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">طلبات شحن المحفظة</span>
                  <span className="mt-1 block text-xs text-slate-500">مراجعة الحوالات وتنزيل الرصيد للعملاء</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("admin-payment-methods")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-emerald-400 hover:bg-white"
              >
                <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
                  <Landmark className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">إدارة البنوك وطرق الدفع</span>
                  <span className="mt-1 block text-xs text-slate-500">إضافة بنك الشمول، القطيبي، وتعديل الحسابات</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById("admin-customers-manager")?.scrollIntoView({ behavior: "smooth" })}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-right transition hover:border-violet-400 hover:bg-white"
              >
                <span className="rounded-xl bg-violet-50 p-2 text-violet-700">
                  <Users className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">دليل وإدارة العملاء</span>
                  <span className="mt-1 block text-xs text-slate-500">متابعة حسابات العملاء، الحظر، والإزالة</span>
                </span>
              </button>
            </div>
          </Card>
        </section>

        {/* Treasury & Financial Cashbox Section */}
        <section className="mb-7" id="admin-treasury">
          <AdminTreasuryManager
            period={period}
            periodLabel={periodLabel[period]}
            onPeriodChange={setPeriod}
            isRefreshing={isFetching}
            totalDeposits={overview?.totalDeposits ?? 0}
            depositsCount={overview?.depositsCount ?? 0}
            totalDeferredOwed={overview?.totalDeferredOwed ?? 0}
            deferredCustomersCount={overview?.deferredCustomersCount ?? 0}
            totalSales={overview?.totalSales ?? 0}
            circulatingBalance={overview?.circulatingBalance ?? 0}
            depositsByMethod={overview?.depositsByMethod ?? []}
            recentDeposits={overview?.recentDeposits ?? []}
          />
        </section>

        {/* Live Categorized Notifications (Split Side-by-Side: Top-ups, New Accounts, Purchases) */}
        <section className="mb-7" id="admin-notifications">
          <AdminNotifications />
        </section>

        {/* Broadcast Promotional Push Notifications to All Customers */}
        <section className="mb-7" id="admin-broadcast-promo">
          <AdminBroadcastPromo />
        </section>

        {/* Top-Up Requests Approval Table */}
        <section className="mb-7" id="admin-topup-requests">
          <AdminTopUpRequests />
        </section>

        {/* Payment Methods & Bank Accounts Manager */}
        <section className="mb-7" id="admin-payment-methods">
          <AdminPaymentMethodsManager />
        </section>

        {/* Customers Management Directory */}
        <section className="mb-7" id="admin-customers-manager">
          <AdminCustomersManager />
        </section>

        {/* User Manager Integration Section */}
        <UserManagerSettings />

        {/* Announcement Manager */}
        <div id="announcement-manager">
          <AnnouncementManager />
        </div>

        {/* Package Manager */}
        <div id="package-manager">
          <PackageManager />
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          لوحة الإدارة محمية بصلاحية المدير · الشامل لخدمات الإنترنت © 2026
        </p>
      </div>
    </div>
  );
}

// UserManagerSettings is imported from @/components/UserManagerSettings
/**
 * Announcement Manager Component
 */
function AnnouncementManager() {
  const utils = trpc.useUtils();
  const { data: announcements = [], isLoading } = trpc.announcements.list.useQuery();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [label, setLabel] = useState("عرض من الشامل نت");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [ctaText, setCtaText] = useState("استكشف الباقات");
  const [tone, setTone] = useState<"gold" | "azure" | "emerald">("gold");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState("");

  const resetForm = () => {
    setEditingId(null);
    setLabel("عرض من الشامل نت");
    setTitle("");
    setDescription("");
    setCtaText("استكشف الباقات");
    setTone("gold");
    setImageDataUrl(null);
    setImageFileName("");
  };

  const uploadMutation = trpc.announcements.uploadImage.useMutation({
    onError: error => toast.error(error.message || "تعذر رفع صورة الإعلان."),
  });

  const createMutation = trpc.announcements.create.useMutation({
    onSuccess: async () => {
      await utils.announcements.list.invalidate();
      await utils.announcements.active.invalidate();
      resetForm();
      toast.success("تمت إضافة الرسالة الإعلانية بنجاح وستظهر في مقدمة المتجر.");
    },
    onError: error => toast.error(error.message || "تعذر حفظ الرسالة."),
  });

  const updateMutation = trpc.announcements.update.useMutation({
    onSuccess: async () => {
      await utils.announcements.list.invalidate();
      await utils.announcements.active.invalidate();
      resetForm();
      toast.success("تم تحديث الإعلان وحفظ الإعدادات والصورة بنجاح في قاعدة البيانات.");
    },
    onError: error => toast.error(error.message || "تعذر تحديث الإعلان."),
  });

  const deleteMutation = trpc.announcements.delete.useMutation({
    onSuccess: async () => {
      await utils.announcements.list.invalidate();
      await utils.announcements.active.invalidate();
      if (editingId) resetForm();
      toast.success("تم حذف الإعلان بنجاح.");
    },
    onError: error => toast.error(error.message || "تعذر حذف الإعلان."),
  });

  const activeMutation = trpc.announcements.setActive.useMutation({
    onSuccess: async () => {
      await utils.announcements.list.invalidate();
      await utils.announcements.active.invalidate();
    },
    onError: error => toast.error(error.message || "تعذر تحديث حالة الرسالة."),
  });

  const handleEdit = (announcement: typeof announcements[0]) => {
    setEditingId(announcement.id);
    setLabel(announcement.label);
    setTitle(announcement.title);
    setDescription(announcement.description);
    setCtaText(announcement.ctaText);
    setTone(announcement.tone as any);
    setImageDataUrl(announcement.imageUrl || null);
    setImageFileName(announcement.imageUrl ? "الصورة المحفوظة الحالية" : "");
    document.getElementById("announcement-manager")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.error("اكتب عنوان الرسالة ووصفها أولاً.");
      return;
    }
    try {
      let finalImageUrl = imageDataUrl || undefined;

      // If user uploaded a new dataUrl
      if (imageDataUrl && imageDataUrl.startsWith("data:") && imageFileName !== "الصورة المحفوظة الحالية") {
        const uploadRes = await uploadMutation.mutateAsync({
          fileName: imageFileName || "announcement",
          dataUrl: imageDataUrl,
        });
        finalImageUrl = uploadRes.url;
      }

      if (editingId) {
        updateMutation.mutate({
          id: editingId,
          label,
          title,
          description,
          ctaText,
          tone,
          imageUrl: finalImageUrl,
        });
      } else {
        createMutation.mutate({
          label,
          title,
          description,
          ctaText,
          tone,
          imageUrl: finalImageUrl,
        });
      }
    } catch {
      // Handled in onError
    }
  };

  // Client-side image compression: max 1200px, JPEG quality 0.85
  const handleImageChange = (file?: File) => {
    if (!file) return;
    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    const allowedExtensions = /\.(png|jpe?g|webp)$/i;
    if (!allowedTypes.includes(file.type) && !allowedExtensions.test(file.name)) {
      toast.error("اختر صورة PNG أو JPEG أو WebP.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("يجب ألا يتجاوز حجم الصورة 8 ميغابايت.");
      return;
    }

    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.85);
          setImageDataUrl(compressed);
          setImageFileName(file.name);
        } else {
          setImageDataUrl(String(reader.result));
          setImageFileName(file.name);
        }
      };
      img.src = String(e.target?.result);
    };
    reader.readAsDataURL(file);
  };

  const toneLabel = { gold: "ذهبي", azure: "أزرق", emerald: "أخضر" } as const;
  const toneClass = {
    gold: "bg-amber-100 text-amber-800",
    azure: "bg-blue-100 text-blue-800",
    emerald: "bg-emerald-100 text-emerald-800",
  } as const;
  const previewTone = {
    gold: "from-[#061a37] via-[#0a3f80] to-[#156fca]",
    azure: "from-[#05234d] via-[#0f58a6] to-[#258ee0]",
    emerald: "from-[#063d43] via-[#0b756d] to-[#129d85]",
  } as const;

  return (
    <section className="mt-6 grid gap-6 lg:grid-cols-[0.88fr_1.12fr]">
      <Card className="border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-blue-50 p-5 shadow-xl shadow-blue-950/5 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <div className="rounded-2xl bg-[#071f43] p-3 text-amber-200">
            <Megaphone className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-black tracking-[0.14em] text-amber-700">STORE CONTENT</p>
            <div className="flex items-center justify-between">
              <h2 className="mt-1 text-xl font-black text-slate-950">
                {editingId ? "تعديل الإعلان وحفظه" : "أضف إعلاناً جديداً"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {editingId
                ? "يمكنك تعديل النصوص أو استبدال الصورة أو الاحتفاظ بها مع حفظ الإعدادات بأمان."
                : "سيظهر أعلى الباقات للعميل مع عروض الشبكة الحالية."}
            </p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block cursor-pointer rounded-2xl border border-dashed border-blue-300 bg-blue-50/70 p-3 transition hover:border-blue-500 hover:bg-blue-50">
            <input
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              className="sr-only"
              onChange={event => handleImageChange(event.target.files?.[0])}
            />
            {imageDataUrl ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={imageDataUrl}
                    alt="معاينة الإعلان"
                    className="h-16 w-24 shrink-0 rounded-xl border border-blue-100 object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-black text-slate-900">{imageFileName || "صورة الإعلان"}</span>
                    <span className="mt-1 block text-xs text-slate-500">الصورة محفوظة في قاعدة البيانات. اضغط لتغييرها.</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.preventDefault();
                    e.stopPropagation();
                    setImageDataUrl(null);
                    setImageFileName("");
                  }}
                  className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                >
                  إلغاء الصورة
                </button>
              </div>
            ) : (
              <span className="flex items-center gap-3">
                <span className="rounded-xl bg-blue-700 p-2.5 text-white">
                  <ImagePlus className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-slate-900">أضف صورة اختيارية للإعلان</span>
                  <span className="mt-1 block text-xs text-slate-500">PNG أو JPEG أو WebP - تُحفظ مباشرة في قاعدة البيانات ولن تختفي أبداً.</span>
                </span>
              </span>
            )}
          </label>
          <input
            value={label}
            onChange={event => setLabel(event.target.value)}
            maxLength={60}
            placeholder="وسم الرسالة، مثال: عرض اليوم"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
          <input
            value={title}
            onChange={event => setTitle(event.target.value)}
            maxLength={140}
            placeholder="عنوان الإعلان"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
          <textarea
            value={description}
            onChange={event => setDescription(event.target.value)}
            maxLength={280}
            placeholder="اكتب الرسالة التي تريد أن يراها العميل…"
            className="min-h-24 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={ctaText}
              onChange={event => setCtaText(event.target.value)}
              maxLength={50}
              placeholder="نص الزر"
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
            <select
              value={tone}
              onChange={event => setTone(event.target.value as "gold" | "azure" | "emerald")}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-blue-500"
            >
              <option value="gold">ذهبي فاخر</option>
              <option value="azure">أزرق شبكي</option>
              <option value="emerald">أخضر خدمي</option>
            </select>
          </div>
          <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-l p-4 text-white shadow-lg ${previewTone[tone]}`}>
            <div className="absolute -left-5 -bottom-7 h-24 w-24 rounded-full border border-white/20" />
            {imageDataUrl ? (
              <img
                src={imageDataUrl}
                alt="معاينة الإعلان"
                className="absolute bottom-3 left-3 h-20 w-24 rounded-xl border border-white/30 object-cover shadow-lg"
              />
            ) : (
              <div className="absolute bottom-4 left-4 rounded-xl bg-white/10 p-3 text-amber-100">
                <ImagePlus className="h-5 w-5" />
              </div>
            )}
            <div className={`relative ${imageDataUrl ? "pl-28" : "pl-12"}`}>
              <p className="text-[10px] font-black text-amber-100">معاينة قبل النشر · {label || "عرض من الشامل نت"}</p>
              <p className="mt-2 text-base font-black leading-6">{title || "عنوان إعلانك سيظهر هنا"}</p>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/80">
                {description || "أضف وصفاً واضحاً ليعرف العميل تفاصيل العرض أو تنبيه الشبكة."}
              </p>
              <span className="mt-3 inline-flex rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-black text-blue-900">
                {ctaText || "استكشف الباقات"}
              </span>
            </div>
          </div>
          <Button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending || uploadMutation.isPending}
            className="h-11 w-full bg-blue-700 font-black hover:bg-blue-800"
          >
            {createMutation.isPending || updateMutation.isPending || uploadMutation.isPending ? (
              "جارٍ الحفظ…"
            ) : editingId ? (
              <>
                <Save className="ml-2 h-4 w-4" /> حفظ التعديلات
              </>
            ) : (
              <>
                <Plus className="ml-2 h-4 w-4" /> نشر الرسالة في المتجر
              </>
            )}
          </Button>
        </form>
      </Card>

      <Card className="border-blue-950/10 bg-white/90 p-5 shadow-xl shadow-blue-950/5 sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-black tracking-[0.14em] text-blue-700">LIVE ANNOUNCEMENTS</p>
            <h2 className="mt-1 text-xl font-black text-slate-950">رسائل المتجر</h2>
          </div>
          <Send className="h-6 w-6 text-blue-700" />
        </div>
        {isLoading ? (
          <p className="py-10 text-center text-slate-500">جاري تحميل الرسائل…</p>
        ) : announcements.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-8 text-center text-slate-500">لا توجد رسائل بعد. أضف أول رسالة من النموذج.</p>
        ) : (
          <div className="space-y-3">
            {announcements.map(announcement => (
              <div
                key={announcement.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {announcement.imageUrl && (
                    <img
                      src={announcement.imageUrl}
                      alt="صورة الإعلان"
                      className="h-14 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${toneClass[announcement.tone]}`}>
                        {toneLabel[announcement.tone]}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                          announcement.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {announcement.isActive ? "ظاهر للعميل" : "موقوف"}
                      </span>
                    </div>
                    <p className="truncate font-black text-slate-900">{announcement.title}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-500">{announcement.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(announcement)}
                    className="border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
                  >
                    <Pencil className="ml-1.5 h-3.5 w-3.5" />
                    تعديل
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => activeMutation.mutate({ id: announcement.id, isActive: !announcement.isActive })}
                    disabled={activeMutation.isPending}
                    className="border-blue-200 bg-white text-blue-800 hover:bg-blue-50"
                  >
                    <Power className="ml-1.5 h-3.5 w-3.5" />
                    {announcement.isActive ? "إيقاف" : "تفعيل"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (confirm("هل تريد بالتأكيد حذف هذا الإعلان نهائياً؟")) {
                        deleteMutation.mutate({ id: announcement.id });
                      }
                    }}
                    disabled={deleteMutation.isPending}
                    className="border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </section>
  );
}

type PackageDraft = {
  id: number;
  name: string;
  description: string;
  price: string;
  originalPrice: string;
  promoLabel: string;
  notifyCustomers: boolean;
  category: "card" | "subscription";
  size: "small" | "medium" | "large" | "huge";
  color: "green" | "blue" | "purple" | "gold";
  routerProfileName?: string | null;
  timeLimit?: string | null;
  dataLimit?: string | null;
  isActive: boolean;
};

type NewPackageDraft = Omit<PackageDraft, "id">;

const OCCASION_PROMO_PRESETS = [
  "🎉 عرض العيد",
  "🌙 عرض رمضان",
  "🕌 عرض الجمعة",
  "🔥 تخفيض 24 ساعة",
  "✨ عرض خاص",
];

/**
 * Package Manager Component with User Manager Profile Mapping
 */
function PackageManager() {
  const utils = trpc.useUtils();
  const { data: packages = [], isLoading } = trpc.packages.listAdmin.useQuery();
  const {
    data: routerProfilesData,
    refetch: refetchRouterProfiles,
    isFetching: isFetchingProfiles,
  } = trpc.userManager.getProfiles.useQuery(undefined, {
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const routerProfiles = routerProfilesData?.profiles || [];
  const [draft, setDraft] = useState<PackageDraft | null>(null);
  const [newDraft, setNewDraft] = useState<NewPackageDraft | null>(null);
  const [offerNotifyDraft, setOfferNotifyDraft] = useState<{
    packageId: number;
    title: string;
    body: string;
  } | null>(null);

  const colorStyle = {
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    blue: "border-blue-200 bg-blue-50 text-blue-800",
    purple: "border-violet-200 bg-violet-50 text-violet-800",
    gold: "border-amber-200 bg-amber-50 text-amber-800",
  } as const;
  const colorLabel = { green: "أخضر", blue: "أزرق", purple: "بنفسجي", gold: "ذهبي" } as const;
  const sizeLabel = { small: "صغيرة", medium: "متوسطة", large: "كبيرة", huge: "ضخمة" } as const;

  const refreshPackageViews = async () => {
    await Promise.all([
      utils.packages.listAdmin.invalidate(),
      utils.packages.getAll.invalidate(),
      utils.packages.getByCategory.invalidate(),
      utils.admin.overview.invalidate(),
    ]);
  };

  const toDraft = (pkg: typeof packages[number]): PackageDraft => ({
    id: pkg.id,
    name: pkg.name,
    description: pkg.description || "",
    price: String(pkg.price),
    originalPrice: pkg.originalPrice ? String(pkg.originalPrice) : "",
    promoLabel: pkg.promoLabel || "",
    notifyCustomers: true,
    category: pkg.category,
    size: pkg.size,
    color: pkg.color as PackageDraft["color"],
    routerProfileName: pkg.routerProfileName || "",
    timeLimit: pkg.timeLimit || "",
    dataLimit: pkg.dataLimit || "",
    isActive: pkg.isActive === 1,
  });

  const updateMutation = trpc.packages.update.useMutation({
    onSuccess: async res => {
      await refreshPackageViews();
      setDraft(null);
      if (res.offerNotified) {
        toast.success(
          `تم حفظ العرض وإرسال الإشعار تلقائياً للعملاء (${res.offerNotified.deliveredPushCount} جهاز + إشعار داخل التطبيق)!`
        );
      } else {
        toast.success("تم حفظ تعديل الباقة بنجاح.");
      }
    },
    onError: error => toast.error(error.message || "تعذر حفظ تعديل الباقة."),
  });

  const endOfferMutation = trpc.packages.endOffer.useMutation({
    onSuccess: async res => {
      await refreshPackageViews();
      setDraft(null);
      toast.success(
        `↩️ تم إنهاء العرض وإرجاع السعر السابق (${Number(res.package?.price || 0).toLocaleString("ar-YE")} ر.ي) بنجاح.`
      );
    },
    onError: error => toast.error(error.message || "تعذر إنهاء العرض."),
  });

  const broadcastOfferMutation = trpc.packages.broadcastOfferNotification.useMutation({
    onSuccess: res => {
      setOfferNotifyDraft(null);
      toast.success(
        `📢 تم إرسال إشعار العرض للعملاء بنجاح (وصل إلى ${res.deliveredPushCount} من ${res.totalDevices} جهاز مفعل).`
      );
    },
    onError: error => toast.error(error.message || "تعذر إرسال إشعار العرض."),
  });

  const createMutation = trpc.packages.create.useMutation({
    onSuccess: async res => {
      await refreshPackageViews();
      setNewDraft(null);
      if (res.offerNotified) {
        toast.success(
          `تمت إضافة الباقة والعرض وإرسال الإشعار تلقائياً للعملاء (${res.offerNotified.deliveredPushCount} جهاز)!`
        );
      } else {
        toast.success("تمت إضافة الباقة الجديدة وهي جاهزة للعرض.");
      }
    },
    onError: error => toast.error(error.message || "تعذر إضافة الباقة الجديدة."),
  });

  const cloneMutation = trpc.packages.clone.useMutation({
    onSuccess: async result => {
      await refreshPackageViews();
      if (result.package) setDraft(toDraft(result.package));
      toast.success("تم نسخ الباقة. عدّل النصوص والبروفايل ثم احفظها.");
    },
    onError: error => toast.error(error.message || "تعذر نسخ الباقة."),
  });

  const beginEdit = (pkg: typeof packages[number]) => {
    setDraft(toDraft(pkg));
  };

  const saveDraft = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const priceNum = Number(draft.price);
    const origNum = draft.originalPrice.trim() ? Number(draft.originalPrice) : null;
    if (origNum !== null && origNum <= priceNum) {
      toast.error("السعر السابق يجب أن يكون أكبر من سعر العرض الحالي ليظهر الخصم للعملاء.");
      return;
    }
    updateMutation.mutate({
      ...draft,
      price: priceNum,
      originalPrice: origNum,
      promoLabel: origNum ? (draft.promoLabel.trim() || "عرض خاص") : null,
      routerProfileName: draft.routerProfileName || null,
      timeLimit: draft.timeLimit || null,
      dataLimit: draft.dataLimit || null,
    });
  };

  const createPackage = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newDraft) return;
    const priceNum = Number(newDraft.price);
    const origNum = newDraft.originalPrice.trim() ? Number(newDraft.originalPrice) : null;
    if (origNum !== null && origNum <= priceNum) {
      toast.error("السعر السابق يجب أن يكون أكبر من سعر العرض الحالي.");
      return;
    }
    createMutation.mutate({
      ...newDraft,
      price: priceNum,
      originalPrice: origNum,
      promoLabel: origNum ? (newDraft.promoLabel.trim() || "عرض خاص") : null,
      routerProfileName: newDraft.routerProfileName || null,
      timeLimit: newDraft.timeLimit || null,
      dataLimit: newDraft.dataLimit || null,
    });
  };

  const openOfferNotificationComposer = (pkg: {
    id: number;
    name: string;
    price: string | number;
    originalPrice?: string | number | null;
    promoLabel?: string | null;
  }) => {
    const label = pkg.promoLabel?.trim() || "عرض خاص";
    const newPriceTxt = Number(pkg.price).toLocaleString("ar-YE");
    const hasOrig = pkg.originalPrice && Number(pkg.originalPrice) > Number(pkg.price);
    const oldPriceTxt = hasOrig ? Number(pkg.originalPrice).toLocaleString("ar-YE") : "";
    setOfferNotifyDraft({
      packageId: pkg.id,
      title: `${label} على ${pkg.name}!`,
      body: hasOrig
        ? `لا تفوّت العرض: احصل على ${pkg.name} الآن بسعر ${newPriceTxt} ر.ي فقط بدلاً من ${oldPriceTxt} ر.ي! ادخل التطبيق الآن 🚀`
        : `عرض مميز على ${pkg.name} بسعر ${newPriceTxt} ر.ي فقط لفترة محدودة! ادخل التطبيق الآن 🚀`,
    });
  };

  const startNewPackage = () => {
    setDraft(null);
    setNewDraft({
      name: "باقة جديدة",
      description: "اكتب وصفاً واضحاً ومميزاً لهذه الباقة.",
      price: "1000",
      originalPrice: "",
      promoLabel: "",
      notifyCustomers: true,
      category: "card",
      size: "small",
      color: "green",
      routerProfileName: "profile-1000",
      timeLimit: "7d",
      dataLimit: "4GB",
      isActive: false,
    });
  };

  return (
    <section className="mt-6">
      <Card className="overflow-hidden border border-blue-950/10 bg-white/90 p-5 shadow-xl shadow-blue-950/5 sm:p-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-[#071f43] p-3 text-amber-200">
              <Boxes className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-black tracking-[0.14em] text-amber-700">PACKAGE SETTINGS</p>
              <h2 className="mt-1 text-xl font-black text-slate-950">إدارة الباقات والربط مع البروفايل</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                اربط كل باقة باسم البروفايل المقابل لها في الميكروتك / اليوزرمانجر ليتم تفعيل الكرت فوراً.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFetchingProfiles}
              onClick={async () => {
                const res = await refetchRouterProfiles();
                const count = res.data?.profiles?.length || 0;
                if (count > 0) {
                  toast.success(`تم سحب ${count} بروفايل بنجاح من اليوزرمانجر!`);
                } else {
                  toast.error(
                    (res.data as any)?.error ||
                      "تعذر سحب البروفايلات حالياً، تأكد من تفعيل خدمة API ومنفذ النفق (12862)."
                  );
                }
              }}
              className="border-emerald-300 bg-emerald-50 text-emerald-900 font-black hover:bg-emerald-100 cursor-pointer"
            >
              <RefreshCw className={`ml-1.5 h-3.5 w-3.5 ${isFetchingProfiles ? "animate-spin" : ""}`} />
              {routerProfiles.length > 0 ? `✓ ${routerProfiles.length} بروفايل (تحديث)` : "سحب البروفايلات"}
            </Button>
            <Button onClick={startNewPackage} size="sm" className="bg-blue-700 font-black hover:bg-blue-800 cursor-pointer">
              <Plus className="ml-2 h-4 w-4" /> باقة جديدة
            </Button>
          </div>
        </div>

        {newDraft && (
          <form onSubmit={createPackage} className="mb-5 space-y-3 rounded-2xl border border-dashed border-blue-300 bg-blue-50/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-black text-blue-950">إضافة باقة جديدة</p>
                <p className="mt-1 text-xs text-slate-500">لن تظهر للعميل إلا إذا فعّلت خيار الظهور.</p>
              </div>
              <button type="button" onClick={() => setNewDraft(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={newDraft.name}
                onChange={event => setNewDraft(current => (current ? { ...current, name: event.target.value } : current))}
                maxLength={120}
                placeholder="اسم الباقة"
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
              <input
                value={newDraft.price}
                onChange={event => setNewDraft(current => (current ? { ...current, price: event.target.value } : current))}
                type="number"
                min="1"
                step="0.01"
                placeholder="السعر الحالي / سعر العرض بالريال"
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
              <p className="text-xs font-black text-amber-950">🔥 إعداد عرض وخصم اختياري (السعر السابق والمناسبة)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={newDraft.originalPrice}
                  onChange={event =>
                    setNewDraft(current => (current ? { ...current, originalPrice: event.target.value } : current))
                  }
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="السعر السابق قبل العرض (اتركه فارغاً إذا لا يوجد عرض)"
                  className="h-10 rounded-xl border border-amber-200 bg-white px-3 text-xs font-semibold outline-none focus:border-amber-500"
                />
                <input
                  value={newDraft.promoLabel}
                  onChange={event =>
                    setNewDraft(current => (current ? { ...current, promoLabel: event.target.value } : current))
                  }
                  maxLength={80}
                  placeholder="عنوان المناسبة (مثال: 🎉 عرض العيد)"
                  className="h-10 rounded-xl border border-amber-200 bg-white px-3 text-xs font-semibold outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OCCASION_PROMO_PRESETS.map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNewDraft(current => (current ? { ...current, promoLabel: preset } : current))}
                    className="rounded-lg border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={newDraft.description}
              onChange={event => setNewDraft(current => (current ? { ...current, description: event.target.value } : current))}
              maxLength={280}
              placeholder="وصف الباقة"
              className="min-h-20 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
            {/* Router Profile Mapping */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-600">بروفايل اليوزرمانجر بالراوتر</label>
                  {routerProfiles.length > 0 && (
                    <span className="text-[10px] font-bold text-emerald-600">✓ {routerProfiles.length} بروفايل متاح</span>
                  )}
                </div>
                <input
                  list="router-profiles-list"
                  value={newDraft.routerProfileName || ""}
                  onChange={event => {
                    const val = event.target.value;
                    const matched = routerProfiles.find(p => p.name.trim() === val.trim());
                    setNewDraft(current => {
                      if (!current) return current;
                      const next = { ...current, routerProfileName: val };
                      if (matched?.validity && !current.timeLimit) next.timeLimit = matched.validity;
                      return next;
                    });
                  }}
                  placeholder="اختر أو اكتب (مثال: 5000 RY)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500"
                />
                {routerProfiles.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {routerProfiles.map(p => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() =>
                          setNewDraft(current =>
                            current
                              ? { ...current, routerProfileName: p.name, timeLimit: p.validity || current.timeLimit }
                              : current
                          )
                        }
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold transition-all ${
                          newDraft.routerProfileName === p.name
                            ? "bg-blue-600 text-white shadow-sm"
                            : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">مدة الصلاحية (Time Limit)</label>
                <input
                  value={newDraft.timeLimit || ""}
                  onChange={event =>
                    setNewDraft(current => (current ? { ...current, timeLimit: event.target.value } : current))
                  }
                  placeholder="مثال: 3h أو 24h"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">حجم الرصيد (Data Limit)</label>
                <input
                  value={newDraft.dataLimit || ""}
                  onChange={event =>
                    setNewDraft(current => (current ? { ...current, dataLimit: event.target.value } : current))
                  }
                  placeholder="مثال: 500MB أو 4GB"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <select
                value={newDraft.category}
                onChange={event =>
                  setNewDraft(current => (current ? { ...current, category: event.target.value as any } : current))
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
              >
                <option value="card">كرت</option>
                <option value="subscription">اشتراك</option>
              </select>
              <select
                value={newDraft.size}
                onChange={event =>
                  setNewDraft(current => (current ? { ...current, size: event.target.value as any } : current))
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
              >
                <option value="small">صغيرة</option>
                <option value="medium">متوسطة</option>
                <option value="large">كبيرة</option>
                <option value="huge">ضخمة</option>
              </select>
              <select
                value={newDraft.color}
                onChange={event =>
                  setNewDraft(current => (current ? { ...current, color: event.target.value as any } : current))
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
              >
                <option value="green">أخضر</option>
                <option value="blue">أزرق</option>
                <option value="purple">بنفسجي</option>
                <option value="gold">ذهبي</option>
              </select>
              <label className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 text-sm font-black text-slate-700">
                <input
                  checked={newDraft.isActive}
                  onChange={event =>
                    setNewDraft(current => (current ? { ...current, isActive: event.target.checked } : current))
                  }
                  type="checkbox"
                  className="h-4 w-4 accent-emerald-600"
                />{" "}
                ظاهرة
              </label>
            </div>
            <Button type="submit" disabled={createMutation.isPending} className="h-10 w-full bg-blue-700 font-black hover:bg-blue-800">
              {createMutation.isPending ? "جارٍ الإضافة…" : (
                <>
                  <Plus className="ml-2 h-4 w-4" /> إضافة الباقة
                </>
              )}
            </Button>
          </form>
        )}

        {isLoading ? (
          <p className="py-10 text-center text-slate-500">جاري تحميل الباقات…</p>
        ) : (
          <div className="space-y-3">
            {packages.map(pkg => (
              <div key={pkg.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                {draft?.id === pkg.id ? (
                  <form onSubmit={saveDraft} className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-black text-slate-950">تعديل {pkg.name}</p>
                      <button type="button" onClick={() => setDraft(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">اسم الباقة</label>
                        <input
                          value={draft.name}
                          onChange={event => setDraft(current => (current ? { ...current, name: event.target.value } : current))}
                          maxLength={120}
                          placeholder="اسم الباقة"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">السعر الحالي / سعر العرض (ر.ي)</label>
                        <input
                          value={draft.price}
                          onChange={event => setDraft(current => (current ? { ...current, price: event.target.value } : current))}
                          type="number"
                          min="1"
                          step="0.01"
                          placeholder="السعر بالريال"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                      </div>
                    </div>

                    {/* Promo / Offer controls (manual, zero background load) */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-black text-amber-950">🔥 العرض والمناسبة (السعر السابق وسعر العرض)</p>
                        {pkg.originalPrice && Number(pkg.originalPrice) > Number(pkg.price) && (
                          <button
                            type="button"
                            disabled={endOfferMutation.isPending}
                            onClick={() => {
                              if (
                                confirm(
                                  `هل تريد إنهاء العرض وإرجاع سعر (${pkg.name}) إلى السعر السابق (${Number(pkg.originalPrice).toLocaleString("ar-YE")} ر.ي)؟`
                                )
                              ) {
                                endOfferMutation.mutate({ id: pkg.id });
                              }
                            }}
                            className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-black text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            {endOfferMutation.isPending ? "جارٍ الإرجاع…" : "↩️ إنهاء العرض وإرجاع السعر السابق"}
                          </button>
                        )}
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-700">
                            السعر السابق قبل العرض (اختياري)
                          </label>
                          <input
                            value={draft.originalPrice}
                            onChange={event =>
                              setDraft(current => (current ? { ...current, originalPrice: event.target.value } : current))
                            }
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="مثال: 500 (اتركه فارغاً لإلغاء العرض)"
                            className="h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-xs font-semibold outline-none focus:border-amber-500"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-700">
                            اسم المناسبة / شارة العرض (اختياري)
                          </label>
                          <input
                            value={draft.promoLabel}
                            onChange={event =>
                              setDraft(current => (current ? { ...current, promoLabel: event.target.value } : current))
                            }
                            maxLength={80}
                            placeholder="مثال: 🎉 عرض العيد"
                            className="h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-xs font-semibold outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {OCCASION_PROMO_PRESETS.map(preset => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setDraft(current => (current ? { ...current, promoLabel: preset } : current))}
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold cursor-pointer transition ${
                              draft.promoLabel === preset
                                ? "border-amber-600 bg-amber-600 text-white"
                                : "border-amber-200 bg-white text-amber-900 hover:bg-amber-100"
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>

                      {draft.originalPrice.trim() && Number(draft.originalPrice) > Number(draft.price || 0) && (
                        <div className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800">
                          معاينة للعميل:{" "}
                          <span className="text-amber-800 font-black">{draft.promoLabel.trim() || "عرض خاص"}</span> —{" "}
                          <span className="text-rose-500 line-through font-mono">
                            {Number(draft.originalPrice).toLocaleString("ar-YE")} ر.ي
                          </span>{" "}
                          ⬅{" "}
                          <span className="text-emerald-700 font-black font-mono">
                            {Number(draft.price || 0).toLocaleString("ar-YE")} ر.ي
                          </span>{" "}
                          (خصم{" "}
                          {Math.round(
                            ((Number(draft.originalPrice) - Number(draft.price || 0)) / Number(draft.originalPrice)) * 100
                          )}
                          %)
                        </div>
                      )}

                      {draft.originalPrice.trim() && Number(draft.originalPrice) > Number(draft.price || 0) && (
                        <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer select-none pt-1">
                          <input
                            type="checkbox"
                            checked={draft.notifyCustomers}
                            onChange={e =>
                              setDraft(current =>
                                current ? { ...current, notifyCustomers: e.target.checked } : current
                              )
                            }
                            className="h-4 w-4 accent-amber-600"
                          />
                          🔔 إرسال إشعار تلقائي للعملاء (داخل التطبيق + شاشة الجوال) فور حفظ العرض
                        </label>
                      )}
                    </div>
                    <textarea
                      value={draft.description}
                      onChange={event => setDraft(current => (current ? { ...current, description: event.target.value } : current))}
                      maxLength={280}
                      placeholder="وصف الباقة"
                      className="min-h-20 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                    {/* Router Profile Mapping in Edit Form */}
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="block text-xs font-bold text-slate-600">بروفايل اليوزرمانجر بالراوتر</label>
                          {routerProfiles.length > 0 && (
                            <span className="text-[10px] font-bold text-emerald-600">✓ {routerProfiles.length} بروفايل متاح</span>
                          )}
                        </div>
                        <input
                          list="router-profiles-list"
                          value={draft.routerProfileName || ""}
                          onChange={event => {
                            const val = event.target.value;
                            const matched = routerProfiles.find(p => p.name.trim() === val.trim());
                            setDraft(current => {
                              if (!current) return current;
                              const next = { ...current, routerProfileName: val };
                              if (matched?.validity && !current.timeLimit) next.timeLimit = matched.validity;
                              return next;
                            });
                          }}
                          placeholder="اختر أو اكتب (مثال: 5000 RY)"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500"
                        />
                        {routerProfiles.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {routerProfiles.map(p => (
                              <button
                                key={p.name}
                                type="button"
                                onClick={() =>
                                  setDraft(current =>
                                    current
                                      ? { ...current, routerProfileName: p.name, timeLimit: p.validity || current.timeLimit }
                                      : current
                                  )
                                }
                                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold transition-all ${
                                  draft.routerProfileName === p.name
                                    ? "bg-blue-600 text-white shadow-sm"
                                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                                }`}
                              >
                                {p.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">مدة الصلاحية</label>
                        <input
                          value={draft.timeLimit || ""}
                          onChange={event =>
                            setDraft(current => (current ? { ...current, timeLimit: event.target.value } : current))
                          }
                          placeholder="مثال: 3h أو 4w2d"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">حجم الرصيد</label>
                        <input
                          value={draft.dataLimit || ""}
                          onChange={event =>
                            setDraft(current => (current ? { ...current, dataLimit: event.target.value } : current))
                          }
                          placeholder="مثال: 500MB أو 10.0 GiB"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <select
                        value={draft.category}
                        onChange={event =>
                          setDraft(current => (current ? { ...current, category: event.target.value as any } : current))
                        }
                        className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
                      >
                        <option value="card">كروت</option>
                        <option value="subscription">اشتراكات</option>
                      </select>
                      <select
                        value={draft.size}
                        onChange={event =>
                          setDraft(current => (current ? { ...current, size: event.target.value as any } : current))
                        }
                        className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
                      >
                        <option value="small">صغيرة</option>
                        <option value="medium">متوسطة</option>
                        <option value="large">كبيرة</option>
                        <option value="huge">ضخمة</option>
                      </select>
                      <select
                        value={draft.color}
                        onChange={event =>
                          setDraft(current => (current ? { ...current, color: event.target.value as any } : current))
                        }
                        className="h-10 rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold"
                      >
                        <option value="green">أخضر</option>
                        <option value="blue">أزرق</option>
                        <option value="purple">بنفسجي</option>
                        <option value="gold">ذهبي</option>
                      </select>
                      <label className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 text-sm font-black text-slate-700">
                        <input
                          checked={draft.isActive}
                          onChange={event =>
                            setDraft(current => (current ? { ...current, isActive: event.target.checked } : current))
                          }
                          type="checkbox"
                          className="h-4 w-4 accent-emerald-600"
                        />{" "}
                        ظاهرة
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={updateMutation.isPending} className="h-10 flex-1 bg-blue-700 font-black hover:bg-blue-800 cursor-pointer">
                        {updateMutation.isPending ? "جارٍ الحفظ…" : (
                          <>
                            <Save className="ml-2 h-4 w-4" /> حفظ التعديل
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          openOfferNotificationComposer({
                            id: pkg.id,
                            name: draft.name || pkg.name,
                            price: draft.price || pkg.price,
                            originalPrice: draft.originalPrice || pkg.originalPrice,
                            promoLabel: draft.promoLabel || pkg.promoLabel,
                          })
                        }
                        className="h-10 border-amber-300 bg-amber-50 text-amber-950 font-black hover:bg-amber-100 cursor-pointer"
                      >
                        <Megaphone className="ml-1.5 h-4 w-4 text-amber-700" /> إرسال إشعار العرض للعملاء
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-black ${colorStyle[pkg.color as PackageDraft["color"]]}`}>
                          {colorLabel[pkg.color as PackageDraft["color"]]} · {sizeLabel[pkg.size]}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                            pkg.category === "card" ? "bg-sky-100 text-sky-800" : "bg-violet-100 text-violet-800"
                          }`}
                        >
                          {pkg.category === "card" ? "كرت" : "اشتراك"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                            pkg.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {pkg.isActive ? "ظاهر للعميل" : "مخفي"}
                        </span>
                        {pkg.originalPrice && Number(pkg.originalPrice) > Number(pkg.price) && (
                          <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-black text-amber-950">
                            🔥 {pkg.promoLabel || "عرض خاص"}
                          </span>
                        )}
                        {pkg.routerProfileName && (
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-black ${
                              routerProfiles.some(p => p.name === pkg.routerProfileName)
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-blue-200 bg-blue-50 text-blue-800"
                            }`}
                          >
                            {routerProfiles.some(p => p.name === pkg.routerProfileName) ? "✓ متزامن: " : "بروفايل: "}
                            {pkg.routerProfileName}
                          </span>
                        )}
                      </div>
                      <p className="font-black text-slate-950">{pkg.name}</p>
                      <p className="mt-1 line-clamp-1 text-sm text-slate-500">
                        {pkg.description || "لا يوجد وصف لهذه الباقة."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                      <div className="text-left">
                        {pkg.originalPrice && Number(pkg.originalPrice) > Number(pkg.price) && (
                          <p className="text-xs font-bold text-rose-500 line-through">
                            {new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(pkg.originalPrice))} ر.ي
                          </p>
                        )}
                        <p className="text-lg font-black text-blue-800">
                          {new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(pkg.price))} ر.ي
                        </p>
                      </div>
                      {pkg.originalPrice && Number(pkg.originalPrice) > Number(pkg.price) && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openOfferNotificationComposer(pkg)}
                            className="border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 font-black cursor-pointer"
                          >
                            <Megaphone className="ml-1.5 h-3.5 w-3.5" /> إشعار العرض
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={endOfferMutation.isPending}
                            onClick={() => {
                              if (
                                confirm(
                                  `هل تريد إنهاء العرض وإرجاع سعر (${pkg.name}) إلى السعر السابق (${Number(pkg.originalPrice).toLocaleString("ar-YE")} ر.ي)؟`
                                )
                              ) {
                                endOfferMutation.mutate({ id: pkg.id });
                              }
                            }}
                            className="border-rose-200 bg-white text-rose-700 hover:bg-rose-50 font-black cursor-pointer"
                          >
                            ↩️ إنهاء العرض
                          </Button>
                        </>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => cloneMutation.mutate({ sourceId: pkg.id })}
                        disabled={cloneMutation.isPending}
                        className="border-amber-200 bg-white text-amber-800 hover:bg-amber-50"
                      >
                        <Copy className="ml-2 h-4 w-4" /> نسخ
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => beginEdit(pkg)}
                        className="border-blue-200 bg-white text-blue-800 hover:bg-blue-50"
                      >
                        <Pencil className="ml-2 h-4 w-4" /> تعديل
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {offerNotifyDraft && (
          <div className="mt-5 rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-4 space-y-3 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-black text-amber-950 flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-amber-700" /> إرسال إشعار العرض يدوياً لجميع العملاء
              </p>
              <button
                type="button"
                onClick={() => setOfferNotifyDraft(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-amber-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">عنوان الإشعار</label>
                <Input
                  value={offerNotifyDraft.title}
                  onChange={e =>
                    setOfferNotifyDraft(prev => (prev ? { ...prev, title: e.target.value } : prev))
                  }
                  className="bg-white text-xs font-black"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">نص الرسالة (تقدر تعدّلها قبل الإرسال)</label>
                <textarea
                  rows={3}
                  value={offerNotifyDraft.body}
                  onChange={e =>
                    setOfferNotifyDraft(prev => (prev ? { ...prev, body: e.target.value } : prev))
                  }
                  className="w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs font-semibold outline-none focus:border-amber-500"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={broadcastOfferMutation.isPending}
                onClick={() => broadcastOfferMutation.mutate(offerNotifyDraft)}
                className="bg-amber-600 hover:bg-amber-700 text-white font-black text-xs h-9 px-4 cursor-pointer"
              >
                <Send className="ml-1.5 h-3.5 w-3.5" />
                {broadcastOfferMutation.isPending ? "جارٍ الإرسال…" : "تأكيد إرسال الإشعار الآن لجميع العملاء"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const msg = `🌐 *شبكة الشامل لخدمات الإنترنت*\n*${offerNotifyDraft.title}*\n${offerNotifyDraft.body}`;
                  try {
                    navigator.clipboard?.writeText(msg);
                    toast.success("تم نسخ نص العرض وجاهز للنشر في الواتساب!");
                  } catch {}
                  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
                }}
                className="h-9 border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 text-xs font-black cursor-pointer"
              >
                <MessageCircle className="ml-1.5 h-3.5 w-3.5 text-emerald-700" /> إرسال / نسخ للواتساب
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOfferNotifyDraft(null)}
                className="h-9 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </Button>
            </div>
          </div>
        )}
      </Card>
      <datalist id="router-profiles-list">
        {routerProfiles.map(p => (
          <option key={p.name} value={p.name}>
            {p.name} {p.validity ? `(الصلاحية: ${p.validity})` : ""} {p.price ? `(السعر بالراوتر: ${p.price} ريال)` : ""}
          </option>
        ))}
      </datalist>
    </section>
  );
}
