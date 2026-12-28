// هيكل تحميل صفحة الباكدجات (force-dynamic): مؤشر فوري بدل سكون الصفحة
// القديمة، بنفس روح هيكل القوائم — عنوان وكروت — فمفيش قفزة تخطيط.
export default function Loading({ params }: { params?: { lang: string } }) {
  // Next 14 ما بيمررش params لهيكل التحميل وقت prerender: وقتها النسختين
  // موجودين وCSS بيخفي اللي مش بلغة الصفحة (display:none بره شجرة الإتاحة).
  const ar = params?.lang !== "en";
  return (
    <div className="container-x py-6" aria-busy="true" aria-live="polite">
      {/* رسالة بلغة الصفحة بس: html lang بيحسم أي نسخة تظهر/تتقرا. */}
      {params ? (
        <span className="sr-only">{ar ? "جاري التحميل…" : "Loading…"}</span>
      ) : (
        <>
          <style>{"html[lang='en'] .dd-load-ar{display:none}html[lang='ar'] .dd-load-en{display:none}"}</style>
          <span className="sr-only dd-load-ar">جاري التحميل…</span>
          <span className="sr-only dd-load-en" lang="en">Loading…</span>
        </>
      )}
      <div aria-hidden="true">
        <div className="mb-6 h-9 w-52 animate-pulse rounded bg-neutral-100" />
        {/* كاروسيل هيكلي: كارت واحد 84vw/380px بارتفاع الكارت الفعلي الأدنى */}
        <div className="flex gap-4 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div key={i} className="min-h-[555px] w-[84vw] max-w-[380px] shrink-0 animate-pulse rounded-2xl border border-neutral-100 bg-white p-3">
              <div className="aspect-[314/270] rounded-xl bg-neutral-100" />
              <div className="mt-3 h-3 w-3/4 rounded bg-neutral-100" />
              <div className="mt-2 h-3 w-1/2 rounded bg-neutral-100" />
              <div className="mt-2 h-3 w-2/3 rounded bg-neutral-100" />
              <div className="mt-3 h-11 rounded-xl bg-neutral-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
