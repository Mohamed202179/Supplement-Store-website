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
  href, prefetch, warmOnHover = true, className, ariaHidden, tabIndex, ariaLabel, ariaCurrent, title, draggable, onClick, onDragStart, onPointerDown, onTouchStart, onKeyDown, children,
}: {
  href: string;
  prefetch?: boolean;
  // شريط متحرك (الماركات): اللوجوهات بتعدي تحت مؤشر واقف فكل مرور
  // كان بيجهّز صفحة أقسام كاملة من السيرفر (فحص 2026-12-30). هناك
  // التجهيز عند الدوس/اللمس/التركيز بس.
  warmOnHover?: boolean;
  className?: string;
  ariaHidden?: boolean;
  tabIndex?: number;
  ariaLabel?: string;
  ariaCurrent?: "page" | undefined;
  title?: string;
  draggable?: boolean;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  onDragStart?: React.DragEventHandler<HTMLAnchorElement>;
  onPointerDown?: React.PointerEventHandler<HTMLAnchorElement>;
  onTouchStart?: React.TouchEventHandler<HTMLAnchorElement>;
  onKeyDown?: React.KeyboardEventHandler<HTMLAnchorElement>;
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
      aria-current={ariaCurrent}
      title={title}
      draggable={draggable}
      onClick={onClick}
      onDragStart={onDragStart}
      onPointerEnter={warmOnHover ? warm : undefined}
      onPointerDown={(e) => { warm(); onPointerDown?.(e); }}
      onTouchStart={(e) => { warm(); onTouchStart?.(e); }}
      onKeyDown={onKeyDown}
      onFocus={warm}
    >
      {children}
    </Link>
  );
}
