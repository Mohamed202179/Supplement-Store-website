import type { Metadata } from "next";

// عنوان تبويب مخصص للصفحة بدل عنوان الرئيسية العام، وnoindex زي ما كان.
export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const ar = params.lang !== "en";
  return {
    title: ar ? "حسابي | ديلي دوز" : "My account | Daily Dose",
    robots: { index: false, follow: false },
  };
}
export default function AccountLayout({ children }: { children: React.ReactNode }) { return children; }
