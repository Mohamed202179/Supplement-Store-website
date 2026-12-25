"use client";
// كروت «تسوّق حسب القسم»: إضافة كارت جديد، تغيير الاسم والهدف والصورة، وترتيب
// الكروت بالأسهم — والترتيب المحفوظ هو اللي بيظهر في الرئيسية.
import { useState } from "react";
import { adminRpc, adminUploadImage } from "@/lib/admin";
import { DD_CAT_CARDS_KEY, parseDdCatCards, serializeDdCatCards, seedCatCards, type DdCatCard } from "@/lib/ddCatCards";

type Cat = { slug: string; name: string };

export default function CatCardsAdmin({ ar, token, cats, imgs, initial }: {
  ar: boolean; token: string; cats: Cat[]; imgs: Record<string, string>; initial: string;
}) {
  const saved = parseDdCatCards(initial);
  const [cards, setCards] = useState<DdCatCard[]>(
    saved.length
      ? saved
      : seedCatCards(cats).map((c) => ({ ...c, img: c.img || imgs[c.slug] || "" })),
  );
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const patch = (i: number, key: keyof DdCatCard, value: string) => {
    setMsg("");
    setCards((cs) => cs.map((c, k) => (k === i ? { ...c, [key]: value } : c)));
  };
  const move = (i: number, dir: -1 | 1) => {
    setMsg("");
    setCards((cs) => {
      const j = i + dir;
      if (j < 0 || j >= cs.length) return cs;
      const next = cs.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const remove = (i: number) => {
    setMsg("");
    setCards((cs) => cs.filter((_, k) => k !== i));
  };
  const add = () => {
    setMsg("");
    const slug = `card-${Date.now().toString(36)}`;
    setCards((cs) => [...cs, { slug, name_ar: "", name_en: "", target: cats[0]?.slug ?? "/collections/all", img: "", picks: [] }]);
  };
  async function upload(i: number, file: File | undefined) {
    if (!file) return;
    setBusy(`up-${i}`); setErr("");
    try {
      const url = await adminUploadImage(file, `cat-${cards[i]?.slug || "card"}`, token);
      patch(i, "img", url);
    } catch (e: any) {
      setErr(e?.message || "upload failed");
    } finally { setBusy(""); }
  }
  async function save(list: DdCatCard[]) {
    setBusy("save"); setErr(""); setMsg("");
    try {
      await adminRpc("web_admin_settings_save", { p_values: { [DD_CAT_CARDS_KEY]: serializeDdCatCards(list) } }, token, ar);
      setMsg(ar ? "اتحفظ الترتيب — الرئيسية بتتحدث في خلال ٣٠ ثانية." : "Saved — the home page updates within 30 seconds.");
    } catch (e: any) {
      setErr(e?.message || "save failed");
    } finally { setBusy(""); }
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
          const upBusy = busy === `up-${i}`;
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
                    <div className="mt-2 w-full">
                      <p className="text-[11px] font-semibold text-gray-500">
                        {ar ? "صور الكارت (٣ أسماء منتجات بالترتيب — فاضي = الأكثر مبيعًا تلقائيًا)" : "Card images (3 product names in order — empty = best sellers)"}
                      </p>
                      <div className="mt-1 flex gap-1">
                        {[0, 1, 2].map((k) => (
                          <input
                            key={k}
                            className="input flex-1 text-xs"
                            placeholder={ar ? `منتج ${k + 1}` : `Product ${k + 1}`}
                            value={c.picks?.[k] ?? ""}
                            onChange={(e) => {
                              const next = [...(c.picks ?? ["", "", ""])];
                              next[k] = e.target.value;
                              patch(i, "picks", next.filter((x, idx) => idx <= 2) as never);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    {c.img && (
                      <button type="button" className="text-xs text-red-700" onClick={() => patch(i, "img", "")}>
                        {ar ? "شيل الصورة" : "Remove image"}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button type="button" className="btn btn-outline px-2 py-0 text-xs" disabled={i === 0}
                    onClick={() => move(i, -1)} aria-label={ar ? "لأعلى" : "Move up"}>↑</button>
                  <button type="button" className="btn btn-outline px-2 py-0 text-xs" disabled={i === cards.length - 1}
                    onClick={() => move(i, 1)} aria-label={ar ? "لأسفل" : "Move down"}>↓</button>
                  <button type="button" className="text-xs text-red-700" onClick={() => remove(i)}>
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
        <button type="button" className="btn btn-primary py-1 text-xs" disabled={busy === "save"}
          onClick={() => save(cards)}>
          {busy === "save" ? "…" : (ar ? "حفظ الترتيب" : "Save order")}
        </button>
        <button type="button" className="btn btn-outline py-1 text-xs" disabled={busy === "save"}
          onClick={() => save([])}>
          {ar ? "رجّع ترتيب المتجر" : "Reset to store order"}
        </button>
      </div>
      {msg && <p className="mt-2 text-xs font-bold text-green-700">{msg}</p>}
      {err && <p className="mt-2 text-xs text-red-700">{err}</p>}
    </div>
  );
}
