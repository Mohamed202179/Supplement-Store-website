"use client";
// Products he can edit from the site. Same rows the POS uses: a group with its
// variants (flavour/size), each with a price and an active switch.
// Cost, barcode and stock are never loaded here - the RPC does not return them.
import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AlertCircle, Check, ChevronLeft, Loader2, Search } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminRpc, adminUploadImage, isMissingFn, type AdminSession } from "@/lib/admin";
import { Banner, ErrorLine, RowTools, SavedLine } from "@/components/AdminUI";
import { ImageList, MAX_IMAGES, type Img } from "@/components/AdminImageList";
import VariantImg from "@/components/VariantImg";
import type { Lang } from "@/lib/types";

type Variant = { id: string; label: string; flavor: string; size: string; price: number; stock: number; active: boolean };
type Product = { kind: "group" | "single"; id: string; name: string; image_url: string; category_id: string | null; brand: string; variants: Variant[] };
type Cat = { id: string; name: string };
// عرض على النوع (نفس جدول web_offers اللي السعر بيتحسب منه في السلة والأوردر).
type Offer = { id: string; product_id: string; kind: "percent" | "amount"; value: number; starts_at: string | null; ends_at: string | null; is_active: boolean };
function groupOffers(list: Offer[]) {
  const m: Record<string, Offer[]> = {};
  for (const o of list) (m[o.product_id] ||= []).push(o);
  return m;
}
// الأرقام العربية (٠١٢٣ / ۰۱۲۳) والفاصلة العشرية العربية بتتحول لأرقام لاتينية
// وهي بتتكتب، بدل ما تتمسح من الخانة بصمت.
function normDigits(s: string) {
  return s
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, "");
}
// سعر مكتوب كنص: فاضي أو مش رقم = null (خطأ واضح عند الحفظ، مش صفر).
// الصفر والكسور قيم مقبولة زي ما هي؛ الإصلاح بيمنع كسر الكتابة بس.
function parsePrice(raw: string): number | null {
  const t = normDigits(raw).trim();
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
// صور المنتج الزيادة: نفس الشكل اللي دالة الحفظ بترجّعه (sql/17_web_product_images.sql).
function Screen({ lang, session }: { lang: Lang; session: AdminSession }) {
  const ar = lang === "ar";
  // بييجي من زرار "تعديل المنتج" في صفحة المنتج على الموقع: variant=<id>.
  const wantVariant = useSearchParams()?.get("variant") || "";
  const [items, setItems] = useState<Product[] | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // صور المنتجات: product_id ← صوره مرتّبة. null = لسه بتتحمّل.
  const [imgs, setImgs] = useState<Record<string, Img[]> | null>(null);
  const [imgsFailed, setImgsFailed] = useState(false);
  const [imgNeedsSql, setImgNeedsSql] = useState(false);
  // صور الأنواع: variant_id ← صوره مرتّبة (sql/22_web_variant_images.sql).
  const [vImgs, setVImgs] = useState<Record<string, Img[]> | null>(null);
  const [vImgsFailed, setVImgsFailed] = useState(false);
  const [vNeedsSql, setVNeedsSql] = useState(false);
  // الخصومات: variant_id ← عروضه. ومسودة خانة الخصم لكل نوع قبل الحفظ.
  const [offers, setOffers] = useState<Record<string, Offer[]> | null>(null);
  const [disc, setDisc] = useState<Record<string, string>>({});
  const [dmode, setDmode] = useState<Record<string, "percent" | "amount">>({});
  // مسودة السعر كنص لكل نوع: التحويل لرقم عند الحفظ بس، عشان «12.5» ما تبقاش 125
  // ومسح الخانة ما يبقاش صفر.
  const [priceText, setPriceText] = useState<Record<string, string>>({});
  const editRef = useRef("");
  editRef.current = JSON.stringify({ open, disc, dmode, priceText });
  // فشل تحميل الأقسام/العروض بيبان وبيقفل الحفظ لحد ما ينجح: الحفظ من غيرهم
  // ممكن يمسح قسم أو يلغي خصم وهو مش شايفه.
  const [catsLoaded, setCatsLoaded] = useState(false);
  const [catsFailed, setCatsFailed] = useState(false);
  const [offersFailed, setOffersFailed] = useState(false);
  const [itemsFailed, setItemsFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const openedVariant = useRef(false);

  useEffect(() => {
    let live = true;
    setCatsLoaded(false);
    adminRpc<Cat[]>("web_admin_categories", {}, session.token, ar)
      .then((c) => { if (live) { setCats(Array.isArray(c) ? c : []); setCatsLoaded(true); setCatsFailed(false); } })
      .catch(() => { if (live) setCatsFailed(true); });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  // صور المنتجات كلها مرة واحدة: الشاشة بتجمّعها بالمنتج اللي بيفتح.
  useEffect(() => {
    let live = true;
    adminRpc<{ product_id: string; image_url: string; position: number | string; is_main: boolean }[]>("web_admin_product_images", {}, session.token, ar)
      .then((rows) => {
        if (!live) return;
        const m: Record<string, Img[]> = {};
        for (const r of Array.isArray(rows) ? rows : []) {
          (m[r.product_id] ||= []).push({ image_url: r.image_url, position: Number(r.position) || 0, is_main: !!r.is_main });
        }
        for (const k of Object.keys(m)) m[k].sort((a, b) => a.position - b.position);
        setImgs(m); setImgsFailed(false);
      })
      .catch((e: any) => {
        if (!live) return;
        // فشل القراءة مش قائمة فارغة: القائمة بتتقفل لحد إعادة محاولة.
        setImgsFailed(true);
        if (isMissingFn(e)) setImgNeedsSql(true);
        else setError(e?.message || "error");
      });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  // صور الأنواع كلها مرة واحدة، بنفس طريقة صور المنتجات.
  useEffect(() => {
    let live = true;
    adminRpc<{ variant_id: string; image_url: string; position: number | string; is_main: boolean }[]>("web_admin_variant_images", {}, session.token, ar)
      .then((rows) => {
        if (!live) return;
        const m: Record<string, Img[]> = {};
        for (const r of Array.isArray(rows) ? rows : []) {
          (m[r.variant_id] ||= []).push({ image_url: r.image_url, position: Number(r.position) || 0, is_main: !!r.is_main });
        }
        for (const k of Object.keys(m)) m[k].sort((a, b) => a.position - b.position);
        setVImgs(m); setVImgsFailed(false);
      })
      .catch((e: any) => {
        if (!live) return;
        setVImgsFailed(true);
        if (isMissingFn(e)) setVNeedsSql(true);
        else setError(e?.message || "error");
      });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  useEffect(() => {
    let live = true;
    setItems(null);
    const t = setTimeout(() => {
      adminRpc<Product[]>("web_admin_products", { p_search: q.trim() || null, p_limit: 300 }, session.token, ar)
        .then((v) => {
          if (!live) return;
          const list = Array.isArray(v) ? v : [];
          setItems(list); setItemsFailed(false);
          // variant= بيفتح مرة واحدة بس: بحث أثناء تعديل مفتوح ما يمسحش
          // تعديلات غير محفوظة بإعادة فتح نفس المنتج.
          if (wantVariant && !openedVariant.current) {
            const hit = list.find((x) => x.variants.some((y) => y.id === wantVariant));
            if (hit) { openedVariant.current = true; setOpen(hit); setDisc({}); setDmode({}); setPriceText({}); }
          }
        })
        .catch((e: any) => { if (live) { setError(e?.message || "error"); setItems([]); setItemsFailed(true); } });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [session.token, ar, q, retry]);

  // عروض المنتجات كلها مرة واحدة، زي الصور.
  useEffect(() => {
    let live = true;
    adminRpc<Offer[]>("web_admin_offers", {}, session.token, ar)
      .then((rows) => { if (live) { setOffers(groupOffers(Array.isArray(rows) ? rows : [])); setOffersFailed(false); } })
      .catch(() => { if (live) { setOffers(null); setOffersFailed(true); } });
    return () => { live = false; };
  }, [session.token, ar, retry]);

  // العرض النسبة الشغّال على النوع (لو فيه أكتر من واحد بناخد الأكبر، وهو اللي السعر بيتحسب بيه).
  function pctOf(vid: string) {
    const list = (offers?.[vid] ?? []).filter((o) => o.kind === "percent" && o.is_active);
    return list.length ? list.reduce((a, b) => (Number(b.value) > Number(a.value) ? b : a)) : null;
  }
  // عرض بمبلغ ثابت (من صفحة العروض) — الخانة هنا مش بتلمسه.
  function amountOf(vid: string) {
    return (offers?.[vid] ?? []).find((o) => o.kind === "amount" && o.is_active) ?? null;
  }
  // الخصم الشغّال على النوع: نسبة لو موجودة، وإلا مبلغ ثابت (من صفحة العروض).
  function offerOf(vid: string) {
    return pctOf(vid) ?? amountOf(vid) ?? null;
  }
  // حالة العرض المحفوظ في المعاينة: فعّال/مجدول/منتهٍ حسب نافذته،
  // من غير أي تغيير لسياسة الخصم أو توقيته.
  // كل عروض النوع وحالاتها: المجدول وغير النشط والمنتهي والنوع التاني
  // بيبانوا في الشاشة، مش بس اللي الخانة واخداه.
  function offerState(o: Offer): string {
    const now = Date.now();
    const start = o.starts_at ? Date.parse(o.starts_at) : NaN;
    const end = o.ends_at ? Date.parse(o.ends_at) : NaN;
    if (!o.is_active) return ar ? "غير نشط" : "inactive";
    if (Number.isFinite(start) && start > now) return ar ? "مجدول" : "scheduled";
    if (Number.isFinite(end) && end <= now) return ar ? "منتهٍ" : "ended";
    return ar ? "فعّال" : "live";
  }
  function allOffers(vid: string): Offer[] {
    return offers?.[vid] ?? [];
  }
  function offerStatus(vid: string): string {
    const o = offerOf(vid);
    if (!o) return "";
    const now = Date.now();
    const start = o.starts_at ? Date.parse(o.starts_at) : NaN;
    const end = o.ends_at ? Date.parse(o.ends_at) : NaN;
    const fmt = (ms: number) => new Intl.DateTimeFormat(ar ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(ms));
    if (Number.isFinite(start) && start > now) return ar ? `العرض مجدول ويبدأ ${fmt(start)}` : `Offer scheduled, starts ${fmt(start)}`;
    if (Number.isFinite(end) && end <= now) return ar ? `العرض منتهٍ (${fmt(end)})` : `Offer ended (${fmt(end)})`;
    return ar ? "العرض فعّال دلوقتي" : "Offer is live now";
  }
  // نوع الخصم اللي في الخانة: المسودة، وإلا المحفوظ، وإلا نسبة.
  function discKind(v: Variant): "percent" | "amount" {
    return dmode[v.id] ?? offerOf(v.id)?.kind ?? "percent";
  }
  // الرقم اللي في الخانة: المسودة لو المستخدم كتب، وإلا المحفوظ.
  function discVal(v: Variant) {
    const d = disc[v.id];
    if (d !== undefined) return d;
    const o = offerOf(v.id);
    return o ? String(Number(o.value)) : "";
  }
  // السعر بعد الخصم، والنسبة اللي هتظهر في الشارة (بتتقرب لأقرب رقم صحيح).
  // الشارة والفلوس بيعتمدوا على نفس الأرقام: الخصم بالجنيه هو اللي بيتخصم فعلًا،
  // والنسبة اللي على الشارة هي اللي بتطلع منه.
  // السعر الفعّال للنوع: المسودة النصية لو اتكتبت وصالحة، وإلا المحفوظ.
  // مسودة مش صالحة = null، فالمعاينة تقف بدل ما تحسب على سعر قديم.
  function priceOf(v: Variant): number | null {
    const t = priceText[v.id];
    return t === undefined ? Number(v.price) : parsePrice(t);
  }
  function discCalc(v: Variant) {
    const n = Number(normDigits(discVal(v)));
    const base = priceOf(v);
    if (base === null) return null;
    if (!n || n <= 0 || base <= 0) return null;
    const cut = discKind(v) === "amount" ? Math.min(n, base) : Math.round(base * n) / 100;
    const now = Math.max(0, base - cut);
    const pct = Math.round((cut / base) * 100);
    return { base, cut, now, pct, over: discKind(v) === "amount" && n > base };
  }
  // السطر اللي تحت الخانة: بيوريه النسبة والمبلغ والتقريب قبل ما يحفظ.
  function discPreview(v: Variant) {
    const c = discCalc(v);
    if (!c) return "";
    if (c.over) return ar ? "الخصم أكبر من سعر المنتج" : "Discount is more than the price";
    const money0 = (x: number) => `${x.toFixed(0)} ${ar ? "ج.م" : "EGP"}`;
    return ar
      ? `${money0(c.now)} بدل ${money0(c.base)} · الخصم ${money0(c.cut)} · الشارة ${c.pct}٪ (مقرّبة لأقرب رقم صحيح)`
      : `${money0(c.now)} instead of ${money0(c.base)} · ${money0(c.cut)} off · badge ${c.pct}% (rounded to the nearest whole percent)`;
  }

  function patch(p: Partial<Product>) {
    setSaved(false);
    setOpen((o) => (o ? { ...o, ...p } : o));
  }
  function patchVariant(id: string, v: Partial<Variant>) {
    setSaved(false);
    setOpen((o) => (o ? { ...o, variants: o.variants.map((x) => (x.id === id ? { ...x, ...v } : x)) } : o));
  }

  // رد دالة الحفظ: الصور زي ما اتسجلت في قاعدة البيانات، بترتيبها.
  function savedImgs(r: { images?: { image_url: string; position: number | string; is_main: boolean }[] } | null): Img[] {
    return (Array.isArray(r?.images) ? r!.images! : [])
      .map((x) => ({ image_url: x.image_url, position: Number(x.position) || 0, is_main: !!x.is_main }))
      .sort((a, b) => a.position - b.position);
  }

  // كل تعديل في صور المنتج بيتحفظ فورًا (دالة واحدة بتحل القايمة كلها)،
  // عشان الترتيب والأساسية والحذف ما يستنّوش زرار «حفظ» بتاع بيانات المنتج.
  async function saveImgs(productId: string, next: Img[]) {
    const r = await adminRpc<{ images?: { image_url: string; position: number | string; is_main: boolean }[] }>(
      "web_admin_product_images_save",
      { p_product_id: productId, p_images: next.map((x, i) => ({ image_url: x.image_url, position: i + 1, is_main: x.is_main })) },
      session.token, ar);
    const done = savedImgs(r);
    setImgs((m) => ({ ...(m || {}), [productId]: done.length ? done : next }));
  }

  // نفس الحكاية لصور نوع واحد، على جدول الأنواع.
  async function saveVImgs(variantId: string, next: Img[]) {
    const r = await adminRpc<{ images?: { image_url: string; position: number | string; is_main: boolean }[] }>(
      "web_admin_variant_images_save",
      { p_variant_id: variantId, p_images: next.map((x, i) => ({ image_url: x.image_url, position: i + 1, is_main: x.is_main })) },
      session.token, ar);
    const done = savedImgs(r);
    setVImgs((m) => ({ ...(m || {}), [variantId]: done.length ? done : next }));
  }

  async function save() {
    if (!open) return;
    // الحفظ مقفول لحد ما الأقسام والعروض يتحمّلوا بنجاح.
    if (!open.name.trim()) { setError(ar ? "اسم المنتج فاضي — اكتبه قبل الحفظ." : "The product name is empty — type it before saving."); return; }
    if (!catsLoaded || catsFailed || offers === null || offersFailed) {
      setError(ar ? "الأقسام أو العروض لسه ما اتحمّلتش، فالحفظ مقفول عشان ما يمسحش حاجة مش شايفها. حاول تاني." : "Categories or offers have not loaded yet, so saving is locked. Try again.");
      return;
    }
    // التحقق الكامل قبل أي RPC: سعر كل نوع وخصمه. أي خطأ هنا = مفيش حاجة اتحفظت.
    const prices = new Map<string, number>();
    const wants = new Map<string, { want: number; kind: "percent" | "amount" }>();
    for (const v of open.variants) {
      const price = priceOf(v);
      if (price === null) {
        setError(ar ? `سعر «${v.flavor || v.size || v.label || ""}» فاضي أو مش رقم صحيح. اكتب السعر (الصفر والكسور مسموحين) وبعدين احفظ.` : "A variant price is empty or not a valid number. Type the price (zero and fractions are allowed), then save.");
        return;
      }
      prices.set(v.id, price);
      const raw = normDigits(discVal(v)).trim();
      const want = raw === "" ? 0 : Number(raw);
      const kind = discKind(v);
      if (!Number.isFinite(want) || want < 0) {
        setError(ar ? "الخصم لازم يكون رقم أكبر من صفر" : "Discount must be a number above zero");
        return;
      }
      if (kind === "percent" && want > 100) {
        setError(ar ? "النسبة لازم تكون 100 أو أقل" : "The percentage must be 100 or less");
        return;
      }
      if (kind === "amount" && want > price) {
        setError(ar ? "الخصم أكبر من سعر المنتج" : "The discount is more than the product price");
        return;
      }
      wants.set(v.id, { want, kind });
    }
    const snapAtSave = editRef.current;
    setBusy(true); setError("");
    // بنتتبع اللي اتحفظ فعلًا عشان رسالة الفشل تقول الحقيقة: الحفظ مش ذرّي.
    let stage = "";
    try {
      await adminRpc("web_admin_product_save", {
        p_kind: open.kind, p_id: open.id, p_name: open.name, p_image_url: open.image_url,
        p_category_id: open.category_id || null,
        p_variants: open.variants.map((v) => ({ id: v.id, price: prices.get(v.id), active: v.active, flavor: v.flavor, size: v.size })),
      }, session.token, ar);
      stage = ar ? "المنتج والأسعار اتحفظوا" : "The product and prices were saved";

      // الخصم بيتحفظ كعرض على النوع في web_offers — نفس الجدول اللي سعر الموقع
      // والطلب بيتحسبوا منه، فالخصم بيغيّر السعر المدفوع مش العرض بس.
      // فاضي أو صفر = مفيش خصم (بيتشال العرض).
      for (const v of open.variants) {
        const { want, kind } = wants.get(v.id)!;
        const cur = offerOf(v.id);
        if (cur && cur.kind === kind && Math.abs(want - Number(cur.value)) < 0.001) continue;
        if (want > 0) {
          await adminRpc("web_admin_offer_save", {
            p_id: cur?.id ?? null, p_product_id: v.id, p_kind: kind, p_value: want,
            p_starts_at: cur?.starts_at ?? null, p_ends_at: cur?.ends_at ?? null, p_is_active: cur ? cur.is_active : true,
          }, session.token, ar);
        } else if (cur) {
          // تصفير الخانة بيحذف العرض الظاهر فيها بس. المجدول/غير النشط/
          // النوع التاني ما بيتمسحوش بصمت — حذفهم من شاشة العروض.
          await adminRpc("web_admin_offer_delete", { p_id: cur.id }, session.token, ar);
        }
        stage = ar ? "المنتج والأسعار وجزء من الخصومات اتحفظوا" : "The product, prices and some discounts were saved";
      }
      // نقرا العروض تاني عشان الخانات تعكس اللي اتسجل فعلًا.
      const fresh = await adminRpc<Offer[]>("web_admin_offers", {}, session.token, ar).catch(() => null);
      if (Array.isArray(fresh)) setOffers(groupOffers(fresh));
      else {
        setOffers(null); setOffersFailed(true);
        setError(ar ? "اتحفظ، بس إعادة تحميل العروض فشلت — الحفظ مقفول لحد ما تتحمّل. حاول تاني من التنبيه فوق." : "Saved, but reloading offers failed — saving is locked until they load. Retry from the notice above.");
      }
      const done: Product = { ...open, variants: open.variants.map((v) => ({ ...v, price: prices.get(v.id)! })) };
      setItems((list) => (list || []).map((p) => (p.id === open.id ? done : p)));
      if (editRef.current !== snapAtSave) {
        // تعديل أثناء الحفظ يفضل على الشاشة وما يتحسبش محفوظ.
        setSaved(false);
        setError((prev) => prev || (ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again."));
      } else {
        setOpen(done);
        setDisc({});
        setDmode({});
        setPriceText({});
        setSaved(true);
      }
    } catch (e: any) {
      const msg = e?.message || "error";
      setError(stage ? (ar ? `${stage}، وبعدين وقف الحفظ: ${msg}` : `${stage}, then saving stopped: ${msg}`) : msg);
    } finally { setBusy(false); }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex items-center gap-2 rounded-xl border px-3">
        <Search size={16} className="text-neutral-400" />
        <input className="w-full bg-transparent py-2 text-sm outline-none" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={ar ? "دوّر على منتج بالاسم" : "Search products by name"} />
      </div>

      {(itemsFailed || catsFailed || offersFailed) && (
        <Banner>
          {ar
            ? `مش قادرين نحمّل ${[itemsFailed ? "المنتجات" : "", catsFailed ? "الأقسام" : "", offersFailed ? "العروض" : ""].filter(Boolean).join(" و")}، فالحفظ مقفول عشان ما يمسحش حاجة مش شايفها. `
            : `Could not load ${[itemsFailed ? "products" : "", catsFailed ? "categories" : "", offersFailed ? "offers" : ""].filter(Boolean).join(" and ")}, so saving is locked. `}
          {itemsFailed && error ? <span dir="auto">{error} </span> : null}
          <button type="button" className="font-bold underline" onClick={() => setRetry((n) => n + 1)}>{ar ? "حاول تاني" : "Try again"}</button>
        </Banner>
      )}
      {items && items.length >= 300 && (
        <Banner>{ar ? "معروض أول 300 منتج بس — ضيّق البحث بالاسم عشان توصل للباقي." : "Showing the first 300 products only — narrow the search by name to reach the rest."}</Banner>
      )}

      {!items ? (
        <div className="py-12 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div>
      ) : open ? (
        <div className="space-y-4 rounded-xl border p-5">
          <button className="flex items-center gap-1 text-sm text-neutral-600" onClick={() => { setOpen(null); setSaved(false); setError(""); setDisc({}); setDmode({}); setPriceText({}); }}>
            <ChevronLeft size={16} className={ar ? "rotate-180" : ""} />{ar ? "رجوع للقايمة" : "Back to the list"}
          </button>

          <label className="block"><span className="text-xs font-bold">{ar ? "اسم المنتج" : "Product name"}</span>
            <input className="input mt-1 w-full" value={open.name} onChange={(e) => patch({ name: e.target.value })} /></label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-xs font-bold">{ar ? "لينك الصورة" : "Image URL"}</span>
              <input className="input mt-1 w-full" dir="ltr" value={open.image_url} onChange={(e) => patch({ image_url: e.target.value })}
                placeholder="https://..." />
              <span className="mt-1 block text-[11px] text-neutral-500">
                {ar ? "الصورة الواحدة القديمة. لو ضفت صور تحت، الأساسية هي اللي تظهر مكانها." : "The old single image. With photos below, the main one shows instead."}
              </span></label>
            <label className="block"><span className="text-xs font-bold">{ar ? "القسم" : "Category"}</span>
              <select className="input mt-1 w-full" value={open.category_id ?? ""} onChange={(e) => patch({ category_id: e.target.value || null })}>
                <option value="">{ar ? "بدون قسم" : "No category"}</option>
                {open.category_id && !cats.some((c) => c.id === open.category_id) && (
                  <option value={open.category_id}>{ar ? "قسم محفوظ غير ظاهر في القائمة" : "Saved category not in the list"}</option>
                )}
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
          </div>

          {open.image_url.trim() !== "" && (
            <div className="rounded-lg bg-neutral-100 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <VariantImg src={open.image_url} alt={open.name} sizes="96px" className="h-24 w-24 rounded object-contain" />
            </div>
          )}

          <div className="rounded-xl border p-4">
            <p className="text-xs font-black text-brand-700">{ar ? "صور المنتج (جاليري)" : "Product photos (gallery)"}</p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {ar
                ? "ضيف صور المنتج من جهازك أو بلينك، رتّبهم بالأسهم، وحدّد الصورة الأساسية. الأساسية هي أول صورة في صفحة المنتج وهي اللي تظهر في الكروت. من غير صور هنا، المنتج بيفضل بلينك الصورة اللي فوق زي دلوقتي."
                : "Add product photos from your device or by link, reorder them with the arrows, and pick the main one. The main photo leads the product page and is what the cards show. With no photos here the product keeps the single image URL above, exactly as now."}
            </p>

            {imgNeedsSql && (
              <div className="mt-2">
                <Banner>{ar ? "قاعدة البيانات لسه محتاجة ملف sql/17_web_product_images.sql يتشغّل مرة واحدة في Supabase." : "The database still needs sql/17_web_product_images.sql run once in Supabase."}</Banner>
              </div>
            )}

            <ImageList key={`p-${open.id}`} ar={ar} loadFailed={imgsFailed} onRetry={() => setRetry((n) => n + 1)} list={imgs === null ? null : (imgs[open.id] ?? [])}
              empty={ar ? "مفيش صور زيادة للمنتج ده. اللي فوق هي الصورة الوحيدة." : "No extra photos for this product. The URL above is the only image."}
              sqlFile="sql/17_web_product_images.sql"
              onChange={(next) => saveImgs(open.id, next)}
              upload={(f) => adminUploadImage(f, "products", session.token)} />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-black text-brand-700">{ar ? "الأنواع والأسعار" : "Variants and prices"}</p>
            <p className="text-[11px] text-neutral-500">
              {ar
                ? "خانة «الخصم» جوه كل نوع: اختار نسبة % أو مبلغ بالجنيه، واكتب الرقم — والتاني بيتحسب ويتعرض لك على طول، مع السعر بعد الخصم والنسبة اللي هتظهر في الشارة (بتتقرب لأقرب رقم صحيح). سيبها فاضية أو صفر لو مفيش خصم. المبلغ أكبر من السعر بيترفض. الخصم بيتحفظ كعرض على المنتج، والسعر اللي بيتحسب في السلة والأوردر ورسالة الواتساب هو السعر بعد الخصم."
                : 'The "Discount" field on each variant: pick a percentage or an amount in EGP and type the number — the other one is worked out and shown to you straight away, with the price after the discount and the percentage the badge will carry (rounded to the nearest whole percent). Leave it empty or zero for no discount. An amount larger than the price is refused. It is saved as an offer on the product, and the price charged in the cart, the order and the WhatsApp message is the discounted price.'}
            </p>
            <p className="text-[11px] text-neutral-500">
              {ar
                ? "تحت كل نوع صوره لوحده: العميل لما يختار النوع ده في صفحة المنتج بيشوف صوره. النوع اللي من غير صور بيفضل على صور المنتج فوق."
                : "Each variant has its own photos: when a customer picks that variant on the product page they see its photos. A variant with no photos keeps the product photos above."}
            </p>
            {vNeedsSql && (
              <Banner>{ar ? "صور الأنواع محتاجة ملف sql/22_web_variant_images.sql يتشغّل مرة واحدة في Supabase. لحد ما يتشغّل، صور المنتج فوق شغالة زي دلوقتي." : "Variant photos need sql/22_web_variant_images.sql run once in Supabase. Until then the product photos above work as now."}</Banner>
            )}
            {open.variants.map((v) => (
              <div key={v.id} className="grid items-end gap-2 rounded-lg bg-neutral-50 p-3 sm:grid-cols-[1fr_1fr_110px_150px_70px]">
                <label className="block"><span className="text-[11px] font-bold">{ar ? "النكهة" : "Flavour"}</span>
                  <input className="input mt-1 w-full" value={v.flavor} onChange={(e) => patchVariant(v.id, { flavor: e.target.value })} /></label>
                <label className="block"><span className="text-[11px] font-bold">{ar ? "الحجم" : "Size"}</span>
                  <input className="input mt-1 w-full" value={v.size} onChange={(e) => patchVariant(v.id, { size: e.target.value })} /></label>
                <label className="block"><span className="text-[11px] font-bold">{ar ? "السعر" : "Price"}</span>
                  <input className="input mt-1 w-full" dir="ltr" inputMode="decimal" value={priceText[v.id] ?? String(v.price)}
                    onChange={(e) => { setSaved(false); setPriceText((t) => ({ ...t, [v.id]: normDigits(e.target.value) })); }} /></label>
                <label className="block"><span className="text-[11px] font-bold">{ar ? "الخصم" : "Discount"}</span>
                  <div className="mt-1 flex gap-1">
                    <select className="input w-[74px] px-1" value={discKind(v)}
                      onChange={(e) => { setSaved(false); setDmode((m) => ({ ...m, [v.id]: e.target.value as "percent" | "amount" })); }}>
                      <option value="percent">%</option>
                      <option value="amount">{ar ? "ج.م" : "EGP"}</option>
                    </select>
                    <input className="input w-full" dir="ltr" inputMode="decimal" placeholder={ar ? "بدون" : "none"}
                      value={discVal(v)}
                      onChange={(e) => { setSaved(false); const val = normDigits(e.target.value).replace(/[^0-9.]/g, ""); setDisc((d) => ({ ...d, [v.id]: val })); }} />
                  </div>
                </label>
                <label className="flex items-center gap-2 pb-2 text-xs font-bold">
                  <input type="checkbox" checked={v.active} onChange={(e) => patchVariant(v.id, { active: e.target.checked })} />
                  {ar ? "ظاهر" : "Live"}
                </label>
                <div className="sm:col-span-5">
                  <p className="text-[11px] text-neutral-500">
                    {ar ? "المخزون" : "Stock"}: {v.stock}
                  </p>
                  {discPreview(v) && (
                    <p className={`mt-1 text-[11px] font-bold ${discCalc(v)?.over ? "text-red-700" : "text-brand-700"}`}>
                      {discPreview(v)}
                    </p>
                  )}
                  {offerStatus(v.id) && (
                    <p className="mt-1 text-[11px] font-bold text-neutral-600">{offerStatus(v.id)}</p>
                  )}
                  {allOffers(v.id).length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-[11px] text-neutral-500">
                      {allOffers(v.id).map((o) => (
                        <li key={o.id}>
                          {ar ? "عرض" : "Offer"}: {o.kind === "percent" ? `${Number(o.value)}%` : `${Number(o.value)} ${ar ? "ج.م" : "EGP"}`}
                          {" · "}{offerState(o)}
                          {o.starts_at ? ` · ${ar ? "من" : "from"} ${String(o.starts_at).slice(0, 10)}` : ""}
                          {o.ends_at ? ` · ${ar ? "لحد" : "until"} ${String(o.ends_at).slice(0, 10)}` : ""}
                          {offerOf(v.id)?.id === o.id ? (ar ? " · ده اللي في الخانة" : " · shown in the field") : ""}
                        </li>
                      ))}
                      {allOffers(v.id).some((o) => offerOf(v.id)?.id !== o.id) && (
                        <li className="font-bold text-amber-700">
                          {ar ? "تصفير الخانة بيحذف العرض الظاهر فيها بس — باقي العروض دي بتفضل، وحذفها من شاشة العروض." : "Clearing the field deletes only the offer shown in it — the others stay; delete them from the Offers screen."}
                        </li>
                      )}
                    </ul>
                  )}
                  <div className="mt-1 rounded-lg border border-dashed bg-white p-2">
                    <p className="text-[11px] font-bold text-brand-700">
                      {ar ? "صور النوع ده (اختياري)" : "Photos for this variant (optional)"}
                    </p>
                    <ImageList key={`v-${v.id}`} ar={ar} loadFailed={vImgsFailed} onRetry={() => setRetry((n) => n + 1)} list={vImgs === null ? null : (vImgs[v.id] ?? [])}
                      empty={ar ? "من غير صور خاصة، النوع ده بياخد صور المنتج." : "No photos of its own, so this variant uses the product photos."}
                      sqlFile="sql/22_web_variant_images.sql"
                      onChange={(next) => saveVImgs(v.id, next)}
                      upload={(f) => adminUploadImage(f, "products", session.token)} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" onClick={save} disabled={busy || !catsLoaded || catsFailed || offers === null || offersFailed}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
            {saved && <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
          </div>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">
          {itemsFailed
            ? (ar ? "تحميل المنتجات فشل — اضغط «حاول تاني» فوق." : "Loading products failed — press Try again above.")
            : (ar ? "مفيش منتجات مطابقة." : "No matching products.")}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {items.map((p) => (
            <li key={p.kind + p.id}>
              <button className="flex w-full items-center gap-3 p-3 text-start hover:bg-neutral-50" onClick={() => { setOpen(p); setSaved(false); setError(""); setDisc({}); setDmode({}); setPriceText({}); }}>
                <span className="h-10 w-10 shrink-0 rounded bg-neutral-100">
                  {p.image_url ? <VariantImg src={p.image_url} alt="" sizes="40px" className="h-10 w-10 rounded object-contain" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{p.name}</span>
                  <span className="block text-xs text-neutral-500">
                    {p.variants.length} {ar ? "نوع" : p.variants.length === 1 ? "variant" : "variants"} ·{" "}
                    {p.variants.filter((v) => v.active).length} {ar ? "ظاهر" : "live"} ·{" "}
                    {p.variants.length ? `${ar ? "من" : "from"} ${Math.min(...p.variants.map((v) => Number(v.price))).toFixed(0)} ${ar ? "ج.م" : "EGP"}` : "—"}
                    {(() => { const d = p.variants.map((v) => pctOf(v.id)).find(Boolean); return d ? ` · ${ar ? "خصم" : "off"} ${Number(d.value)}%` : ""; })()}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "المنتجات" : "Products"}>
      {(s) => <Screen lang={lang} session={s} />}
    </AdminShell>
  );
}
