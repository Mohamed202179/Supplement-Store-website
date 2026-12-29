"use client";
// Orders screen for the owner. Signs in with the same account he uses in the POS
// (Supabase Auth on the same project); the RPCs check platform.is_owner(<brand schema>).
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { LogOut, RefreshCw, Phone, MapPin, Package, AlertCircle } from "lucide-react";
import { adminRpc, adminSignIn, adminSignOut, clearSession, loadSession, TOKEN_KEY, type AdminSession } from "@/lib/admin";
import { money } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import type { Lang } from "@/lib/types";
import { PAYMENT_LABEL, STATE_LABEL, type AdminOrder, type OrderState } from "@/lib/orders";

type Session = AdminSession;

export default function AdminOrders() {
  const lang = (useParams().lang as Lang) || "ar";
  const ar = lang === "ar";

  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState<OrderState | "">("");
  const [loading, setLoading] = useState(false);
  // بحث جوه المعروض بس (أحدث 200): برقم الطلب أو الهاتف أو الاسم.
  const [q, setQ] = useState("");
  // رقم تسلسلي لكل تحميل: رد قديم وصل متأخر ما يكتبش فوق الأحدث.
  const loadSeq = useRef(0);
  const filterRef = useRef<OrderState | "">("");
  filterRef.current = filter;

  useEffect(() => { setSession(loadSession()); }, []);
  // خروج/تبديل حساب في تبويب تاني: الطلبات المعروضة بتتمسح فورًا.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== "dd_admin_token" && e.key !== null) return;
      loadSeq.current++; setOrders([]); setQ(""); setFilter(""); setError("");
      setSession(loadSession());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // مزامنة الجلسة بين التبويبات: خروج أو تبديل حساب في تبويب تاني ما
  // يسيبش طلبات الحساب السابق معروضة هنا ولا أزرار حالتها شغالة بتوكنه.
  // تجديد توكن لنفس الحساب ما بيغيّرش حاجة (adminRpc بيجدّد عند 401).
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TOKEN_KEY && e.key !== null) return;
      const stored = loadSession();
      const cur = sessionRef.current;
      if (!stored) {
        loadSeq.current++; setOrders([]); setQ(""); setFilter(""); setError("");
        setEmail(""); setPassword(""); setSession(null);
        return;
      }
      if (!cur || stored.email.toLowerCase() !== cur.email.toLowerCase()) {
        loadSeq.current++; setOrders([]); setQ(""); setFilter(""); setError("");
        setSession(stored);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const rpc = useCallback(async (fn: string, body: unknown, token: string) => adminRpc(fn, body, token, ar), [ar]);

  const load = useCallback(async (s: Session, state: OrderState | "") => {
    const seq = ++loadSeq.current;
    setLoading(true); setError("");
    try {
      const data = await rpc("web_orders_list", { p_limit: 200, p_state: state || null }, s.token);
      if (seq !== loadSeq.current) return;
      setOrders(Array.isArray(data) ? data : []);
    } catch (e: any) {
      if (seq !== loadSeq.current) return;
      setError(e.message || "error");
      if (/انتهت|expired|has ended|session/i.test(String(e.message)) && loadSession()?.token === s.token) { clearSession(); setSession(null); setOrders([]); setQ(""); setFilter(""); }
    } finally { if (seq === loadSeq.current) setLoading(false); }
  }, [rpc]);

  useEffect(() => { if (session) load(session, filter); }, [session, filter, load]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      // نفس دخول باقي الأدمن: بيحفظ refresh token فالجلسة بتتجدد بدل ما
      // تموت بعد ساعة وتكتب فوق جلسة سليمة من شاشة تانية.
      const s = await adminSignIn(email, password, ar);
      // حساب جديد على نفس الجهاز ما يشوفش طلبات اللي قبله لحظة التحميل.
      loadSeq.current++; setOrders([]); setQ(""); setFilter(""); setError("");
      setSession(s); setPassword("");
    } catch (e: any) { setError(e?.message || (ar ? "مش قادرين نسجل الدخول" : "Could not sign in")); }
    finally { setBusy(false); }
  }

  async function setState(o: AdminOrder, state: OrderState) {
    // الانتقالات نفسها مش ممنوعة (قواعدها قرار المالك)، بس الرجعية منها
    // بتاخد تأكيد إضافي عشان ضغطة غلط ما ترجّعش طلب مشحون لورا.
    if (state === "transfer_received" && o.state === "shipped" &&
        !confirm(ar ? `الطلب #${o.invoice_number} اتشحن أصلًا. ترجّعه لـ«التحويل اتأكد»؟` : `Order #${o.invoice_number} is already shipped. Move it back to "transfer received"?`)) return;
    if (state === "delivered" && o.state === "transfer_received" &&
        !confirm(ar ? `الطلب #${o.invoice_number} لسه ما اتشحنش. تعلّمه «اتسلّم» على طول؟` : `Order #${o.invoice_number} has not shipped yet. Mark it delivered anyway?`)) return;
    if (state === "cancelled" && (o.state === "shipped" || o.state === "delivered") &&
        !confirm(ar ? `الطلب #${o.invoice_number} ${o.state === "shipped" ? "اتشحن" : "اتسلّم"} أصلًا. تلغيه برضه؟ المخزون هيرجع.` : `Order #${o.invoice_number} is already ${o.state}. Cancel it anyway? Stock will be restored.`)) return;
    if (state === "cancelled" && o.state !== "shipped" && o.state !== "delivered" && !confirm(ar ? `تلغي الطلب #${o.invoice_number}؟ المخزون هيرجع.` : `Cancel order #${o.invoice_number}? Stock will be restored.`)) return;
    if (!session) return;
    setBusy(true); setError("");
    try {
      await rpc("web_order_set_state", { p_order_id: o.id, p_state: state, p_payment_reference: o.payment_reference }, session.token);
      await load(session, filterRef.current); // الفلتر الحالي وقت إعادة التحميل، مش لقطة وقت الضغط
    } catch (e: any) { setError(e.message || "error"); } finally { setBusy(false); }
  }

  if (!session) {
    return (
      <div className="container-x py-16">
        <form onSubmit={signIn} className="mx-auto max-w-sm space-y-4 rounded-xl border p-6">
          <h1 className="text-xl font-black">{ar ? "طلبات الموقع" : "Website orders"}</h1>
          <p className="text-sm text-neutral-600">{ar ? "ادخل بحساب الـ POS بتاعك." : "Sign in with your POS account."}</p>
          <input required type="email" dir="ltr" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="username" />
          <input required type="password" dir="ltr" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={ar ? "الباسورد" : "Password"} autoComplete="current-password" />
          {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "…" : (ar ? "دخول" : "Sign in")}</button>
        </form>
      </div>
    );
  }

  const tabs: (OrderState | "")[] = ["", "awaiting_transfer", "new", "transfer_received", "shipped", "delivered", "cancelled"];
  const needle = q.trim().toLowerCase().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const visible = needle
    ? orders.filter((o) => `${o.invoice_number ?? ""} ${o.phone ?? ""} ${o.customer_name ?? ""}`.toLowerCase().includes(needle))
    : orders;

  return (
    <div className="container-x py-8">
      {/* نفس قايمة الأدمن اللي في باقي الشاشات: الشاشة دي كانت الوحيدة اللي
          مفيش فيها قايمة، فالمالك مكانش يقدر يخرج منها غير بزرار الرجوع. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">{ar ? "طلبات الموقع" : "Website orders"}</h1>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-neutral-500">{session.email}</span>
          <button className="btn btn-outline" onClick={() => load(session, filter)} disabled={loading}><RefreshCw size={14} className={loading ? "animate-spin" : ""} /></button>
          <button className="btn btn-outline" onClick={() => { adminSignOut(); loadSeq.current++; setOrders([]); setQ(""); setFilter(""); setError(""); setEmail(""); setPassword(""); setSession(null); }}><LogOut size={14} /></button>
        </div>
      </div>

      <AdminNav lang={lang} />

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {tabs.map((t) => (
          <button key={t || "all"} onClick={() => setFilter(t)}
            className={`rounded-full border px-3 py-1 font-bold ${filter === t ? "border-brand-600 bg-brand-600 text-white" : "border-neutral-300"}`}>
            {t === "" ? (ar ? "الكل" : "All") : STATE_LABEL[t][lang]}
          </button>
        ))}
      </div>

      <input className="input mb-3 w-full max-w-md" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={ar ? "دوّر في المعروض برقم الطلب أو الهاتف أو الاسم" : "Search shown orders by number, phone or name"} />
      {orders.length >= 200 && (
        <p className="mb-3 rounded-lg bg-neutral-50 p-2 text-xs text-neutral-600">
          {ar ? "معروض أحدث 200 طلب بس في الحالة دي — الأقدم من كده مش ظاهر هنا، والبحث فوق بيدوّر في المعروض بس." : "Showing the latest 200 orders in this state only — older ones are not shown here, and the search above covers only what is shown."}
        </p>
      )}

      {error && <p className="mb-3 flex items-center gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={14} />{error}</p>}
      {!loading && visible.length === 0 && <p className="py-12 text-center text-neutral-500">{ar ? "مفيش طلبات هنا." : "No orders here."}</p>}

      <div className="space-y-3">
        {visible.map((o) => (
          <div key={o.id} className="rounded-xl border p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="font-black">#{o.invoice_number} · {money(o.total, lang)}</div>
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">{STATE_LABEL[o.state]?.[lang] ?? o.state}</span>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-bold">{o.customer_name}</p>
                <p className="flex items-center gap-1" dir="ltr"><Phone size={12} /><a href={`tel:${o.phone}`} className="underline">{o.phone}</a></p>
                <p className="flex items-start gap-1"><MapPin size={12} className="mt-1" />{[o.governorate, o.city, o.address].filter(Boolean).join(" — ")}</p>
                {o.notes && <p className="text-neutral-600">{ar ? "ملاحظات: " : "Notes: "}{o.notes}</p>}
                <p className="text-neutral-600">{ar ? "الدفع: " : "Payment: "}{PAYMENT_LABEL[o.payment_method]?.[lang] ?? o.payment_method}{o.payment_reference ? ` · ${o.payment_reference}` : ""}</p>
              </div>
              <div>
                <ul className="divide-y rounded-lg bg-neutral-50 p-2">
                  {(o.items ?? []).map((i, idx) => (
                    <li key={idx} className="flex justify-between gap-2 py-1"><span className="flex items-center gap-1"><Package size={12} />{i.name} × {i.qty}</span><b>{money(i.total, lang)}</b></li>
                  ))}
                </ul>
                {Number.isFinite(Number(o.subtotal)) && Number.isFinite(Number(o.shipping)) && (
                  <p className="mt-1 text-xs text-neutral-600">
                    {ar ? "المنتجات" : "Items"} {money(Number(o.subtotal), lang)}
                    {" · "}{ar ? "الشحن" : "Shipping"} {money(Number(o.shipping), lang)}
                    {Number(o.subtotal) + Number(o.shipping) - Number(o.total) > 0.005
                      ? ` · ${ar ? "خصم" : "Discount"} ${money(Number(o.subtotal) + Number(o.shipping) - Number(o.total), lang)}`
                      : ""}
                    {" · "}{ar ? "الإجمالي" : "Total"} {money(o.total, lang)}
                  </p>
                )}
                <p className="mt-1 text-xs text-neutral-500">{new Date(o.created_at).toLocaleString(ar ? "ar-EG" : "en-GB")}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {o.state !== "cancelled" && o.state !== "delivered" && o.payment_method !== "cod" && o.state !== "transfer_received" && (
                <button className="btn btn-primary" disabled={busy} onClick={() => setState(o, "transfer_received")}>{ar ? "استلمت التحويل" : "Transfer received"}</button>
              )}
              {(o.state === "new" || o.state === "transfer_received") && (
                <button className="btn btn-outline" disabled={busy} onClick={() => setState(o, "shipped")}>{ar ? "اتشحن" : "Shipped"}</button>
              )}
              {(o.state === "shipped" || o.state === "transfer_received") && (
                <button className="btn btn-outline" disabled={busy} onClick={() => setState(o, "delivered")}>{ar ? "اتسلّم" : "Delivered"}</button>
              )}
              {o.state !== "cancelled" && (
                <button className="btn btn-outline text-red-700" disabled={busy} onClick={() => setState(o, "cancelled")}>{ar ? "إلغاء الطلب" : "Cancel"}</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
