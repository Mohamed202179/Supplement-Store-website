"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";

// رابط كارت بيجهّز صفحة المنتج قبل الضغطة بدل ما الضغطة تستنى رحلة
// الشبكة كاملة (شكوى محمد 2026-12-29: فتح المنتج تقيل أوي).
// - prefetch مش false (أول كروت ظاهرة): تجهيز تلقائي من Next لما
//   الكارت يظهر في الشاشة، فالضغطة تفتح فورًا.
// - prefetch=false (باقي الكروت): التجهيز بيبدأ عند أول نية — مرور
//   الماوس أو لمسة أو تركيز كيبورد — فما نحمّلش صفحات كل الكروت اللي
//   العميل عدّى عليها في السكرول على حساب باقته وسرعة القائمة نفسها.
// Next بيخصم تكرار نفس الرابط، فالصورة والعنوان والزرار تجهيز واحد.
export default function IntentLink({
  href, prefetch, className, ariaHidden, tabIndex, ariaLabel, children,
}: {
  href: string;
  prefetch?: boolean;
  className?: string;
  ariaHidden?: boolean;
  tabIndex?: number;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const warmed = useRef(false);
  const warm = () => {
    if (warmed.current || prefetch !== false) return;
    warmed.current = true;
    try { router.prefetch(href); } catch { /* التجهيز تحسين بس، الضغطة نفسها شغالة من غيره */ }
  };
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={className}
      aria-hidden={ariaHidden || undefined}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
    >
      {children}
    </Link>
  );
}
