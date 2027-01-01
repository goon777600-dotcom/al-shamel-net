import { useState, useMemo } from "react";
import { Bell, CheckCheck, Gift, AlertTriangle, Megaphone, Receipt, X, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function CustomerNotificationsBell() {
  const [open, setOpen] = useState(false);
  const utils = trpc.useUtils();

  const { data: items = [], isLoading } = trpc.notifications.getMyNotifications.useQuery(
    { limit: 30 },
    {
      refetchInterval: 45000,
      refetchOnWindowFocus: true,
    }
  );

  const markReadMutation = trpc.notifications.markMyAsRead.useMutation({
    onSuccess: () => void utils.notifications.getMyNotifications.invalidate(),
  });

  const markAllMutation = trpc.notifications.markAllMyAsRead.useMutation({
    onSuccess: () => void utils.notifications.getMyNotifications.invalidate(),
  });

  const unreadCount = useMemo(() => items.filter((n: any) => !n.isRead).length, [items]);

  const handleOpen = () => {
    setOpen(true);
  };

  const getVisualMeta = (n: any) => {
    const title = String(n.title || "");
    if (title.includes("هدية") || title.includes("🎁")) {
      return { icon: Gift, box: "bg-purple-100 text-purple-700", card: "border-purple-200 bg-purple-50/40" };
    }
    if (title.includes("خلل") || title.includes("صيانة") || title.includes("⚠️") || title.includes("تنبيه")) {
      return { icon: AlertTriangle, box: "bg-amber-100 text-amber-800", card: "border-amber-300 bg-amber-50/50" };
    }
    if (title.includes("عرض") || title.includes("🔥") || title.includes("🎉")) {
      return { icon: Megaphone, box: "bg-rose-100 text-rose-700", card: "border-rose-200 bg-rose-50/40" };
    }
    if (title.includes("سداد") || title.includes("سند") || title.includes("إيداع")) {
      return { icon: Receipt, box: "bg-emerald-100 text-emerald-700", card: "border-emerald-200 bg-emerald-50/40" };
    }
    return { icon: Bell, box: "bg-blue-100 text-blue-700", card: "border-blue-100 bg-white" };
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`relative flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-black shadow-xs transition active:scale-95 cursor-pointer select-none ${
          unreadCount > 0
            ? "border-rose-300 bg-gradient-to-r from-rose-50 to-amber-50 text-rose-900 hover:border-rose-400"
            : "border-blue-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
        }`}
        title="إشعاراتي (الهدايا والعروض والتنبيهات)"
      >
        <Bell className={`h-4 w-4 ${unreadCount > 0 ? "text-rose-600 animate-pulse" : "text-blue-700"}`} />
        <span className="hidden sm:inline">إشعاراتي</span>
        {unreadCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-black text-white shadow-xs">
            {unreadCount}
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-w-lg max-h-[85vh] overflow-y-auto p-5">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="text-right text-base font-black text-slate-950 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Bell className="h-4 w-4" />
                </span>
                <span>صندوق إشعاراتي ({items.length})</span>
              </DialogTitle>
              {unreadCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={markAllMutation.isPending}
                  onClick={() => markAllMutation.mutate()}
                  className="h-8 text-[11px] font-black border-emerald-200 text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                >
                  <CheckCheck className="ml-1 h-3.5 w-3.5" /> تحديد الكل كمقروء
                </Button>
              )}
            </div>
            <DialogDescription className="text-right text-xs text-slate-500">
              تصلك هنا تلقائياً إشعارات الهدايا، العروض، التذكير بالسداد، وتنبيهات الصيانة والخلل الفني.
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <Bell className="mx-auto mb-2 h-8 w-8 text-slate-400" />
              <p className="text-sm font-black text-slate-800">لا توجد إشعارات حتى الآن</p>
              <p className="mt-1 text-xs text-slate-500">
                أي هدية أو عرض جديد أو تنبيه صيانة سيظهر لك هنا فوراً.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 mt-2">
              {items.map((n: any) => {
                const v = getVisualMeta(n);
                const Icon = v.icon;
                return (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (!n.isRead) markReadMutation.mutate({ id: n.id });
                    }}
                    className={`rounded-2xl border p-3.5 transition ${
                      !n.isRead ? `${v.card} ring-1 ring-blue-300/60 shadow-xs cursor-pointer` : "border-slate-200 bg-white opacity-85"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className={`rounded-xl p-2 shrink-0 ${v.box}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-black text-xs sm:text-sm text-slate-950">{n.title}</p>
                          {!n.isRead && (
                            <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
                              جديد
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">{n.content}</p>
                        <p className="mt-1.5 text-[10px] text-slate-400 font-mono">
                          {new Date(n.createdAt).toLocaleString("ar-YE")}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} className="text-xs font-bold cursor-pointer">
              <X className="ml-1 h-3.5 w-3.5" /> إغلاق
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
