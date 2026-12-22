// نفس الصفحة الرئيسية الحقيقية، بمسودة الأدمن. لو مفيش مسودة (حد فتح اللينك
// من بره الأدمن) بترندر الصفحة المحفوظة زي ما هي.
import { HomeView } from "@/components/HomeView";
import { readPreviewDraft } from "@/lib/preview";

export const dynamic = "force-dynamic";

export default function PreviewHome({ params }: { params: { lang: string } }) {
  return <HomeView lang={params.lang} preview={readPreviewDraft()} />;
}
