"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { canOptimizeImage } from "@/lib/destination-images";
import { cn } from "@/lib/utils";

/** Photo slider with arrows, dots and swipe; the container's size comes from `className`. */
export function ImageSlider({ images, alt, className }: { images: string[]; alt: string; className?: string }) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const count = images.length;
  const go = (next: number) => setIndex((next + count) % count);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={`Foto ${alt}`}
      className={cn("relative overflow-hidden bg-[#e3e8ee]", className)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || count < 2) return;
        const distance = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(distance) > 40) go(index + (distance < 0 ? 1 : -1));
      }}
    >
      <div
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {images.map((src, i) => (
          <div key={`${i}-${src}`} className="relative h-full w-full flex-shrink-0" aria-hidden={i !== index}>
            <Image
              src={src}
              alt={`${alt} - foto ${i + 1}`}
              fill
              priority={i === 0}
              unoptimized={!canOptimizeImage(src)}
              className="object-cover"
              sizes="100vw"
            />
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Foto sebelumnya"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm text-[#0d253d] shadow-md hover:bg-white transition-colors flex items-center justify-center"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Foto berikutnya"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm text-[#0d253d] shadow-md hover:bg-white transition-colors flex items-center justify-center"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/50 text-white text-[11px] font-medium tnum">
            {index + 1} / {count}
          </span>

          <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5">
            {images.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Tampilkan foto ${i + 1}`}
                aria-current={i === index}
                className={cn(
                  "h-2 rounded-full shadow-sm transition-all",
                  i === index ? "w-6 bg-white" : "w-2 bg-white/60 hover:bg-white/80"
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
