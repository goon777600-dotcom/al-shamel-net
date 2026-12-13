import { useState, useEffect } from "react";
import { BellRing, Flame, ShieldCheck, Smartphone, Wallet, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";

const SNOOZE_STORAGE_KEY = "shamel_push_prompt_snooze_until";
const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

function detectIosSafariNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    (navigator as any).standalone === true;
  return isIos && !isStandalone;
}

interface PushNotificationPromptProps {
  forceOpen?: boolean;
  onCloseForceOpen?: () => void;
}

export default function PushNotificationPrompt({
  forceOpen = false,
  onCloseForceOpen,
}: PushNotificationPromptProps) {
  const { isSupported, permission, isSubscribed, loading, subscribe } = usePushNotifications();
  const [autoOpen, setAutoOpen] = useState(false);
  const [isIosBrowser, setIsIosBrowser] = useState(false);

  useEffect(() => {
    setIsIosBrowser(detectIosSafariNonStandalone());
  }, []);

  // Automatically open a lightweight prompt 2 seconds after entry (only if not subscribed, not denied, and not snoozed in the last 24h)
  useEffect(() => {
    if (isSubscribed || permission === "denied") {
      setAutoOpen(false);
      return;
    }

    const canShow = isSupported || isIosBrowser;
    if (!canShow) return;

    let isSnoozed = false;
    try {
      const until = Number(localStorage.getItem(SNOOZE_STORAGE_KEY) || "0");
      if (until > Date.now()) {
        isSnoozed = true;
      }
    } catch {}

    if (isSnoozed) return;

    const timer = window.setTimeout(() => {
      setAutoOpen(true);
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [isSupported, isIosBrowser, isSubscribed, permission]);

  const isVisible = !isSubscribed && (forceOpen || autoOpen);

  if (!isVisible) return null;

  const handleClose = (snooze = true) => {
    setAutoOpen(false);
    onCloseForceOpen?.();
    if (snooze) {
      try {
        localStorage.setItem(SNOOZE_STORAGE_KEY, String(Date.now() + SNOOZE_DURATION_MS));
      } catch {}
    }
  };

  const handleEnable = async () => {
    const ok = await subscribe();
    if (ok) {
      handleClose(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-3 backdrop-blur-xs animate-in fade-in duration-200 sm:items-center sm:p-4"
      onClick={() => handleClose(true)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-amber-300/35 bg-white shadow-2xl shadow-blue-950/35 animate-in slide-in-from-bottom-6 duration-300"
      >
        {/* Top Royal Header */}
        <div className="relative overflow-hidden bg-gradient-to-l from-[#04162f] via-[#0a3670] to-[#1152a3] px-5 pb-5 pt-5 text-white">
          <div className="pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full border border-amber-300/20" />
          <div className="pointer-events-none absolute -bottom-10 right-6 h-24 w-24 rounded-full bg-amber-400/10 blur-xl" />

          <button
            type="button"
            onClick={() => handleClose(true)}
            aria-label="إغلاق"
            className="absolute left-3 top-3 rounded-full bg-white/10 p-1.5 text-blue-100 hover:bg-white/20 hover:text-white cursor-pointer transition"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="relative flex items-center gap-3.5 pl-8">
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-amber-300/45 bg-amber-400/20 text-amber-300 shadow-lg">
              {!isSupported && isIosBrowser ? (
                <Smartphone className="h-6 w-6" />
              ) : (
                <BellRing className="h-6 w-6 animate-bounce" />
              )}
              <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-75" />
                <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-amber-400" />
              </span>
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-300/15 px-2.5 py-0.5 text-[10px] font-black text-amber-200">
                الشامل لخدمات الإنترنت
              </span>
              <h3 className="mt-1 text-base font-black leading-snug text-white sm:text-lg">
                {!isSupported && isIosBrowser
                  ? "فعّل إشعارات الشامل على الآيفون 📲"
                  : "فعّل إشعارات الشامل الفورية 🔔"}
              </h3>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {!isSupported && isIosBrowser ? (
            <div className="space-y-3">
              <p className="text-xs font-bold leading-relaxed text-slate-600">
                لتصلك تنبيهات قبول الشحن والرصيد والعروض الحصرية مباشرة على شاشة قفل الآيفون:
              </p>
              <div className="space-y-2 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs font-bold text-slate-800">
                <p>
                  <span className="ml-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-700 text-[10px] font-black text-white">
                    1
                  </span>
                  اضغط على زر المشاركة (<span className="font-black text-blue-700">⬆️</span>) في أسفل متصفح Safari.
                </p>
                <p>
                  <span className="ml-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-700 text-[10px] font-black text-white">
                    2
                  </span>
                  اختر <span className="font-black text-slate-950">«إضافة إلى الشاشة الرئيسية»</span> ثم افتح التطبيق من الأيقونة واضغط تفعيل الإشعارات.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => handleClose(true)}
                className="h-11 w-full bg-[#04162f] text-xs font-black text-white hover:bg-blue-900 cursor-pointer"
              >
                حسناً، فهمت ✓
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 3 Crisp Practical Benefits (Balances, Offers, Fast Updates) */}
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3">
                  <span className="rounded-xl bg-emerald-600 p-2 text-white shrink-0">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-black text-slate-900">تنبيه فوري بالرصيد والشحن</p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                      يصلك إشعار مباشرةً لحظة قبول طلب شحن محفظتك أو إضافة رصيد جديد.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-100 bg-amber-50/60 p-3">
                  <span className="rounded-xl bg-amber-500 p-2 text-slate-950 shrink-0">
                    <Flame className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-black text-slate-900">عروض وتخفيضات حصرية</p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                      كن أول من يستفيد من تخفيضات الـ 24 ساعة والهدايا المجانية.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/60 p-3">
                  <span className="rounded-xl bg-blue-600 p-2 text-white shrink-0">
                    <Zap className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-black text-slate-900">باقات جديدة وتنبيهات مهمة</p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                      كل جديد في باقات وخدمات الشامل نت يصلك فورياً على شاشة هاتفك.
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <Button
                  type="button"
                  onClick={() => void handleEnable()}
                  disabled={loading}
                  className="h-12 w-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-sm font-black text-white shadow-lg shadow-emerald-600/25 hover:opacity-95 active:scale-[0.98] cursor-pointer transition"
                >
                  <BellRing className="ml-2 h-4 w-4" />
                  {loading ? "جاري التفعيل…" : "نعم، فعّل الإشعارات الآن 🔔"}
                </Button>

                <button
                  type="button"
                  onClick={() => handleClose(true)}
                  className="w-full py-2 text-center text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer transition"
                >
                  لاحقاً
                </button>
              </div>

              <p className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                آمن وخفيف — ويمكنك إيقافه في أي وقت من إعداداتك
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Compact pulsing bell icon in the header for logged-in customers who haven't enabled notifications yet.
 * Automatically disappears once notifications are active.
 */
export function HeaderPushBellButton({ onClick }: { onClick: () => void }) {
  const { isSupported, isSubscribed, permission } = usePushNotifications();
  const [isIosBrowser, setIsIosBrowser] = useState(false);

  useEffect(() => {
    setIsIosBrowser(detectIosSafariNonStandalone());
  }, []);

  if (isSubscribed || permission === "denied" || (!isSupported && !isIosBrowser)) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title="فعّل إشعارات الجوال الفورية"
      aria-label="تفعيل الإشعارات"
      className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-blue-200 bg-white text-blue-800 shadow-sm transition hover:border-blue-400 hover:bg-blue-50 active:scale-95 cursor-pointer"
    >
      <BellRing className="h-4 w-4" />
      <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-80" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500 ring-2 ring-white" />
      </span>
    </button>
  );
}
