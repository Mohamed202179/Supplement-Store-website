// هيكل تحميل صفحة الآراء (force-dynamic): مؤشر فوري بدل سكون الصفحة
// القديمة، عنوان وكروت آراء بنفس تقسيمة الصفحة فمفيش قفزة تخطيط.
export default function Loading({ params }: { params?: { lang: string } }) {
  // Next 14 ما بيمررش params لهيكل التحميل وقت prerender: وقتها النسختين
  // موجودين وCSS بيخفي اللي مش بلغة الصفحة (display:none بره شجرة الإتاحة).
  const ar = params?.lang !== "en";
  return (
    <section className="dd-rev" aria-busy="true" aria-live="polite"><div className="dd-rev-in">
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
        <div className="mb-3 h-9 w-64 animate-pulse rounded bg-neutral-100" />
        <div className="mb-8 h-4 w-80 max-w-full animate-pulse rounded bg-neutral-100" />
        <div className="dd-rev-grid">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="animate-pulse rounded-2xl border border-neutral-100 bg-white p-5">
              <div className="h-3 w-1/3 rounded bg-neutral-100" />
              <div className="mt-4 h-3 w-full rounded bg-neutral-100" />
              <div className="mt-2 h-3 w-5/6 rounded bg-neutral-100" />
              <div className="mt-4 h-3 w-1/4 rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      </div>
    </div></section>
  );
}
