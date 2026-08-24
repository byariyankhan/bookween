import type { CSSProperties } from "react";

export function SkeletonBlock({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return <div aria-hidden="true" className={`skeleton rounded-pill ${className}`} style={style} />;
}
