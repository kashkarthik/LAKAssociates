"use client";

import { usePathname } from "next/navigation";

// Picks an image deterministically from the current route rather than via
// Math.random() in render (React's purity rules disallow impure calls during
// render). This also reads better than true randomness: each page gets a
// stable image on repeat visits, and different pages within a role show
// different images -- "rotation" across the app rather than a flicker on
// every reload of the same page.
export function ThemeBackground({ images }: { images: string[] }) {
  const pathname = usePathname();
  if (!images.length) return null;

  const hash = [...pathname].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const image = images[hash % images.length];

  return (
    <>
      <div
        className="fixed inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: `url(${image})` }}
      />
      {/* Cards/header stay fully opaque, so this only shows through in the
          gutters -- visible enough to read the theme without ever sitting
          directly behind text. */}
      <div className="fixed inset-0 -z-10 bg-background/45" />
    </>
  );
}
