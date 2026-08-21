"use client";

import lottie from "lottie-web";
import { useEffect, useRef } from "react";
import animationData from "../../../public/bookween-logo.json";
import mobileAnimationData from "../../../public/bookween-logo-mobile.json";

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

export function AnimatedBookLogo({ isMobile = false }: { isMobile?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    let pauseTimer: ReturnType<typeof setTimeout> | undefined;
    const animation = lottie.loadAnimation({
      animationData: withWarmWhiteStrokes(
        isMobile ? mobileAnimationData : animationData,
      ),
      autoplay: true,
      container: containerRef.current,
      // Mobile loops immediately, no pause between plays — desktop keeps
      // its 4s pause between loops.
      loop: isMobile,
      renderer: "svg",
    });

    if (!isMobile) {
      animation.addEventListener("complete", () => {
        pauseTimer = setTimeout(() => animation.goToAndPlay(0), 4000);
      });
    }

    return () => {
      if (pauseTimer) clearTimeout(pauseTimer);
      animation.destroy();
    };
  }, [isMobile]);

  return (
    <span
      ref={containerRef}
      aria-hidden="true"
      className={`inline-block shrink-0 overflow-hidden ${isMobile ? "relative -left-2 -mr-8 h-[52px] w-[92px]" : "-mr-2 h-11 w-14"}`}
    />
  );
}