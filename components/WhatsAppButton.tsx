import { MessageCircle } from "lucide-react";
import { waLink } from "@/lib/whatsapp";
export default function WhatsAppButton({ number, lang = "ar" }: { number: string; lang?: string }) {
  if (!waLink(number)) return null;
  return (
    // على الديسكتوب الزرار في جهة البداية (عكس سهم «عرض الكل» اللي في جهة
    // النهاية) وبمسافة آمنة من الحافة والأسفل، فما يغطيش السهم ولا ركن
    // الهيرو عند أول الشاشة (فحص 2026-12-27). على الموبايل الشريط السفلي
    // فيه واتساب أصلًا والزرار العائم مخفي تحته (dd-dock.css) زي ما هو.
    <a href={waLink(number)} target="_blank" rel="noopener noreferrer" aria-label={lang === "ar" ? "كلمنا واتساب" : "Chat on WhatsApp"} className="wa-pulse fixed bottom-20 end-4 z-30 flex transition active:scale-90 hover:scale-110 h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg md:bottom-[max(1.5rem,env(safe-area-inset-bottom))] md:end-auto md:start-6">
      <MessageCircle />
    </a>
  );
}
