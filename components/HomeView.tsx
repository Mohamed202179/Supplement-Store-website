import { notFound } from "next/navigation";
import Link from "next/link";
import IntentLink from "@/components/IntentLink";
import { ArrowLeft, ArrowRight, Banknote, ShieldCheck, Truck, RotateCcw, MessageCircle } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import CategoryTile from "@/components/CategoryTile";
import HeroShowcase from "@/components/HeroShowcase";
import DdHero from "@/components/DdHero";
import DdCategories from "@/components/DdCategories";
import Counter from "@/components/Counter";
import { store } from "@/lib/data";
import { getSiteContent, getCategoryImages } from "@/lib/site";
import { resolveHeroCta } from "@/lib/heroCta";
import { waLink } from "@/lib/whatsapp";
import { loadBundles } from "@/lib/pricing";
import { discountPercent } from "@/lib/deal";
import { pickVariant } from "@/lib/variantPick";
import BundleCard from "@/components/BundleCard";
import BundleCarousel from "@/components/BundleCarousel";
import DdBrands from "@/components/DdBrands";
import DdStats from "@/components/DdStats";
import DdReviews from "@/components/DdReviews";
import DdAccordion from "@/components/DdAccordion";
import { ddCatHref, BUNDLES_CARD, NEW_ARRIVALS_CARD } from "@/lib/ddCatCards";
import { categoryNameAr } from "@/lib/displayOverrides";
import DdOffer from "@/components/DdOffer";
import { fixPaymentWording } from "@/lib/paymentWording";
import { fixExpiryClaimWording } from "@/lib/claimWording";
import { fillShippingNumbers, fixFreeShippingWording } from "@/lib/shipping";
import { getSitePage } from "@/lib/site";
import { parseQa } from "@/lib/qa";
import { probeWelcomeCouponOnServer } from "@/lib/couponServer";
import { ShieldCheck as ShieldIco, Truck as TruckIco, RotateCcw as RotateIco, MessageCircle as ChatIco } from "lucide-react";
import EditChip from "@/components/EditChip";
import { brand } from "@/lib/brand";
import { isLang, makeTr, goals as G, type TextOverrides } from "@/lib/i18n";
import DdGoals from "@/components/DdGoals";
import DdProductCard from "@/components/DdProductCard";
import { t, money, arDisplayText } from "@/lib/format";
import type { HomeSectionId } from "@/lib/homeSections";

