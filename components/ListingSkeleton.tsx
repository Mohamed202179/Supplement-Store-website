// هيكل تحميل لقوائم المنتجات والبحث: القايمة client-only (فلاتر من الـURL)،
// فقبل ما الكتالوج يوصل كانت الصفحة فراغ أبيض 50vh — على اتصال بطيء العميل
// بيحس إن الصفحة فاضية/واقعة. الهيكل بنفس شبكة الكروت (٨ = أول «حمّل المزيد»)
// فمفيش قفزة تخطيط لما المنتجات تظهر.
export default function ListingSkeleton({ lang }: { lang: string }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{lang === "ar" ? "جاري تحميل المنتجات…" : "Loading products…"}</span>
      <div aria-hidden="true">
        {/* شريط فلاتر/ترتيب هيكلي بنفس ارتفاع الشريط الفعلي */}
        <div className="mb-4 flex items-center gap-2">
          <div className="h-10 w-24 animate-pulse rounded-lg bg-neutral-100" />
          <div className="ms-auto h-10 w-36 animate-pulse rounded-lg bg-neutral-100" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-2xl border border-neutral-100 bg-white p-3">
              {/* نسبة بصرية الكارت الفعلية 314/270 وجسم أطول محجوز */}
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
