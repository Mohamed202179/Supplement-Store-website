"use client";
// Orders screen for the owner. Signs in with the same account he uses in the POS
// (Supabase Auth on the same project); the RPCs check platform.is_owner(<brand schema>).
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { LogOut, RefreshCw, Phone, MapPin, Package, AlertCircle } from "lucide-react";
import { clearSession, loadSession, saveSession } from "@/lib/admin";
import { money } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import type { Lang } from "@/lib/types";
import { brand } from "@/lib/brand";
import { PAYMENT_LABEL, STATE_LABEL, type AdminOrder, type OrderState } from "@/lib/orders";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SCHEMA = brand.data.schema;

type Session = { token: string; email: string };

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

  useEffect(() => { setSession(loadSession()); }, []);

  const rpc = useCallback(async (fn: string, body: unknown, token: string) => {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: KEY!, Authorization: `Bearer ${token}`, "Content-Type": "application/json",
        "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await r.text();
    if (!r.ok) {
      let msg = ar ? "مش قادرين نحمّل الطلبات" : "Could not load orders";
      try { const j = JSON.parse(text); if (j?.message) msg = j.message; } catch { /* keep */ }
      throw new Error(r.status === 401 ? (ar ? "الجلسة انتهت، سجّل دخول تاني" : "Session expired, sign in again") : msg);
    }
    return text ? JSON.parse(text) : null;
  }, [ar]);

  const load = useCallback(async (s: Session, state: OrderState | "") => {
    setLoading(true); setError("");
    try {
      const data = await rpc("web_orders_list", { p_limit: 200, p_state: state || null }, s.token);
      setOrders(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e.message || "error");
      if (String(e.message).includes("انتهت") || String(e.message).includes("expired")) { clearSession(); setSession(null); }
    } finally { setLoading(false); }
  }, [rpc]);

  useEffect(() => { if (session) load(session, filter); }, [session, filter, load]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey: KEY!, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.access_token) { setError(j?.error_description || j?.msg || (ar ? "الإيميل أو الباسورد غلط" : "Wrong email or password")); return; }
      const s = { token: j.access_token as string, email: email.trim() };
      saveSession(s);
      setSession(s); setPassword("");
    } catch { setError(ar ? "مش قادرين نسجل الدخول" : "Could not sign in"); }
    finally { setBusy(false); }
  }

  async function setState(o: AdminOrder, state: OrderState) {
    if (state === "cancelled" && !confirm(ar ? `تلغي الطلب #${o.invoice_number}؟ المخزون هيرجع.` : `Cancel order #${o.invoice_number}? Stock will be restored.`)) return;
    if (!session) return;
    setBusy(true); setError("");
    try {
      await rpc("web_order_set_state", { p_order_id: o.id, p_state: state, p_payment_reference: o.payment_reference }, session.token);
      await load(session, filter);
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

  return (
    <div className="container-x py-8">
      {/* نفس قايمة الأدمن اللي في باقي الشاشات: الشاشة دي كانت الوحيدة اللي
          مفيش فيها قايمة، فالمالك مكانش يقدر يخرج منها غير بزرار الرجوع. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">{ar ? "طلبات الموقع" : "Website orders"}</h1>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-neutral-500">{session.email}</span>
          <button className="btn btn-outline" onClick={() => load(session, filter)} disabled={loading}><RefreshCw size={14} className={loading ? "animate-spin" : ""} /></button>
          <button className="btn btn-outline" onClick={() => { clearSession(); setSession(null); }}><LogOut size={14} /></button>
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

      {error && <p className="mb-3 flex items-center gap-2 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={14} />{error}</p>}
      {!loading && orders.length === 0 && <p className="py-12 text-center text-neutral-500">{ar ? "مفيش طلبات هنا." : "No orders here."}</p>}

      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="rounded-xl border p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="font-black">#{o.invoice_number} · {money(o.total, lang)}</div>
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">{STATE_LABEL[o.state][lang]}</span>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-bold">{o.customer_name}</p>
                <p className="flex items-center gap-1" dir="ltr"><Phone size={12} /><a href={`tel:${o.phone}`} className="underline">{o.phone}</a></p>
                <p className="flex items-start gap-1"><MapPin size={12} className="mt-1" />{[o.governorate, o.city, o.address].filter(Boolean).join(" — ")}</p>
                {o.notes && <p className="text-neutral-600">{ar ? "ملاحظات: " : "Notes: "}{o.notes}</p>}
                <p className="text-neutral-600">{ar ? "الدفع: " : "Payment: "}{PAYMENT_LABEL[o.payment_method][lang]}{o.payment_reference ? ` · ${o.payment_reference}` : ""}</p>
              </div>
              <div>
                <ul className="divide-y rounded-lg bg-neutral-50 p-2">
                  {(o.items ?? []).map((i, idx) => (
                    <li key={idx} className="flex justify-between gap-2 py-1"><span className="flex items-center gap-1"><Package size={12} />{i.name} × {i.qty}</span><b>{money(i.total, lang)}</b></li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-neutral-500">{new Date(o.created_at).toLocaleString(ar ? "ar-EG" : "en-GB")}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {o.state !== "cancelled" && o.state !== "delivered" && o.payment_method !== "cod" && o.state !== "transfer_received" && (
                <button className="btn btn-primary" disabled={busy} onClick={() => setState(o, "transfer_received")}>{ar ? "استلمت التحويل" : "Transfer received"}</button>
              )}
              {(o.state === "new" || o.state === "awaiting_transfer" || o.state === "transfer_received") && (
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
