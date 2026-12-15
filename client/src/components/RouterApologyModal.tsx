import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MessageCircle, ShieldCheck, Wrench } from "lucide-react";

const ADMIN_WHATSAPP = "967777600474";

interface RouterApologyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  packageName?: string;
  customerName?: string | null;
  customerPhone?: string | null;
  message?: string;
}

export default function RouterApologyModal({
  open,
  onOpenChange,
  packageName,
  customerName,
  customerPhone,
  message,
}: RouterApologyModalProps) {
  const handleWhatsAppSupport = () => {
    const lines = [
      "مرحباً إدارة الشامل نت،",
      packageName
        ? `حاولت شراء باقة (${packageName}) لكن خدمة التفعيل التلقائي في صيانة مؤقتة حالياً.`
        : "حاولت شراء باقة عبر التطبيق لكن خدمة التفعيل التلقائي في صيانة مؤقتة حالياً.",
      customerName ? `الاسم: ${customerName}` : "",
      customerPhone ? `الهاتف/الحساب: ${customerPhone}` : "",
      "أرجو مساعدتي وتزويدي بالكرت وشكراً لكم.",
    ].filter(Boolean);

    window.open(
      `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(lines.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-md overflow-hidden p-0 border-amber-200/80 shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-l from-[#04162f] via-[#0a3670] to-[#1152a3] px-6 py-6 text-center text-white">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl border border-amber-300/40 bg-amber-400/20 text-amber-300 shadow-lg">
            <Wrench className="h-8 w-8" />
          </div>
          <DialogTitle className="text-xl font-black text-white">
            نعتذر منك عميلنا العزيز
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs font-bold text-amber-200">
            خدمة التفعيل التلقائي في صيانة أو تحديث مؤقت حالياً
          </DialogDescription>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6 text-center">
          {packageName && (
            <div className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-black text-blue-900">
              الباقة المطلوبة: {packageName}
            </div>
          )}

          <p className="text-sm font-bold leading-relaxed text-slate-700">
            {message ||
              "تعذر إتمام التفعيل التلقائي للكرت في هذه اللحظة لأن اتصال الشبكة يخضع لصيانة أو تحديث مؤقت لتقديم خدمة أفضل لكم."}
          </p>

          {/* Reassurance Box */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-right">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="text-xs leading-relaxed text-emerald-950">
              <p className="font-black">تطمّن تماماً — رصيدك محفوظ 100% ✅</p>
              <p className="mt-0.5 font-medium text-emerald-800">
                لم يتم خصم أي ريال من محفظتك ولم يتم إصدار أي كرت، يمكنك المحاولة بعد قليل أو مراسلتنا عبر واتساب لنخدمك فوراً.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              onClick={handleWhatsAppSupport}
              className="h-11 w-full bg-emerald-600 hover:bg-emerald-700 text-xs font-black text-white shadow-lg shadow-emerald-600/20 cursor-pointer active:scale-[0.98] transition"
            >
              <MessageCircle className="ml-2 h-4 w-4" />
              تواصل معنا عبر واتساب (777600474)
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 w-full border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              حسناً، سأحاول بعد قليل
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
