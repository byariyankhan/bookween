"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

// The Join button, finally real. One flow from either surface (article
// paywall, writer profile): ask our server for a checkout, boot Paddle.js,
// open the overlay, and when Paddle reports the checkout completed, start
// refreshing — access itself flips when the webhook lands, which is why
// this waits and re-renders instead of optimistically unlocking anything.
//
// Paddle.js comes from cdn.paddle.com (allowlisted in src/lib/csp.ts) and
// is injected once per page, on the first click — readers who never tap
// Join never load a payment script.

type CheckoutResponse = {
  transactionId: string;
  clientToken: string;
  environment: "sandbox" | "production";
};

type PaddleJs = {
  Environment: { set: (env: "sandbox" | "production") => void };
  Initialize: (options: {
    token: string;
    eventCallback?: (event: { name?: string }) => void;
  }) => void;
  Checkout: { open: (options: { transactionId: string }) => void };
};

declare global {
  interface Window {
    Paddle?: PaddleJs;
  }
}

const PADDLE_JS_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";

// Paddle.js must be initialized exactly once per page, but a reader can
// click Join more than once (closed the overlay, tried again). The event
// callback is registered once and delegates to whichever button is mid-
// checkout right now.
let paddleInitialized = false;
let activeCheckoutHandler: ((eventName: string) => void) | null = null;

function initializePaddleOnce(paddle: PaddleJs, token: string, environment: string) {
  if (paddleInitialized) return;
  if (environment === "sandbox") paddle.Environment.set("sandbox");
  paddle.Initialize({
    token,
    eventCallback: (event) => {
      if (event.name) activeCheckoutHandler?.(event.name);
    },
  });
  paddleInitialized = true;
}

function loadPaddleJs(): Promise<PaddleJs> {
  return new Promise((resolve, reject) => {
    if (window.Paddle) return resolve(window.Paddle);
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PADDLE_JS_SRC}"]`);
    const script = existing ?? document.createElement("script");
    const onLoad = () =>
      window.Paddle ? resolve(window.Paddle) : reject(new Error("Paddle.js loaded empty"));
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", () => reject(new Error("Paddle.js failed to load")), {
      once: true,
    });
    if (!existing) {
      script.src = PADDLE_JS_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

type Phase = "idle" | "starting" | "paying" | "activating" | "error";

export function JoinMembershipButton({
  writerCode,
  className,
  children,
}: {
  writerCode: string;
  // Both surfaces keep their own button styling; this component owns only
  // the behavior and the tiny status line under it.
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const beginActivationWatch = useCallback(() => {
    setPhase("activating");
    setMessage("Payment received — unlocking…");
    // The webhook usually lands within seconds. Re-render the server tree
    // until it does; when access flips, the paywall (and this button)
    // simply stop being rendered. If it takes longer than ~30s the reader
    // is told the truth instead of watching a spinner forever.
    let attempts = 0;
    refreshTimer.current = setInterval(() => {
      attempts += 1;
      router.refresh();
      if (attempts >= 10 && refreshTimer.current) {
        clearInterval(refreshTimer.current);
        setMessage("Paid — access can take a minute to appear. Refresh if it doesn't.");
      }
    }, 3000);
  }, [router]);

  const join = useCallback(async () => {
    if (phase === "starting" || phase === "paying" || phase === "activating") return;
    setPhase("starting");
    setMessage(null);

    try {
      const response = await fetch("/api/checkout/membership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ writerCode }),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Couldn't start checkout.");
      }

      const checkout = (await response.json()) as CheckoutResponse;
      const paddle = await loadPaddleJs();
      initializePaddleOnce(paddle, checkout.clientToken, checkout.environment);
      activeCheckoutHandler = (eventName) => {
        if (eventName === "checkout.completed") beginActivationWatch();
        if (eventName === "checkout.closed") {
          setPhase((current) => (current === "paying" ? "idle" : current));
        }
      };
      setPhase("paying");
      paddle.Checkout.open({ transactionId: checkout.transactionId });
    } catch (error) {
      setPhase("error");
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    }
  }, [beginActivationWatch, phase, router, writerCode]);

  const busy = phase === "starting" || phase === "activating";

  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" onClick={join} disabled={busy} className={className}>
        {phase === "activating" ? "Unlocking…" : phase === "starting" ? "Starting…" : children}
      </button>
      {message && (
        <span
          className={`text-[11px] ${phase === "error" ? "text-danger" : "text-text-muted"}`}
          role="status"
        >
          {message}
        </span>
      )}
    </span>
  );
}
