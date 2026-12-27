"use client";
// «لماذا نحن» و«أسئلة بتتكرر»: نفس أكورديون القالب — صف أبيض بحدود ناعمة،
// سؤال بخط عريض وأيقونة دائرية، وسهم دائري بيتقلب لما يتفتح.
// المقاسات من computed styles القالب (1440 و390). النصوص كلها من بيانات الموقع نفسه.
import { useId, useState } from "react";

export type AccItem = { q: string; a: string; icon?: React.ReactNode; tone?: "wa" };

export default function DdAccordion({ items, lang }: { items: AccItem[]; lang: "ar" | "en" }) {
  const [open, setOpen] = useState<number | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!items.length) return null;
  return (
    <div className="dd-acc">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={i} className={`dd-acc-item${isOpen ? " is-open" : ""}`}>
            <button type="button" id={`${uid}-btn-${i}`} className="dd-acc-btn" aria-expanded={isOpen} aria-controls={`${uid}-panel-${i}`} onClick={() => setOpen(isOpen ? null : i)}>
              <span className="dd-acc-q">
                {it.icon ? <span className={`dd-acc-icon${it.tone === "wa" ? " is-wa" : ""}`}>{it.icon}</span> : null}
                <span>{it.q}</span>
              </span>
              <span className="dd-acc-chev" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </button>
            <div id={`${uid}-panel-${i}`} role="region" aria-labelledby={`${uid}-btn-${i}`} className="dd-acc-panel" aria-hidden={!isOpen}>
              <div className="dd-acc-inner"><p>{it.a}</p></div>
            </div>
          </div>
        );
      })}
      <span hidden>{lang}</span>
    </div>
  );
}
