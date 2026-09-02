"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

// The one place Paddle.js is driven. Ask our server for a provider
// session, boot Paddle.js, open the overlay, and act on what it reports.
//
// The mechanics below are unchanged from the version the founder verified
// end to end with sandbox cards — only WHERE it is mounted and WHAT
// follows a completed checkout are now the caller's choice, because the
// same three steps serve two screens: 08.03 Membership Payment (a new
// subscription) and 08.12 Update Payment Method (a new card on an
// existing one).
//
// Paddle.js comes from cdn.paddle.com (allowlisted in src/lib/csp.ts) and
// is injected once per page, on the first click — readers who never reach
// a payment screen never load a payment script.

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

type Phase = "idle" | "starting" | "paying" | "settling" | "error";

// What a completed provider session means for the caller.
// - { kind: "navigate", href } — leave for a screen that reports the
//   outcome (08.03 → 08.04). The destination does its own waiting.
// - { kind: "refresh", … } — stay put and re-render the server tree until
//   the webhook lands (08.12: the card changed, nothing navigates).
export type CompletedAction =
  | { kind: "navigate"; href: string }
  | { kind: "refresh"; settlingLabel: string; settledMessage: string };

export function ProviderCheckoutButton({
  endpoint,
  payload,
  completed,
  busyLabel,
  className,
  children,
}: {
  endpoint: string;
  payload: Record<string, string>;
  completed: CompletedAction;
  busyLabel: string;
  // The caller owns its own button styling; this component owns only the
  // behaviour and the small status line under it.
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const onCompleted = useCallback(() => {
    if (completed.kind === "navigate") {
      setPhase("settling");
      router.push(completed.href);
      return;
    }
    setPhase("settling");
    setMessage(completed.settlingLabel);
    // The webhook usually lands within seconds. Re-render the server tree
    // until it does; if it takes longer than ~30s the reader is told the
    // truth instead of watching a spinner forever.
    let attempts = 0;
    refreshTimer.current = setInterval(() => {
      attempts += 1;
      router.refresh();
      if (attempts >= 10 && refreshTimer.current) {
        clearInterval(refreshTimer.current);
        setMessage(completed.settledMessage);
      }
    }, 3000);
  }, [completed, router]);

  const begin = useCallback(async () => {
    if (phase === "starting" || phase === "paying" || phase === "settling") return;
    setPhase("starting");
    setMessage(null);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Couldn't open the payment page.");
      }

      const checkout = (await response.json()) as CheckoutResponse;
      const paddle = await loadPaddleJs();
      initializePaddleOnce(paddle, checkout.clientToken, checkout.environment);
      activeCheckoutHandler = (eventName) => {
        if (eventName === "checkout.completed") onCompleted();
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
  }, [endpoint, onCompleted, payload, phase, router]);

  const busy = phase === "starting" || phase === "settling";

  return (
    <span className="flex w-full flex-col items-stretch gap-1.5">
      <button type="button" onClick={begin} disabled={busy} className={className}>
        {busy ? busyLabel : children}
      </button>
      {message && (
        <span
          className={`text-center text-[11px] ${phase === "error" ? "text-error" : "text-text-muted"}`}
          role="status"
        >
          {message}
        </span>
      )}
    </span>
  );
}
