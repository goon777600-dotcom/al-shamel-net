import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import {
  Megaphone,
  Send,
  Smartphone,
  Users,
  Sparkles,
  Clock,
  CheckCircle2,
  BellRing,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

const PROMO_TEMPLATES = [
  {
    id: "price_drop_24h",
    badge: "🔥 تخفيض 24 ساعة",
    title: "🔥 عرض خاص لمدة 24 ساعة فقط!",
    body: "بشرى سارة من الشامل نت! تم تخفيض أسعار باقات وكروت الإنترنت لمدة 24 ساعة فقط — سارع بالشراء من محفظتك الآن قبل انتهاء العرض!",
  },
  {
    id: "topup_gift",
    badge: "🎁 هدية شحن",
    title: "🎁 هدية مجانية عند شحن محفظتك اليوم!",
    body: "اشحن محفظتك اليوم في تطبيق الشامل واحصل على رصيد هدية مجاني! افتح التطبيق وارفع طلب الشحن الآن.",
  },
  {
    id: "new_packages",
    badge: "⚡ باقات جديدة",
    title: "⚡ باقات جديدة ومميزة في الشامل نت!",
    body: "أضفنا باقات إنترنت جديدة بأسعار منافسة وسرعة عالية — افتح تطبيق الشامل الآن وتصفح أحدث الكروت!",
  },
  {
    id: "weekend_offer",
    badge: "🌙 عرض الجمعة",
    title: "🌙 جمعة مباركة وعروض خاصة من الشامل!",
    body: "جمعة مباركة لعملائنا الكرام! لا تفوّت عروض نهاية الأسبوع الخاصة داخل تطبيق الشامل لخدمات الإنترنت.",
  },
];

export default function AdminBroadcastPromo() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [includeAdminCopy, setIncludeAdminCopy] = useState(true);

  const {
    data: stats,
    refetch,
    isFetching,
  } = trpc.pushNotifications.getBroadcastStats.useQuery();

  const sendBroadcastMutation = trpc.pushNotifications.sendBroadcast.useMutation({
    onSuccess: (res) => {
      toast.success(
        `📢 تم إرسال الإشعار الترويجي بنجاح! وصل فوراً إلى ${res.deliveredPushCount} جهاز على شاشة القفل، وداخل التطبيق لـ ${res.totalCustomersNotified} عميل.`
      );
      setTitle("");
      setBody("");
      void refetch();
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إرسال الإشعار الجماعي. حاول مرة أخرى.");
    },
  });

  const handleApplyTemplate = (tpl: (typeof PROMO_TEMPLATES)[number]) => {
    setTitle(tpl.title);
    setBody(tpl.body);
    toast.info(`تم تعبئة قالب «${tpl.badge}» — يمكنك تعديل النص أو الإرسال مباشرة.`);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (cleanTitle.length < 2) {
      toast.error("يرجى كتابة عنوان للإشعار الترويجي.");
      return;
    }
    if (cleanBody.length < 4) {
      toast.error("يرجى كتابة نص الإشعار الترويجي.");
      return;
    }

    const confirmed = confirm(
      `📢 تأكيد الإرسال الجماعي لجميع العملاء:\n\nالعنوان: ${cleanTitle}\nالنص: ${cleanBody}\n\nسيصل هذا الإشعار فوراً إلى شاشات هواتف جميع العملاء المفعّلين (${stats?.subscribedDevices ?? 0} جهاز) وداخل التطبيق لجميع العملاء (${stats?.totalCustomers ?? 0} عميل).\n\nهل تريد الإرسال الآن؟`
    );
    if (!confirmed) return;

    sendBroadcastMutation.mutate({
      title: cleanTitle,
      body: cleanBody,
      url: "/",
      includeAdminCopy,
    });
  };

  return (
    <Card
      dir="rtl"
      className="overflow-hidden border border-amber-200/80 bg-white/95 p-5 shadow-xl shadow-blue-950/5 sm:p-7"
    >
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-[#04162f] to-blue-800 p-3 text-amber-300 shadow-md">
            <Megaphone className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black text-slate-950">
                إرسال إشعار ترويجي جماعي لجميع العملاء
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-900 border border-amber-300">
                🔥 تسويق فوري
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 font-medium">
              أعلن عن تخفيض الأسعار لمدة 24 ساعة أو أي عرض جديد ليصل برنة واهتزاز إلى شاشات هواتف عملائك فوراً.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-900">
            <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
            أجهزة مفعّلة: {stats?.subscribedDevices ?? 0}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-black text-blue-900">
            <Users className="h-3.5 w-3.5 text-blue-600" />
            العملاء: {stats?.totalCustomers ?? 0}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-slate-600"
            title="تحديث الإحصائيات"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Quick Templates */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-slate-800">
          <Sparkles className="h-4 w-4 text-amber-500" />
          قوالب إعلانية جاهزة بضغطة زر (يمكنك تعديلها قبل الإرسال):
        </p>
        <div className="flex flex-wrap gap-2">
          {PROMO_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleApplyTemplate(tpl)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-800 shadow-xs transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-900 active:scale-95 cursor-pointer"
            >
              {tpl.badge}
            </button>
          ))}
        </div>
      </div>

      {/* Form + Live Preview */}
      <form onSubmit={handleSend} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3.5 lg:col-span-7">
          <div>
            <label className="mb-1 block text-xs font-black text-slate-800">
              عنوان الإشعار (يظهر بالخط العريض على شاشة الجوال) <span className="text-rose-600">*</span>
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
              placeholder="مثال: 🔥 تخفيض خاص لمدة 24 ساعة فقط!"
              className="h-11 bg-white font-bold text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-black text-slate-800">
              تفاصيل العرض أو الرسالة <span className="text-rose-600">*</span>
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={500}
              rows={3}
              required
              placeholder="اكتب تفاصيل العرض هنا (مثال: تم تخفيض أسعار جميع الكروت لمدة 24 ساعة، افتح التطبيق واشترِ الآن!)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeAdminCopy}
              onChange={(e) => setIncludeAdminCopy(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>إرسال نسخة تجريبية لجوال المدير أيضاً للتأكد من وصول الإشعار</span>
          </label>

          <Button
            type="submit"
            disabled={sendBroadcastMutation.isPending || !title.trim() || !body.trim()}
            className="h-11 w-full bg-gradient-to-r from-[#04162f] via-blue-800 to-blue-700 text-sm font-black text-white shadow-lg shadow-blue-950/15 hover:opacity-95 active:scale-[0.99] cursor-pointer"
          >
            <Send className="ml-2 h-4 w-4" />
            {sendBroadcastMutation.isPending
              ? "جارٍ إرسال الإشعار لجميع العملاء…"
              : "إرسال الإشعار الترويجي لجميع العملاء الآن 📢"}
          </Button>
        </div>

        {/* Live Lockscreen Preview */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-[#071c3b] to-slate-900 p-4 text-white shadow-inner h-full flex flex-col justify-between">
            <div>
              <p className="mb-3 flex items-center gap-1.5 text-[11px] font-black text-amber-300">
                <BellRing className="h-3.5 w-3.5" />
                معاينة شكل الإشعار على شاشة جوال العميل:
              </p>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md shadow-lg">
                <div className="flex items-center justify-between text-[10px] text-blue-200 mb-1.5">
                  <span className="flex items-center gap-1.5 font-black text-white">
                    <img
                      src="/icon-192.png"
                      alt="الشامل"
                      className="h-4 w-4 rounded-sm object-cover"
                    />
                    الشامل لخدمات الإنترنت
                  </span>
                  <span>الآن</span>
                </div>
                <p className="text-xs font-black text-white leading-snug">
                  {title.trim() || "🔥 عنوان العرض سيظهر هنا…"}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-200">
                  {body.trim() || "تفاصيل الإعلان أو تخفيض الـ 24 ساعة ستظهر للعميل هنا فور الإرسال."}
                </p>
              </div>
            </div>

            <p className="mt-3 text-[10px] text-blue-200/80 leading-relaxed">
              💡 عند ضغط العميل على هذا الإشعار في جواله، يفتح له التطبيق مباشرة على صفحة الباقات والأسعار المخفّضة!
            </p>
          </div>
        </div>
      </form>

      {/* Recent Campaigns Log */}
      {stats && stats.recentCampaigns.length > 0 && (
        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="mb-3 flex items-center gap-1.5 text-xs font-black text-slate-800">
            <Clock className="h-4 w-4 text-blue-600" />
            سجل آخر الحملات والإشعارات المرسلة:
          </h3>
          <div className="space-y-2">
            {stats.recentCampaigns.slice(0, 5).map((camp) => (
              <div
                key={camp.id}
                className="flex flex-col gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 truncate">{camp.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-1">{camp.body}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 text-[10px] font-black">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900">
                    <CheckCircle2 className="h-3 w-3" />
                    وصل لـ {camp.deliveredPushCount} جهاز
                  </span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-blue-900">
                    {camp.totalCustomersNotified} عميل
                  </span>
                  <span className="text-slate-500 font-mono">
                    {new Date(camp.createdAt).toLocaleDateString("ar-YE", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
