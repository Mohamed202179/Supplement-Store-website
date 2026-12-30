"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LogOut, Package, User, AlertCircle, Check } from "lucide-react";
import { money, num } from "@/lib/format";
import { tr } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { GOVERNORATES, PAYMENT_LABEL, STATE_LABEL, type PaymentMethod } from "@/lib/orders";
import {
  signIn, signUp, signOut, sendReset, resendConfirmation, loadProfile, saveProfile, loadMyOrders,
  validSession, setPassword as saveNewPassword, takeHashSession, loadAuthUser, loadCustomer, type CustomerProfile, type CustomerOrder,
} from "@/lib/customer";


// حقل بعنوان ظاهر فوقه زي صفحة الدفع، مش placeholder بس بيختفي أول ما العميل يكتب.
const cleanPhone = (v: string) => {
  const raw = String(v ?? "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^0-9+]/g, "");
  return raw.startsWith("+") ? "+" + raw.slice(1).replace(/\+/g, "") : raw.replace(/\+/g, "");
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold">{label}</span>
      {children}
    </label>
  );
}

export default function AccountPage() {
  const lang = (useParams().lang as Lang) || "ar";
  const ar = lang === "ar";
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [form, setForm] = useState({ full_name: "", phone: "", governorate: "", city: "", address: "" });
  // خانات العميل كتب فيها أثناء التحميل ما تتمسحش لما البروفايل يوصل.
  const formDirty = useRef<Set<string>>(new Set());
  const editForm = (patch: Partial<typeof form>) => {
    Object.keys(patch).forEach((k) => formDirty.current.add(k));
    setForm((f) => ({ ...f, ...patch }));
  };
  const [emailShown, setEmailShown] = useState("");
  // الإيميل اتأكد؟ كود عرض الترحيب ما يظهرش غير بعد التأكيد.
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  // الكود نفسه ما بيجيش في payload الصفحة: بييجي من /api/offer بعد تأكيد
  // الإيميل بس، وبيفضل فاضي لأي زائر أو حساب غير مؤكد.
  const [offerCode, setOfferCode] = useState("");
  const [profileReady, setProfileReady] = useState(true);
  const [ordersUnavailable, setOrdersUnavailable] = useState(false);
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [saved, setSaved] = useState(false);
  const formRef = useRef(form);
  formRef.current = form;
  const [confirmEmail, setConfirmEmail] = useState("");
  // جاي من بوابة الدفع: بعد الدخول/التأكيد نعرض رجوع مباشر لإتمام الطلب
  // بدل ما العميل يدور على السلة بنفسه (السلة والمسودة محفوظين).
  const [nextCheckout, setNextCheckout] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [newPass, setNewPass] = useState("");
  const [newPass2, setNewPass2] = useState("");

  useEffect(() => {
    (async () => {
      // رابط التأكيد أو إعادة التعيين بيرجّع التوكن في العنوان.
      const h = await takeHashSession();
      if (h?.type === "recovery") {
        setRecovery(true); setSignedIn(true); setReady(true);
        return;
      }
      const q = new URLSearchParams(window.location.search);
      // جاي من نافذة عرض الترحيب: بنفتح تبويب «حساب جديد» وبنملا الإيميل اللي كتبه
      // هو بس، والباقي بيفضل فاضي عشان يكمّل بياناته بنفسه.
      let qEmail = (q.get("email") || "").trim();
      if (!qEmail) { try { qEmail = (sessionStorage.getItem("dd-signup-email") || "").trim(); sessionStorage.removeItem("dd-signup-email"); } catch { /* ignore */ } }
      if (q.get("signup") || qEmail) setTab("signup");
      if (q.get("next") === "checkout") setNextCheckout(true);
      if (qEmail) setEmail(qEmail);
      // إيميل في الرابط (روابط قديمة) بيتمسح من العنوان بعد القراءة.
      if (q.has("email")) { q.delete("email"); window.history.replaceState(null, "", `${window.location.pathname}${q.toString() ? `?${q.toString()}` : ""}`); }
      const s = await validSession();
      setSignedIn(Boolean(s));
      setReady(true);
      if (h?.type === "error") setError(ar ? "الرابط ده انتهى أو مش صالح، اطلب رسالة جديدة من تحت." : "That link has expired or is not valid. Request a new email below.");
      else if (h) setNote(ar ? "تم تأكيد إيميلك، أهلاً بيك." : "Your email is confirmed, welcome.");
      else if (q.get("confirmed") && s) setNote(ar ? "تم تأكيد إيميلك، أهلاً بيك." : "Your email is confirmed, welcome.");
      else if (q.get("confirmed")) setNote(ar ? "لو أكّدت إيميلك من الرسالة، سجّل دخول من هنا." : "If you confirmed your email from the message, sign in here.");
      else if (q.get("reset")) setNote(ar ? "الرابط مش صالح، اطلب رابط جديد من نسيت الباسورد." : "That link is not valid, request a new one.");
      if (s) void refresh();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // رقم جيل لكل تحديث: نتيجة تحديث قديم (بعد خروج أو دخول حساب تاني)
  // ما ترجعش تعبّي بيانات الحساب السابق فوق الشاشة.
  const refreshGen = useRef(0);
  async function refresh() {
    const gen = ++refreshGen.current;
    const owner = loadCustomer()?.email ?? "";
    // كل مصدر لوحده: فشل البروفايل ما يوقفش بيانات الحساب ولا الطلبات.
    const [pRes, uRes, oRes] = await Promise.allSettled([loadProfile(), loadAuthUser(), loadMyOrders()]);
    if (gen !== refreshGen.current || (loadCustomer()?.email ?? "") !== owner) return;
    const p = pRes.status === "fulfilled" ? pRes.value : null;
    const u = uRes.status === "fulfilled" ? uRes.value : null;
    setEmailShown(p?.email || u?.email || "");
    setConfirmed(Boolean(u?.confirmed));
    if (u?.error) setError(ar ? "مش قادرين نجيب بيانات حسابك دلوقتي، حدّث الصفحة وحاول تاني." : "We could not load your account details right now. Refresh and try again.");
    // كود العرض عنصر ثانوي: بييجي في الخلفية بمهلة، وما يعلّقش تعبئة
    // البروفايل والطلبات وراه لو الشبكة علّقت.
    if (u?.confirmed) {
      const s = loadCustomer();
      if (s?.access_token) {
        void (async () => {
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 8000);
            try {
              const r = await fetch("/api/offer/", { method: "POST", headers: { Authorization: `Bearer ${s.access_token}` }, signal: ctrl.signal });
              const j = await r.json().catch(() => null);
              if (gen !== refreshGen.current || (loadCustomer()?.email ?? "") !== owner) return;
              if (j?.ok && typeof j.code === "string") setOfferCode(j.code);
            } finally { clearTimeout(timer); }
          } catch { /* الكود ما يظهرش لو الطلب فشل، وباقي الحساب شغال */ }
        })();
      }
    } else setOfferCode("");
    setForm((prev) => {
      const loaded = {
        full_name: p?.full_name || u?.full_name || "",
        phone: cleanPhone(p?.phone || u?.phone || ""),
        governorate: GOVERNORATES.find((g) => g.ar === p?.governorate || g.en.toLowerCase() === String(p?.governorate ?? "").trim().toLowerCase())?.ar || "",
        city: p?.city || "",
        address: p?.address || "",
      };
      (Object.keys(loaded) as (keyof typeof loaded)[]).forEach((k) => {
        if (formDirty.current.has(k)) loaded[k] = prev[k];
      });
      return loaded;
    });
    setProfileReady(Boolean(p));
    if (oRes.status === "fulfilled") {
      setOrders(oRes.value.orders);
      setOrdersUnavailable(oRes.value.unavailable);
    } else {
      setOrders([]);
      setOrdersUnavailable(true);
    }
    const failed = [pRes, uRes, oRes].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    if (failed) setError(String(failed.reason?.message || ""));
  }

  // مزامنة جلسة بين التبويبات: خروج أو تبديل حساب في تبويب تاني ما
  // يسيبش بيانات الحساب السابق معروضة هنا لحد تحديث الصفحة.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== "dd_customer_session" && e.key !== null) return;
      const s = loadCustomer();
      refreshGen.current++;
      if (!s) {
        setSignedIn(false);
        clearPerson();
        return;
      }
      // تبديل حساب في تبويب تاني: تعديلات الحساب الأول ما تتكتبش في
      // بروفايل التاني — النموذج والبيانات المعروضة بيتصفّروا قبل التحديث.
      formDirty.current.clear();
      setForm({ full_name: "", phone: "", governorate: "", city: "", address: "" });
      setEmailShown(""); setConfirmed(false); setOfferCode(""); setSaved(false); setCopied(false);
      setSignedIn(true);
      setOrders(null);
      void refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // تصفير كل بيانات الشخص من الشاشة (جهاز مشترك): الخروج من هنا أو من
  // تبويب تاني ما يسيبش إيميل/باسورد/اسم/موبايل معروضين للي ييجي بعده.
  function clearPerson() {
    setOrders(null); setOrdersUnavailable(false); setProfileReady(true);
    formDirty.current.clear();
    setForm({ full_name: "", phone: "", governorate: "", city: "", address: "" });
    setEmailShown(""); setConfirmed(false); setOfferCode(""); setCopied(false);
    setSaved(false); setNote(""); setError("");
    setEmail(""); setPassword(""); setFullName(""); setPhone("");
    setNewPass(""); setNewPass2(""); setConfirmEmail("");
  }

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setNote(""); setBusy(true);
    try {
      await signIn(email, password, ar);
      setSignedIn(true);
      await refresh();
    } catch (err: any) { setError(String(err?.message || (ar ? "حصلت مشكلة" : "Something went wrong"))); }
    finally { setBusy(false); }
  }

  async function doSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setNote("");
    if (fullName.trim().length < 3) { setError(ar ? "اكتب الاسم بالكامل." : "Enter your full name."); return; }
    if (!/^(\+?20)?0?1[0125][0-9]{8}$/.test(cleanPhone(phone))) { setError(ar ? "اكتب رقم موبايل مصري صحيح." : "Enter a valid Egyptian mobile number."); return; }
    setBusy(true);
    try {
      const r = await signUp(email, password, fullName.trim(), cleanPhone(phone), ar, lang);
      if (r.needsConfirm) {
        setConfirmEmail(email.trim());
        setTab("login");
      } else {
        setSignedIn(true);
        await refresh();
      }
    } catch (err: any) { setError(String(err?.message || (ar ? "حصلت مشكلة" : "Something went wrong"))); }
    finally { setBusy(false); }
  }

  async function doForgot() {
    if (busy) return;
    setError(""); setNote("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(ar ? "اكتب إيميلك الأول عشان نبعت رابط إعادة التعيين." : "Enter your email first so we can send the reset link."); return; }
    setBusy(true);
    try {
      await sendReset(email, ar, lang);
      setNote(ar ? "لو الإيميل ده متسجل، هيوصلك رابط لإعادة تعيين الباسورد." : "If that email is registered, a reset link is on its way.");
    } catch (err: any) { setError(String(err?.message || "")); }
    finally { setBusy(false); }
  }

  async function doSetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPass !== newPass2) { setError(ar ? "الباسوردين مش زي بعض" : "The passwords do not match"); return; }
    setBusy(true);
    try {
      await saveNewPassword(newPass, ar);
      setRecovery(false); setNewPass(""); setNewPass2("");
      setNote(ar ? "تم تغيير الباسورد، أنت داخل دلوقتي." : "Password changed, you are signed in.");
      await refresh();
    } catch (err: any) { setError(String(err?.message || "")); }
    finally { setBusy(false); }
  }

  // نسخ كود عرض الترحيب (نفس زرار النسخ اللي في النافذة).
  async function copyOffer() {
    try {
      await navigator.clipboard.writeText(offerCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setError(ar ? "مش قادرين ننسخ الكود، انسخه بإيدك من فوق." : "Could not copy the code — copy it manually above.");
    }
  }

  async function doLogout() {
    refreshGen.current++;
    await signOut();
    setSignedIn(false);
    clearPerson();
  }

  async function doSave(e: React.FormEvent) {
    e.preventDefault();
    // الحفظ بيستخدم توكن الجلسة الحالية: لو الحساب اتبدل في تبويب تاني
    // والشاشة لسه عارضة بيانات الأول، ما نكتبش بياناته في حساب التاني.
    const ownerNow = (loadCustomer()?.email ?? "").toLowerCase();
    if (!ownerNow || (emailShown && ownerNow !== emailShown.toLowerCase())) {
      setError(ar ? "الحساب اتغيّر في تبويب تاني، فوقفنا الحفظ. حدّث الصفحة وشوف بيانات الحساب الحالي." : "The account changed in another tab, so saving was paused. Refresh to see the current account.");
      return;
    }
    // نفس تحقق التسجيل والدفع: اسم مسافات أو موبايل ناقص ما يتحفظش في
    // البروفايل وبعدين يفاجئ العميل برفض عند الطلب.
    if (form.full_name.trim().length < 3) { setError(ar ? "اكتب الاسم بالكامل." : "Enter your full name."); return; }
    if (!/^(\+?20)?0?1[0125][0-9]{8}$/.test(cleanPhone(form.phone))) { setError(ar ? "اكتب رقم موبايل مصري صحيح." : "Enter a valid Egyptian mobile number."); return; }
    const snapAtSave = JSON.stringify(form);
    setError(""); setSaved(false); setBusy(true);
    try {
      const r = await saveProfile(form);
      if (r.unavailable) {
        // الحفظ محتاج ملف 11، فبنقول للعميل بوضوح بدل ما نعمل ولا حاجة.
        setProfileReady(false);
        setNote(ar ? "الحفظ هيتفعّل بعد تحديث قاعدة البيانات. البيانات اللي كتبتها مش هتتحفظ لحد ساعتها، فخليك فاكرها أو اكتبها عند الطلب." : "Saving turns on after the database update. What you typed will not be saved until then, so keep it handy or enter it at checkout.");
      } else {
        setProfileReady(true);
        if (JSON.stringify(formRef.current) !== snapAtSave) {
          setSaved(false);
          setNote(ar ? "اتحفظ اللي كان مكتوب وقت ما دوست حفظ، بس تعديلاتك أثناء الحفظ لسه ما اتحفظتش — دوس حفظ تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save again.");
        } else {
          setSaved(true);
          setNote("");
          formDirty.current.clear();
          if (r.profile) setForm({
            full_name: r.profile.full_name || form.full_name,
            phone: r.profile.phone || form.phone,
            governorate: r.profile.governorate || form.governorate,
            city: r.profile.city || form.city,
            address: r.profile.address || form.address,
          });
        }
      }
    } catch (err: any) { setError(String(err?.message || "")); }
    finally { setBusy(false); }
  }

  if (!ready) return <div role="status" aria-busy="true" className="container-x py-24 text-center text-neutral-500"><h1 className="mb-4 text-3xl font-black text-neutral-900">{ar ? "حسابي" : "My account"}</h1>{ar ? "جاري التحميل…" : "Loading…"}</div>;

  if (recovery) {
    return (
      <div className="container-x py-10">
        <div className="mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h1 className="mb-2 text-2xl font-black">{ar ? "باسورد جديد" : "New password"}</h1>
          <p className="mb-4 text-sm text-neutral-600">{ar ? "اكتب باسورد جديد لحسابك." : "Choose a new password for your account."}</p>
          <form onSubmit={doSetPassword} className="space-y-3">
            <Field label={ar ? "الباسورد الجديد" : "New password"}><input required minLength={6} name="new-password" autoComplete="new-password" className="input" type="password" dir="ltr" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder={ar ? "باسورد ٦ حروف على الأقل" : "Password, 6 characters or more"} /></Field>
            <Field label={ar ? "اكتب الباسورد تاني" : "Repeat the password"}><input required minLength={6} name="new-password-2" autoComplete="new-password" className="input" type="password" dir="ltr" value={newPass2} onChange={(e) => setNewPass2(e.target.value)} placeholder={ar ? "اكتبه تاني" : "Repeat it"} /></Field>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button className="btn btn-primary w-full" disabled={busy}>{ar ? "احفظ الباسورد" : "Save password"}</button>
          </form>
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="container-x py-10">
        <div className="mx-auto max-w-md">
          <h1 className="mb-6 text-3xl font-black">{ar ? "حسابي" : "My account"}</h1>
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1 text-sm font-bold">
            <button type="button" aria-pressed={tab === "login"} className={`min-h-11 rounded-lg py-2 ${tab === "login" ? "bg-white shadow" : "text-neutral-600"}`} onClick={() => { setTab("login"); setError(""); }}>{ar ? "دخول" : "Sign in"}</button>
            <button type="button" aria-pressed={tab === "signup"} className={`min-h-11 rounded-lg py-2 ${tab === "signup" ? "bg-white shadow" : "text-neutral-600"}`} onClick={() => { setTab("signup"); setError(""); }}>{ar ? "حساب جديد" : "Create account"}</button>
          </div>

          {confirmEmail ? (
            <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="mb-1 font-bold">{ar ? "فاضل خطوة: أكّد إيميلك" : "One step left: confirm your email"}</p>
              <p className="mb-2">
                {ar
                  ? `لو الإيميل ده جديد، بعتنالك رسالة تأكيد على ${confirmEmail}. افتحها ودوس على رابط التأكيد، وبعدها سجّل دخول من هنا. لو مش لاقيها بص في الـ Spam أو الـ Promotions. ولو الإيميل متسجل قبل كده، سجّل دخول على طول أو استخدم «نسيت الباسورد».`
                  : `If this email is new, we sent a confirmation message to ${confirmEmail}. Open it and click the confirm link, then sign in here. Check spam or promotions if you cannot find it. If the email is already registered, just sign in or use “Forgot password”.`}
              </p>
              <button type="button" className="btn btn-outline min-h-11 !px-3 !py-1.5 text-xs" disabled={busy}
                onClick={async () => { setBusy(true); try { await resendConfirmation(confirmEmail, ar, lang); setNote(ar ? "بعتناها تاني." : "Sent again."); } catch (err: any) { setError(String(err?.message || "")); } finally { setBusy(false); } }}>
                {ar ? "ابعت الرسالة تاني" : "Resend the email"}
              </button>
              {note && <p role="status" className="mt-2 font-bold text-green-800">{note}</p>}
              {error && <p role="alert" className="mt-2 font-bold text-red-800">{error}</p>}
            </div>
          ) : null}

          {tab === "login" ? (
            <form className="space-y-3" onSubmit={doLogin}>
              <Field label={ar ? "الإيميل" : "Email"}><input required name="email" autoComplete="email" className="input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={ar ? "الإيميل" : "Email"} /></Field>
              <Field label={ar ? "الباسورد" : "Password"}><input required name="password" autoComplete="current-password" className="input" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={ar ? "الباسورد" : "Password"} /></Field>
              {error && <div role="alert" className="flex items-start gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={16} className="mt-0.5" />{error}</div>}
              {(error.includes("تأكد إيميلك") || error.includes("Confirm your email")) && (
                <button type="button" className="btn btn-outline min-h-11 w-full" disabled={busy || !email.trim()}
                  onClick={async () => { setBusy(true); try { await resendConfirmation(email, ar, lang); setError(""); setNote(ar ? "بعتنالك رسالة تأكيد جديدة، بص في إيميلك والـ Spam." : "We sent a new confirmation email — check your inbox and spam."); } catch (err: any) { setError(String(err?.message || "")); } finally { setBusy(false); } }}>
                  {ar ? "ابعت رسالة التأكيد تاني" : "Resend the confirmation email"}
                </button>
              )}
              {note && <div role="status" className="rounded-lg border-2 border-green-300 bg-green-50 p-3 text-sm text-green-800">{note}</div>}
              <button className="btn btn-primary w-full" disabled={busy}>{busy ? "…" : (ar ? "دخول" : "Sign in")}</button>
              <button type="button" disabled={busy} className="min-h-11 w-full text-sm text-brand-600 underline disabled:opacity-50" onClick={doForgot}>{ar ? "نسيت الباسورد؟" : "Forgot password?"}</button>
            </form>
          ) : (
            <form className="space-y-3" onSubmit={doSignup}>
              <Field label={ar ? "الاسم بالكامل" : "Full name"}><input required minLength={3} maxLength={120} name="name" autoComplete="name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={ar ? "الاسم بالكامل" : "Full name"} /></Field>
              <Field label={ar ? "رقم الموبايل" : "Mobile number"}><input required name="phone" autoComplete="tel" inputMode="tel" className="input" type="tel" dir="ltr" minLength={10} value={phone} onChange={(e) => setPhone(cleanPhone(e.target.value))} placeholder={ar ? "رقم الموبايل" : "Mobile number"} /></Field>
              <Field label={ar ? "الإيميل" : "Email"}><input required name="email" autoComplete="email" className="input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={ar ? "الإيميل" : "Email"} /></Field>
              <Field label={ar ? "الباسورد" : "Password"}><input required minLength={6} name="password" autoComplete="new-password" className="input" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={ar ? "باسورد ٦ حروف على الأقل" : "Password, 6 characters or more"} /></Field>
              {error && <div role="alert" className="flex items-start gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={16} className="mt-0.5" />{error}</div>}
              {note && <div role="status" className="rounded-lg border-2 border-green-300 bg-green-50 p-3 text-sm text-green-800">{note}</div>}
              <button className="btn btn-primary w-full" disabled={busy}>{busy ? "…" : (ar ? "إنشاء الحساب" : "Create account")}</button>
            </form>
          )}
          <p className="mt-6 text-center text-sm text-neutral-500">
            <Link href={`/${lang}`} className="inline-flex min-h-11 items-center underline">{ar ? "رجوع للمتجر" : "Back to the store"}</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container-x py-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-black">{ar ? "حسابي" : "My account"}</h1>
        <button className="btn btn-outline" onClick={doLogout}><LogOut size={16} /> {ar ? "خروج" : "Sign out"}</button>
      </div>

      {nextCheckout && (
        <div className="mb-6 rounded-xl border-2 border-brand-600 bg-brand-50 p-4 text-center">
          <p className="mb-2 font-bold">{ar ? "أنت داخل دلوقتي، وسلتك زي ما هي." : "You are signed in, and your cart is unchanged."}</p>
          <Link href={`/${lang}/checkout`} className="btn btn-primary">{ar ? "كمّل إتمام الطلب" : "Continue to checkout"}</Link>
        </div>
      )}

      {/* كود عرض الترحيب: بيظهر بعد ما الإيميل يتأكد بس، ويفضل هنا في الحساب بعد كده. */}
      {confirmed && offerCode ? (
        <div className="mb-6 rounded-xl border border-neutral-200 bg-white p-4 text-center">
          <p className="font-bold text-brand-700">{ar ? "خصم الترحيب بتاعك" : "Your welcome discount"}</p>
          <p className="mt-1 text-sm text-neutral-600">{ar ? "استخدم الكود في أول طلب." : "Use the code on your first order."}</p>
          <div className="dd-offer-coupon">
            <bdi dir="ltr">{offerCode}</bdi>
            <button type="button" className="dd-offer-copy" onClick={copyOffer}>{copied ? (ar ? "اتنسخ" : "Copied") : (ar ? "انسخ الكود" : "Copy code")}</button><span aria-live="polite" className="sr-only">{copied ? (ar ? "اتنسخ الكود" : "Code copied") : ""}</span>
          </div>
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <form className="space-y-3 rounded-xl border bg-white p-5" onSubmit={doSave} onChange={() => setSaved(false)}>
          <p className="flex items-center gap-2 font-bold"><User size={16} />{ar ? "بياناتي" : "My details"}</p>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-neutral-600">{ar ? "الإيميل" : "Email"}</span>
            <input name="email" autoComplete="email"  className="input bg-neutral-100" type="email" dir="ltr" value={emailShown} readOnly />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-neutral-600">{ar ? "الاسم بالكامل" : "Full name"}</span>
            <input required minLength={3} maxLength={120} name="name" autoComplete="name" className="input" value={form.full_name} onChange={(e) => editForm({ full_name: e.target.value })} placeholder={ar ? "الاسم بالكامل" : "Full name"} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-neutral-600">{ar ? "رقم الموبايل" : "Mobile number"}</span>
            <input required minLength={10} name="phone" autoComplete="tel" inputMode="tel" className="input" type="tel" dir="ltr" value={form.phone} onChange={(e) => editForm({ phone: cleanPhone(e.target.value) })} placeholder={ar ? "رقم الموبايل" : "Mobile number"} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-neutral-600">{ar ? "المحافظة" : "Governorate"}</span>
            <select name="governorate" autoComplete="address-level1" className="input" value={form.governorate} onChange={(e) => editForm({ governorate: e.target.value })}>
              <option value="">{ar ? "اختار المحافظة" : "Governorate"}</option>
              {GOVERNORATES.map((g) => <option key={g.en} value={g.ar}>{ar ? g.ar : g.en}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-neutral-600">{ar ? "المدينة / المنطقة" : "City / area"}</span>
            <input name="city" maxLength={60} autoComplete="address-level2" className="input" value={form.city} onChange={(e) => editForm({ city: e.target.value })} placeholder={ar ? "المدينة / المنطقة" : "City / area"} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-neutral-600">{ar ? "العنوان بالتفصيل" : "Street address"}</span>
            <input name="address" maxLength={400} autoComplete="street-address" className="input" value={form.address} onChange={(e) => editForm({ address: e.target.value })} placeholder={ar ? "العنوان بالتفصيل" : "Street address"} />
          </label>
          {!profileReady && <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{ar ? "حفظ البيانات هيتفعّل بعد تحديث قاعدة البيانات. لحد ساعتها اللي تكتبه هنا مش هيتحفظ، وتقدر تطلب عادي." : "Saving turns on after the database update. Until then what you type here will not be saved, and you can still order."}</div>}
          {note && <div role="status" className="rounded-lg border-2 border-green-300 bg-green-50 p-3 text-sm text-green-800">{note}</div>}
          {error && <div role="alert" className="flex items-start gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={16} className="mt-0.5" />{error}</div>}
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" disabled={busy}>{busy ? "…" : (ar ? "حفظ" : "Save")}</button>
            {saved && <span role="status" className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>}
          </div>
        </form>

        <aside className="h-fit space-y-3 rounded-xl border bg-neutral-50 p-5 text-sm">
          <p className="flex items-center gap-2 font-bold"><Package size={16} />{ar ? "طلباتي" : "My orders"}</p>
          {orders === null ? <p role="status" aria-busy="true" className="text-neutral-500">{ar ? "جاري تحميل طلباتك…" : "Loading your orders…"}</p> : orders.length === 0 ? (
            <p className="text-neutral-500">{ordersUnavailable ? (ar ? "طلباتك هتظهر هنا بعد تحديث قاعدة البيانات." : "Your orders appear here after the database update.") : (ar ? "لسه مفيش طلبات." : "No orders yet.")}</p>
          ) : (
            <ul className="divide-y">
              {orders.map((o) => (
                <li key={o.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <b>#{o.invoice_number != null ? num(o.invoice_number, lang) : "—"}</b>
                    <b>{money(o.total, lang)}</b>
                  </div>
                  <p className="text-xs text-neutral-500">{Number.isNaN(Date.parse(o.created_at)) ? "" : `${new Date(o.created_at).toLocaleDateString(ar ? "ar-EG" : "en-GB")} · `}{STATE_LABEL[o.state as keyof typeof STATE_LABEL]?.[lang] ?? (ar ? "قيد المتابعة" : "In progress")}</p>
                  <p className="text-xs text-neutral-500">{PAYMENT_LABEL[o.payment_method as PaymentMethod]?.[lang] ?? (ar ? "طريقة دفع مسجلة" : "Recorded payment method")}</p>
                  {o.items?.length ? <p className="mt-1 text-xs text-neutral-600">{o.items.map((i) => `${i.name} × ${num(i.qty, lang)}`).join(" · ")}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
