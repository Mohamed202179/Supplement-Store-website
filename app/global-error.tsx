"use client";
// آخر شبكة أمان: لو الإطار نفسه وقع (قاعدة البيانات مش بترد مثلًا) الزائر
// يشوف رسالة مفهومة وزر إعادة محاولة بدل صفحة 500 خام من المتصفح.
// اللغة من المسار: زائر الإنجليزي ما يشوفش عربي (continue11).
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const en = typeof window !== "undefined" && /^\/en(\/|$)/.test(window.location.pathname);
  return (
    <html lang={en ? "en" : "ar"} dir={en ? "ltr" : "rtl"}>
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "3rem 1rem", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.4rem" }}>{en ? "Something went wrong" : "حصلت مشكلة مؤقتة"}</h1>
        <p>{en ? "The site cannot continue right now. Please try again in a moment." : "الموقع مش قادر يكمّل دلوقتي. جرّب تاني بعد لحظات."}</p>
        <button onClick={() => reset()} style={{ padding: "0.7rem 1.6rem", fontWeight: 700, cursor: "pointer" }}>{en ? "Try again" : "إعادة المحاولة"}</button>
      </body>
    </html>
  );
}
