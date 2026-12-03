import { useState, useEffect } from "react";
import { BellRing, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";

const DISMISS_KEY = "shamel_push_banner_dismissed";

export default function PushNotificationBanner() {
  const { isSupported, permission, isSubscribed, loading, subscribe } = usePushNotifications();
  const [dismissed, setDismissed] = useState(false);
  const [isIosSafariBrowser, setIsIosSafariBrowser] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") {
        setDismissed(true);
      }
    } catch {}

    if (typeof window !== "undefined") {
      const ua = navigator.userAgent || "";
      const isIos = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia?.("(display-mode: standalone)")?.matches ||
        (navigator as any).standalone === true;
      setIsIosSafariBrowser(isIos && !isStandalone);
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  };

  // Already enabled or dismissed for this session -> stay completely out of the way
  if (isSubscribed || dismissed) {
    return null;
  }

  // If browser explicitly denied permission, don't nag on the main store page
  if (permission === "denied") {
    return null;
  }

  // Case 1: iPhone/iPad opened in Safari tab (needs Add to Home Screen for iOS Web Push)
  if (!isSupported && isIosSafariBrowser) {
    return (
      <div
        dir="rtl"
        className="mt-4 relative overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-l from-blue-50 via-white to-indigo-50/70 p-3.5 shadow-sm"
      >
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إغلاق التنبيه"
          className="absolute left-2.5 top-2.5 rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer transition"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pl-6">
          <div className="rounded-xl bg-blue-600 p-2.5 text-white shadow-sm shrink-0">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-950">
              📲 لتفعيل إشعارات الشامل على الآيفون
            </p>
            <p className="mt-1 text-[11px] font-bold leading-relaxed text-slate-600">
              اضغط على زر المشاركة (<span className="font-black text-blue-700">⬆️</span>) أسفل الشاشة ثم اختر{" "}
              <span className="font-black text-slate-900">«إضافة إلى الشاشة الرئيسية»</span> وافتح التطبيق من الأيقونة لتصلك تنبيهات الرصيد والهدايا فوراً.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // If not supported on this browser at all, render nothing
  if (!isSupported) {
    return null;
  }

  // Case 2: Supported browser (Android Chrome, Desktop, Installed iOS PWA) -> one-tap enable!
  return (
    <div
      dir="rtl"
      className="mt-4 relative overflow-hidden rounded-2xl border border-blue-900/15 bg-gradient-to-l from-[#062147] via-[#0a3670] to-[#0d4a96] p-4 text-white shadow-lg shadow-blue-950/15"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="إغلاق التنبيه"
        className="absolute left-2.5 top-2.5 rounded-full p-1 text-blue-200/80 hover:bg-white/10 hover:text-white cursor-pointer transition"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pl-6 sm:pl-7">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-amber-300/40 bg-amber-400/20 p-2.5 text-amber-300 shadow-inner shrink-0">
            <BellRing className="h-5 w-5 animate-bounce" />
          </div>
          <div>
            <p className="text-sm font-black text-white">
              فعّل إشعارات شاشة الجوال الفورية 🔔
            </p>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-blue-100">
              لتصلك رنة وتنبيه مباشر عند قبول طلب الشحن أو إضافة رصيد أو هدية مجانية لمحفظتك.
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => void subscribe()}
          disabled={loading}
          className="bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs h-10 px-4 shadow-md shadow-amber-500/20 shrink-0 cursor-pointer transition"
        >
          <BellRing className="ml-1.5 h-4 w-4" />
          {loading ? "جاري التفعيل..." : "تفعيل الإشعارات الآن"}
        </Button>
      </div>
    </div>
  );
}
