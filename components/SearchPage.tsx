"use client";
import { useSearchParams } from "next/navigation";
import Listing from "./Listing";
import { useCatalog } from "./CatalogProvider";
import { tr } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
export default function SearchPage({ lang }: { lang: Lang }) {
  const { list } = useCatalog();
  const q = useSearchParams().get("q") || "";
  const n = list({ q }).total;
  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-2xl font-black sm:text-3xl">{n} {tr("results", lang)} &quot;{q}&quot;</h1>
      <Listing lang={lang} />
    </div>
  );
}
