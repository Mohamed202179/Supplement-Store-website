"use client";
// Frame for every owner screen: sign in with the POS account, then the tabs.
// The token lives in localStorage (lib/admin), so edit mode carries across tabs.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, ChevronDown, ExternalLink, LogOut, Loader2, Menu } from "lucide-react";
import { adminSignIn, clearSession, loadSession, type AdminSession } from "@/lib/admin";
import { ADMIN_AREAS, ADMIN_GROUPS } from "@/lib/adminNav";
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
  // قايمة الشاشات على الموبايل: مقفولة في الأول، والزرار بيفتحها.
  const [navOpen, setNavOpen] = useState(false);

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

  // نفس القايمة اللي في كروت لوحة التحكم، عشان كل شاشة تبقى موجودة في مكان واحد.
  // الـ ١٦ شاشة مقسومة على أربع مجموعات، والمجموعة اللي فيها الشاشة الحالية باينة.
  const tabs = ADMIN_AREAS.map((a) => ({ href: `/${lang}/admin/${a.href}`, label: ar ? a.ar : a.en, group: a.group }));
  const isActive = (h: string) => path === h || path === `${h}/`;
  const currentTab = tabs.find((t) => isActive(t.href));
  const navGroups = ADMIN_GROUPS
    .map((g) => ({ ...g, items: tabs.filter((t) => t.group === g.id) }))
    .filter((g) => g.items.length > 0);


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
      {/* قايمة الشاشات: على الموبايل زرار واحد بيفتح القايمة مقسومة بمجموعات،
          وعلى الشاشة الكبيرة المجموعات ظاهرة كلها بأسمائها. نفس اللينكات زي ما هي. */}
      <nav className="mb-6 overflow-hidden rounded-xl border bg-white">
        <button type="button" onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start md:hidden">
          <span className="flex min-w-0 items-center gap-2">
            <Menu size={16} className="shrink-0 text-brand-600" />
            <span className="truncate text-sm font-black">{currentTab ? currentTab.label : (ar ? "كل الشاشات" : "All screens")}</span>
          </span>
          <ChevronDown size={16} className={`shrink-0 text-neutral-400 transition ${navOpen ? "rotate-180" : ""}`} />
        </button>
        <div className={`${navOpen ? "block" : "hidden"} border-t md:hidden`}>
          {navGroups.map((g) => (
            <div key={g.id} className="border-b p-3 last:border-b-0">
              <p className="mb-2 px-1 text-[11px] font-black tracking-wide text-neutral-400">{ar ? g.ar : g.en}</p>
              <div className="grid grid-cols-2 gap-2">
                {g.items.map((t) => (
                  <Link key={t.href} href={t.href} onClick={() => setNavOpen(false)}
                    className={`rounded-lg px-3 py-2 text-[13px] font-bold transition ${isActive(t.href) ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-700"}`}>
                    {t.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="hidden gap-6 p-4 md:flex md:items-start">
          {navGroups.map((g) => (
            <div key={g.id} className="min-w-0">
              <p className="mb-2 text-[11px] font-black tracking-wide text-neutral-400">{ar ? g.ar : g.en}</p>
              <ul className="space-y-1">
                {g.items.map((t) => (
                  <li key={t.href}>
                    <Link href={t.href}
                      className={`block rounded-md px-2 py-1 text-sm font-bold transition ${isActive(t.href) ? "bg-brand-600 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}>
                      {t.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      {children(session)}
    </div>
  );
}
