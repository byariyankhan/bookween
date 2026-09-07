"use client";

import { useEffect } from "react";

// The last resort: an error thrown by the ROOT layout itself, which
// error.tsx cannot catch because error.tsx renders inside that layout.
// Next replaces the whole document here, so this file must supply its own
// <html> and <body> — and it cannot use the app's components or Tailwind
// tokens, since the failure may be in the very tree that provides them.
// Hence the inline styles: they are not laziness, they are the only thing
// guaranteed to still work.
//
// If a reader ever sees this, something is wrong globally rather than on
// one page, so it offers a reload and nothing else.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled root error", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0d0d0f",
          color: "#f4f4f5",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: "420px" }}>
          <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#9ca3af" }}>bookween</p>
          <h1 style={{ margin: "8px 0 0", fontSize: "24px", lineHeight: 1.3 }}>
            The site failed to load
          </h1>
          <p style={{ margin: "12px 0 0", fontSize: "14px", lineHeight: 1.6, color: "#a1a1aa" }}>
            Something went wrong before the page could be built. Reloading
            usually fixes it.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "24px",
              height: "44px",
              padding: "0 20px",
              borderRadius: "8px",
              border: "none",
              background: "#f4f4f5",
              color: "#0d0d0f",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
          {error.digest && (
            <p style={{ margin: "20px 0 0", fontSize: "12px", color: "#71717a" }}>
              Reference: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
