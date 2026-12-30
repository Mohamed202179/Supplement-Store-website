"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Lock, Truck, Wallet, Banknote, AlertCircle } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { money, num } from "@/lib/format";
import { useTr } from "@/components/TextProvider";
import type { Lang } from "@/lib/types";
import { brand } from "@/lib/brand";
import { GOVERNORATES, PAYMENT_LABEL, STATE_LABEL, newIdempotencyKey, type PaymentMethod, type PlacedOrder } from "@/lib/orders";
import { enabledMethods, payOptions } from "@/lib/payments";
import { useStoreSettings } from "@/components/SettingsProvider";
import { shippingFor } from "@/lib/shipping";
import { checkCoupon, couponUnavailable, CouponCheckError } from "@/lib/pricing";
import { localizeStoreError } from "@/lib/errorMessages";
import { validSession, loadProfile, loadCustomer } from "@/lib/customer";
import { useAdminMode } from "@/components/AdminModeProvider";
import { waLink } from "@/lib/whatsapp";
import { useCatalog } from "@/components/CatalogProvider";
import { cartLineName, cartVariantLabel } from "@/lib/cartVariant";

// تنضيف رقم الموبايل: أرقام عربية/مسافات/شرطات من البروفايل أو الكتابة
// بتتحول لصيغة خانة الدفع، فالرقم الصح ما يترفضش عشان شكله.
const cleanPhone = (v: string) => {
  const raw = String(v ?? "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^0-9+]/g, "");
  return raw.startsWith("+") ? "+" + raw.slice(1).replace(/\+/g, "") : raw.replace(/\+/g, "");
};

export default function CheckoutClient() {
  const lang = (useParams().lang as Lang) || "ar";
  const tr = useTr();
  const ar = lang === "ar";
  const c = useCart();
  const { products } = useCatalog();
  const { editMode, setPreview } = useAdminMode();

  const [step, setStep] = useState<1 | 2>(1);
  // الحقول ما تتعلّمش غلط قبل ما العميل يحاول يكمل أصلًا.
  const [tried, setTried] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", governorate: "", city: "", address: "", notes: "" });
  // مسودة النموذج في sessionStorage (تبويب فقط): reload أو تبديل لغة من
  // الفوتر ما يضيّعش الاسم/الموبايل/العنوان اللي العميل كتبه (continue20).
  // مرجع التحويل برّه المسودة احتياطًا، والمسودة بتتمسح عند نجاح الطلب.
  const draftLoaded = useRef(false);
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem("dd-checkout-draft") || "null");
      if (d && typeof d === "object") setForm((f) => ({ ...f, ...Object.fromEntries(Object.entries(d).filter(([k, v]) => k in f && typeof v === "string")) }));
    } catch { /* ignore */ }
    draftLoaded.current = true;
  }, []);
  useEffect(() => {
    if (!draftLoaded.current) return;
    try { sessionStorage.setItem("dd-checkout-draft", JSON.stringify(form)); } catch { /* ignore */ }
  }, [form]);
  // صلاحية الحقول الفعلية (نفس قيود النموذج): aria-invalid بعد المحاولة
  // بيتحقق منها مش من الفراغ بس — اسم حرفين أو موبايل ناقص غلط فعليًا.
  const phoneOk = /^(\+?20)?0?1[0125][0-9]{8}$/.test(form.phone);
  const nameOk = form.name.trim().length >= 3;
  const addressOk = form.address.trim().length >= 6;
  const governorateOk = GOVERNORATES.some((g) => g.ar === form.governorate);
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [reference, setReference] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  // لقطة طريقة/حساب التحويل اللي اتبعتت فعلًا: شاشة النجاح تعرضها هي،
  // مش الاختيار الحالي لو اتغير أثناء الإرسال أو الإعدادات اتبدلت بعده.
  const [placedPay, setPlacedPay] = useState<{ method: PaymentMethod; account: string } | null>(null);
  // الطلب اتسجل بس ربطه بالحساب فشل: تنبيه في شاشة النجاح بدل ما العميل
  // يكتشف بنفسه إنه مش ظاهر في «طلباتي».
  const [placedUnlinked, setPlacedUnlinked] = useState(false);
  // العميل كان مسجلًا والجلسة فشلت وقت الإرسال: الإرسال بيقف وبيختار
  // بنفسه (إعادة دخول أو متابعة كزائر) بدل ما الطلب يتبعت كزائر بصمت.
  const [sessionChoice, setSessionChoice] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [customerEmail, setCustomerEmail] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);
  // نفس الإعدادات اللي صفحة السلة ودرج السلة بيقروا منها (SettingsProvider).
  const settings = useStoreSettings();
  const step2Ref = useRef<HTMLDivElement>(null);
  const step1Ref = useRef<HTMLFormElement>(null);
  const placedRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  // انتقال الخطوة/نجاح الطلب بينقل التركيز للعنوان الجديد، بدل ما يسقط
  // على body ويبدأ مستخدم الكيبورد/قارئ الشاشة من أول الصفحة بصمت.
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    if (step === 2) step2Ref.current?.focus();
    else step1Ref.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => { if (placed) placedRef.current?.focus(); }, [placed]);

  // الشراء بحساب: من غير جلسة مفيش طلب. السلة محفوظة على الجهاز فمش بتضيع.
  useEffect(() => {
    (async () => {
      // تبديل حساب في تبويب تاني أثناء الفحص: بنعيد الفحص من أحدث تخزين
      // بدل الخروج بصمت وترك authChecked=false (بوابة الحساب ما تظهرش
      // والواجهة تقول زائر بينما الطلب يرتبط بالحساب الجديد).
      let s = await validSession();
      for (let i = 0; i < 3 && (loadCustomer()?.email.toLowerCase() ?? "") !== (s?.email.toLowerCase() ?? ""); i++) {
        s = await validSession();
      }
      if ((loadCustomer()?.email.toLowerCase() ?? "") !== (s?.email.toLowerCase() ?? "")) {
        const stored = loadCustomer();
        setSignedIn(Boolean(stored));
        setCustomerEmail(stored?.email ?? "");
        setAuthChecked(true);
        return;
      }
      setSignedIn(Boolean(s));
      setCustomerEmail(s?.email ?? "");
      setAuthChecked(true);
      if (!s) return;
      try {
        const p = await loadProfile();
        // الهوية اتغيرت أثناء تحميل البروفايل: بيانات حساب سابق ما تملاش النموذج.
        if ((loadCustomer()?.email.toLowerCase() ?? "") !== s.email.toLowerCase()) return;
        if (p) setForm((f) => ({
          name: f.name || p.full_name || "",
          phone: f.phone || cleanPhone(p.phone || ""),
          // محافظة محفوظة بالإنجليزية بتتحول لقيمة الـselect العربية،
          // بدل ما الخانة تبان فاضية وهي مليانة في البيانات.
          governorate: f.governorate || GOVERNORATES.find((g) => g.ar === p.governorate || g.en.toLowerCase() === String(p.governorate ?? "").trim().toLowerCase())?.ar || "",
          city: f.city || p.city || "",
          address: f.address || p.address || "",
          notes: f.notes,
        }));
      } catch { /* profile optional */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const discount = coupon?.discount ?? 0;
  // لازم كل الـ hooks تتنفذ قبل أي return بدري، وإلا الصفحة بتقع (React #300).
  const couponRef = useRef<typeof coupon>(null);
  couponRef.current = coupon;
  const subtotalRef = useRef(c.subtotal);
  subtotalRef.current = c.subtotal;
  // تغيير المجموع بعد تطبيق كوبون: بنلغيه برسالة واضحة ونسمح بإعادة التقاط
  // كود الجلسة وفحصه على المجموع الجديد، بدل ما الخصم يختفي بصمت والكود
  // لسه مكتوب في الخانة. من غير كوبون مطبق ما بنعملش حاجة (التركيب الأول).
  const couponSeq = useRef(0);
  const pendingCoupon = useRef(""); // كوبون ملتقط من الجلسة وفحصه جارٍ: تعديل الخانة يلغيه
  useEffect(() => {
    if (!couponRef.current) return;
    couponSeq.current++;
    setCoupon(null);
    setCouponMsg(ar ? "السلة اتغيرت، بنعيد فحص الكوبون" : "Cart changed — rechecking the coupon");
    pickedCoupon.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.subtotal]);
  // كوبون اتطبق في درج السلة: بيتلقط هنا مرة واحدة ويتفحص من جديد على
  // مجموع السلة الحالي، فمفيش خصم بيعدي من غير فحص السيرفر.
  const pickedCoupon = useRef(false);
  useEffect(() => {
    if (pickedCoupon.current || c.subtotal <= 0) return;
    let code = "";
    try { code = sessionStorage.getItem("dd-coupon") || ""; } catch { /* ignore */ }
    if (!code) return;
    pickedCoupon.current = true;
    pendingCoupon.current = code;
    setCouponInput(code);
    const seq = ++couponSeq.current;
    const subtotalAtStart = c.subtotal;
    checkCoupon(code, subtotalAtStart)
      .then((r) => {
        if (couponSeq.current !== seq) return;
        // إعادة تسعير السلة غيّرت المجموع أثناء الفحص: الخصم القديم ما
        // يثبتش، وبنسمح بالتقاط الكود وفحصه على المجموع الجديد.
        if (subtotalRef.current !== subtotalAtStart) { pickedCoupon.current = false; return; }
        setCoupon(r);
        setCouponMsg(ar ? `الكوبون اتطبق: خصم ${money(r.discount, lang)}` : `Coupon applied: ${money(r.discount, lang)} off`);
      })
      .catch((e: any) => {
        if (couponSeq.current !== seq) return;
        // عطل عابر: الكود المحفوظ يفضل ويتعاد فحصه، الرفض الصريح بس بيمسحه.
        if (couponUnavailable(e)) pickedCoupon.current = false;
        else try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
        setCoupon(null);
        setCouponMsg(localizeStoreError(e?.message, lang, "coupon"));
      })
      .finally(() => { if (pendingCoupon.current === code) pendingCoupon.current = ""; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.subtotal]);

  // null = الإعدادات ما وصلتش: بنحسب صفر للعرض بس، والسطر بيقول «يتحسب عند الدفع».
  // الشحن على الصافي بعد خصم الكوبون، زي حساب قاعدة البيانات بالظبط
  // (قرار المالك 2026-12-29)، فالمبلغ المعروض للتحويل هو المسجل.
  const shipping = useMemo(() => (settings.shipping ? shippingFor(Math.max(0, c.subtotal - discount), settings.shipping) : 0), [c.subtotal, discount, settings]);
  const total = Math.max(0, c.subtotal - discount) + shipping;
  // طرق الدفع من إعدادات المالك (ui_pay_*): مفيش طريقة ثابتة في الكود.
  // وطريقة التحويل مش بتظهر كجاهزة غير لما رقم الحساب يكون متسجل في الإعدادات.
  const options = payOptions(settings.pay, { instapay: settings.instapay, vodafoneCash: settings.vodafoneCash });
  const methods: PaymentMethod[] = options.filter((o) => o.available).map((o) => o.method);
  const methodsKey = methods.join(",");
  // طريقة مختارة بقت غير متاحة (إعدادات اتغيرت والصفحة مفتوحة): الاختيار
  // بيتصفر وما بيتبعتش، والعميل يختار طريقة ظاهرة بنفسه.
  useEffect(() => {
    if (method && !methodsKey.split(",").includes(method)) setMethod("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [methodsKey]);

  async function applyCoupon() {
    if (sending) return;
    const code = couponInput.trim();
    setCouponMsg("");
    if (!code) { couponSeq.current++; setCoupon(null); try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ } return; }
    if (checkingRef.current) return; // Enter مرتين بسرعة: فحص واحد بس (continue20)
    checkingRef.current = true;
    setChecking(true);
    const seq = ++couponSeq.current;
    const subtotalAtStart = c.subtotal;
    try {
      const r = await Promise.race([
        checkCoupon(code, c.subtotal),
        new Promise<never>((_, reject) => setTimeout(() => reject(new CouponCheckError("unavailable", ar ? "التحقق من الكوبون أخد وقت طويل، جرّب تاني" : "Coupon check timed out, try again")), 8000)),
      ]);
      if (couponSeq.current !== seq) return;
      if (subtotalRef.current !== subtotalAtStart) { setCouponMsg(ar ? "السلة اتغيرت أثناء فحص الكوبون، طبّقه تاني" : "Cart changed while checking the coupon — apply it again"); return; } // نتيجة فحص على مجموع قديم ما تثبّتش
      setCoupon(r);
      try { sessionStorage.setItem("dd-coupon", r.code); } catch { /* ignore */ }
      setCouponMsg(ar ? `الكوبون اتطبق: خصم ${money(r.discount, lang)}` : `Coupon applied: ${money(r.discount, lang)} off`);
    } catch (e: any) {
      if (couponSeq.current !== seq) return;
      setCoupon(null);
      if (!couponUnavailable(e)) try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
      setCouponMsg(localizeStoreError(e?.message, lang, "coupon"));
    } finally { checkingRef.current = false; setChecking(false); }
  }

  if (editMode) {
    return (
      <div className="container-x py-16">
        <div className="mx-auto max-w-md rounded-xl border-2 border-amber-400 bg-amber-50 p-6 text-center">
          <h1 className="mb-2 text-2xl font-black">{ar ? "أنت في وضع التعديل" : "You are in edit mode"}</h1>
          <p className="mb-4 text-sm text-neutral-700">
            {ar ? "الشراء مقفول على حساب الأدمن. لو عايز تجرب الطلب زي العميل، حوّل للمعاينة." : "Buying is off for an admin session. Switch to preview to try an order as a customer."}
          </p>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setPreview(true)} className="btn btn-primary">{ar ? "عرض كالعميل" : "Preview as customer"}</button>
            <Link href={`/${lang}/admin`} className="btn btn-outline">{ar ? "لوحة التحكم" : "Dashboard"}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (placed) {
    const wa = waLink(settings.whatsapp, ar ? `طلب رقم ${placed.invoice_number}` : `Order ${placed.invoice_number}`);
    return (
      <div className="container-x py-16">
        <div className="mx-auto max-w-xl rounded-xl border-2 border-green-600 bg-green-50 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white"><Check size={28} /></div>
          <h1 ref={placedRef} tabIndex={-1} className="mb-2 text-2xl font-black outline-none">{ar ? "تم تسجيل طلبك" : "Order placed"}</h1>
          <p className="mb-1 text-lg font-bold">{ar ? "رقم الطلب" : "Order number"}: #{placed.invoice_number}</p>
          <p className="mb-4">{ar ? "الإجمالي" : "Total"}: <b>{money(placed.total, lang)}</b></p>
          <p className="mb-4 text-sm text-neutral-700">{STATE_LABEL[placed.state]?.[lang] ?? placed.state}</p>
          {placedUnlinked && (
            <p role="alert" className="mb-4 rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              {ar ? "طلبك اتسجل، بس ممكن ما يظهرش في «طلباتي». احتفظ برقم الطلب وكلّمنا لو احتجت أي حاجة."
                  : "Your order is recorded, but it may not appear in “My orders”. Keep your order number and contact us if you need anything."}
            </p>
          )}
          {placed.state === "awaiting_transfer" && (
            <div className="mb-4 rounded-lg bg-white p-4 text-sm text-neutral-800">
              {ar ? "حوّل المبلغ على " : "Transfer to "}
              <b>{placedPay?.account || (placedPay?.method === "instapay" ? settings.instapay : settings.vodafoneCash)}</b>
              {ar ? " وابعت صورة التحويل على واتساب عشان نأكد الطلب." : " and send the receipt on WhatsApp to confirm."}
            </div>
          )}
          {wa && <a href={wa} target="_blank" rel="noopener" className="btn btn-primary dd-wa-btn mb-3 inline-flex">{placed.state === "awaiting_transfer" ? (ar ? "ابعت التحويل على واتساب" : "Send receipt on WhatsApp") : (ar ? "كلّمنا على واتساب" : "Message us on WhatsApp")}</a>}
          <div><Link href={`/${lang}`} className="btn btn-outline">{ar ? "كمّل التسوق" : "Continue shopping"}</Link></div>
        </div>
      </div>
    );
  }

  // سلة فاضية بتتقال الأول حتى للزائر، مش بوابة دخول على سلة فاضية.
  if (c.lines.length === 0) return <div className="container-x py-24 text-center"><h1 className="mb-4 text-3xl font-black">{tr("checkout", lang)}</h1><p className="mb-4 font-bold">{tr("emptyCart", lang)}</p><Link href={`/${lang}/collections/all`} className="btn btn-primary">{tr("continue", lang)}</Link></div>;

  // لحد ما فحص الجلسة يخلص ما نعرضش نموذج الدفع: الزائر كان بيشوف
  // «بتطلب كزائر» ويلحق يكتب وبعدين البوابة تبدّل الشاشة وتضيع كتابته
  // (فحص 2026-12-30). حالة محايدة قصيرة بدل الوميض.
  if (!authChecked && !settings.guestCheckout) {
    return (
      <div className="container-x py-24 text-center" role="status" aria-busy="true">
        <h1 className="mb-4 text-3xl font-black">{tr("checkout", lang)}</h1>
        <p className="font-bold text-neutral-500">{ar ? "جاري التحقق من حسابك…" : "Checking your account…"}</p>
      </div>
    );
  }

  // لو المالك رجّع الوضع لحساب إجباري، الزائر بيشوف نفس الشاشة القديمة.
  if (authChecked && !signedIn && !settings.guestCheckout) {
    return (
      <div className="container-x py-16">
        <div className="mx-auto max-w-md rounded-xl border-2 border-brand-600 bg-brand-50 p-6 text-center">
          <h1 className="mb-2 text-2xl font-black">{ar ? "سجّل دخول الأول" : "Sign in first"}</h1>
          <p className="mb-4 text-sm text-neutral-700">
            {ar ? "الطلب من الموقع محتاج حساب دلوقتي. سجّل دخول أو اعمل حساب، وسلتك هتفضل زي ما هي." : "Orders need an account right now. Sign in or create one, and your cart stays as it is."}
          </p>
          <Link href={`/${lang}/account?next=checkout`} className="btn btn-primary">{ar ? "دخول أو حساب جديد" : "Sign in or create account"}</Link>
        </div>
      </div>
    );
  }

  const steps = [ar ? "بيانات التوصيل" : "Delivery details", ar ? "الدفع" : "Payment"];

  async function submit(asGuest = false) {
    // فحص كوبون جارٍ: التأكيد يستنى نتيجته عشان الخصم ما يضيعش بصمت
    // ورد متأخر ما يحييش الكوبون بعد نجاح الطلب.
    if (checking || pendingCoupon.current) { setError(ar ? "بنفحص الكوبون، استنى لحظة وبعدين أكّد الطلب" : "Checking the coupon — wait a moment, then place the order"); return; }
    if (sending) return;
    setError("");
    setSessionChoice(false);
    if (!method || !methods.includes(method)) { setMethod(""); setError(ar ? "اختار طريقة الدفع" : "Choose a payment method"); return; }
    // سطر غير متاح (نفد بعد الإضافة) ما يتبعتش فيفشل الطلب كله متأخرًا:
    // العميل يشيله بنفسه من الملخص، من غير حذف صامت.
    if (c.lines.some((l) => l.maxQty === 0)) {
      setError(ar ? "في منتج في سلتك بقى غير متاح. شيله من ملخص الطلب الأول وبعدين أكّد الطلب." : "An item in your cart became unavailable. Remove it from the order summary first, then place the order.");
      return;
    }
    // لقطة واحدة لحظة الضغط: البصمة وجسم الطلب ومسح السلة كلهم من نفس
    // المحتوى، فتغيير سلة/كوبون في تبويب تاني أثناء انتظار الجلسة ما
    // يبعتش طلب مختلف عن اللي العميل شافه ودوّس عليه.
    const sentLines = c.lines.map((l) => ({ variantId: l.variantId, bundleId: l.bundleId, qty: l.qty }));
    const sentForm = { ...form };
    const sentCoupon = coupon?.code || undefined;
    const sentReference = reference;
    const sentMethod = method;
    const sentAccount = method === "instapay" ? settings.instapay : method === "vodafone_cash" ? settings.vodafoneCash : "";
    setSending(true);
    // مفتاح الطلب مربوط بمحتوى المحاولة: لو السلة/البيانات/الدفع اتغيروا بعد
    // محاولة فاشلة، مفتاح جديد — عشان ما يرجعش طلب قديم بـ duplicate ويتمسح
    // الجديد. نفس المحاولة بالحرف (إعادة ضغط/شبكة) بتفضل بنفس المفتاح.
    // الملاحظات ومرجع التحويل بره البصمة: تعديلهم بعد محاولة فاشلة ما
    // يولّدش طلبًا مكررًا. والمفتاح محفوظ في sessionStorage فـreload بعد
    // نجاح خفي أو انقطاع رد بيكمّل بنفس المفتاح بدل مفتاح جديد وطلب مكرر.
    // البصمة مرتبة ومطبعة: إعادة ترتيب نفس السلة أو مسافة زائدة أو صيغة
    // هاتف مختلفة لنفس الرقم ما تولّدش مفتاحًا جديدًا وطلبًا مكررًا.
    // التطبيع للبصمة بس، بيانات الطلب المرسلة زي ما هي.
    const normText = (v: string) => v.trim().replace(/\s+/g, " ");
    const normPhone = (v: string) => {
      let d = cleanPhone(v).replace(/\D/g, "");
      if (d.startsWith("0020")) d = d.slice(4);
      else if (d.startsWith("20") && d.length === 12) d = d.slice(2);
      if (d.startsWith("0")) d = d.slice(1);
      return d;
    };
    const fingerprint = JSON.stringify([
      sentLines.map((l) => [l.variantId, l.bundleId ?? "", l.qty]).sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1]))),
      [normText(sentForm.name), normPhone(sentForm.phone), normText(sentForm.governorate), normText(sentForm.city), normText(sentForm.address)],
      sentMethod,
      (sentCoupon ?? "").trim().toUpperCase(),
      // الهوية جزء من البصمة: مفتاح طلب حساب ما يتعادش لحساب تاني/زائر.
      asGuest ? "guest" : (customerEmail || "guest").trim().toLowerCase(),
    ]);
    let key = "";
    try {
      const saved = JSON.parse(sessionStorage.getItem("dd-order-key") || "null") as { fingerprint?: unknown; key?: unknown } | null;
      if (saved && saved.fingerprint === fingerprint && typeof saved.key === "string" && saved.key.length >= 8 && saved.key.length <= 128) {
        key = saved.key;
      }
    } catch { /* تخزين غير متاح: بنكمل بمفتاح جديد للمحاولة دي */ }
    if (!key) {
      key = newIdempotencyKey();
      try { sessionStorage.setItem("dd-order-key", JSON.stringify({ fingerprint, key })); } catch { /* ignore */ }
    }
    // الطلب ممكن يكمّل من غير حساب، بس اللي كان مسجلًا وجلسة فشلت وقت
    // الإرسال ما بيتحولش لزائر بصمت: الإرسال بيقف وبيختار بنفسه.
    const hadStoredSession = Boolean(loadCustomer());
    const session = asGuest ? null : await validSession().catch(() => null);
    if (!asGuest && !session && (signedIn || hadStoredSession)) {
      setSending(false);
      setSessionChoice(true);
      setError(settings.guestCheckout
        ? (ar
          ? "جلستك انتهت أو مش قادرين نتأكد منها، فوقفنا إرسال الطلب عشان ما يتبعتش كزائر من غير ما تعرف. سجّل دخول تاني، أو كمّل كزائر لو عايز."
          : "Your session expired or could not be verified, so we paused the order instead of sending it as a guest without telling you. Sign in again, or continue as a guest if you prefer.")
        : (ar
          ? "جلستك انتهت أو مش قادرين نتأكد منها، فوقفنا إرسال الطلب. سجّل دخول تاني عشان تكمّل، وسلتك زي ما هي."
          : "Your session expired or could not be verified, so we paused the order. Sign in again to continue — your cart is unchanged."));
      return;
    }
    // الشاشة عارضة «الطلب هيتسجل على حساب X» من وقت الفتح: لو الجلسة
    // اتبدلت في تبويب تاني، ما نربطش الطلب بحساب تاني صامتًا.
    if (!asGuest && session && (session.email || "").toLowerCase() !== (customerEmail || "").toLowerCase()) {
      setSending(false);
      setSessionChoice(true);
      setError(ar
        ? "الحساب اتغيّر في تبويب تاني، فوقفنا إرسال الطلب عشان ما يتسجلش على حساب غير اللي ظاهر قدامك. حدّث الصفحة، أو كمّل كزائر لو عايز."
        : "The account changed in another tab, so we paused the order instead of recording it under a different account than the one shown. Refresh the page, or continue as a guest if you prefer.");
      return;
    }
    // مهلة ٢٥ ثانية: الزر ما يفضلش معلّق للأبد، وانقطاع الرد ما يعنيش
    // إن الطلب ما وصلش — الرسالة بتقول كده والمفتاح والسلة بيفضلوا زي
    // ما هما عشان إعادة المحاولة بنفس المفتاح ما تعملش طلبًا مكررًا.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const r = await fetch("/api/orders/", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) },
        body: JSON.stringify({
          idempotency_key: key,
          customer: sentForm,
          items: sentLines.filter((l) => !l.bundleId).map((l) => ({ product_id: l.variantId, qty: l.qty })),
          bundles: sentLines.filter((l) => l.bundleId).map((l) => ({ bundle_id: l.bundleId, qty: l.qty })),
          payment_method: sentMethod,
          // مرجع التحويل لطرق التحويل بس، ومتقصّ من المسافات.
          payment_reference: sentMethod === "cod" ? undefined : sentReference.trim() || undefined,
          coupon: sentCoupon,
          lang,
        }),
        signal: ctrl.signal,
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) {
        // رد نجاح مشوّه الشكل: الطلب ممكن يكون اتسجل فعلًا، فدي حالة
        // عدم تأكد مش رفض — بنفس رسالة المهلة وبنفس المفتاح.
        if (r.ok) {
          setError(ar ? "مش متأكدين إن الطلب وصل ولا لأ. ما تكررش الطلب قبل ما تتأكد مننا أو من «طلباتي»." : "We could not confirm whether your order went through. Please do not place it again before checking with us or in “My orders”.");
          return;
        }
        // جلسة ميتة عند السيرفر: زرار «سجّل دخول تاني» يظهر زي فشل
        // الفحص المحلي، بدل رسالة بس والعميل يدور بنفسه.
        if (r.status === 401) setSessionChoice(true);
        setError(localizeStoreError(j?.error, lang, "order"));
        return;
      }
      // تحقق صارم من شكل النجاح قبل مسح السلة/الكوبون/المفتاح: رد ناقص
      // الحقول حالة عدم تأكد، والسلة والمفتاح بيفضلوا زي ما هما.
      const ord = j.order as PlacedOrder | null;
      if (!ord || typeof ord.invoice_number !== "number" || !Number.isFinite(ord.invoice_number)
        || typeof ord.total !== "number" || !Number.isFinite(ord.total) || ord.total < 0
        || typeof ord.state !== "string" || !ord.state.trim()) {
        setError(ar ? "مش متأكدين إن الطلب وصل ولا لأ. ما تكررش الطلب قبل ما تتأكد مننا أو من «طلباتي»." : "We could not confirm whether your order went through. Please do not place it again before checking with us or in “My orders”.");
        return;
      }
      setPlacedPay({ method: sentMethod, account: sentAccount });
      setPlaced(ord);
      setPlacedUnlinked(Boolean(session) && j.linked === false);
      // الطلب اتأكد: مفتاح المحاولة وكوبونها ما يتلقطوش في طلب جديد.
      try { sessionStorage.removeItem("dd-order-key"); } catch { /* ignore */ }
      try { sessionStorage.removeItem("dd-checkout-draft"); } catch { /* ignore */ }
      try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ }
      c.clearSent(sentLines);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        setError(ar ? "الطلب أخد وقت طويل ومش متأكدين إنه وصل ولا لأ. ما تكررش الطلب قبل ما تتأكد مننا أو من «طلباتي» — ولو حاولت تاني بنفس البيانات مش هيتعمل طلب مكرر." : "The order took too long and we could not confirm whether it went through. Please do not place it again before checking with us or in “My orders” — retrying with the same details will not create a duplicate.");
      } else {
        setError(ar ? "مش قادرين نوصل للسيرفر، جرّب تاني" : "Cannot reach the server, try again");
      }
    } finally { clearTimeout(timer); setSending(false); }
  }

  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-3xl font-black">{tr("checkout", lang)}</h1>
      <ol className="mb-8 flex items-center gap-3 text-sm font-bold">
        {steps.map((s, i) => (
          <li key={s} aria-current={step === i + 1 ? "step" : undefined} className="flex items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full ${step > i + 1 ? "bg-green-600 text-white" : step === i + 1 ? "bg-brand-600 text-white" : "bg-neutral-200"}`}>{step > i + 1 ? <Check size={14} /> : num(i + 1, lang)}</span>{s}
            {i === 0 && <span className="mx-2 h-px w-10 bg-neutral-300" />}
          </li>
        ))}
      </ol>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {step === 1 ? (
            <form ref={step1Ref} tabIndex={-1} noValidate className="grid gap-4 outline-none sm:grid-cols-2" onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              // الصلاحية الفعلية بعد القص: اسم/عنوان مسافات ما يعدّيش
              // رغم إن minLength بيعد المسافات.
              if (!nameOk || !phoneOk || !governorateOk || !addressOk) {
                setTried(true);
                if (!f.checkValidity()) { f.reportValidity(); return; }
                const bad = !nameOk ? "name" : !phoneOk ? "phone" : !governorateOk ? "governorate" : "address";
                f.querySelector<HTMLElement>(`[name="${bad}"]`)?.focus();
                return;
              }
              setStep(2); window.scrollTo({ top: 0 });
            }}>
              <label className="block"><span className="mb-1 block text-sm font-bold">{ar ? "الاسم بالكامل" : "Full name"}</span><input required name="name" maxLength={120} aria-invalid={tried && !nameOk ? true : undefined} autoComplete="name" aria-label={ar ? "الاسم بالكامل" : "Full name"} minLength={3} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={ar ? "الاسم بالكامل" : "Full name"} /></label>
              <label className="block"><span className="mb-1 block text-sm font-bold">{ar ? "رقم الموبايل" : "Mobile number"}</span><input required name="phone" aria-invalid={tried && !phoneOk ? true : undefined} autoComplete="tel" inputMode="tel" aria-label={ar ? "رقم الموبايل" : "Mobile number"} className="input" type="tel" dir="ltr" pattern="(\+?20)?0?1[0125][0-9]{8}" title={ar ? "رقم موبايل مصري صحيح، مثال 01000000000" : "A valid Egyptian mobile, e.g. 01000000000"} value={form.phone} onChange={(e) => setForm({ ...form, phone: cleanPhone(e.target.value) })} placeholder={ar ? "رقم الموبايل" : "Mobile number"} /></label>
              <label className="block"><span className="mb-1 block text-sm font-bold">{ar ? "المحافظة" : "Governorate"}</span><select required name="governorate" aria-invalid={tried && !governorateOk ? true : undefined} autoComplete="address-level1" aria-label={ar ? "المحافظة" : "Governorate"} className="input" value={form.governorate} onChange={(e) => setForm({ ...form, governorate: e.target.value })}>
                <option value="">{ar ? "اختار المحافظة" : "Governorate"}</option>
                {GOVERNORATES.map((g) => <option key={g.en} value={g.ar}>{ar ? g.ar : g.en}</option>)}
              </select></label>
              <label className="block"><span className="mb-1 block text-sm font-bold">{ar ? "المدينة / المنطقة" : "City / area"}</span><input name="city" maxLength={60} autoComplete="address-level2" aria-label={ar ? "المدينة / المنطقة" : "City / area"} className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder={ar ? "المدينة / المنطقة" : "City / area"} /></label>
              <label className="block sm:col-span-2"><span className="mb-1 block text-sm font-bold">{ar ? "العنوان بالتفصيل" : "Street address"}</span><input required name="address" maxLength={400} aria-invalid={tried && !addressOk ? true : undefined} autoComplete="street-address" aria-label={ar ? "العنوان بالتفصيل" : "Street address"} minLength={6} className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder={ar ? "العنوان بالتفصيل" : "Street address"} /></label>
              <label className="block sm:col-span-2"><span className="mb-1 block text-sm font-bold">{ar ? "ملاحظات (اختياري)" : "Notes (optional)"}</span><textarea name="notes" maxLength={400} aria-label={ar ? "ملاحظات (اختياري)" : "Notes (optional)"} className="input" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={ar ? "ملاحظات (اختياري)" : "Notes (optional)"} /></label>
              {(() => {
                // الزرار باهت لحد ما الأساسيات تكتمل، وسطر تحته بيقول إيه
                // الناقص بالظبط بدل ما العميل يخمّن. الزرار لسه قابل للضغط
                // قصدًا عشان رسائل التحقق تظهر عند المحاولة.
                const missing = [
                  ...(nameOk ? [] : [ar ? "الاسم بالكامل" : "full name"]),
                  ...(phoneOk ? [] : [ar ? "رقم الموبايل" : "mobile number"]),
                  ...(governorateOk ? [] : [ar ? "المحافظة" : "governorate"]),
                  ...(addressOk ? [] : [ar ? "العنوان بالتفصيل" : "street address"]),
                ];
                return (
                  <div className="sm:col-span-2">
                    <button aria-disabled={missing.length > 0} aria-describedby={missing.length ? "dd-checkout-missing" : undefined} className={`btn btn-primary w-full ${missing.length ? "opacity-50 saturate-50" : ""}`}>{ar ? "المتابعة للدفع" : "Continue to payment"}</button>
                    {missing.length > 0 && (
                      <p id="dd-checkout-missing" className="mt-2 text-center text-sm text-neutral-600">
                        {ar ? `كمّل ${missing.join(" و")} عشان تكمل للدفع.` : `Add your ${missing.join(", ")} to continue to payment.`}
                      </p>
                    )}
                  </div>
                );
              })()}
            </form>
          ) : (
            <div ref={step2Ref} tabIndex={-1} className="space-y-5 outline-none" aria-label={ar ? "خطوة الدفع" : "Payment step"}>
              <div className="rounded-xl border bg-white p-5 text-sm">
                <div className="mb-2 flex items-center justify-between font-bold">
                  <span>{ar ? "التوصيل إلى" : "Deliver to"}</span>
                  <button type="button" className="inline-flex min-h-11 items-center text-brand-600 underline" disabled={sending} onClick={() => setStep(1)}>{ar ? "تعديل" : "Edit"}</button>
                </div>
                <p>{form.name} · <span dir="ltr">{form.phone}</span></p>
                <p className="text-neutral-600">{[GOVERNORATES.find((g) => g.ar === form.governorate)?.[lang] ?? form.governorate, form.city, form.address].filter(Boolean).join(" — ")}</p>
              </div>

              <fieldset className="space-y-3">
                <legend className="mb-3 font-bold">{ar ? "طريقة الدفع" : "Payment method"}</legend>
                {options.filter((o) => !o.available).map((o) => (
                  <div key={o.method} className="rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-600">
                    <span className="font-bold">{PAYMENT_LABEL[o.method][lang]}</span>
                    <span className="mt-1 block text-xs">{ar ? "مش متاحة دلوقتي — الحساب لسه مش متسجل عندنا." : "Not available right now — the account is not set up yet."}</span>
                  </div>
                ))}
                {methods.length === 0 && (
                  <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                    {ar ? "الدفع مش مفعّل على الموقع دلوقتي. كلّمنا على واتساب ونكمّل الطلب معاك." : "Payment is not enabled on the site yet. Message us on WhatsApp and we will finish the order with you."}
                    {settings.whatsapp && (
                      <a href={waLink(settings.whatsapp, ar ? "عايز أطلب" : "I want to order")} target="_blank" rel="noopener" className="mt-2 block font-bold underline">
                        {ar ? "كلّمنا على واتساب" : "Message us on WhatsApp"}
                      </a>
                    )}
                  </div>
                )}
                {methods.map((m) => (
                  <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 ${method === m ? "border-brand-600 bg-brand-50" : "border-neutral-200"}`}>
                    <input type="radio" name="pm" className="mt-1" disabled={sending} checked={method === m} onChange={() => { setMethod(m); setReference(""); }} />
                    <span className="flex-1">
                      <span className="flex items-center gap-2 font-bold">
                        {m === "instapay" ? <Wallet size={16} /> : m === "vodafone_cash" ? <Banknote size={16} /> : <Truck size={16} />}
                        {PAYMENT_LABEL[m][lang]}
                      </span>
                      <span className="mt-1 block text-sm text-neutral-600">
                        {m === "instapay" ? (ar ? "حوّل على إنستا باي: " : "Transfer to InstaPay: ")
                          : m === "vodafone_cash" ? (ar ? "حوّل على فودافون كاش: " : "Transfer to Vodafone Cash: ")
                          : (ar ? "تدفع للمندوب عند الاستلام." : "Pay the courier on delivery.")}
                        {m === "instapay" && <b dir="ltr">{settings.instapay}</b>}
                        {m === "vodafone_cash" && <b dir="ltr">{settings.vodafoneCash}</b>}
                      </span>
                      {m !== "cod" && method === m && (
                        <span className="mt-1 block text-sm font-bold text-brand-700">
                          {!settings.shipping
                            ? (ar ? `المبلغ قبل الشحن: ${money(total, lang)} — الشحن بيتحسب عند تأكيد الطلب` : `Amount before shipping: ${money(total, lang)} — shipping is calculated when the order is confirmed`)
                            : (ar ? `المبلغ المطلوب تحويله: ${money(total, lang)}` : `Amount to transfer: ${money(total, lang)}`)}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </fieldset>

              {method && method !== "cod" && (
                <div className="space-y-2 rounded-xl border-2 border-brand-100 bg-brand-50/40 p-4">
                  <p className="text-sm font-bold">{ar ? "بعد ما تحوّل، قولنا إنك دفعت" : "Once you have transferred, tell us you paid"}</p>
                  <input name="transfer-reference" maxLength={120} autoComplete="off" disabled={sending} aria-label={ar ? "رقم عملية التحويل (اختياري)" : "Transfer reference (optional)"} className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={ar ? "رقم عملية التحويل (اختياري)" : "Transfer reference (optional)"} />
                  <p className="text-xs text-neutral-600">
                    {ar ? "الطلب بيتسجل «بانتظار تأكيد الدفع» لحد ما نتأكد من التحويل، وبعدها بنجهّزه."
                        : "The order is held as awaiting payment until we confirm the transfer, then we prepare it."}
                  </p>
                </div>
              )}

              {error && <div role="alert" className="flex items-start gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</div>}
              {sessionChoice && (
                <div className="flex flex-wrap gap-3">
                  <Link href={`/${lang}/account?next=checkout`} className="btn btn-primary">{ar ? "سجّل دخول تاني" : "Sign in again"}</Link>
                  {settings.guestCheckout && (
                    <button type="button" className="btn btn-outline" disabled={sending} onClick={() => { void submit(true); }}>
                      {ar ? "كمّل كزائر" : "Continue as guest"}
                    </button>
                  )}
                </div>
              )}

              {c.lines.some((l) => l.maxQty === 0) && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs font-bold text-red-700">
                  {ar ? "تأكيد الطلب مقفول عشان في منتج غير متاح في ملخص الطلب — شيله الأول." : "Placing the order is paused because an unavailable item is in the order summary — remove it first."}
                </p>
              )}
              <div className="flex gap-3">
                <button className="btn btn-outline" onClick={() => setStep(1)} disabled={sending}>{ar ? "رجوع" : "Back"}</button>
                <button className="btn btn-primary flex-1 shadow-lg shadow-brand-600/25" onClick={() => { void submit(); }} disabled={sending || checking || methods.length === 0 || c.lines.some((l) => l.maxQty === 0)}>{sending ? (ar ? "جاري تسجيل الطلب…" : "Placing order…") : (ar ? "تأكيد الطلب" : "Place order")}</button>
              </div>
              <p className="flex items-center gap-2 text-xs text-neutral-500"><Lock size={12} />{ar ? "السعر والمخزون بيتأكدوا من قاعدة البيانات وقت الطلب." : "Price and stock are checked against the database when you order."}</p>
          {customerEmail
            ? <p className="text-xs text-neutral-500">{ar ? "الطلب هيتسجل على حساب" : "Ordering as"} <b dir="ltr">{customerEmail}</b></p>
            : <p className="text-xs text-neutral-500">{ar ? "بتطلب كزائر — مش محتاج حساب." : "Ordering as a guest — no account needed."} {<Link href={`/${lang}/account`} className="underline">{ar ? "عندك حساب؟" : "Have an account?"}</Link>}</p>}
            </div>
          )}
        </div>
        <aside className="h-fit space-y-3 rounded-xl border bg-neutral-50 p-5 text-sm">
          <ul className="divide-y">{c.lines.map((l) => (
            <li key={l.variantId} className="flex justify-between gap-3 py-2">
              <span className="min-w-0">{cartLineName(l, lang)} <span className="text-neutral-500">× {num(l.qty, lang)}</span><br /><span className="text-xs text-neutral-500"><bdi>{cartVariantLabel(l, products, lang)}</bdi></span>
                {l.maxQty === 0 && (
                  <span className="mt-1 flex items-center gap-2">
                    <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-bold text-red-700">{ar ? "غير متاح حاليًا" : "Currently unavailable"}</span>
                    <button type="button" className="inline-flex min-h-11 items-center text-xs font-bold text-red-700 underline" disabled={sending} onClick={() => c.remove(l.variantId)}>{ar ? "شيله من السلة" : "Remove from cart"}</button>
                  </span>
                )}
              </span>
              <b className="shrink-0 whitespace-nowrap">{money(l.price * l.qty, lang)}</b>
            </li>
          ))}</ul>
          {c.lines.some((l) => l.maxQty === 0) && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs font-bold text-red-700">
              {ar ? "في منتج غير متاح في الطلب — شيله الأول عشان الطلب يتبعت." : "An unavailable item is in the order — remove it first so the order can be placed."}
            </p>
          )}
          <div className="flex justify-between"><span>{tr("subtotal", lang)}</span><b>{money(c.subtotal, lang)}</b></div>
          <div className="flex gap-2">
            <input name="coupon" maxLength={40} autoComplete="off" disabled={checking || sending} aria-label={ar ? "كود الخصم" : "Coupon code"} className="input min-h-11 text-sm" value={couponInput} onChange={(e) => { const v = e.target.value.toUpperCase(); setCouponInput(v); if ((coupon && v.trim() !== coupon.code) || (pendingCoupon.current && v.trim() !== pendingCoupon.current)) { pendingCoupon.current = ""; couponSeq.current++; setCoupon(null); pickedCoupon.current = false; try { sessionStorage.removeItem("dd-coupon"); } catch { /* ignore */ } setCouponMsg(ar ? "الكوبون اتلغى عشان الكود اتغير، طبّقه تاني" : "Coupon cancelled because the code changed — apply it again"); } }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyCoupon(); } }} placeholder={ar ? "كود الخصم" : "Coupon code"} />
            <button type="button" className="btn btn-outline min-h-11 !px-3 text-xs" onClick={applyCoupon} disabled={checking || sending}>{checking ? "…" : (ar ? "تطبيق" : "Apply")}</button>
          </div>
          {couponMsg && <p role={coupon ? "status" : "alert"} className={`text-xs font-bold ${coupon ? "text-green-700" : "text-red-700"}`}>{couponMsg}</p>}
          {discount > 0 && <div className="flex justify-between text-green-700"><span>{ar ? "الخصم" : "Discount"}</span><b>-{money(discount, lang)}</b></div>}
          <div className="flex justify-between"><span>{tr("shippingL", lang)}</span><b>{!settings.shipping ? tr("shipAtCheckout", lang) : shipping === 0 ? tr("free", lang) : money(shipping, lang)}</b></div>
          <div className="flex justify-between border-t pt-3 text-lg"><b>{tr("total", lang)}</b><b>{money(total, lang)}</b></div>
          {!settings.shipping && <p className="text-xs text-neutral-500">{ar ? "الإجمالي ده قبل الشحن." : "This total is before shipping."}</p>}
        </aside>
      </div>
    </div>
  );
}
