"use client";
import { usePathname } from "next/navigation";

// صفحة الخطأ بلغة المسار بس، زي 404 (كانت ثنائية اللغة في اللغتين).
export default function LangError({ reset }: { error: Error; reset: () => void }) {
  const path = usePathname() ?? "";
  const ar = !path.startsWith("/en");
  return (
    <div className="container-x py-24 text-center">
      <h1 className="mb-3 text-2xl font-black">{ar ? "حصلت مشكلة مؤقتة" : "Something went wrong"}</h1>
      <p className="mb-6 text-neutral-600">{ar ? "جرّب تاني بعد لحظات." : "Please try again in a moment."}</p>
      <button type="button" onClick={() => reset()} className="btn btn-primary">{ar ? "إعادة المحاولة" : "Retry"}</button>
    </div>
  );
}
