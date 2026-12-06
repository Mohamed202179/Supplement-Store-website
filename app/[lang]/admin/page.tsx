"use client";
// Owner home: the way into every screen. One Arabic list (lib/adminNav) so nothing is hidden.
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import { ADMIN_AREAS } from "@/lib/adminNav";
import type { Lang } from "@/lib/types";

export default function Page() {
  const lang = ((useParams().lang as Lang) || "ar");
  const ar = lang === "ar";
  return (
    <AdminShell lang={lang} title={ar ? "إدارة الموقع" : "Site admin"}>
      {() => (
        <div className="grid max-w-4xl gap-3 sm:grid-cols-2">
          {ADMIN_AREAS.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.href} href={`/${lang}/admin/${c.href}`} className="lift rounded-xl border p-5 hover:border-brand-600">
                <Icon className="text-brand-600" size={22} />
                <p className="mt-3 font-black">{ar ? c.ar : c.en}</p>
                <p className="mt-1 text-sm text-neutral-600">{ar ? c.dAr : c.dEn}</p>
              </Link>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
