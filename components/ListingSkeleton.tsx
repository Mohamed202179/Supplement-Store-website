// هيكل تحميل لقوائم المنتجات والبحث: القايمة client-only (فلاتر من الـURL)،
// فقبل ما الكتالوج يوصل كانت الصفحة فراغ أبيض 50vh — على اتصال بطيء العميل
// بيحس إن الصفحة فاضية/واقعة. الهيكل بنفس شبكة الكروت (٨ = أول «حمّل المزيد»)
// فمفيش قفزة تخطيط لما المنتجات تظهر.
export default function ListingSkeleton({ lang }: { lang: string }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{lang === "ar" ? "جاري تحميل المنتجات…" : "Loading products…"}</span>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="animate-pulse rounded-2xl border border-neutral-100 bg-white p-3">
            <div className="aspect-square rounded-xl bg-neutral-100" />
            <div className="mt-3 h-3 w-3/4 rounded bg-neutral-100" />
            <div className="mt-2 h-3 w-1/2 rounded bg-neutral-100" />
            <div className="mt-3 h-9 rounded-xl bg-neutral-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
