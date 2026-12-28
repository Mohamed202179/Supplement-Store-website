// هيكل تحميل صفحة الباندل: الضغطة على كارت كانت بتسيب الصفحة القديمة
// ساكنة بلا مؤشر لحد ما الرد يوصل. نفس تقسيمة الصفحة (صورة + تفاصيل)
// فمفيش قفزة تخطيط، والهيدر/الفوتر ثابتين من الـlayout اللي فوق.
export default function Loading({ params }: { params?: { lang: string } }) {
  // Next 14 ما بيمررش params لهيكل التحميل وقت prerender: وقتها النسختين
  // موجودين وCSS بيخفي اللي مش بلغة الصفحة (display:none بره شجرة الإتاحة).
  const ar = params?.lang !== "en";
  return (
    <div className="container-x py-6" aria-busy="true" aria-live="polite">
      {params ? (
        <span className="sr-only">{ar ? "جاري التحميل…" : "Loading…"}</span>
      ) : (
        <>
          <style>{"html[lang='en'] .dd-load-ar{display:none}html[lang='ar'] .dd-load-en{display:none}"}</style>
          <span className="sr-only dd-load-ar">جاري التحميل…</span>
          <span className="sr-only dd-load-en" lang="en">Loading…</span>
        </>
      )}
      <div className="grid gap-8 md:grid-cols-2" aria-hidden="true">
        <div className="aspect-square w-full animate-pulse rounded-2xl bg-neutral-100" />
        <div className="space-y-4">
          <div className="h-4 w-1/4 animate-pulse rounded bg-neutral-100" />
          <div className="h-9 w-3/4 animate-pulse rounded bg-neutral-100" />
          <div className="h-4 w-full animate-pulse rounded bg-neutral-100" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-neutral-100" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-neutral-100" />
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-neutral-100" />)}
          </div>
        </div>
      </div>
    </div>
  );
}
