"use client";
// قطع صغيرة مشتركة بين شاشات لوحة التحكم: كارت، حقل، أزرار ترتيب وحذف، وتنبيه.
import { AlertCircle, ArrowDown, ArrowUp, Check, Trash2 } from "lucide-react";

export function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border p-5">
      <h2 className="text-sm font-black text-brand-700">{title}</h2>
      {hint && <p className="mt-1 text-[11px] text-neutral-500">{hint}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function Field({
  label, value, onChange, dir, area, type, hint, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void; dir?: "ltr"; area?: boolean;
  type?: string; hint?: string; placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-neutral-700">{label}</span>
      {area
        ? <textarea className="input mt-1 min-h-[110px] w-full leading-7" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
        : <input className="input mt-1 w-full" type={type} dir={dir} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />}
      {hint && <span className="mt-1 block text-[11px] text-neutral-500">{hint}</span>}
    </label>
  );
}

export function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-neutral-700">{label}</span>
      <select className="input mt-1 w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function RowTools({ ar, index, count, onUp, onDown, onDelete, disabled = false }: {
  ar: boolean; index: number; count: number; onUp: () => void; onDown: () => void; onDelete: () => void; disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={onUp} disabled={disabled || index === 0} title={ar ? "طلع" : "Move up"}
        className="rounded border p-1.5 disabled:opacity-30"><ArrowUp size={14} /></button>
      <button type="button" onClick={onDown} disabled={disabled || index === count - 1} title={ar ? "نزّل" : "Move down"}
        className="rounded border p-1.5 disabled:opacity-30"><ArrowDown size={14} /></button>
      <button type="button" onClick={onDelete} disabled={disabled} title={ar ? "احذف" : "Delete"}
        className="rounded border p-1.5 text-red-600 disabled:opacity-30"><Trash2 size={14} /></button>
    </div>
  );
}

export function Banner({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{children}</p>;
}

export function ErrorLine({ children }: { children: React.ReactNode }) {
  return <p className="flex items-center gap-2 text-sm text-red-700"><AlertCircle size={14} />{children}</p>;
}

export function SavedLine({ ar }: { ar: boolean }) {
  return <span className="flex items-center gap-1 text-sm font-bold text-green-700"><Check size={16} />{ar ? "اتحفظ" : "Saved"}</span>;
}

export function Loading({ error }: { error?: string }) {
  return <div className="py-16 text-center text-neutral-400">{error ? <span className="text-red-700">{error}</span> : "…"}</div>;
}
