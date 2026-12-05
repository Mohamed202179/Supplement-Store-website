import { useEffect, useState } from "react";
// Keeps a component mounted for `ms` after `open` turns false so an exit animation can play.
export function useExit(open: boolean, ms = 280) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) { setMounted(true); return; }
    const id = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(id);
  }, [open, ms]);
  return { mounted: open || mounted, closing: !open };
}
