import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { MessageCircle, Copy, Check, Users, Gift, Share2 } from "lucide-react";
import { toast } from "sonner";

const OFFICIAL_APP_URL = "https://al-shamel-net.onrender.com";

export default function WhatsAppShareCard() {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  const { data: refStats } = trpc.referrals.getMyStats.useQuery(undefined, {
    enabled: Boolean(user),
  });

  if (!user) return null;

  const baseUrl =
    typeof window !== "undefined" &&
    window.location.origin.startsWith("https://") &&
    !window.location.hostname.includes("localhost")
      ? window.location.origin
      : OFFICIAL_APP_URL;

  const inviteLink = `${baseUrl}/?ref=${user.id}`;
  const referralsCount = refStats?.referralsCount ?? 0;

  const buildShareText = () =>
    [
      "🌐 *الشامل لخدمات الإنترنت* ⚡",
      "",
      "اشترِ كروت الإنترنت واشحن محفظتك بكل سهولة من جوالك 24 ساعة بدون مشوار!",
      "🎁 افتح حسابك الآن عبر رابطي واستمتع بأسرع خدمة وأفضل العروض:",
      inviteLink,
    ].join("\n");

  const handleShareWhatsApp = () => {
    const encoded = encodeURIComponent(buildShareText());
    window.open(`https://wa.me/?text=${encoded}`, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteLink);
      } else {
        const temp = document.createElement("textarea");
        temp.value = inviteLink;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      setCopied(true);
      toast.success("تم نسخ رابط الدعوة الخاص بك! يمكنك لصقه وإرساله لأصدقائك.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("تعذر نسخ الرابط، يمكنك مشاركته مباشرة عبر زر واتساب.");
    }
  };

  return (
    <Card
      dir="rtl"
      className="mt-6 overflow-hidden border border-emerald-200/90 bg-gradient-to-l from-emerald-50 via-white to-teal-50/70 p-4 shadow-md shadow-emerald-950/5 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-3 text-white shadow-md shrink-0">
            <Share2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-slate-950 sm:text-base">
                شارك تطبيق الشامل مع أصدقائك عبر واتساب 🤝
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-900">
                <Users className="h-3 w-3" />
                دعواتك المسجّلة: {referralsCount}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
              أرسل رابط الدعوة الخاص بك لأصدقائك أو مجموعات الواتساب ليشتركوا بسهولة — وكل صديق يفتح حساباً عبر رابطك يُسجّل باسمك لدى الإدارة للحصول على الهدايا والمكافآت!
            </p>
            {referralsCount > 0 && (
              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-black text-emerald-800">
                <Gift className="h-3.5 w-3.5 text-emerald-600" />
                رائع! لقد ساهم رابطك في انضمام {referralsCount} {referralsCount === 1 ? "صديق" : "أصدقاء"} حتى الآن.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            onClick={handleShareWhatsApp}
            className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs h-10 px-4 shadow-md shadow-emerald-600/20 cursor-pointer transition"
          >
            <MessageCircle className="ml-1.5 h-4 w-4" />
            مشاركة عبر واتساب 📲
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleCopyLink}
            className="border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-50 font-black text-xs h-10 px-3 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="ml-1.5 h-4 w-4 text-emerald-600" /> تم النسخ
              </>
            ) : (
              <>
                <Copy className="ml-1.5 h-4 w-4" /> نسخ الرابط
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
}
