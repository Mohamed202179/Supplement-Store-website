"use client";
// Frame for every owner screen: sign in with the POS account, then the tabs.
// The token lives in localStorage (lib/admin), so edit mode carries across tabs.
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ExternalLink, LogOut, Loader2 } from "lucide-react";
import { adminSignIn, adminSignOut, loadSession, TOKEN_KEY, type AdminSession } from "@/lib/admin";
import AdminNav from "@/components/AdminNav";
import { AdminPreviewProvider, PreviewButton } from "@/components/AdminPreview";
import type { Lang } from "@/lib/types";

export default function AdminShell({
  lang, title, children,
}: {
  lang: Lang;
  title: string;
  children: (session: AdminSession) => React.ReactNode;
}) {
  const ar = lang === "ar";
  const [session, setSession] = useState<AdminSession | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setSession(loadSession()); setReady(true); }, []);
  // مزامنة الجلسة بين التبويبات (زي شاشة حساب العميل ووضع التعديل):
  // خروج أو تبديل حساب في تبويب تاني ما يسيبش الشاشة دي شغالة بتوكن
  // الحساب السابق لحد تحديث الصفحة. تجديد توكن لنفس الحساب ما بيغيّرش
  // الجلسة المعروضة، عشان الشاشات ما تعيدش التحميل وتمسح تعديلات
  // غير محفوظة — adminRpc بيستخدم التوكن المخزّن الجديد عند 401.
  const sessionRef = useRef<AdminSession | null>(null);
  sessionRef.current = session;
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TOKEN_KEY && e.key !== null) return;
      const stored = loadSession();
      const cur = sessionRef.current;
      if (!stored) {
        setSession(null); setEmail(""); setPassword(""); setError("");
        return;
      }
      if (!cur || stored.email.toLowerCase() !== cur.email.toLowerCase()) setSession(stored);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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



  return (
    <AdminPreviewProvider lang={lang} ar={ar}>
    <div className="container-x py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">{title}</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="hidden text-neutral-500 sm:inline" dir="ltr">{session.email}</span>
          {/* بيفتح الموقع في نفس التاب: الجلسة في localStorage، فالتعديل بيفضل شغال */}
          <a href={`/${lang}`} className="btn btn-primary">
            <ExternalLink size={14} />{ar ? "افتح الموقع في وضع التعديل" : "Open the site in edit mode"}
          </a>
          <PreviewButton ar={ar} />
          <button className="btn border" onClick={() => { adminSignOut(); setSession(null); setEmail(""); setPassword(""); setError(""); }}>
            <LogOut size={14} />{ar ? "خروج" : "Sign out"}
          </button>
        </div>
      </div>
      <AdminNav lang={lang} />
      {/* تبديل الحساب (من تبويب تاني مثلًا) بيركّب الشاشة من الصفر:
          تعديلات الحساب السابق ما تتحفظش بتوكن الحساب الجديد. */}
      <Fragment key={session.email.toLowerCase()}>{children(session)}</Fragment>
    </div>
    </AdminPreviewProvider>
  );
}
