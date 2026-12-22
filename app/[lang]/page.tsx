// الصفحة الرئيسية: العرض نفسه في components/HomeView.tsx — عشان المعاينة تقدر
// ترندر نفس الصفحة بمسودة الأدمن من غير أي كتابة في القاعدة.
import { HomeView } from "@/components/HomeView";

export default async function Home({ params }: { params: { lang: string } }) {
  return <HomeView lang={params.lang} />;
}
