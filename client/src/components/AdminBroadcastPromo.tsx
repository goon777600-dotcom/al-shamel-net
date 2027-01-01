import { useState, useEffect } from "react";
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
  CalendarClock,
  Power,
  MessageCircle,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

type TemplateCategory = "friday" | "ramadan" | "offers" | "technical";

interface PromoTemplate {
  id: string;
  category: TemplateCategory;
  badge: string;
  title: string;
  body: string;
}

const PROMO_TEMPLATES: PromoTemplate[] = [
  // 1. Friday & Duas
  {
    id: "friday_blessed",
    category: "friday",
    badge: "🕌 دعاء صباح الجمعة",
    title: "🕌 جمعة مباركة من الشامل لخدمات الإنترنت",
    body: "اللهم في يوم الجمعة اكتب لعملائنا الكرام الرزق الواسع، والشفاء العاجل، والفرج القريب، وبارك لهم في أهاليهم وأعمالهم. لا تنسوا سورة الكهف والصلاة على النبي ﷺ 🤲",
  },
  {
    id: "friday_kahf",
    category: "friday",
    badge: "📿 تذكير الكهف والصلاة على النبي",
    title: "✨ نور ما بين الجمعتين",
    body: "تذكير لطيف من الشامل: قراءة سورة الكهف والإكثار من الصلاة على الحبيب محمد ﷺ في يوم الجمعة المبارك. جمعة طيبة ومباركة للجميع 🌿",
  },
  {
    id: "friday_asr",
    category: "friday",
    badge: "🌅 ساعة استجابة (عصر الجمعة)",
    title: "🤲 ساعة إجابة لا تفوّتها",
    body: "آخر ساعة من عصر يوم الجمعة فيها ساعة لا يوافقها عبد مسلم يسأل الله شيئاً إلا أعطاه إياه — اذكرونا ومن تحبون في دعواتكم. تقبل الله منا ومنكم 🌙",
  },
  {
    id: "rizq_dua",
    category: "friday",
    badge: "🌿 دعاء تيسير الرزق",
    title: "🌿 دعاء الصباح والبركة في الرزق",
    body: "اللهم ارزقنا رزقاً حلالاً طيباً مباركاً فيه، وبارك لنا في يومنا وأهلنا وأعمالنا، واكفنا بحلالك عن حرامك. يوم سعيد ومبارك من فريق الشامل ✨",
  },

  // 2. Ramadan & Eid
  {
    id: "ramadan_welcome",
    category: "ramadan",
    badge: "🌙 تهنئة شهر رمضان",
    title: "🌙 مبارك عليكم شهر رمضان الكريم!",
    body: "تتقدم إدارة الشامل لخدمات الإنترنت بأطيب التهاني بمناسبة حلول شهر رمضان المبارك، أعاده الله علينا وعليكم بالخير واليمن والبركات وتقبل صيامكم وقيامكم 🤲✨",
  },
  {
    id: "ramadan_iftar",
    category: "ramadan",
    badge: "🌅 دعاء قبل الإفطار",
    title: "🌙 تذكير بدعاء الصائم قبل الإفطار",
    body: "دعوة الصائم عند فطره لا تُرد! اللهم لك صمنا وعلى رزقك أفطرنا، ذهب الظمأ وابتلت العروق وثبت الأجر إن شاء الله. تقبل الله طاعاتكم من الشامل نت 🤲",
  },
  {
    id: "ramadan_last10",
    category: "ramadan",
    badge: "✨ العشر الأواخر",
    title: "✨ نفحات العشر الأواخر وليلة القدر",
    body: "اللهم إنك عفو تحب العفو فاعفُ عنا — اغتنموا هذه الليالي المباركة بالذكر والدعاء. نسأل الله أن يكتب لنا ولكم أجر ليلة القدر 🌙",
  },
  {
    id: "eid_offer",
    category: "ramadan",
    badge: "🎉 تهنئة العيد + عرض",
    title: "🎉 عيدكم مبارك وعساكم من عواده!",
    body: "كل عام وأنتم بألف خير من أسرة الشامل لخدمات الإنترنت! وبمناسبة العيد السعيد تابعوا عروضنا الخاصة والمميزة داخل التطبيق الآن 🎁✨",
  },

  // 3. Offers & Ads
  {
    id: "price_drop_24h",
    category: "offers",
    badge: "🔥 تخفيض 24 ساعة",
    title: "🔥 عرض خاص لمدة 24 ساعة فقط!",
    body: "بشرى سارة من الشامل نت! تم تخفيض أسعار باقات وكروت الإنترنت لمدة 24 ساعة فقط — سارع بالشراء من محفظتك الآن قبل انتهاء العرض!",
  },
  {
    id: "topup_gift",
    category: "offers",
    badge: "🎁 هدية شحن",
    title: "🎁 هدية مجانية عند شحن محفظتك اليوم!",
    body: "اشحن محفظتك اليوم في تطبيق الشامل واحصل على رصيد هدية مجاني! افتح التطبيق وارفع طلب الشحن الآن.",
  },
  {
    id: "new_packages",
    category: "offers",
    badge: "⚡ باقات جديدة",
    title: "⚡ باقات جديدة ومميزة في الشامل نت!",
    body: "أضفنا باقات إنترنت جديدة بأسعار منافسة وسرعة عالية — افتح تطبيق الشامل الآن وتصفح أحدث الكروت!",
  },
  {
    id: "important_notice",
    category: "offers",
    badge: "📢 تنبيه للعملاء",
    title: "📢 تنبيه هام من إدارة الشامل",
    body: "عملاءنا الكرام، نود إعلامكم بالتحديثات الجديدة في الشبكة — نتمنى لكم تجربة إنترنت سريعة ومستقرة دائماً. للتواصل: 777600474",
  },

  // 4. Technical & Maintenance Alerts
  {
    id: "tech_maintenance",
    category: "technical",
    badge: "🔧 خلل فني / صيانة طارئة",
    title: "⚠️ تنبيه فني: صيانة طارئة في الشبكة",
    body: "عملاءنا الكرام، يوجد حالياً خلل فني طارئ / صيانة مؤقتة في الشبكة وجارٍ العمل على حلها بأسرع وقت ممكن. نعتذر عن أي انقطاع ونشكركم لتفهمكم.",
  },
  {
    id: "tech_slowdown",
    category: "technical",
    badge: "🐢 بطء مؤقت من المزود",
    title: "⚡ تنبيه فني بخصوص سرعة الإنترنت",
    body: "عملاءنا الأعزاء، نلاحظ حالياً بطئاً مؤقتاً من الخط الرئيسي، وفريق الصيانة يتابع معالجته ليعود الإنترنت بكامل سرعته خلال وقت قصير بإذن الله.",
  },
  {
    id: "tech_restored",
    category: "technical",
    badge: "✅ عودة الخدمة للعمل",
    title: "✅ تم إصلاح الخلل الفني وعادت الشبكة!",
    body: "بشرى لعملائنا الكرام: تم الانتهاء من أعمال الصيانة وإصلاح الخلل الفني بنجاح، وشبكة الشامل نت تعمل الآن بكامل كفاءتها وسرعتها المعتادة 🌹",
  },
];

