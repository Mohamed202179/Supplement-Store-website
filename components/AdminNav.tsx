"use client";
// قايمة شاشات الأدمن: نفس اللينكات زي ما هي، بس مقسومة على أربع مجموعات بأسماء
// واضحة. على الموبايل زرار واحد بيبان فيه اسم الشاشة الحالية وبيفتح القايمة،
// وعلى الشاشة الكبيرة المجموعات ظاهرة كلها. المكوّن ده مستخدم في كل شاشات
// الأدمن — اللي بتستخدم AdminShell واللي ليها هيدر خاص بيها زي «طلبات الموقع».
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import { ADMIN_AREAS, ADMIN_GROUPS } from "@/lib/adminNav";
import type { Lang } from "@/lib/types";

export default function AdminNav({ lang }: { lang: Lang }) {
  const ar = lang === "ar";
  const path = usePathname() || "";
  const [navOpen, setNavOpen] = useState(false);

  const tabs = ADMIN_AREAS.map((a) => ({ href: `/${lang}/admin/${a.href}`, label: ar ? a.ar : a.en, group: a.group }));
  const isActive = (h: string) => path === h || path === `${h}/`;
  const currentTab = tabs.find((t) => isActive(t.href));
  const navGroups = ADMIN_GROUPS
    .map((g) => ({ ...g, items: tabs.filter((t) => t.group === g.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <nav className="mb-6 overflow-hidden rounded-xl border bg-white">
      <button type="button" onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start md:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <Menu size={16} className="shrink-0 text-brand-600" />
          <span className="truncate text-sm font-black">{currentTab ? currentTab.label : (ar ? "كل الشاشات" : "All screens")}</span>
        </span>
        <ChevronDown size={16} className={`shrink-0 text-neutral-400 transition ${navOpen ? "rotate-180" : ""}`} />
      </button>
      <div className={`${navOpen ? "block" : "hidden"} border-t md:hidden`}>
        {navGroups.map((g) => (
          <div key={g.id} className="border-b p-3 last:border-b-0">
            <p className="mb-2 px-1 text-[11px] font-black tracking-wide text-neutral-400">{ar ? g.ar : g.en}</p>
            <div className="grid grid-cols-2 gap-2">
              {g.items.map((t) => (
                <Link key={t.href} href={t.href} onClick={() => setNavOpen(false)}
                  className={`rounded-lg px-3 py-2 text-[13px] font-bold transition ${isActive(t.href) ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-700"}`}>
                  {t.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="hidden gap-6 p-4 md:flex md:items-start">
        {navGroups.map((g) => (
          <div key={g.id} className="min-w-0">
            <p className="mb-2 text-[11px] font-black tracking-wide text-neutral-400">{ar ? g.ar : g.en}</p>
            <ul className="space-y-1">
              {g.items.map((t) => (
                <li key={t.href}>
                  <Link href={t.href}
                    className={`block rounded-md px-2 py-1 text-sm font-bold transition ${isActive(t.href) ? "bg-brand-600 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}>
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
