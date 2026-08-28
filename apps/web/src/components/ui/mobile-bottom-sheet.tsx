"use client";

import { useRef, useState, type ReactNode } from "react";

type MobileBottomSheetProps = {
  children: ReactNode;
  className: string;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
};

/**
 * Shared mobile sheet surface. The handle dismisses only after a deliberate
 * downward pull, keeping short drags from closing a form by accident.
 */
export function MobileBottomSheet({
  children,
  className,
  onClose,
  ariaLabel,
  ariaLabelledBy,
}: MobileBottomSheetProps) {
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartY = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);
  const activePointerId = useRef<number | null>(null);

  function beginDrag(event: React.PointerEvent<HTMLDivElement>) {
    dragStartY.current = event.clientY;
    activePointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (activePointerId.current !== event.pointerId || dragStartY.current === null) return;

    const nextOffset = Math.max(0, event.clientY - dragStartY.current);
    dragOffsetRef.current = nextOffset;
    setDragOffset(nextOffset);
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (activePointerId.current !== event.pointerId) return;

    if (dragOffsetRef.current >= 96) {
      onClose();
    } else {
      dragOffsetRef.current = 0;
      setDragOffset(0);
    }

    dragStartY.current = null;
    activePointerId.current = null;
  }

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={`${className} ${dragOffset === 0 ? "animate-[fade-in-up_200ms_ease-out_both] transition-transform duration-200 ease-out" : ""}`}
      style={dragOffset > 0 ? { transform: `translateY(${dragOffset}px)` } : undefined}
    >
      {/* Drag handle is a mobile affordance — hidden at md+, where these
          sheets render as centered desktop modals (per the desktop popup
          frames, which have no handle). */}
      <div
        className="absolute inset-x-0 top-0 z-10 flex h-9 touch-none cursor-grab items-center justify-center active:cursor-grabbing md:hidden"
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className="h-1 w-10 rounded-pill bg-border-strong" aria-hidden="true" />
      </div>
      {children}
    </section>
  );
}
