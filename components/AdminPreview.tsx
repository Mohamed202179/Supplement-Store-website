"use client";
// «معاينة» في الأدمن: بتوري المالك الصفحة الحقيقية بالقيم اللي هو كاتبها دلوقتي
// قبل ما يحفظ. مفيش حفظ ومفيش نشر: القيم بتروح في كوكيز مؤقتة على متصفحه هو،
// والصفحة بتترندر بيها في إطار جوه نفس الشاشة، فلما يقفل المعاينة كل تعديلاته
// لسه في الفورم زي ما سابها.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Eye, Loader2, X } from "lucide-react";
import type { Lang } from "@/lib/types";
import { draftPath } from "@/lib/previewDraft";

function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

type Ctx = {
  register: (v: Record<string, string> | null) => void;
  open: () => void;
  busy: boolean;
  hasValues: boolean;
  error: string;
};
const PreviewCtx = createContext<Ctx>({ register: () => {}, open: () => {}, busy: false, hasValues: false, error: "" });

// أي شاشة بتحرّر نصوص أو صور بتنادي الهوك ده بقيمها الحالية (اللي لسه ما اتحفظتش)،
// والزرار في هيدر الأدمن بيبعت آخر قيمة اتسجلت.
export function useAdminPreviewValues(values: Record<string, string> | null | undefined) {
  const { register } = useContext(PreviewCtx);
  const key = useMemo(() => (values ? JSON.stringify(values) : ""), [values]);
  useEffect(() => {
    register(key ? (JSON.parse(key) as Record<string, string>) : null);
  }, [key, register]);
  useEffect(() => () => register(null), [register]);
}

export function AdminPreviewProvider({ lang, ar, children }: { lang: Lang; ar: boolean; children: React.ReactNode }) {
  const valuesRef = useRef<Record<string, string> | null>(null);
  // تسلسل فتح/إغلاق: إغلاق أثناء فتح جارٍ ما يسيبش DELETE قديم يمسح
  // مسودة فتح أحدث، وفتح اتلغى بإغلاق ما يفتحش الإطار بعدها.
  const opSeq = useRef(0);
  const [hasValues, setHasValues] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState("");
  const [error, setError] = useState("");

  const register = useCallback((v: Record<string, string> | null) => {
    valuesRef.current = v;
    setHasValues(!!v && Object.keys(v).length > 0);
  }, []);

  const openPreview = useCallback(async () => {
    const sent = valuesRef.current;
    if (!sent) return;
    const seq = ++opSeq.current;
    setBusy(true); setError("");
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      let r: Response;
      try {
        r = await fetch("/api/preview/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: sent }),
          signal: ctrl.signal,
        });
      } finally { clearTimeout(timer); }
      const j = (await r.json().catch(() => null)) as { ok?: boolean; keys?: number; dropped?: string[] } | null;
      if (!r.ok || !j?.ok) {
        // مفاتيح اترفضت (قيمة أطول من الحد مثلًا): بنسمّيها وما نفتحش معاينة ناقصة.
        const dropped = Array.isArray(j?.dropped) && j.dropped.length ? j.dropped.join("، ") : "";
        if (seq === opSeq.current) setError(dropped
          ? (ar ? `المعاينة وقفت: قيمة «${dropped}» أطول من الحد المسموح، فاللي كان هيتعرض مش مسودتك كاملة.` : `Preview stopped: "${dropped}" is longer than the limit, so what would show is not your full draft.`)
          : (ar ? "المعاينة مش راضية تفتح. جرّب تاني." : "Preview could not open. Try again."));
        return;
      }
      // العدد المرجع لازم يطابق المرسل، وإلا المعاينة ناقصة بصمت.
      if (j.keys !== Object.keys(sent).length) {
        if (seq === opSeq.current) setError(ar ? "المعاينة وقفت: اللي وصل للمعاينة أقل من اللي في الشاشة، فمش هنعرض نسخة ناقصة." : "Preview stopped: less reached the preview than is on screen, so we will not show an incomplete copy.");
        return;
      }
      if (seq !== opSeq.current) {
        // اتقفلت المعاينة أثناء الفتح: بنمسح المسودة اللي لسه محطوطة، بس
        // لو فتح أحدث بدأ بعده ما نمسحش مسودته هو.
        if (opSeq.current === seq + 1) {
          try { await fetch("/api/preview/", { method: "DELETE", signal: timeoutSignal(5000) }); } catch { /* الكوكي بيخلص لوحده */ }
        }
        return;
      }
      const target = draftPath(sent);
      setSrc(`/preview/${lang}${target}?t=${Date.now()}`);
      setOpen(true);
    } catch {
      if (seq === opSeq.current) setError(ar ? "المعاينة مش راضية تفتح. جرّب تاني." : "Preview could not open. Try again.");
    } finally {
      if (seq === opSeq.current) setBusy(false);
    }
  }, [lang, ar]);

  const closePreview = useCallback(async () => {
    opSeq.current++;
    setOpen(false); setSrc("");
    try { await fetch("/api/preview/", { method: "DELETE", signal: timeoutSignal(5000) }); } catch { /* الكوكي بيخلص لوحده */ }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closePreview(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closePreview]);

  return (
    <PreviewCtx.Provider value={{ register, open: openPreview, busy, hasValues, error }}>
      {children}
      {open && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-black/50">
          <div className="flex items-center justify-between gap-3 bg-white px-4 py-2 shadow">
            <p className="text-sm font-black">
              {ar ? "معاينة" : "Preview"}
              <span className="ms-2 text-xs font-normal text-neutral-500">
                {ar ? "اللي بتشوفه لسه ما اتحفظش — الموقع الحقيقي زي ما هو." : "Not saved — the live site is unchanged."}
              </span>
            </p>
            <button type="button" onClick={closePreview} className="btn btn-outline py-1.5 text-xs">
              <X size={14} />{ar ? "إغلاق" : "Close"}
            </button>
          </div>
          <iframe src={src} className="min-h-0 w-full flex-1 border-0 bg-white" title={ar ? "معاينة الموقع" : "Site preview"} />
        </div>
      )}
    </PreviewCtx.Provider>
  );
}

// الزرار اللي بيظهر في هيدر الأدمن. بيشتغل على آخر قيم اتسجلت من الشاشة الحالية،
// فلو الشاشة مش بتحرّر نصوص أو صور بيبان معطّل.
export function PreviewButton({ ar }: { ar: boolean }) {
  const { open, busy, hasValues, error } = useContext(PreviewCtx);
  // الزرار بيظهر بس في الشاشات اللي بتحرّر نصوص أو صور وبتسجّل قيمها. غير كده
  // مش بيبان خالص بدل ما يبان ويتعطّل من غير سبب مفهوم.
  if (!hasValues) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={open} disabled={!hasValues || busy}
        className="btn btn-outline disabled:opacity-40"
        title={ar ? "شوف الشكل قبل الحفظ" : "See it before saving"}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
        {ar ? "معاينة" : "Preview"}
      </button>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
