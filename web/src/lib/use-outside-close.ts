// closes a popover when you click/tap anywhere outside its ref (deferred one tick so the opening click doesn't immediately close it)
import { useEffect, type RefObject } from "react";

export function useOutsideClose(ref: RefObject<HTMLElement | null>, onClose: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const id = setTimeout(() => document.addEventListener("pointerdown", handler), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener("pointerdown", handler);
    };
  }, [ref, onClose, active]);
}
