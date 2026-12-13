import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Wifi,
  Home,
  Sun,
  MapPin,
  MessageCircle,
  RadioTower,
  Phone,
} from "lucide-react";

const ADMIN_WHATSAPP = "967777600474";

interface ServiceCardItem {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  badge: string;
  whatsappIntro: string;
  icon: typeof Wifi;
  accentBg: string;
  accentBorder: string;
  iconBg: string;
  badgeClass: string;
  buttonClass: string;
}

const NETWORK_SERVICES: ServiceCardItem[] = [
  {
    id: "weak_signal",
    title: "الإنترنت ضعيف أو متقطع عندك؟",
    description:
      "لا تتردد بالتواصل معنا فوراً — فريق الشامل يتابع خطك ويعالج ضعف الإشارة بأسرع وقت لتستمتع بتصفح مستقر.",
    actionLabel: "إبلاغ عن ضعف الإشارة",
    badge: "دعم سريع",
    whatsappIntro: "مرحباً إدارة الشامل نت، أعاني من ضعف أو تقطع في الإنترنت وأرجو المساعدة.",
    icon: Wifi,
    accentBg: "from-sky-50/90 via-white to-blue-50/50",
    accentBorder: "border-blue-200/80",
    iconBg: "bg-blue-600 text-white",
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
    buttonClass: "bg-blue-700 hover:bg-blue-800 text-white",
  },
  {
    id: "home_boost",
    title: "الإشارة بعيدة وتريد تقويتها في منزلك؟",
    description:
      "نوفر لك أفضل حلول توصيل وتقوية شبكة الإنترنت داخل منزلك أو مجلسك لتصلك الإشارة قوية وثابتة في كل الغرف.",
    actionLabel: "طلب تقوية إشارة للمنزل",
    badge: "تقوية منزلية",
    whatsappIntro: "مرحباً إدارة الشامل نت، الإشارة بعيدة عن منزلي وأرغب في تقويتها وتوصيلها للبيت.",
    icon: Home,
    accentBg: "from-emerald-50/90 via-white to-teal-50/50",
    accentBorder: "border-emerald-200/80",
    iconBg: "bg-emerald-600 text-white",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    buttonClass: "bg-emerald-600 hover:bg-emerald-700 text-white",
  },
  {
    id: "solar_network_maintenance",
    title: "قسم صيانة أجهزة الطاقة الشمسية والشبكات",
    description:
      "يتوفر لدينا قسم متخصص لصيانة أجهزة الطاقة الشمسية (الإنفرترات والمنظمات) وصيانة أجهزة شبكات الإنترنت بأعلى جودة وإتقان.",
    actionLabel: "تواصل مع قسم الصيانة",
    badge: "صيانة متخصصة ☀️",
    whatsappIntro:
      "مرحباً مركز الشامل، أرغب بالتواصل مع قسم صيانة أجهزة الطاقة الشمسية وأجهزة شبكات الإنترنت.",
    icon: Sun,
    accentBg: "from-amber-50/90 via-white to-orange-50/50",
    accentBorder: "border-amber-200/90",
    iconBg: "bg-amber-500 text-slate-950",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    buttonClass: "bg-amber-500 hover:bg-amber-600 text-slate-950",
  },
  {
    id: "coverage_request",
    title: "منطقتك خارج التغطية؟ اطلب وصول الشبكة",
    description:
      "إذا كانت منطقتك أو حارتك بعيدة عن التغطية وترغب بوصول شبكة الشامل إليكم، تواصل معنا وأرسل موقعك لندرس تغطيتها.",
    actionLabel: "طلب تغطية لمنطقتي",
    badge: "توسيع التغطية",
    whatsappIntro:
      "مرحباً إدارة الشامل نت، منطقتنا خارج التغطية حالياً وأرغب بطلب وصول وتوسيع شبكة الشامل لمنطقتنا.",
    icon: MapPin,
    accentBg: "from-violet-50/80 via-white to-purple-50/50",
    accentBorder: "border-violet-200/80",
    iconBg: "bg-violet-600 text-white",
    badgeClass: "bg-violet-100 text-violet-900 border-violet-200",
    buttonClass: "bg-violet-700 hover:bg-violet-800 text-white",
  },
];

export default function NetworkServicesSection({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();

  const openWhatsAppService = (item: ServiceCardItem) => {
    const userLine = user
      ? `\nالاسم: ${user.name || "عميل الشامل"}${user.email ? `\nالرقم/الحساب: ${user.email}` : ""}`
      : "";
    const text = encodeURIComponent(`${item.whatsappIntro}${userLine}`);
    window.open(`https://wa.me/${ADMIN_WHATSAPP}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  return (
    <section
      dir="rtl"
      aria-label="خدمات الشبكة والصيانة"
      className={compact ? "mt-8" : "mb-6"}
    >
      <Card className="overflow-hidden border border-blue-200/80 bg-white/95 p-5 shadow-lg shadow-blue-950/5 sm:p-6">
        {/* Section Header */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-[#04162f] to-blue-800 p-3 text-amber-300 shadow-md shrink-0">
              <RadioTower className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-black text-blue-800">
                خدمات الشامل الفنية والصيانة
              </span>
              <h2 className="mt-1 text-lg font-black text-slate-950 sm:text-xl">
                الإنترنت ضعيف أو بعيد عن منزلك؟ نحن في خدمتك!
              </h2>
              <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-600">
                اختر الخدمة التي تحتاجها وسنفتح لك محادثة واتساب مباشرة ومجهزة لخدمتك بأسرع وقت.
              </p>
            </div>
          </div>

          <a
            href="tel:+967777600474"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-black text-slate-800 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-900 transition shrink-0"
          >
            <Phone className="h-3.5 w-3.5 text-blue-700" />
            <span dir="ltr">777 600 474</span>
          </a>
        </div>

        {/* 4 Service Cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {NETWORK_SERVICES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-4 shadow-xs transition hover:shadow-md ${item.accentBg} ${item.accentBorder}`}
              >
                <div>
                  <div className="mb-2.5 flex items-start justify-between gap-2">
                    <span className={`rounded-xl p-2.5 shadow-sm shrink-0 ${item.iconBg}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-slate-950 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => openWhatsAppService(item)}
                  className={`mt-4 h-9 w-full text-xs font-black shadow-xs active:scale-[0.98] cursor-pointer transition ${item.buttonClass}`}
                >
                  <MessageCircle className="ml-1.5 h-3.5 w-3.5" />
                  {item.actionLabel}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