const FRIDAY_TIME_PRESETS = [
  { label: "9:30 صباحاً (الكهف والجمعة)", hour: 9, minute: 30 },
  { label: "11:00 صباحاً (قبل الصلاة)", hour: 11, minute: 0 },
  { label: "4:30 عصراً (ساعة الاستجابة)", hour: 16, minute: 30 },
];

export default function AdminBroadcastPromo() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [includeAdminCopy, setIncludeAdminCopy] = useState(true);
  const [activeCategory, setActiveCategory] = useState<TemplateCategory>("friday");

  // Friday Auto-Dua Scheduler State
  const [fridayHour, setFridayHour] = useState(9);
  const [fridayMinute, setFridayMinute] = useState(30);

  const {
    data: stats,
    refetch,
    isFetching,
  } = trpc.pushNotifications.getBroadcastStats.useQuery();

  const {
    data: fridaySchedule,
    refetch: refetchFridaySchedule,
  } = trpc.pushNotifications.getFridaySchedule.useQuery();

  useEffect(() => {
    if (fridaySchedule) {
      setFridayHour(fridaySchedule.yemenHour);
      setFridayMinute(fridaySchedule.yemenMinute);
    }
  }, [fridaySchedule]);

  const updateFridayMutation = trpc.pushNotifications.updateFridaySchedule.useMutation({
    onSuccess: (updated) => {
      toast.success(
        updated.isEnabled
          ? `🕌 تم تفعيل دعاء الجمعة التلقائي! سيُرسل كل جمعة الساعة ${formatYemenTime(updated.yemenHour, updated.yemenMinute)} بتوقيت اليمن.`
          : "⏸️ تم إيقاف الإرسال التلقائي لدعاء الجمعة مؤقتاً."
      );
      void refetchFridaySchedule();
    },
    onError: (err) => {
      toast.error(err.message || "تعذر حفظ إعدادات دعاء الجمعة التلقائي.");
    },
  });

  const sendBroadcastMutation = trpc.pushNotifications.sendBroadcast.useMutation({
    onSuccess: (res) => {
      toast.success(
        `📢 تم إرسال الإشعار بنجاح! وصل فوراً إلى ${res.deliveredPushCount} جهاز على شاشة القفل، وداخل التطبيق لـ ${res.totalCustomersNotified} عميل.`
      );
      setTitle("");
      setBody("");
      void refetch();
    },
    onError: (err) => {
      toast.error(err.message || "تعذر إرسال الإشعار الجماعي. حاول مرة أخرى.");
    },
  });

  const formatYemenTime = (hour: number, minute: number) => {
    const suffix = hour >= 12 ? "مساءً / عصراً" : "صباحاً";
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    const minStr = String(minute).padStart(2, "0");
    return `${h12}:${minStr} ${suffix}`;
  };

  const handleApplyTemplate = (tpl: PromoTemplate) => {
    setTitle(tpl.title);
    setBody(tpl.body);
    toast.info(`تم تعبئة قالب «${tpl.badge}» — يمكنك تعديل النص أو الإرسال مباشرة.`);
  };

  const handleToggleFridayAuto = () => {
    const nextEnabled = !fridaySchedule?.isEnabled;
    updateFridayMutation.mutate({
      isEnabled: nextEnabled,
      yemenHour: fridayHour,
      yemenMinute: fridayMinute,
    });
  };

  const handleChangeFridayPreset = (hour: number, minute: number) => {
    setFridayHour(hour);
    setFridayMinute(minute);
    updateFridayMutation.mutate({
      isEnabled: fridaySchedule?.isEnabled ?? true,
      yemenHour: hour,
      yemenMinute: minute,
    });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (cleanTitle.length < 2) {
      toast.error("يرجى كتابة عنوان للإشعار.");
      return;
    }
    if (cleanBody.length < 4) {
      toast.error("يرجى كتابة نص الإشعار.");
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

  const filteredTemplates = PROMO_TEMPLATES.filter((t) => t.category === activeCategory);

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
                مركز الإشعارات الجماعية (أدعية · عروض · تنبيهات فنية)
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-900 border border-amber-300">
                📢 تواصل فوري
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 font-medium">
              أرسل دعاء يوم الجمعة وتهاني رمضان أو أعلن عن تخفيض الأسعار لتصل برنة واهتزاز إلى هواتف عملائك فوراً.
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

      {/* Automatic Weekly Friday Dua Scheduler Box */}
      <div
        className={`mb-5 rounded-2xl border p-4 transition ${
          fridaySchedule?.isEnabled
            ? "border-emerald-300 bg-gradient-to-l from-emerald-50 via-white to-teal-50/70 shadow-sm"
            : "border-slate-200 bg-slate-50/70"
        }`}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`rounded-2xl p-2.5 shadow-sm shrink-0 ${
                fridaySchedule?.isEnabled
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-black text-slate-950">
                  🕌 دعاء الجمعة التلقائي كل أسبوع (بتوقيت اليمن)
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                    fridaySchedule?.isEnabled
                      ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {fridaySchedule?.isEnabled ? "✅ مفعّل تلقائياً" : "⏸️ متوقف"}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-600 leading-relaxed">
                {fridaySchedule?.isEnabled
                  ? `يرسل السيرفر تلقائياً دعاءً جميلاً متجدّداً كل يوم جمعة الساعة ${formatYemenTime(fridayHour, fridayMinute)} بدون أي تدخل منك.`
                  : "فعّل هذا الخيار ليرسل التطبيق تلقائياً دعاءً وتذكيراً مباركاً لجميع عملائك كل يوم جمعة."}
              </p>
              {fridaySchedule?.lastSentDateYemen && (
                <p className="mt-1 text-[11px] font-bold text-emerald-700">
                  ✓ آخر إرسال تلقائي كان بتاريخ: {fridaySchedule.lastSentDateYemen}
                </p>
              )}
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={handleToggleFridayAuto}
            disabled={updateFridayMutation.isPending}
            className={`h-9 px-4 text-xs font-black shrink-0 cursor-pointer transition active:scale-95 ${
              fridaySchedule?.isEnabled
                ? "bg-rose-600 hover:bg-rose-700 text-white"
                : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
            }`}
          >
            <Power className="ml-1.5 h-3.5 w-3.5" />
            {updateFridayMutation.isPending
              ? "جارٍ الحفظ…"
              : fridaySchedule?.isEnabled
              ? "إيقاف التلقائي"
              : "تشغيل دعاء الجمعة التلقائي 🕌"}
          </Button>
        </div>

        {/* Time Selector Presets */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
          <span className="text-[11px] font-black text-slate-700">⏰ وقت الإرسال يوم الجمعة:</span>
          {FRIDAY_TIME_PRESETS.map((preset) => {
            const isSelected = fridayHour === preset.hour && fridayMinute === preset.minute;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={updateFridayMutation.isPending}
                onClick={() => handleChangeFridayPreset(preset.hour, preset.minute)}
                className={`rounded-xl border px-3 py-1 text-[11px] font-black transition cursor-pointer ${
                  isSelected
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Categorized Quick Templates Library */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-xs font-black text-slate-800">
            <Sparkles className="h-4 w-4 text-amber-500" />
            مكتبة القوالب الجاهزة بضغطة زر (يمكنك التعديل قبل الإرسال):
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-black">
            <button
              type="button"
              onClick={() => setActiveCategory("friday")}
              className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeCategory === "friday"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-emerald-50"
              }`}
            >
              🕌 الجمعة والأدعية
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("ramadan")}
              className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeCategory === "ramadan"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-indigo-50"
              }`}
            >
              🌙 رمضان والأعياد
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("offers")}
              className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeCategory === "offers"
                  ? "bg-amber-500 text-slate-950 shadow-xs"
                  : "text-slate-700 hover:bg-amber-50"
              }`}
            >
              🔥 العروض والإعلانات
            </button>
            <button
              type="button"
              onClick={() => setActiveCategory("technical")}
              className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                activeCategory === "technical"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-rose-800 hover:bg-rose-50"
              }`}
            >
              ⚠️ خلل فني وصيانة
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {filteredTemplates.map((tpl) => (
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
              placeholder="اختر قالباً من الأعلى أو اكتب عنوانك هنا..."
              className="h-11 bg-white font-bold text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-black text-slate-800">
              نص الدعاء أو العرض <span className="text-rose-600">*</span>
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={500}
              rows={3}
              required
              placeholder="اكتب الدعاء أو التهنئة أو تفاصيل العرض هنا..."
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
            <span>إرسال نسخة لجوال المدير أيضاً للتأكد من وصول الإشعار</span>
          </label>

          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              type="submit"
              disabled={sendBroadcastMutation.isPending || !title.trim() || !body.trim()}
              className="h-11 flex-1 bg-gradient-to-r from-[#04162f] via-blue-800 to-blue-700 text-sm font-black text-white shadow-lg shadow-blue-950/15 hover:opacity-95 active:scale-[0.99] cursor-pointer"
            >
              <Send className="ml-2 h-4 w-4" />
              {sendBroadcastMutation.isPending
                ? "جارٍ إرسال الإشعار لجميع العملاء…"
                : "إرسال الإشعار لجميع العملاء الآن 📢"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!title.trim() || !body.trim()}
              onClick={() => {
                const msg = `🌐 *شبكة الشامل لخدمات الإنترنت*\n*${title.trim()}*\n${body.trim()}`;
                try {
                  navigator.clipboard?.writeText(msg);
                  toast.success("تم نسخ الرسالة وجاهزة للنشر عبر الواتساب!");
                } catch {}
                window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
              }}
              className="h-11 border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 text-xs font-black cursor-pointer"
            >
              <MessageCircle className="ml-1.5 h-4 w-4 text-emerald-700" /> إرسال / نسخ للواتساب
            </Button>
          </div>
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
                  {title.trim() || "🕌 عنوان الدعاء أو العرض سيظهر هنا…"}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-200">
                  {body.trim() || "نص التذكير أو التهنئة أو العرض الترويجي سيظهر للعميل بهذا الشكل الجميل."}
                </p>
              </div>
            </div>

            <p className="mt-3 text-[10px] text-blue-200/80 leading-relaxed">
              💡 نصيحة: التنويع بين دعاء الجمعة المبارك والعروض الحقيقية يجعل عملاءك يحبّون إشعارات الشامل ويبقونها مفعّلة دائماً.
            </p>
          </div>
        </div>
      </form>

      {/* Recent Campaigns Log */}
      {stats && stats.recentCampaigns.length > 0 && (
        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="mb-3 flex items-center gap-1.5 text-xs font-black text-slate-800">
            <Clock className="h-4 w-4 text-blue-600" />
            سجل آخر الإشعارات المرسلة (يدوية وتلقائية):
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
