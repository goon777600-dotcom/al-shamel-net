import { useState, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const { data: publicKeyData } = trpc.pushNotifications.getPublicKey.useQuery(undefined, {
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const subscribeMutation = trpc.pushNotifications.subscribe.useMutation();
  const unsubscribeMutation = trpc.pushNotifications.unsubscribe.useMutation();
  const sendTestMutation = trpc.pushNotifications.sendTest.useMutation();

  // Check support and current subscription status on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    const supported =
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setIsSupported(supported);

    if (supported) {
      setPermission(Notification.permission);

      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => {
          setIsSubscribed(Boolean(sub));
        })
        .catch(() => {
          setIsSubscribed(false);
        });
    }
  }, []);

  const subscribe = useCallback(async () => {
    if (!isSupported) {
      toast.error("متصفحك الحالي لا يدعم إشعارات الويب المباشرة. يرجى استخدام متصفح حديث مثل Chrome.");
      return false;
    }

    if (!publicKeyData?.publicKey) {
      toast.error("تعذر تحميل مفتاح خادم الإشعارات. يرجى المحاولة لاحقاً.");
      return false;
    }

    setLoading(true);
    try {
      // 1. Request browser notification permission
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== "granted") {
        if (perm === "denied") {
          toast.error("تم رفض إذن الإشعارات من إعدادات المتصفح. يمكنك تفعيله من إعدادات الموقع بالجوال.");
        }
        setLoading(false);
        return false;
      }

      // 2. Ensure Service Worker is registered and ready
      const registration = await navigator.serviceWorker.ready;

      // Check if already subscribed
      let sub = await registration.pushManager.getSubscription();

      if (!sub) {
        // Subscribe to PushManager
        const applicationServerKey = urlBase64ToUint8Array(publicKeyData.publicKey);
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey as any,
        });
      }

      // 3. Save subscription to backend
      const subJson = sub.toJSON();
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
        throw new Error("بيانات معرّف الجهاز غير مكتملة");
      }

      await subscribeMutation.mutateAsync({
        endpoint: subJson.endpoint,
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth,
        userAgent: navigator.userAgent,
      });

      setIsSubscribed(true);
      toast.success("تم تفعيل إشعارات شاشة الجوال بنجاح! ستصلك التنبيهات الفورية أولاً بأول.");
      return true;
    } catch (err: any) {
      console.error("[usePushNotifications] Subscription error:", err);
      toast.error(err?.message || "تعذر إكمال تفعيل الإشعارات. يرجى المحاولة مجدداً.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported, publicKeyData, subscribeMutation]);

  const unsubscribe = useCallback(async () => {
    if (!isSupported) return false;

    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await unsubscribeMutation.mutateAsync({ endpoint });
      }
      setIsSubscribed(false);
      toast.success("تم إيقاف إشعارات هذا الجهاز.");
      return true;
    } catch (err: any) {
      console.error("[usePushNotifications] Unsubscribe error:", err);
      toast.error("حدث خطأ أثناء إلغاء التفعيل.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [isSupported, unsubscribeMutation]);

  const sendTestNotification = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sendTestMutation.mutateAsync();
      if (res.sentCount > 0) {
        toast.success("تم إرسال إشعار تجريبي إلى جوالك الآن! تفقد شاشة هاتفك 📲");
      } else {
        toast.info("تم الإرسال، ولكن لم يتم العثور على أجهزة مسجلة مفعلة. اضغط 'تفعيل الإشعارات' أولاً.");
      }
      return true;
    } catch (err: any) {
      console.error("[usePushNotifications] Test push error:", err);
      toast.error("تعذر إرسال الإشعار التجريبي.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [sendTestMutation]);

  return {
    isSupported,
    permission,
    isSubscribed,
    loading: loading || subscribeMutation.isPending || unsubscribeMutation.isPending || sendTestMutation.isPending,
    subscribe,
    unsubscribe,
    sendTestNotification,
  };
}
