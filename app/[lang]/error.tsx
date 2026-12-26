"use client";
export default function LangError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-x py-24 text-center">
      <h1 className="mb-3 text-2xl font-black">حصلت مشكلة مؤقتة / Something went wrong</h1>
      <p className="mb-6 text-neutral-600">جرّب تاني بعد لحظات. / Please try again in a moment.</p>
      <button type="button" onClick={() => reset()} className="btn btn-primary">إعادة المحاولة / Retry</button>
    </div>
  );
}
