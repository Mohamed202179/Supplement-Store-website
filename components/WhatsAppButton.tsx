import { MessageCircle } from "lucide-react";
import { waLink } from "@/lib/whatsapp";
export default function WhatsAppButton({ number, lang = "ar" }: { number: string; lang?: string }) {
  return (
    <a href={waLink(number)} target="_blank" rel="noopener noreferrer" aria-label={lang === "ar" ? "كلمنا واتساب" : "Chat on WhatsApp"} className="wa-pulse fixed bottom-20 end-4 z-30 flex transition active:scale-90 hover:scale-110 h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg md:bottom-6">
      <MessageCircle />
    </a>
  );
}
