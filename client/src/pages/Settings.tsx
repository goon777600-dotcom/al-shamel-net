import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Bell,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  CircleUserRound,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  LifeBuoy,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
  WalletCards,
} from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { usePushNotifications } from "@/hooks/usePushNotifications";

export default function Settings() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const initials = (user?.name || "عميل الشامل").trim().slice(0, 1);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const {
    isSupported: isPushSupported,
    isSubscribed: isPushSubscribed,
    subscribe: subscribePush,
    sendTestNotification,
  } = usePushNotifications();

  const changePasswordMutation = trpc.auth.changePassword.useMutation({
    onSuccess: () => {
      toast.success("🔑 تم تغيير كلمة المرور بنجاح! استخدم كلمة المرور الجديدة في دخولك القادم.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err) => {
      toast.error(err.message || "تعذر تغيير كلمة المرور");
    },
  });

  if (!user) {
    return (
      <main className="shamel-premium-shell flex min-h-screen items-center justify-center p-4">
        <Card className="max-w-md p-7 text-center">
          <ShieldCheck className="mx-auto mb-4 h-10 w-10 text-blue-700" />
          <h1 className="text-xl font-black text-slate-950">إعدادات الحساب</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">سجّل دخولك أولاً للوصول إلى إعداداتك الشخصية.</p>
          <Button onClick={() => navigate("/")} className="mt-5 w-full bg-blue-700 hover:bg-blue-800">
            العودة إلى المتجر
          </Button>
        </Card>
      </main>
    );
  }

  const handleNotificationClick = async () => {
    if (!isPushSupported) {
      toast.error("متصفحك الحالي لا يدعم إشعارات الويب المباشرة.");
      return;
    }

    if (isPushSubscribed) {
      await sendTestNotification();
    } else {
      await subscribePush();
    }
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("يرجى إدخال كلمة المرور الحالية");
      return;
    }
    if (newPassword.trim().length < 4) {
      toast.error("كلمة المرور الجديدة يجب أن لا تقل عن 4 خانات");
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      toast.error("تأكيد كلمة المرور غير مطابق");
      return;
    }
    changePasswordMutation.mutate({
      currentPassword,
      newPassword: newPassword.trim(),
    });
  };

  const rows = [
    {
      icon: FileText,
      title: "كشف حسابي التفصيلي",
      text: "راجع إيداعات الشراء، الحساب السابق، سندات القبض، والمتبقي عليك",
      onClick: () => navigate("/history?tab=statement"),
      tone: "text-indigo-700 bg-indigo-50",
    },
    {
      icon: WalletCards,
      title: "كروتي ومشترياتي",
      text: "راجع الكروت والرموز وسجل الشراء",
      onClick: () => navigate("/cards"),
      tone: "text-blue-700 bg-blue-50",
    },
    {
      icon: isPushSubscribed ? BellRing : Bell,
      title: isPushSubscribed ? "إشعارات شاشة الجوال (مفعلة ✅)" : "إشعارات شاشة الجوال (غير مفعلة)",
      text: isPushSubscribed
        ? "مفعلة على هذا الهاتف. اضغط هنا لإرسال إشعار تجريبي وفحص الرنة 📲"
        : "اضغط هنا لتفعيل التنبيهات الفورية برنة واهتزاز على قفل الشاشة 🔔",
      onClick: handleNotificationClick,
      tone: isPushSubscribed ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50",
    },
    {
      icon: LifeBuoy,
      title: "الدعم الفني",
      text: "الأسئلة الشائعة وطرق التواصل السريعة",
      onClick: () => navigate("/support"),
      tone: "text-emerald-700 bg-emerald-50",
    },
  ];

  return (
    <main className="shamel-premium-shell min-h-screen p-4 pb-28">
      <div className="mx-auto max-w-2xl">
        <header className="relative mb-6 overflow-hidden rounded-[2rem] bg-[linear-gradient(130deg,#04162f,#074482_60%,#126dbc)] p-6 text-white shadow-xl shadow-blue-950/20">
          <div className="absolute -left-8 -bottom-10 h-36 w-36 rounded-full border border-amber-200/25" />
          <div className="relative flex items-center gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 text-2xl font-black text-amber-200">
              {initials}
            </div>
            <div>
              <p className="text-xs font-black tracking-[0.16em] text-amber-200">MY ACCOUNT</p>
              <h1 className="mt-1 text-2xl font-black">إعداداتي وحسابي</h1>
              <p className="mt-1 text-sm text-blue-100">تحكم بمعلومات حسابك وكلمة المرور وخدمات الشامل نت.</p>
            </div>
          </div>
        </header>

        <Card className="mb-5 border-blue-100 bg-white p-5 shadow-lg shadow-blue-950/5">
          <div className="mb-4 flex items-center gap-3">
            <span className="rounded-2xl bg-blue-50 p-2.5 text-blue-700">
              <CircleUserRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-black text-slate-950">معلومات الحساب</h2>
              <p className="mt-1 text-xs text-slate-500">تُحفظ بياناتك في مساحة العميل الآمنة.</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500">اسم العميل</p>
              <p className="mt-1 font-black text-slate-900">{user.name || "عميل الشامل"}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="flex items-center gap-1 text-xs font-bold text-slate-500">
                <Mail className="h-3.5 w-3.5" /> رقم الهاتف أو معرف الدخول
              </p>
              <p className="mt-1 break-all font-mono text-sm font-black text-slate-800">
                {user.email || "حساب الشامل نت الآمن"}
              </p>
            </div>
          </div>
        </Card>

        {/* Change Password Card */}
        <Card className="mb-5 border-emerald-100 bg-gradient-to-br from-emerald-50/70 to-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="rounded-2xl bg-white p-2.5 text-emerald-700 shadow-sm">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-black text-slate-950">تغيير كلمة المرور</h2>
                <p className="mt-0.5 text-xs text-slate-600">قم بتحديث كلمة مرور حسابك في أي وقت بأمان.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPasswords ? "إخفاء" : "إظهار"}
            </button>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-black text-slate-700">كلمة المرور الحالية</label>
              <Input
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="أدخل كلمة المرور الحالية"
                required
                className="bg-white text-sm font-bold"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-black text-slate-700">كلمة المرور الجديدة</label>
                <Input
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="4 خانات أو أكثر"
                  minLength={4}
                  required
                  className="bg-white text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-black text-slate-700">تأكيد كلمة المرور الجديدة</label>
                <Input
                  type={showPasswords ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  minLength={4}
                  required
                  className="bg-white text-sm font-bold"
                />
              </div>
            </div>
            <Button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-10 cursor-pointer"
            >
              <CheckCircle2 className="ml-1.5 h-4 w-4" />
              {changePasswordMutation.isPending ? "جارٍ حفظ كلمة المرور…" : "حفظ كلمة المرور الجديدة"}
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
          {rows.map(({ icon: Icon, title, text, onClick, tone }) => (
            <button
              key={title}
              type="button"
              onClick={onClick}
              className="flex w-full items-center gap-3 border-b border-slate-100 p-4 text-right transition last:border-0 hover:bg-slate-50 cursor-pointer"
            >
              <span className={`rounded-2xl p-2.5 ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-black text-slate-900">{title}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">{text}</span>
              </span>
              <ChevronLeft className="h-4 w-4 text-slate-300" />
            </button>
          ))}
        </Card>

        <Button
          variant="outline"
          onClick={async () => {
            try {
              await logout();
              toast.success("تم تسجيل الخروج بنجاح.");
              navigate("/");
            } catch {
              navigate("/");
            }
          }}
          className="mt-5 w-full border-rose-200 bg-white text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          <LogOut className="ml-2 h-4 w-4" /> تسجيل الخروج من الحساب
        </Button>
        <p className="mt-5 flex items-center justify-center gap-1 text-center text-xs text-slate-500">
          <Smartphone className="h-3.5 w-3.5" /> الشامل نت · تجربة هاتف آمنة
        </p>
      </div>
    </main>
  );
}
