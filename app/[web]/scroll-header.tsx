"use client";

import React, { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

function subscribe(onScroll: () => void) {
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}

/** Fixed navbar wrapper: transparent over the hero at the very top, frosted white once the page scrolls. */
export function ScrollHeader({ children }: { children: React.ReactNode }) {
  const scrolled = useSyncExternalStore(subscribe, () => window.scrollY > 0, () => false);

  return (
    <div
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-300",
        scrolled ? "bg-white/80 backdrop-blur-md shadow-[0_1px_0_#e3e8ee]" : "bg-transparent"
      )}
    >
      {children}
    </div>
  );
}
