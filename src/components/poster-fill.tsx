"use client";

import { useEffect, useRef, useState } from "react";
import { posterFits, tallPosterFits } from "@/lib/posters";
import { resized, responsive } from "@/lib/image-url";

/**
 * The picture part of PosterImage. Starts filling the box (most posters are wide);
 * once the poster has loaded, a tall or square one switches to "whole, with a
 * blurred fill" so nothing important is cut.
 */
export function PosterFill({
  src,
  alt,
  className,
  phoneCrop,
  eager,
  tall = false,
}: {
  src: string;
  alt: string;
  className: string;
  phoneCrop: boolean;
  eager: boolean;
  /** The box is a tall (3:4) phone thumbnail: a tall poster fills it, a wide one is shown whole. */
  tall?: boolean;
}) {
  const img = useRef<HTMLImageElement>(null);
  const [whole, setWhole] = useState(false);
  const check = (el: HTMLImageElement | null) => {
    if (el && el.naturalWidth > 0) setWhole(!(tall ? tallPosterFits : posterFits)(el.naturalWidth, el.naturalHeight));
  };
  // The poster may have loaded before this page became interactive.
  useEffect(() => {
    if (img.current?.complete) check(img.current);
  }, [src]);

  const fit = !whole ? "object-cover" : phoneCrop ? "object-cover md:object-contain" : "object-contain";
  return (
    <div className={`relative overflow-hidden bg-radar-plum ${className}`}>
      {whole && (
        // eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage
        <img
          src={resized(src, 384)}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full scale-110 object-cover blur-2xl brightness-75 ${phoneCrop ? "hidden md:block" : ""}`}
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage */}
      <img
        ref={img}
        {...responsive(src, "(min-width: 768px) 50vw, 100vw")}
        alt={alt}
        loading={eager ? undefined : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        onLoad={(e) => check(e.currentTarget)}
        className={`absolute inset-0 h-full w-full ${fit}`}
      />
    </div>
  );
}
