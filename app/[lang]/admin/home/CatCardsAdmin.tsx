"use client";
// كروت «تسوّق حسب القسم»: إضافة كارت جديد، تغيير الاسم والهدف والصورة، وترتيب
// الكروت بالأسهم — والترتيب المحفوظ هو اللي بيظهر في الرئيسية.
import { useRef, useState } from "react";
import { adminRpc, adminUploadImage } from "@/lib/admin";
import { DD_CAT_CARDS_KEY, parseDdCatCards, serializeDdCatCards, seedCatCards, type DdCatCard } from "@/lib/ddCatCards";
import { corruptJsonArray, CORRUPT_MSG } from "@/lib/corruptJson";

type Cat = { slug: string; name: string };

export default function CatCardsAdmin({ ar, token, cats, imgs, initial }: {
  ar: boolean; token: string; cats: Cat[]; imgs: Record<string, string>; initial: string;
}) {
  const saved = parseDdCatCards(initial);
  const corrupt = corruptJsonArray(initial);
  const [cards, setCards] = useState<DdCatCard[]>(
    saved.length
      ? saved
      : seedCatCards(cats).map((c) => ({ ...c, img: c.img || imgs[c.slug] || "" })),
  );
  const [busy, setBusy] = useState("");
  const [uploading, setUploading] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  const patch = (i: number, key: keyof DdCatCard, value: string) => {
    setMsg(""); setErr("");
    setCards((cs) => cs.map((c, k) => (k === i ? { ...c, [key]: value } : c)));
  };
  const move = (i: number, dir: -1 | 1) => {
    setMsg(""); setErr("");
    setCards((cs) => {
      const j = i + dir;
      if (j < 0 || j >= cs.length) return cs;
      const next = cs.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const remove = (i: number) => {
    setMsg(""); setErr("");
    setCards((cs) => cs.filter((_, k) => k !== i));
  };
  const add = () => {
    setMsg(""); setErr("");
    const slug = `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setCards((cs) => [...cs, { slug, name_ar: "", name_en: "", target: cats[0]?.slug ?? "/collections/all", img: "" }]);
  };
  async function upload(i: number, file: File | undefined) {
    if (!file) return;
    // النتيجة مربوطة بـslug الكارت مش بمؤشره: نقل/حذف أثناء الرفع ما
    // يطبقش الصورة على كارت تاني.
    const slug = cards[i]?.slug;
    if (!slug) return;
    setUploading((u) => [...u, slug]); setErr("");
    try {
      const url = await adminUploadImage(file, `cat-${slug}`, token);
      setMsg("");
      setCards((cs) => cs.map((c) => (c.slug === slug ? { ...c, img: url } : c)));
    } catch (e: any) {
      setErr(e?.message || "upload failed");
    } finally { setUploading((u) => u.filter((x) => x !== slug)); }
  }
  async function save(list: DdCatCard[]): Promise<boolean> {
    if (busy === "save") return false;
    if (corrupt) { setErr(ar ? CORRUPT_MSG.ar : CORRUPT_MSG.en); return false; }
    // كارت من غير اسم (عربي وإنجليزي) بيقع من قراءة الموقع بصمت، فمنع حفظه
    // أوضح من حفظ يختفي. والهدف الفاضي نفس الحكاية.
    if (list.some((c) => !(c.name_ar.trim() || c.name_en.trim()) || !c.target.trim())) {
      setErr(ar ? "في كارت من غير اسم أو من غير هدف — كمّله أو شيله قبل الحفظ." : "A card has no name or no target — complete it or remove it before saving.");
      return false;
    }
    // لقطة الشاشة وقت الحفظ: تعديل أثناء الحفظ (كتابة/نقل/رفع صورة خلص)
    // ما يبانش «اتحفظ» وهو لسه ما اتحفظش — نفس قاعدة باقي الشاشات.
    const snapAtSave = JSON.stringify(cardsRef.current);
    setBusy("save"); setErr(""); setMsg("");
    try {
      await adminRpc("web_admin_settings_save", { p_values: { [DD_CAT_CARDS_KEY]: serializeDdCatCards(list) } }, token, ar);
      if (JSON.stringify(cardsRef.current) !== snapAtSave) {
        setErr(ar ? "اتحفظ اللي كان في الشاشة وقت ما دوست حفظ، بس فيه تعديلات اتعملت أثناء الحفظ ولسه ما اتحفظتش — دوس «حفظ الترتيب» تاني." : "What was on screen when you pressed Save was saved, but edits made during saving are not saved yet — press Save order again.");
      } else {
        setMsg(ar ? "اتحفظ الترتيب — الرئيسية بتتحدث في خلال ٣٠ ثانية." : "Saved — the home page updates within 30 seconds.");
      }
      return true;
    } catch (e: any) {
      setErr(e?.message || "save failed");
      return false;
    } finally { setBusy(""); }
  }
  async function reset() {
    if (!confirm(ar ? "ترجّع كروت الأقسام لترتيب المتجر الافتراضي؟ ترتيبك المحفوظ هيتمسح." : "Reset the category cards to the store default order? Your saved order will be cleared.")) return;
    const snapAtReset = JSON.stringify(cardsRef.current);
    if (await save([])) {
      // المعروض محليًا بيبقى الافتراضي فورًا، فحفظ لاحق ما يعيدش نشر الترتيب القديم.
      // تعديل اتعمل أثناء حفظ الرجوع ما يتمسحش باستبدال الشاشة بالافتراضي.
      if (JSON.stringify(cardsRef.current) === snapAtReset) {
        setCards(seedCatCards(cats).map((c) => ({ ...c, img: c.img || imgs[c.slug] || "" })));
      }
    }
  }

  return (
    <div className="rounded-lg border-2 border-brand-600/30 p-3">
      <p className="mb-2 text-xs font-black text-brand-700">
        {ar ? "كروت الأقسام: إضافة وترتيب" : "Category cards: add and reorder"}
      </p>
      <p className="mb-3 text-xs text-neutral-500">
        {ar
          ? "الأسماء والهدف والصورة بتتحفظ مع بعض. الأسهم بتغيّر الترتيب، و«حفظ الترتيب» بينزّله على الرئيسية بنفس الشكل ده. اللي مش عايزه اضغط «شيل»."
          : "Name, target and image save together. The arrows change the order, and Save pushes it to the home page exactly as shown. Use Remove to drop a card."}
      </p>

      <div className="space-y-2">
        {cards.map((c, i) => {
          const upBusy = uploading.includes(c.slug);
          const anyUpload = uploading.length > 0;
          return (
            <div key={c.slug + i} className="rounded-lg border p-2">
              <div className="flex items-start gap-2">
                <div
                  className="h-14 w-20 shrink-0 overflow-hidden rounded border"
                  style={c.img
                    ? { backgroundImage: `url("${c.img}")`, backgroundSize: "cover", backgroundPosition: "center" }
                    : { background: "linear-gradient(135deg,#e6e8fd,#c7c9f7)" }}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex gap-1">
                    <input className="input flex-1 text-xs" placeholder={ar ? "الاسم بالعربي" : "Arabic name"}
                      value={c.name_ar} onChange={(e) => patch(i, "name_ar", e.target.value)} />
                    <input className="input flex-1 text-xs" dir="ltr" placeholder={ar ? "الاسم بالإنجليزي" : "English name"}
                      value={c.name_en} onChange={(e) => patch(i, "name_en", e.target.value)} />
                  </div>
                  <div className="flex gap-1">
                    <select className="input flex-1 text-xs" value={cats.some((x) => x.slug === c.target) ? c.target : "__url"}
                      onChange={(e) => patch(i, "target", e.target.value === "__url" ? "/collections/all" : e.target.value)}>
                      {cats.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
                      <option value="__url">{ar ? "لينك مخصص…" : "Custom link…"}</option>
                    </select>
                    {!cats.some((x) => x.slug === c.target) && (
                      <input className="input flex-1 text-xs" dir="ltr" placeholder="/collections/all"
                        value={c.target} onChange={(e) => patch(i, "target", e.target.value)} />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className={`btn btn-outline cursor-pointer py-1 text-xs ${upBusy ? "opacity-50" : ""}`}>
                      {upBusy ? "…" : (ar ? "ارفع صورة" : "Upload")}
                      <input type="file" accept="image/*" className="hidden" disabled={upBusy}
                        onChange={(e) => upload(i, e.target.files?.[0])} />
                    </label>
                    {c.img && (
                      <button type="button" className="text-xs text-red-700" onClick={() => patch(i, "img", "")}>
                        {ar ? "شيل الصورة" : "Remove image"}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button type="button" className="btn btn-outline px-2 py-0 text-xs" disabled={i === 0 || anyUpload}
                    onClick={() => move(i, -1)} aria-label={ar ? "لأعلى" : "Move up"}>↑</button>
                  <button type="button" className="btn btn-outline px-2 py-0 text-xs" disabled={i === cards.length - 1 || anyUpload}
                    onClick={() => move(i, 1)} aria-label={ar ? "لأسفل" : "Move down"}>↓</button>
                  <button type="button" className="text-xs text-red-700" disabled={anyUpload} onClick={() => remove(i)}>
                    {ar ? "شيل" : "Remove"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-outline py-1 text-xs" onClick={add}>
          {ar ? "+ كارت قسم جديد" : "+ New category card"}
        </button>
        <button type="button" className="btn btn-primary py-1 text-xs" disabled={busy === "save" || uploading.length > 0}
          onClick={() => save(cards)}>
          {busy === "save" ? "…" : (ar ? "حفظ الترتيب" : "Save order")}
        </button>
        <button type="button" className="btn btn-outline py-1 text-xs" disabled={busy === "save" || uploading.length > 0}
          onClick={reset}>
          {ar ? "رجّع ترتيب المتجر" : "Reset to store order"}
        </button>
      </div>
      {msg && <p className="mt-2 text-xs font-bold text-green-700">{msg}</p>}
      {err && <p className="mt-2 text-xs text-red-700">{err}</p>}
    </div>
  );
}
