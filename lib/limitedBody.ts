// قراءة جسم طلب بحد بايتات فعلي: بنقرا بالبث ونوقف أول ما نتجاوز الحد،
// بدل تحميل الجسم كله في الذاكرة قبل الرفض (Content-Length المعلن ممكن
// يغيب أو يكذب مع chunked). بيرجع null لو الجسم أكبر من الحد أو مش JSON.
export type LimitedJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; tooLarge: boolean };

export async function readJsonLimitedResult(req: Request, maxBytes: number): Promise<LimitedJsonResult> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, tooLarge: true };
  const reader = req.body?.getReader();
  if (!reader) {
    const text = await req.text().catch(() => "");
    if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, tooLarge: true };
    try { return { ok: true, value: JSON.parse(text) }; } catch { return { ok: false, tooLarge: false }; }
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  // سقف زمني لقراءة الجسم: حد البايتات وحده ما بيوقفش جسم بيتبعت
  // ببطء شديد (slow-loris) ويعلّق الطلب.
  const deadline = Date.now() + 10000;
  for (;;) {
    const left = deadline - Date.now();
    if (left <= 0) { try { await reader.cancel(); } catch { /* ignore */ } return { ok: false, tooLarge: false }; }
    const raced = await Promise.race([
      reader.read(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), left)),
    ]);
    if (!raced) { try { await reader.cancel(); } catch { /* ignore */ } return { ok: false, tooLarge: false }; }
    const { done, value } = raced;
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch { /* ignore */ }
      return { ok: false, tooLarge: true };
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  try { return { ok: true, value: JSON.parse(new TextDecoder().decode(buf)) }; } catch { return { ok: false, tooLarge: false }; }
}

export async function readJsonLimited(req: Request, maxBytes: number): Promise<unknown> {
  const r = await readJsonLimitedResult(req, maxBytes);
  return r.ok ? r.value : null;
}
