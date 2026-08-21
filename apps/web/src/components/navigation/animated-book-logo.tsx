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

export function AnimatedBookLogo() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const animation = lottie.loadAnimation({
      animationData: withWarmWhiteStrokes(animationData),
      autoplay: true,
      container: containerRef.current,
      loop: true,
      renderer: "svg",
    });

    return () => animation.destroy();
  }, []);

  return (
    <span
      ref={containerRef}
      aria-hidden="true"
      className="inline-block h-[36px] w-[44px] shrink-0 overflow-hidden"
    />
  );
}