"use client";
// Frame for every owner screen: sign in with the POS account, then the tabs.
// The token lives in localStorage (lib/admin), so edit mode carries across tabs.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, ExternalLink, LogOut, Loader2 } from "lucide-react";
import { adminSignIn, clearSession, loadSession, type AdminSession } from "@/lib/admin";
import type { Lang } from "@/lib/types";

export default function AdminShell({
  lang, title, children,
}: {
  lang: Lang;
  title: string;
  children: (session: AdminSession) => React.ReactNode;
}) {
  const ar = lang === "ar";
  const path = usePathname() || "";
  const [session, setSession] = useState<AdminSession | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setSession(loadSession()); setReady(true); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      setSession(await adminSignIn(email, password, ar));
      setPassword("");
    } catch (e: any) {
      setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  if (!ready) return <div className="container-x py-20 text-center text-neutral-400"><Loader2 className="mx-auto animate-spin" /></div>;

  if (!session) {
    return (
      <div className="container-x py-16">
        <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 rounded-xl border p-6">
          <h1 className="text-xl font-black">{ar ? "إدارة الموقع" : "Site admin"}</h1>
          <p className="text-sm text-neutral-600">{ar ? "ادخل بحساب الـ POS بتاعك." : "Sign in with your POS account."}</p>
          <input required type="email" dir="ltr" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="username" />
          <input required type="password" dir="ltr" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={ar ? "الباسورد" : "Password"} autoComplete="current-password" />
          {error && <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "…" : (ar ? "دخول" : "Sign in")}</button>
        </form>
      </div>
    );
  }

  const tabs = [
    { href: `/${lang}/admin/orders`, label: ar ? "الطلبات" : "Orders" },
    { href: `/${lang}/admin/products`, label: ar ? "المنتجات" : "Products" },
    { href: `/${lang}/admin/offers`, label: ar ? "العروض" : "Offers" },
    { href: `/${lang}/admin/coupons`, label: ar ? "الكوبونات" : "Coupons" },
    { href: `/${lang}/admin/bundles`, label: ar ? "الباكدجات" : "Bundles" },
    { href: `/${lang}/admin/settings`, label: ar ? "إعدادات المتجر" : "Store settings" },
    { href: `/${lang}/admin/home`, label: ar ? "الصفحة الرئيسية" : "Home page" },
    { href: `/${lang}/admin/pages`, label: ar ? "الصفحات" : "Pages" },
  ];

  return (
    <div className="container-x py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">{title}</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="hidden text-neutral-500 sm:inline" dir="ltr">{session.email}</span>
          {/* بيفتح الموقع في نفس التاب: الجلسة في localStorage، فالتعديل بيفضل شغال */}
          <a href={`/${lang}`} className="btn btn-primary">
            <ExternalLink size={14} />{ar ? "افتح الموقع في وضع التعديل" : "Open the site in edit mode"}
          </a>
          <button className="btn border" onClick={() => { clearSession(); setSession(null); }}>
            <LogOut size={14} />{ar ? "خروج" : "Sign out"}
          </button>
        </div>
      </div>
      <nav className="mb-6 flex flex-wrap gap-2 border-b pb-3">
        {tabs.map((t) => {
          const active = path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href}
              className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${active ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"}`}>
              {t.label}
            </Link>
          );
        })}
      </nav>
      {children(session)}
    </div>
  );
}
