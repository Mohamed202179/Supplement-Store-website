"use client";
// حبس Tab جوه درج مفتوح aria-modal: التركيز ما يهربش للصفحة اللي ورا
// الطبقة المعتمة. بيرجع دالة معالج keydown تتركب جنب معالج Escape الموجود.
import type { RefObject } from "react";

export function trapTab(container: RefObject<HTMLElement | null>) {
  return (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const root = container.current;
    if (!root) return;
    const focusable = Array.from(
      root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusable.length) { e.preventDefault(); return; }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (e.shiftKey) {
      if (!active || active === first || !root.contains(active)) { e.preventDefault(); last.focus(); }
    } else if (!active || active === last || !root.contains(active)) {
      e.preventDefault(); first.focus();
    }
  };
}
