"use client";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useExit } from "./useExit";
import { useTr } from "./TextProvider";
import type { Lang } from "@/lib/types";

// Newsletter popup. Shows once per session after 12 seconds. Demo only: nothing is sent or stored.
export default function Popup({ lang }: { lang: Lang }) {
  const tr = useTr();
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("popup_seen")) return;
    const id = setTimeout(() => setShow(true), 12000);
    return () => clearTimeout(id);
  }, []);
  const close = () => { sessionStorage.setItem("popup_seen", "1"); setShow(false); };
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);
  const m = useExit(show, 260);
  if (!m.mounted) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className={`absolute inset-0 bg-black/60 ${m.closing ? "fade-out" : "fade-in"}`} onClick={close} />
      <div role="dialog" aria-modal="true" aria-label={tr("popupTitle", lang)} className={`${m.closing ? "pop-out" : "pop-in"} relative w-full max-w-sm rounded-2xl bg-white p-6 text-center`}>
        <button aria-label={lang === "ar" ? "إغلاق" : "Close"} onClick={close} className="absolute end-3 top-3"><X size={20} /></button>
        <h3 className="text-xl font-black">{tr("popupTitle", lang)}</h3>
        <p className="mt-2 text-sm text-neutral-600">{tr("popupText", lang)}</p>
        {done ? <p className="check-pop mt-4 text-2xl font-bold text-brand-600">✓</p> : (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
            <input type="email" required name="email" autoComplete="email" aria-label={lang === "ar" ? "البريد الإلكتروني" : "Email"} placeholder="email@example.com" className="input" dir="ltr" />
            <button className="btn btn-primary w-full">{lang === "ar" ? "اشترك" : "Subscribe"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
