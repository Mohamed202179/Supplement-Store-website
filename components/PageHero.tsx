// عنوان صفحات المعلومات (شحن/أسئلة/تواصل/من نحن…).
// قرار المالك 2026-12-28: البانر الرمادي الفاضي يتشال لو مفيش صورة —
// الشريط اللوني الكبير بعنوان بس كان شكله «موقع ناقص». من غير صورة:
// عنوان عادي نضيف على خلفية الصفحة. لو اتضافت صورة للصفحة بعدين،
// البانر بيرجع بالصورة نفسها مش شريط فاضي.
export default function PageHero({ title, sub, image }: { title: string; sub?: string; image?: string }) {
  if (image) {
    return (
      <section className="relative overflow-hidden bg-brand-darker py-12 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" loading="eager" decoding="async" />
        <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
        <div className="container-x relative">
          <h1 className="text-3xl font-black sm:text-4xl">{title}</h1>
          {sub && <p className="mt-2 max-w-xl text-white/80">{sub}</p>}
        </div>
      </section>
    );
  }
  return (
    <section className="container-x pt-10">
      <h1 className="text-3xl font-black text-neutral-900 sm:text-4xl">{title}</h1>
      {sub && <p className="mt-2 max-w-xl text-neutral-500">{sub}</p>}
    </section>
  );
}
