import type { Metadata } from "next";
import { NOINDEX, shareMeta } from "@/lib/seo";
import type { Lang } from "@/lib/types";

// تبويب/بوكمارك الأدمن كان بياخد عنوان ووصف الرئيسية حرفيًا. عنوان خاص
// بلغة الصفحة + og/canonical كاملة، وnoindex زي ما هو.
export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const lang: Lang = params.lang === "en" ? "en" : "ar";
  const ar = lang === "ar";
  return {
    ...shareMeta(lang, ar ? "الأدمن | ديلي دوز" : "Admin | Daily Dose", ar ? "إدارة موقع ديلي دوز" : "Daily Dose site admin", "admin"),
    ...NOINDEX,
  };
}
export default function AdminLayout({ children }: { children: React.ReactNode }) { return children; }
