"use client";

import lottie from "lottie-web";
import { useEffect, useRef } from "react";
import animationData from "../../../public/bookween-logo.json";

const warmWhite = [0.929, 0.933, 0.914, 1];

function withWarmWhiteStrokes(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(withWarmWhiteStrokes);
  }

  if (value === null || typeof value !== "object") {
    return value;
  }

  const copy = Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, withWarmWhiteStrokes(child)]),
  ) as Record<string, unknown>;

  if (copy.ty === "st" && copy.c && typeof copy.c === "object") {
    copy.c = { ...(copy.c as Record<string, unknown>), k: warmWhite };
  }

  return copy;
}

// The lockup size the navbar's desktop brand link wants. It is a FALLBACK,
// not a base: a caller's own size has to replace it, not sit beside it.
//
// Beside it was the bug. This used to be part of the class list always, so
// `<AnimatedBookLogo className="h-8 w-10" />` emitted `h-11 w-14 h-8 w-10`
// — and Tailwind orders its output by scale, so `.h-11` lands after `.h-8`
// in the stylesheet and wins regardless of the attribute order. The mobile
// navbar has been rendering 44x56 while asking for 32x40, and
// article-editor.tsx needed `!` prefixes to get its size to stick at all.
const DEFAULT_SIZE = "-mr-2 h-11 w-14";

export function AnimatedBookLogo({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    // Someone who has asked their system for less motion gets the drawn
    // book, not the drawing of it. This is CSS's job everywhere else in the
    // app (globals.css has the media query), but a Lottie animation runs in
    // JavaScript and that rule cannot reach it. It matters more since the
    // auth screens put three of these on one page — one lockup and two
    // background decorations.
    const stillPlease = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let pauseTimer: ReturnType<typeof setTimeout> | undefined;
    const animation = lottie.loadAnimation({
      animationData: withWarmWhiteStrokes(animationData),
      autoplay: !stillPlease,
      container: containerRef.current,
      loop: false,
      renderer: "svg",
    });

    if (stillPlease) {
      // The last frame is the finished book; frame 0 is a blank canvas.
      animation.goToAndStop(animation.totalFrames - 1, true);
    }

    animation.addEventListener("complete", () => {
      pauseTimer = setTimeout(() => animation.goToAndPlay(0), 4000);
    });

    return () => {
      if (pauseTimer) clearTimeout(pauseTimer);
      animation.destroy();
    };
  }, []);

  return (
    <span
      ref={containerRef}
      aria-hidden="true"
      className={`inline-block shrink-0 overflow-hidden ${className ?? DEFAULT_SIZE}`}
    />
  );
}
