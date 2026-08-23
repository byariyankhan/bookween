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

export function AnimatedBookLogo({ className = "" }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    let pauseTimer: ReturnType<typeof setTimeout> | undefined;
    const animation = lottie.loadAnimation({
      animationData: withWarmWhiteStrokes(animationData),
      autoplay: true,
      container: containerRef.current,
      loop: false,
      renderer: "svg",
    });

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
      className={`-mr-2 inline-block h-11 w-14 shrink-0 overflow-hidden ${className}`}
    />
  );
}
