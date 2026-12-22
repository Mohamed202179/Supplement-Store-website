// إطار المعاينة: نفس إطار الموقع بالحرف، بس بمسودة المالك اللي لسه ما اتحفظتش.
// الصفحة دي مش مربوطة بأي لينك في الموقع، وبتتفتح بس جوه الأدمن، وممنوع على
// محركات البحث تفتحها.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SiteLayout from "@/components/SiteLayout";
import { readPreviewDraft } from "@/lib/preview";
import { isLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  title: "معاينة",
};

export default function PreviewLayout({ children, params }: { children: React.ReactNode; params: { lang: string } }) {
  if (!isLang(params.lang)) notFound();
  const draft = readPreviewDraft();
  return <SiteLayout lang={params.lang} draft={draft} preview>{children}</SiteLayout>;
}
