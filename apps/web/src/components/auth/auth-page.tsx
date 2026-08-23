import { AuthBrandPanel } from "./auth-brand-panel";
import { AuthForm, type AuthMode } from "./auth-form";
import { MobileAuthArtwork } from "./mobile-auth-artwork";

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isSignup = mode === "signup";
  const panelVisibility = "hidden lg:block";
  const formMinHeight = "min-h-screen";

  return (
    <main
      className={`min-h-screen bg-[#050912] text-text lg:grid ${
        isSignup ? "lg:grid-cols-[520px_minmax(0,1fr)]" : "lg:grid-cols-2"
      }`}
    >
      <AuthBrandPanel
        className={panelVisibility}
        variant={isSignup ? "editorial" : "standard"}
      />

      <div
        className={`relative flex ${formMinHeight} items-center justify-center overflow-hidden rounded-[32px] bg-canvas px-6 py-14 lg:rounded-none ${
          isSignup ? "lg:px-16" : "lg:border-l lg:border-border"
        }`}
      >
        {!isSignup && (
          <MobileAuthArtwork />
        )}
        <div className="relative z-10 w-full">
          <AuthForm mode={mode} />
        </div>
      </div>
    </main>
  );
}
