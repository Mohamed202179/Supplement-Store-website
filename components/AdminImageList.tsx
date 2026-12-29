"use client";
// قايمة صور واحدة لكل حاجة في الموقع (منتجات، أنواع، باكدجات).
// نفس الرفع ونفس التنسيق في كل الشاشات: adminUploadImage بيعمل ثلاث نسخ من الصورة،
// والقايمة دي بترتّب وبتعلّم الصورة الأساسية. أول صورة أساسية لو مفيش واحدة.
import { useState } from "react";
import { adminUploadImage, isMissingFn } from "@/lib/admin";
import { ErrorLine, RowTools, SavedLine } from "@/components/AdminUI";
import VariantImg from "@/components/VariantImg";

export type Img = { image_url: string; position: number; is_main: boolean };

// أقصى عدد صور للمنتج الواحد. نفس الرقم في دالة الحفظ.
export const MAX_IMAGES = 12;

// صور مجموعة المنتج أو صور نوع واحد: نفس الشكل والزرارين في الحالتين.
// كل تعديل بيتحفظ فورًا عن طريق onChange، عشان ما يستنّاش زرار «حفظ» المنتج.
export function ImageList({ ar, list, empty, sqlFile, onChange, upload, loadFailed = false, onRetry }: {
  ar: boolean;
  list: Img[] | null;
  empty: string;
  sqlFile: string;
  onChange: (next: Img[]) => Promise<void>;
  upload: (file: File) => Promise<string>;
  // فشل قراءة الصور المحفوظة: القائمة مقفولة لحد إعادة محاولة ناجحة،
  // عشان إضافة صورة ما تكتبش قائمة من صورة واحدة فوق الجاليري المحفوظ.
  loadFailed?: boolean;
  onRetry?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState("");
  const items = list ?? [];
  // لسه بنحمّل (list=null) = مقفول زي فشل التحميل بالظبط: إضافة صورة
  // قبل وصول الجاليري المحفوظ كانت هتحفظ قائمة من صورة واحدة فوقه.
  const locked = loadFailed || list === null;

  async function run(next: Img[], clearDraft = false) {
    if (busy || locked) return;
    setBusy(true); setError(""); setSaved(false);
    try {
      await onChange(next);
      if (clearDraft) setDraft("");
      setSaved(true);
    } catch (e: any) {
      if (isMissingFn(e)) {
        setError(ar
          ? `قاعدة البيانات لسه محتاجة ملف ${sqlFile} يتشغّل مرة واحدة في Supabase.`
          : `The database still needs ${sqlFile} run once in Supabase.`);
      } else setError(e?.message || "error");
    } finally { setBusy(false); }
  }

  async function pickFiles(files: File[]) {
    if (!files.length || busy || locked) return;
    const room = MAX_IMAGES - items.length;
    if (room <= 0) { setError(ar ? `أقصى عدد صور ${MAX_IMAGES}` : `Up to ${MAX_IMAGES} photos`); return; }
    const chosen = files.slice(0, room);
    setBusy(true); setError(""); setSaved(false);
    // كل صورة لوحدها: الناجح بيتضاف للقايمة، والفاشل بيتسمّى بالاسم،
    // بدل ما فشل صورة أخيرة يخفي اللي اترفع قبلها.
    const urls: string[] = [];
    const failed: string[] = [];
    for (const f of chosen) {
      try { urls.push(await upload(f)); }
      catch (e: any) { failed.push(`${f.name}: ${e?.message || "error"}`); }
    }
    const notes: string[] = [];
    if (urls.length) {
      const next: Img[] = [...items.map((x) => ({ ...x })), ...urls.map((u) => ({ image_url: u, position: 0, is_main: false }))];
      if (!next.some((x) => x.is_main) && next[0]) next[0].is_main = true;
      try {
        await onChange(next);
        setSaved(true);
      } catch (e: any) {
        // اترفعت بس ما اتسجلتش في القايمة: اللينكات في الرسالة عشان تتلحق باللصق.
        notes.push(ar
          ? `الصور اترفعت بس ما اتضافتش للقايمة (${e?.message || "error"}). اللينكات: ${urls.join(" ، ")}`
          : `Uploaded but not added to the list (${e?.message || "error"}). Links: ${urls.join(", ")}`);
      }
    }
    if (failed.length) {
      notes.push(ar ? `ما اترفعش: ${failed.join("؛ ")}` : `Not uploaded: ${failed.join("; ")}`);
    }
    if (files.length > room) notes.push(ar ? `رفعت أول ${room} صور بس (الحد ${MAX_IMAGES}).` : `Only the first ${room} were uploaded (limit ${MAX_IMAGES}).`);
    if (notes.length) setError(notes.join(" "));
    setBusy(false);
  }

  function addUrl() {
    if (busy || locked) return;
    const url = draft.trim();
    if (!url) return;
    // https أو مسار محلي بس: protocol-relative (//…) وhttp بيترفضوا.
    if (!/^(https:\/\/|\/(?!\/))/i.test(url)) {
      setError(ar ? "اللينك لازم يبدأ بـ https:// أو / (مش http ومش //)" : "The link must start with https:// or / (not http, not //)");
      return;
    }
    if (items.length >= MAX_IMAGES) return;
    if (items.some((x) => x.image_url === url)) {
      setError(ar ? "الصورة دي مضافة بالفعل" : "That photo is already in the list");
      return;
    }
    void run([...items, { image_url: url, position: 0, is_main: items.length === 0 }], true);
  }

  function move(i: number, dir: -1 | 1) {
    if (busy || locked) return;
    const next = [...items];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    void run(next);
  }

  return (
    <>
      {loadFailed && (
        <p className="mt-2 rounded-lg bg-red-50 p-3 text-[11px] font-bold text-red-700">
          {ar ? "مش قادرين نحمّل الصور المحفوظة، فالتعديل مقفول عشان ما يمسحش الجاليري. " : "Could not load the saved photos, so editing is locked to protect the gallery. "}
          {onRetry && <button type="button" className="underline" onClick={onRetry}>{ar ? "حاول تاني" : "Try again"}</button>}
        </p>
      )}
      {list === null && !loadFailed && <p className="mt-2 text-[11px] text-neutral-400">…</p>}
      {list !== null && items.length === 0 && (
        <p className="mt-2 rounded-lg bg-neutral-50 p-3 text-[11px] text-neutral-500">{empty}</p>
      )}
      {items.map((im, i) => (
        <div key={`${im.image_url}-${i}`} className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <VariantImg src={im.image_url} alt="" sizes="56px" className="h-14 w-14 shrink-0 rounded bg-neutral-100 object-contain" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold">
              {im.is_main ? (ar ? "الصورة الأساسية" : "Main photo") : (ar ? `صورة ${i + 1}` : `Photo ${i + 1}`)}
            </p>
            <p className="truncate text-[11px] text-neutral-500" dir="ltr">{im.image_url}</p>
          </div>
          <div className="flex items-center gap-1">
            {!im.is_main && (
              <button type="button" className="rounded border px-2 py-1 text-[11px] font-bold" disabled={busy || locked}
                onClick={() => void run(items.map((x, k) => ({ ...x, is_main: k === i })))}>{ar ? "خليها الأساسية" : "Make main"}</button>
            )}
            <RowTools ar={ar} index={i} count={items.length} disabled={busy || locked}
              onUp={() => move(i, -1)}
              onDown={() => move(i, 1)}
              onDelete={() => {
                const next = items.filter((_, k) => k !== i).map((x) => ({ ...x }));
                if (next.length && !next.some((x) => x.is_main)) next[0].is_main = true;
                void run(next);
              }} />
          </div>
        </div>
      ))}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className={`btn btn-outline cursor-pointer py-1 text-xs ${busy || locked || items.length >= MAX_IMAGES ? "opacity-50" : ""}`}>
          {busy ? "…" : (ar ? "ارفع صور من جهازك" : "Upload photos")}
          <input type="file" accept="image/*" multiple className="hidden" disabled={busy || locked || items.length >= MAX_IMAGES}
            onChange={(e) => {
              const input = e.currentTarget;
              const picked = Array.from(input.files ?? []);
              input.value = "";
              void pickFiles(picked);
            }} />
        </label>
        <span className="text-[11px] text-neutral-500">{items.length}/{MAX_IMAGES}</span>
      </div>

      <div className="mt-2 flex gap-2">
        <input className="input flex-1 text-xs" dir="ltr" placeholder="https://…" value={draft} disabled={busy || locked}
          onChange={(e) => setDraft(e.target.value)} />
        <button type="button" className="btn btn-outline py-1 text-xs"
          disabled={busy || locked || !draft.trim() || items.length >= MAX_IMAGES}
          onClick={addUrl}>{ar ? "ضيف اللينك" : "Add link"}</button>
      </div>

      {error && <div className="mt-2"><ErrorLine>{error}</ErrorLine></div>}
      {saved && <div className="mt-2"><SavedLine ar={ar} /></div>}
    </>
  );
}