// preview (اختياري): مسودة الأدمن اللي لسه ما اتحفظتش. بتوصل من /preview/{lang}
// بس، ومحدش غير المعاينة بيبعتها، فالصفحة العادية زي ما هي بالحرف.
export async function HomeView({ lang, preview }: { lang: string; preview?: Record<string, string> | null }) {
  if (!isLang(lang)) notFound();
  const site = await getSiteContent(preview);
  const tr = makeTr(site.texts);
  const [cats, best, fresh, all, bundles, catImages] = await Promise.all([
    store.getCategories(),
    store.listProducts({ sort: "best-selling" }),
    store.listProducts({ sort: "created-descending" }),
    store.listProducts({}),
    // ٥ ثواني كاش: الباكدجات الجديدة/المعدّلة تظهر على الرئيسية بسرعة.
    loadBundles(60),
    getCategoryImages(),
  ]);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const heroCta = resolveHeroCta(site.heroCta, lang, cats, site.texts);
  // شريحة «عرض الأسبوع» بتيجي من العرض الشغال في جدول العروض (نفس الجدول اللي
  // بيحدد سعر المنتج والسلة والطلب). السعر والعرض من كتالوج الموقع نفسه،
  // فالشريحة بتعرض نفس الرقم اللي العميل بيدفعه بالحرف. مفيش عرض = مفيش شريحة.
  // العروض الشغالة كلها بترتيب الأكبر خصمًا الأول (قرار المالك: مفيش حد أقصى).
  // التعادل: اللي بيخلص الأول، وبعده بالاسم — ترتيب ثابت مش عشوائي.
  const ddOffers = site.deals.flatMap((deal) => {
    const p = all.items.find((x) => x.id === deal.productId)
      ?? best.items.find((x) => x.id === deal.productId)
      ?? fresh.items.find((x) => x.id === deal.productId);
    if (!p) return [];
    // العرض ممكن يكون على نوع مش أرخص نوع في المنتج (Big man creatine: الأرخص ٤٠٠
    // من غير عرض، والعرض على النوع التاني). فبنبني الكارت من النوع اللي عليه عرض
    // فعلًا وبسعره وسعر قايمته هو — مش من سعر المنتج الأرخص. مفيش نوع عليه عرض
    // = مفيش كارت، ومفيش نسبة مخترعة ولا كارت ٠٪.
    // نوع نافد ما يروّجش في شريحة العرض: أفضل نوع عليه عرض ومتوفر بس.
    const onOffer = (p.variants ?? []).filter((v) => v.onOffer && v.stock > 0 && Number(v.compareAt) > Number(v.price));
    if (onOffer.length) {
      // لو الأرخص نفسه عليه عرض، نفضل على الأرخص زي ما الكارت كان بيعمل قبل كده
      // بالظبط. لو الأرخص من غير عرض (Big man creatine)، ناخد النوع اللي عليه
      // العرض — وأكتره خصمًا لو أكتر من نوع.
      const cheapestVariant = (p.variants ?? []).filter((v) => v.stock > 0).reduce((a, b) => (b.price < a.price ? b : a), onOffer[0]);
      const best = onOffer.includes(cheapestVariant)
        ? cheapestVariant
        : onOffer.reduce((a, b) =>
            discountPercent(Number(b.compareAt), b.price) > discountPercent(Number(a.compareAt), a.price) ? b : a);
      const base = Number(best.compareAt);
      const sale = Number(best.price);
      const pct = discountPercent(base, sale);
      if (pct <= 0) return [];
      const shot = p.variantImages?.[best.id]?.[0] ?? p.image ?? p.images?.[0] ?? "";
      return [{
        name: p.name,
        // ?v= بيفتح صفحة المنتج على نفس النوع اللي في الكارت.
        slug: `${p.slug}?v=${best.id}`,
        image: shot,
        basePrice: base,
        salePrice: sale,
        percent: pct,
        endsAt: deal.endsAt,
      }];
    }
    if (!(p.variants ?? []).some((v) => v.stock > 0)) return [];
    const basePrice = p.compareAt ?? 0;
    const shown = pickVariant(p)?.price ?? p.price;
    // المشطوب p.compareAt بتاع أرخص نوع عمومًا؛ لو الأرخص نافد والمعروض
    // أغلى منه، النسبة هتتقارن بسعر نوع تاني فتطلع خصم مش حقيقي — الشريحة
    // بتتخطى المنتج ده بدل نسبة مخترعة (فحص 2026-12-29).
    if (shown !== p.price) return [];
    const percent = discountPercent(basePrice, shown);
    if (percent <= 0) return [];
    return [{
      name: p.name,
      slug: p.slug,
      image: p.image ?? p.images?.[0] ?? "",
      basePrice,
      salePrice: shown,
      percent,
      endsAt: deal.endsAt,
    }];
  }).sort((a, b) => b.percent - a.percent
    || (a.endsAt ? Date.parse(a.endsAt) : Number.POSITIVE_INFINITY) - (b.endsAt ? Date.parse(b.endsAt) : Number.POSITIVE_INFINITY)
    || a.slug.localeCompare(b.slug));
  // أكبر خصم حقيقي في الكتالوج لشريحة «عرض الأسبوع»: مفيش خصم = الشريحة ما تظهرش.
  // بيتحسب من الأنواع المتوفرة اللي عليها عرض بس، وبمشطوب كل نوع وسعره هو —
  // قبل كده كان مشطوب أرخص نوع عمومًا (حتى لو نافد) بيتقارن بسعر النوع
  // المعروض، فالنسبة ممكن تبقى أكبر/أصغر من أي خصم متوفر فعلًا.
  const ddDealMax = (() => {
    const ds = all.items.flatMap((p) => (p.variants ?? [])
      .filter((v) => v.onOffer && v.stock > 0 && Number(v.compareAt) > Number(v.price))
      .map((v) => discountPercent(Number(v.compareAt), v.price)))
      .filter((d) => d > 0);
    return ds.length ? Math.max(...ds) : null;
  })();
  // منتج حقيقي لشريحة وسط الهيرو لو الكتالوج مفيهوش أي خصم (الأكثر مبيعًا والمتوفّر).
  const ddSpotlightItem = best.items.find((p) => (pickVariant(p)?.price ?? 0) > 0) ?? all.items.find((p) => (pickVariant(p)?.price ?? 0) > 0) ?? null;
  const ddSpotlight = ddSpotlightItem
    ? { name: t(ddSpotlightItem.name, lang), price: money(pickVariant(ddSpotlightItem)?.price ?? ddSpotlightItem.price, lang), href: `/${lang}/products/${ddSpotlightItem.slug}` }
    : null;
  const brands = all.brands;
  // MuscleTech (طلب المالك 2026-12-29): لوجو شفاف متوازن بيتلحق بشريط
  // الماركات ومربوط باسم البراند في الكتالوج، فالضغط عليه يفتح منتجاته زي
  // باقي البراندات. قايمة الأدمن المحفوظة وترتيبها ما بيتلمسوش؛ لو المالك
  // ضاف MuscleTech بنفسه من الأدمن ما بيتكررش، ولو مفيش منتجات للبراند أو
  // الشريط محفوظ فاضي قصدًا ما بيظهرش.
  const MT_LOGO = "/brand-logos/muscletech.svg";
  const mtBrand = brands.find((b) => b.trim().toLowerCase().replace(/\s+/g, "") === "muscletech");
  const mtMapped = Object.values(site.brandLogoBrands).some((b) => b.trim().toLowerCase().replace(/\s+/g, "") === "muscletech");
  const stripLogos = mtBrand && site.brandLogos.length && !mtMapped && !site.brandLogos.includes(MT_LOGO)
    ? [...site.brandLogos, MT_LOGO]
    : site.brandLogos;
  const stripBrands = mtBrand && site.brandLogos.length && !mtMapped
    ? { ...site.brandLogoBrands, [MT_LOGO]: mtBrand }
    : site.brandLogoBrands;
  // أسئلة الصفحة الشائعة نفسها: القسم بيقرا منها، مفيش سؤال بيتألف.
  const faqPage = await getSitePage("faq");
  // FAQ الرئيسية من نفس صفحة الأسئلة: {free}/{flat} بيتحولوا لأرقام الإعدادات
  // زي صفحة FAQ نفسها (SitePage)، بدل ما يظهروا حرفيًا في الأكورديون.
  const faqItems = parseQa(arDisplayText(fixFreeShippingWording(fixExpiryClaimWording(fixPaymentWording(
    fillShippingNumbers(faqPage ? t(faqPage.body, lang) : "", { shippingFlat: site.shippingFlat, freeFrom: site.freeFrom }, lang),
    lang), lang), lang), lang)).slice(0, 4);

  // نافذة عرض الترحيب: بتفتح بس لو فيه كود خصم شغال فعلاً في الكوبونات.
  // الفحص لصلاحية الكوبون بس من غير حد أدنى مصطنع (الفحص القديم بمجموع
  // ١٠٠٠ كان بيخفي النافذة لو حد الكوبون الأدنى أكبر)، والنسبة المعروضة
  // من إعدادات المالك كما هي. فشل الفحص بيخفي النافذة (ما نوعدش بخصم
  // مش مؤكد) وبيتلوّج بوسم واضح بدل الصمت.
  let offer = { code: site.offer.code, percent: site.offer.percent };
  if (offer.code) {
    try {
      const c = await probeWelcomeCouponOnServer(offer.code);
      offer = { code: c.code, percent: site.offer.percent };
    } catch (e) {
      console.error("[dd-offer] welcome coupon probe failed; hiding popup:", e instanceof Error ? e.message : "unknown");
      offer = { code: "", percent: 0 };
    }
  }


  // كل قسم جاهز لوحده، والترتيب والظهور بيجوا من إعدادات المالك.
  // كروت الأقسام: لو المالك حفظ ترتيب/كروت من الأدمن بنستخدمهم بالترتيب المحفوظ،
  // وإلا بنبنيها من أقسام المتجر زي الأول.
  const catBySlug = new Map(cats.map((c) => [c.slug, c]));
  // حل هدف كارت القسم بأي مفتاح: id مباشرة، أو سلاج، أو اسم عربي/إنجليزي، أو لينك كولكشن.
  // كروت الأدمن بتحفظ الهدف بأشكال مختلفة، فبندوّر بكل الاحتمالات عشان العدّاد والصور ما يبقوش صفر.
  const resolveCat = (target: string) => {
    const t = String(target ?? "").trim();
    if (!t) return undefined;
    const bare = t.replace(/^\/+/, "").replace(/^ar\/collections\//, "").replace(/^collections\//, "").replace(/\/+$/, "");
    return (
      cats.find((c) => c.id === t) ??
      cats.find((c) => c.slug === t || c.slug === bare) ??
      cats.find((c) => String((c.name as { ar?: string }).ar ?? "").trim() === t) ??
      cats.find((c) => String((c.name as { en?: string }).en ?? "").trim().toLowerCase() === t.toLowerCase()) ??
      cats.find((c) => c.id === bare) ??
      undefined
    );
  };
  const catCount = (target: string) => {
    const c = resolveCat(target);
    return c ? all.items.filter((p) => p.categoryId === c.id).length : null;
  };
  const catImage = (target: string) => {
    const c = resolveCat(target);
    return catImages[target] || catImages[c?.id ?? ""] || catImages[c?.slug ?? ""] || "";
  };
  // قسم الإكسسوارات: بنلاقيه بالسلاج أو الاسم أو الهدف المحفوظ في كروت الأدمن.
  const accessoriesCat = resolveCat("accessories");
  const accessoriesId = accessoriesCat?.id ?? "";
  const isAccessories = (target: string) =>
    Boolean(accessoriesId) && (resolveCat(target)?.id === accessoriesId || target === "accessories" || target === accessoriesId);
  // صور كارت الإكسسوارات: مختارة يدويًا بترتيب ثابت (طلب المالك).
  // لو أي اسم مش موجود، بنكمّل من باقي منتجات القسم (الأكثر مبيعًا ثم أبجديًا).
  const ACCESSORY_PICK = ["Shdad 8", "Shaker", "Mini protein keychain"];
  const accessoryImgs = (() => {
    if (!accessoriesId) return [] as string[];
    const pool = all.items.filter((p) => p.categoryId === accessoriesId && p.image);
    const picked: string[] = [];
    for (const want of ACCESSORY_PICK) {
      const hit = pool.find((p) => {
        const ar = String(p.name?.ar ?? "").trim().toLowerCase();
        const en = String(p.name?.en ?? "").trim().toLowerCase();
        const w = want.trim().toLowerCase();
        return ar === w || en === w;
      });
      if (hit && hit.image && !picked.includes(hit.image)) picked.push(hit.image);
    }
    const rest = [...pool]
      .sort((a, b) => (Number(b.sold) || 0) - (Number(a.sold) || 0) || String(a.name?.ar ?? "").localeCompare(String(b.name?.ar ?? ""), "ar"))
      .map((p) => p.image!)
      .filter((src) => !picked.includes(src));
    return [...picked, ...rest].slice(0, 3);
  })();
  // صور حركة كارت «Bundles offers»: بتتجاب من منتجات الباكدجات الشغالة نفسها
  // (كل صور المنتجات المختلفة من غير سقف عدد)، فالكارت بيتغيّر لوحده لما المالك يغيّر منتجات أي باكدج.
  // الظاهر في أي لحظة ٦ بس، والباقي بيدخل خانة الضهر واحدة واحدة (DdCategories).
  // مفيش باكدجات أو صور = بنرجع لصور الكارت الأصلية.
  // صور حركة كارت «Bundles offers»: بتتجاب من منتجات الباكدجات الشغالة نفسها.
  // الكارت مابقاش وراه مربع أبيض، فأي صورة مالهاش شفافية (JPEG مثلاً) هتبان مستطيل
  // على لون الكارت. عشان كده بنختار لكل منتج صورة تقدر تكون شفافة (PNG/WebP) —
  // نفس المنتج، مش منتج تاني — ولو مفيش، المنتج بيتشال من الحلقة بدل ما يبان مربع.
  const DD_BUNDLES_ORBIT = (() => {
    const CAN_ALPHA = /\.(png|webp|avif|gif|svg)(\?|$)/i;
    const byId = new Map<string, string[]>();
    const byName = new Map<string, string[]>();
    for (const p of all.items) {
      // كل صور نفس المنتج مرشحة: الأساسية، الجاليري، وصور الأنواع. قبل كده
      // الأساسية بس كانت بتتفحص، فمنتج صورته الأساسية JPEG كان بيختفي من
      // الحلقة حتى لو عنده صورة شفافة في الجاليري أو لصورة نوعه.
      const photos = [
        p.image,
        ...(p.images ?? []),
        ...Object.values(p.variantImages ?? {}).flat(),
      ].filter((u): u is string => !!u);
      if (!photos.length) continue;
      const add = (m: Map<string, string[]>, k?: string) => {
        if (!k) return;
        const arr = m.get(k) ?? [];
        for (const photo of photos) if (!arr.includes(photo)) arr.push(photo);
        m.set(k, arr);
      };
      add(byId, p.id);
      add(byName, p.name?.ar);
      add(byName, p.name?.en);
    }
    const out: string[] = [];
    for (const b of bundles) {
      for (const it of b.items ?? []) {
        const cands = [it.image_url, ...(byId.get(it.product_id) ?? []), ...(byName.get(it.name) ?? [])].filter(
          (u): u is string => !!u,
        );
        const pick = cands.find((u) => CAN_ALPHA.test(u));
        if (pick && !out.includes(pick)) out.push(pick);
      }
    }
    return out.length >= 3
      ? out
      : ["/dd-cards/bundles-tub-1.png", "/dd-cards/bundles-tub-2.png", "/dd-cards/bundles-tub-3.png"];
  })();
  const ddCards = site.ddCatCards.length
    ? site.ddCatCards.map((card) => ({
        href: ddCatHref(lang, card.target),
        // طبقة عرض موقع بس: كروت محفوظة في الأدمن باسم قسم إنجليزي في خانة
        // العربي بتتعرب هنا، والإنجليزي والـPOS زي ما هما.
        label: (lang === "ar" ? categoryNameAr(card.name_ar || card.name_en) : card.name_en || card.name_ar) || card.target,
        count: catCount(card.target),
        img: card.img || catImage(card.target),
        imgs: undefined,
        orbit: card.target === BUNDLES_CARD.target ? DD_BUNDLES_ORBIT : undefined,
      }))
    : [
        // أول كارتين في القسم (طلب المالك): «Bundles offers» ← الباكدجات،
        // و«New arrivals» ← أحدث المنتجات.
        { href: `/${lang}${BUNDLES_CARD.target}`, label: lang === "ar" ? BUNDLES_CARD.name_ar : BUNDLES_CARD.name_en, count: null, img: BUNDLES_CARD.img, orbit: DD_BUNDLES_ORBIT },
        { href: `/${lang}${NEW_ARRIVALS_CARD.target}`, label: lang === "ar" ? NEW_ARRIVALS_CARD.name_ar : NEW_ARRIVALS_CARD.name_en, count: null, img: NEW_ARRIVALS_CARD.img },
        ...cats.map((c) => ({
          href: `/${lang}/collections/${c.slug}`,
          label: t(c.name, lang),
          count: all.items.filter((p) => p.categoryId === c.id).length,
          img: catImages[c.slug] ?? catImages[c.id],
          imgs: undefined,
        })),
      ];

  const sections: Record<HomeSectionId, React.ReactNode> = {
    // براند ديلي دوز بيركب هيرو التصميم الجديد (سلايدر بصور)؛ باقي البراندات زي ما هي.
    hero: brand.slug === "daily_dose" ? (
      <DdHero
        key="hero"
        lang={lang}
        title={t(site.heroTitle, lang)}
        text={t(site.heroText, lang)}
        shopHref={`/${lang}/collections/all`}
        ctaHref={heroCta.href}
        ctaLabel={heroCta.label}
        dealMaxDiscount={ddDealMax}
        dealHref={`/${lang}/collections/all`}
        whatsapp={site.whatsapp}
        offers={ddOffers}
        spotlight={ddSpotlight}
        slides={site.ddSlides}
      />
    ) : (
      <section key="hero" className="relative overflow-hidden bg-brand-darker text-white">
        <div className="blob absolute -end-20 -top-20 h-96 w-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="blob blob-2 absolute -start-24 bottom-0 h-72 w-72 rounded-full bg-brand-accent/20 blur-3xl" />
        <div className="container-x relative grid items-center gap-8 py-14 md:grid-cols-2 md:py-20">
          <div className="hero-in">
            <span className="inline-flex items-center gap-2"><span className="inline-block rounded-full bg-brand-accent px-3 py-1 text-xs font-black text-black">{t(brand.name, lang)}</span><EditChip to="template" label={lang === "ar" ? "اسم المتجر" : "Store name"} /></span>
            <h1 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">{t(site.heroTitle, lang)}</h1>
            <p className="mt-4 max-w-md text-white/75">{t(site.heroText, lang)}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <IntentLink prefetch={false} href={`/${lang}/collections/all`} className="btn btn-accent">{tr("shop", lang)} <Arrow size={18} /></IntentLink>
              <IntentLink prefetch={false} href={heroCta.href} className="btn border border-white/40 text-white hover:bg-white/10">{heroCta.label}</IntentLink>
            </div>
          </div>
          <HeroShowcase>
            {[0, 2, 4].map((o) => (
              <div key={o} className="grid grid-cols-2 gap-3">
                {best.items.slice(o, o + 2).map((p, i) => (
                  <IntentLink prefetch={false} key={p.id} href={`/${lang}/products/${p.slug}`} className={`group block overflow-hidden rounded-2xl bg-white text-neutral-900 shadow-xl ${i === 1 ? "mt-8 float-b" : "float-a"}`}>
                    <div className="aspect-[4/5] bg-neutral-100"><ProductCardImage p={p} priority={o === 0 && i === 0} /></div>
                    <p className="line-clamp-1 p-3 text-sm font-bold">{t(p.name, lang)}</p>
                  </IntentLink>
                ))}
              </div>
            ))}
          </HeroShowcase>
        </div>
      </section>
    ),
    trust: brand.slug === "daily_dose" ? (
      // ديلي دوز: الجمل الأربعة بقت شريط متحرك عريض. نفس الأربع جمل بنفس الأيقونات
      // وبنفس الترتيب، ومكررينها جوّه الشريط عشان اللفة تلف بلا أي قطع.
      // مكانها بقى بعد قسم الأقسام (بيتظبط في آخر الصفحة تحت).
      <section key="trust" className="dd-trust-band border-y">
        <div className="marquee">
          <div className="marquee-track" style={{ animationDuration: "36s" }}>
            {[0, 1].map((copy) => (
              <div key={copy} className="dd-trust-group" aria-hidden={copy > 0}>
                {[0, 1, 2].map((rep) =>
                  // الأيقونات مربوطة بالترتيب اللي المالك كاتبه في «الجمل الأربعة»:
                  // أصالة ← درع، توصيل ← عربية، أسعار ← شارة فلوس (كانت سهم استرجاع)،
                  // دعم ← واتساب. أيقونة السعر بقت ورقة فلوس (المالك اختارها من تلات بدائل).
                  ([[ShieldCheck, "trust1"], [Truck, "trust2"], [Banknote, "trust3"], [MessageCircle, "trust4"]] as const).map(([I, k], idx) => {
                    const Icon = I as typeof ShieldCheck;
                    return (
                      <span key={`${rep}-${k}`} className="dd-trust-item group" aria-hidden={rep > 0}>
                        <Icon size={24} className="text-brand-600 transition duration-300 group-hover:scale-125 group-hover:-rotate-12" />
                        <span>{arDisplayText(t(site.trust[idx], lang) || tr(k as "trust1", lang), lang)}</span>
                        <span className="dd-trust-sep" aria-hidden="true" />
                      </span>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="container-x pb-2"><EditChip to="template" label={lang === "ar" ? "تعديل الجمل دي" : "Edit these"} /></div>
      </section>
    ) : (
      <section key="trust" className="border-b bg-neutral-50">
        <div className="stagger container-x grid grid-cols-2 gap-4 py-5 md:grid-cols-4">
          {[[ShieldCheck, "trust1"], [Truck, "trust2"], [RotateCcw, "trust3"], [MessageCircle, "trust4"]].map(([I, k], idx) => {
            const Icon = I as typeof ShieldCheck;
            return <div key={k as string} className="group flex items-center gap-3 text-sm font-bold"><Icon className="text-brand-600 transition duration-300 group-hover:scale-125 group-hover:-rotate-12" />{arDisplayText(t(site.trust[idx], lang) || tr(k as "trust1", lang), lang)}</div>;
          })}
          <div className="col-span-2 md:col-span-4"><EditChip to="template" label={lang === "ar" ? "تعديل الجمل دي" : "Edit these"} /></div>
        </div>
      </section>
    ),
    // براند ديلي دوز: أقسام بتصميم القالب الجديد (كروت بصور دايرية)، وبيانات المتجر نفسه.
    categories: brand.slug === "daily_dose" ? (
      <DdCategories
        key="categories"
        lang={lang}
        title={tr("collections", lang)}
        linkHref={`/${lang}/collections/all`}
        linkLabel={tr("shopByCat", lang)}
        cards={ddCards}
      />
    ) : (
      <section key="categories" className="container-x mt-12">
        <h2 className="h-section rv mb-5">{tr("shopByCat", lang)}</h2>
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
          {cats.map((c) => (
            <CategoryTile key={c.id} href={`/${lang}/collections/${c.slug}`} img={catImages[c.slug]} label={t(c.name, lang)} lang={lang} tint={c.tint} />
          ))}
        </div>
      </section>
    ),
    best: <Rail key="best" title={tr("bestSellers", lang)} viewAll={tr("viewAll", lang)} href={`/${lang}/collections/all?sort=best-selling`} lang={lang} texts={site.texts} dd={brand.slug === "daily_dose"} items={best.items.slice(0, brand.slug === "daily_dose" ? 4 : 8)} />,
    // ديلي دوز: قسم «حسب هدفك» بقى نسخة القالب (بانر + ستة كروت). باقي البراندات زي ما هي.
    goals: brand.slug === "daily_dose" ? (
      <DdGoals key="goals" lang={lang} availableGoals={Array.from(new Set(all.items.flatMap((p) => p.goals)))} />
    ) : (
      <section key="goals" className="container-x mt-14">
        <h2 className="h-section rv mb-5">{tr("shopByGoal", lang)}</h2>
        <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-5">
          {Object.entries(G).map(([k, v]) => <Link prefetch={false} key={k} href={`/${lang}/collections/all?goal=${k}`} className="lift rounded-xl border-2 border-neutral-200 p-5 text-center font-extrabold transition hover:border-brand-600 hover:bg-brand-50">{v[lang]}</Link>)}
        </div>
      </section>
    ),
    // ديلي دوز: نفس كاروسيل صفحة الباكدجات (كارت 380 على الديسكتوب و328 على الموبايل، ٣ ظاهرين
    // على 1440 وواحد على 390) عشان الكارت ما يتعصرش وصفوف المنتجات تفضل سطر واحد. باقي البراندات زي ما هي.
    bundles: bundles.length > 0 ? (
      brand.slug === "daily_dose" ? (
        <section key="bundles" className="container-x mt-14">
          <div className="dd-hb-head">
            <h2 className="dd-hb-title">{tr("bundlesTitle", lang)}</h2>
            <Link prefetch={false} href={`/${lang}/bundles`} className="dd-hb-link">
              {tr("viewAll", lang).replace(/[←→]/g, "").trim()}<span aria-hidden="true">{lang === "ar" ? "←" : "→"}</span>
            </Link>
          </div>
          <BundleCarousel count={bundles.length} lang={lang}>
            {bundles.map((b, i) => <BundleCard key={b.id} b={b} lang={lang} prefetch={false} />)}
          </BundleCarousel>
        </section>
      ) : (
        <section key="bundles" className="container-x mt-14">
          <div className="mb-5 flex items-end justify-between gap-3">
            <h2 className="h-section rv">{tr("bundlesTitle", lang)}</h2>
            <Link prefetch={false} href={`/${lang}/bundles`} className="rv inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-brand-600 hover:underline">{tr("viewAll", lang).replace(/[←→]/g, "").trim()}<span aria-hidden="true"> {lang === "ar" ? "←" : "→"}</span></Link>
          </div>
          <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4">{bundles.map((b, i) => <BundleCard key={b.id} b={b} lang={lang} prefetch={false} />)}</div>
        </section>
      )
    ) : null,
    // ديلي دوز: شريط الماركات وكروت الأرقام بنسخة القالب (الباقي زي ما هو).
    brands: brand.slug === "daily_dose" ? (
      <DdBrands key="brands" lang={lang}
        logos={stripLogos.filter((src) => { const b = (stripBrands[src] ?? "").trim(); return !b || brands.some((x) => x.toLowerCase() === b.toLowerCase()); })}
        brands={stripBrands} />
    ) : (
      <section key="brands" className="mt-14 bg-brand-darker py-10 text-white">
        <div>
          <p className="rv mb-5 text-center text-sm font-bold text-white/60">{tr("brandL", lang)}</p>
          <div className="marquee"><div className="marquee-track" style={{ animationDuration: "26s" }}>{[0, 1, 2, 3].map((k) => <div key={k} aria-hidden={k > 0} className="dd-brands flex shrink-0 items-center gap-10 pe-10 text-2xl font-black text-white/80">{brands.map((b) => <Link prefetch={false} key={b} href={`/${lang}/collections/all?brand=${encodeURIComponent(b)}`} className="whitespace-nowrap transition hover:text-brand-accent">{b}</Link>)}</div>)}</div></div>
        </div>
      </section>
    ),
    // آراء العملاء: مفيش آراء = مفيش قسم خالص (مش قسم فاضي).
    reviews: brand.slug === "daily_dose" ? (
      <DdReviews key="reviews" lang={lang} reviews={site.reviews} />
    ) : null,
    stats: brand.slug === "daily_dose" ? (
      <DdStats key="stats" stats={site.stats} lang={lang} />
    ) : (
      <section key="stats" className="container-x mt-14">
        <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4">
          {site.stats.map((st, i) => (
            <div key={i} className="lift rounded-2xl bg-brand-darker p-5 text-center text-white">
              <p className="text-3xl font-black text-brand-accent sm:text-4xl"><Counter to={st.value} decimals={st.decimals} suffix={t(st.suffix, lang)} lang={lang} /></p>
              <p className="mt-1 text-sm font-semibold text-white/70">{t(st.label, lang)}</p>
            </div>
          ))}
        </div>
      </section>
    ),
    // «لماذا نحن»: أربع نقاط، كل واحدة حقيقة من بيانات الموقع نفسه.
    whyus: brand.slug === "daily_dose" ? (
      <section key="whyus" className="dd-rev">
        <div className="dd-rev-in">
          <div className="dd-rev-head">
            <div><h2>{lang === "ar" ? "لماذا نحن" : "Why us"}</h2></div>
            <Link prefetch={false} className="dd-rev-link" href={`/${lang}/about`}>{lang === "ar" ? "اعرفنا أكتر" : "About us"} <Arrow size={16} aria-hidden="true" /></Link>
          </div>
          <DdAccordion
            lang={lang}
            items={[
              { q: lang === "ar" ? "منتجات أصلية" : "Authentic products", a: lang === "ar" ? "كل منتج عندنا من موزع معتمد." : "Everything comes from an authorized distributor.", icon: <ShieldIco size={24} strokeWidth={1.8} /> },
              { q: lang === "ar" ? "توصيل لكل المحافظات" : "Delivery nationwide", a: site.shippingFlat > 0 && site.freeFrom > 0 ? (lang === "ar" ? `الشحن ${money(site.shippingFlat, lang)}، ومجاني للطلبات من ${money(site.freeFrom, lang)} بعد الخصومات.` : `Shipping ${money(site.shippingFlat, lang)}, free from ${money(site.freeFrom, lang)} after discounts.`) : (lang === "ar" ? "بنوصّل لكل المحافظات." : "We deliver nationwide."), icon: <TruckIco size={24} strokeWidth={1.8} /> },
              { q: lang === "ar" ? "استرجاع سهل" : "Easy returns", a: lang === "ar" ? "استرجاع خلال ١٤ يوم للمنتج المقفول وبحالته الأصلية." : "Returns within 14 days for a sealed product in its original condition.", icon: <RotateIco size={24} strokeWidth={1.8} /> },
              { q: lang === "ar" ? "استشارة على واتساب" : "Advice on WhatsApp", a: lang === "ar" ? "قولنا هدفك وميزانيتك على واتساب، ونرشحلك اللي ينفعك." : "Tell us your goal and budget on WhatsApp and we recommend what fits.", icon: <ChatIco size={24} strokeWidth={1.8} />, tone: "wa" as const },
            ]}
          />
        </div>
      </section>
    ) : null,
    // «أسئلة بتتكرر»: أول أربع أسئلة من صفحة الأسئلة نفسها، بنفس الأكورديون.
    faq: brand.slug === "daily_dose" && faqItems.length > 0 ? (
      <section key="faq" className="dd-rev">
        <div className="dd-rev-in">
          <div className="dd-rev-head">
            <div><h2>{lang === "ar" ? "أسئلة بتتكرر" : "Common questions"}</h2></div>
            <Link prefetch={false} className="dd-rev-link" href={`/${lang}/faq`}>{lang === "ar" ? "كل الأسئلة" : "All questions"} <Arrow size={16} aria-hidden="true" /></Link>
          </div>
          <DdAccordion lang={lang} items={faqItems.map((f) => ({ q: f.q, a: f.a }))} />
        </div>
      </section>
    ) : null,
    // «وصل حديثًا» اتشال من الرئيسية بطلب المالك، وهيرجع في مكان تاني بعدين —
    // الكود زي ما هو، بس مش بيركب على ديلي دوز دلوقتي. باقي البراندات زي ما هي.
    new: brand.slug === "daily_dose" ? null : <Rail key="new" title={tr("newArrivals", lang)} viewAll={tr("viewAll", lang)} href={`/${lang}/collections/all?sort=created-descending`} lang={lang} texts={site.texts} items={fresh.items.slice(0, 4)} />,
    cta: (
      <section key="cta" className="container-x mt-14">
        <div className="rv grid items-center gap-6 rounded-2xl bg-brand-600 p-8 text-white md:grid-cols-[1fr_auto]">
          <div><h2 className="text-2xl font-black">{t(site.ctaTitle, lang) || (lang === "ar" ? "مش عارف تبدأ منين؟" : "Not sure where to start?")}</h2><p className="mt-1 text-white/80">{t(site.ctaText, lang) || (lang === "ar" ? "كلمنا على واتساب ونرشحلك المنتج المناسب لهدفك." : "Message us on WhatsApp and we'll recommend what fits your goal.")}</p><div className="mt-2"><EditChip to="template" label={lang === "ar" ? "تعديل البلوك ده" : "Edit this block"} /></div></div>
          {waLink(site.whatsapp) && <a href={waLink(site.whatsapp)} className="btn btn-accent dd-wa-btn">{tr("whatsappCta", lang)}</a>}
        </div>
      </section>
    ),
  };

  const visible = site.homeSections.filter((s) => s.visible);
  // ترتيب الصفحة الرئيسية هو ترتيب المالك بالحرف: اللي بيحفظه في شاشة الأقسام
  // هو اللي بيتعرض. مفيش أي قسم بيتحرك من مكانه بكود خاص ببراند — كان فيه
  // استثناءين لديلي دوز (شريط المزايا بعد الأقسام، والآراء بعد الماركات) واتشالوا
  // لأن المالك طلب يحدد هو مكان كل قسم. أي قسم مش ظاهر (زي «وصل حديثًا» عند
  // ديلي دوز) بيترندر فاضي ومش بيزحزح اللي بعده.
  const ordered = visible;
  // نافذة عرض الترحيب بتتغطى في المعاينة: المالك بيشوف الصفحة، مش البوب-أب.
  return <>{ordered.map((s) => sections[s.id])}{brand.slug === "daily_dose" && offer.code && !preview ? <DdOffer lang={lang} percent={offer.percent} image={site.offer.image || undefined} /> : null}</>;
}

import ProductImage from "@/components/ProductImage";
import type { Lang, Product } from "@/lib/types";
// كارت الرئيسية صغير زي كارت القوايم، فبياخد نسخة الكارت (w400/w600)
// مش نسخة صفحة المنتج w1200 اللي كانت بتتنزّل ضعف الحجم على الفاضي.
function ProductCardImage({ p, priority = false }: { p: Product; priority?: boolean }) { return <ProductImage p={p} size="card" priority={priority} className="h-full w-full" />; }
function Rail({ title, viewAll, href, lang, texts, items, dd = false }: { title: string; viewAll: string; href: string; lang: Lang; texts: TextOverrides; items: Product[]; dd?: boolean }) {
  return (
    <section className="container-x mt-14">
      <div className="rv mb-5 flex items-end justify-between"><h2 className="h-section">{title}</h2><Link prefetch={false} href={href} className="inline-flex min-h-11 items-center text-sm font-bold text-brand-600 underline">{viewAll.replace(/[←→]/g, "").trim()}<span aria-hidden="true"> {lang === "ar" ? "←" : "→"}</span></Link></div>
      {dd ? (
        // ديلي دوز: صف واحد بيسحب أفقيًا زي صفوف القالب (سكرول + سناب، من غير شريط تمرير).
        // نفس الكارت ونفس العنوان ولينك «عرض الكل» — الفرق إن مفيش صف تاني تحت.
        // من غير .stagger هنا: الأطفال اللي برة الشاشة أفقيًا مش هياخدوا .in فيفضلوا مخفيين.
        <div className="dd-pc-row" role="region" aria-label={title}>{items.map((p, i) => <DdProductCard key={p.id} p={p} lang={lang} texts={texts} prefetch={false} />)}</div>
      ) : (
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">{items.map((p, i) => <ProductCard key={p.id} p={p} lang={lang} texts={texts} prefetch={false} />)}</div>
      )}
    </section>
  );
}
