"use client";

import { useEffect } from "react";

export default function PointerEffects() {
  useEffect(() => {
    const pointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (!pointer.matches || reducedMotion.matches) {
      return;
    }

    const updatePointer = (event: PointerEvent) => {
      const x = (event.clientX / window.innerWidth - 0.5) * 2;
      const y = (event.clientY / window.innerHeight - 0.5) * 2;
      const root = document.documentElement;
      root.style.setProperty("--pointer-x", `${(x * 22).toFixed(2)}%`);
      root.style.setProperty("--pointer-y", `${(y * 22).toFixed(2)}%`);
      root.style.setProperty("--pointer-rotate-x", `${(y * -7).toFixed(2)}deg`);
      root.style.setProperty("--pointer-rotate-y", `${(x * 10).toFixed(2)}deg`);
    };

    window.addEventListener("pointermove", updatePointer, { passive: true });
    return () => window.removeEventListener("pointermove", updatePointer);
  }, []);

  return null;
}
