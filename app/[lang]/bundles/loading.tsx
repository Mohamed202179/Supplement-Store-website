// هيكل تحميل صفحة الباكدجات (force-dynamic): مؤشر فوري بدل سكون الصفحة
// القديمة، بنفس روح هيكل القوائم — عنوان وكروت — فمفيش قفزة تخطيط.
export default function Loading() {
  return (
    <div className="container-x py-6" aria-busy="true" aria-live="polite">
      {/* رسالة بلغة الصفحة بس: html lang بيحسم أي نسخة تظهر/تتقرا. */}
      <style>{"html[lang='en'] .dd-load-ar{display:none}html[lang='ar'] .dd-load-en{display:none}"}</style>
      <span className="sr-only dd-load-ar">جاري التحميل…</span>
      <span className="sr-only dd-load-en" lang="en">Loading…</span>
      <div aria-hidden="true">
        <div className="mb-6 h-9 w-52 animate-pulse rounded bg-neutral-100" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-2xl border border-neutral-100 bg-white p-3">
              <div className="aspect-square rounded-xl bg-neutral-100" />
              <div className="mt-3 h-3 w-3/4 rounded bg-neutral-100" />
              <div className="mt-2 h-3 w-1/2 rounded bg-neutral-100" />
              <div className="mt-3 h-9 rounded-xl bg-neutral-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
