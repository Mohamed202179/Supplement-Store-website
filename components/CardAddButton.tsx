"use client";
// زرار كارت المنتج (هجين، قرار المالك 2026-12-28):
// - نوع واحد متاح بس: «أضف للسلة» إضافة حقيقية بنفس النوع والسعر اللي على
//   الكارت، والدرج بيفتح زي صفحة المنتج بالظبط.
// - أكتر من نوع متاح (نكهات/أحجام): «اختر النوع» بيفتح صفحة المنتج، عشان
//   العميل ما يلاقيش نكهة أو حجم أو سعر غير اللي اختاره في السلة.
// - كله نافد: «نفد المخزون» من غير ضغطة.
// كارت النوع الواحد في «كل المنتجات» نوعه واحد أصلًا، فبيضيف نوعه هو.
import IntentLink from "./IntentLink";
import { useEffect, useRef, useState } from "react";
import { useCart, type CartLine } from "./CartProvider";
import { flyToCart } from "@/lib/fly";

export type CardAddLine = Omit<CartLine, "qty">;

const CartIco = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 3h2l2.4 12.4A2 2 0 0 0 9.4 17h7.9a2 2 0 0 0 2-1.6L21 7H6M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
  </svg>
);

export default function CardAddButton({
  href, line, addLabel, chooseLabel, outLabel, addedLabel, atCapLabel, name, prefetch,
}: {
  href: string;
  // اسم المنتج لاسم الزرار عند قارئ الشاشة: عشرات أزرار «أضف للسلة»
  // بنفس الاسم في قائمة الأزرار ما بتتميزش من بعض.
  name?: string;
  // سطر السلة لو الإضافة الحقيقية ممكنة (نوع واحد متاح)، وnull لو اختيار نوع.
  line: CardAddLine | null;
  addLabel: string;
  chooseLabel: string;
  outLabel: string | null;
  addedLabel: string;
  atCapLabel: string;
  prefetch?: boolean;
}) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (outLabel) {
    return (
      <span className="dd-pc-btn is-out" aria-disabled="true">
        {CartIco}
        {outLabel}
      </span>
    );
  }
  if (!line) {
    return (
      <IntentLink href={href} prefetch={prefetch} className="dd-pc-btn" ariaLabel={name ? `${chooseLabel}: ${name}` : undefined}>
        {CartIco}
        {chooseLabel}
      </IntentLink>
    );
  }
  // السطر عند السقف أصلًا: ما نقولش «اتضاف» والكمية ما زادتش.
  const inCart = cart.lines.find((l) => l.variantId === line.variantId);
  const cap = Math.min(20, line.maxQty ?? inCart?.maxQty ?? 20);
  const atCap = !!inCart && cap > 0 && inCart.qty >= cap;
  if (atCap) {
    return (
      <span className="dd-pc-btn is-out" aria-disabled="true">
        {CartIco}
        {atCapLabel}
      </span>
    );
  }
  return (
    <>
    <span aria-live="polite" className="sr-only">{added ? addedLabel : ""}</span>
    <button
      type="button"
      className="dd-pc-btn"
      aria-label={name ? `${added ? addedLabel : addLabel}: ${name}` : undefined}
      onClick={(e) => {
        const delay = flyToCart(e.currentTarget);
        if (!cart.add(line, 1, delay ? delay - 150 : 0)) return;
        setAdded(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 1500);
      }}
    >
      {CartIco}
      {added ? addedLabel : addLabel}
    </button>
    </>
  );
}
