"use client";
// آخر شبكة أمان: لو الإطار نفسه وقع (قاعدة البيانات مش بترد مثلًا) الزائر
// يشوف رسالة مفهومة وزر إعادة محاولة بدل صفحة 500 خام من المتصفح.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "3rem 1rem", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.4rem" }}>حصلت مشكلة مؤقتة</h1>
        <p>الموقع مش قادر يكمّل دلوقتي. جرّب تاني بعد لحظات.</p>
        <button onClick={() => reset()} style={{ padding: "0.7rem 1.6rem", fontWeight: 700, cursor: "pointer" }}>إعادة المحاولة</button>
      </body>
    </html>
  );
}
