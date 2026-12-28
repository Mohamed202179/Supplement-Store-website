// Small "fly to cart" dot using the Web Animations API. No-op with reduced motion.
export function flyToCart(from: HTMLElement | null) {
  if (!from || typeof document === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const target = document.querySelector("[data-cart-icon]") as HTMLElement | null;
  if (!target || !("animate" in HTMLElement.prototype)) return 0;
  const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
  const x0 = a.left + a.width / 2 - 14, y0 = a.top + a.height / 2 - 14, x1 = b.left + b.width / 2 - 14, y1 = b.top + b.height / 2 - 14;
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;left:0;top:0;width:28px;height:28px;border-radius:9999px;background:var(--brand-accent);box-shadow:0 6px 16px rgba(0,0,0,.35);z-index:100;pointer-events:none;will-change:transform";
  document.body.appendChild(d);
  const ms = 750;
  const an = d.animate([
    { transform: `translate(${x0}px,${y0}px) scale(1.2)`, opacity: 1 },
    { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 90}px) scale(.9)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${x1}px,${y1}px) scale(.25)`, opacity: .6 },
  ], { duration: ms, easing: "cubic-bezier(.4,0,.2,1)" });
  an.onfinish = () => d.remove();
  an.oncancel = () => d.remove();
  return ms;
}
