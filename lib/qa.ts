// أسئلة وأجوبة صفحة «الأسئلة الشائعة»: نفس الصيغة اللي محفوظة عند المالك
// (كل سؤال بيبدأ بـ ## وبعده الجواب في سطر جديد). لو الصيغة مش مفهومة بنرجع فاضي،
// والقسم ما بيظهرش — مش بنألف سؤال ولا جواب.
export type Qa = { q: string; a: string };

export function parseQa(body: string): Qa[] {
  // أول سؤال في النص بيبدأ بـ ## من غير سطر قبله، فبنشيلها قبل التقسيم.
  const text = (body ?? "").replace(/\r/g, "").replace(/^\s*##\s*/, "");
  const out: Qa[] = [];
  for (const chunk of text.split(/\n\s*##\s*/)) {
    const c = chunk.trim();
    if (!c) continue;
    const i = c.indexOf("\n");
    if (i < 0) continue;
    const q = c.slice(0, i).trim();
    const a = c.slice(i).trim();
    if (q && a) out.push({ q, a });
  }
  return out;
}
