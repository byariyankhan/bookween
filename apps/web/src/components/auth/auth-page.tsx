import { AuthBrandPanel } from "./auth-brand-panel";
import { AuthForm, type AuthMode } from "./auth-form";
import { MobileAuthArtwork } from "./mobile-auth-artwork";

// Desktop (lg+): the Figma editorial split — a fixed 680px editorial
// panel and a centered 460px form card, for BOTH modes (the old 50/50
// login layout is gone; login has its own editorial copy now). Below lg,
// the existing mobile designs are untouched.
export function AuthPage({ mode }: { mode: AuthMode }) {
  const isSignup = mode === "signup";

  return (
    <main className="min-h-screen bg-[#050912] text-text lg:grid lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)] lg:bg-canvas">
      <AuthBrandPanel className="hidden lg:block" mode={isSignup ? "signup" : "login"} />

      <div className="relative flex min-h-screen items-center justify-center overflow-hidden rounded-[32px] bg-canvas px-6 py-14 lg:rounded-none lg:border-l lg:border-border lg:px-20">
        {!isSignup && <MobileAuthArtwork />}
        <div className="relative z-10 w-full lg:max-w-[460px]">
          <AuthForm mode={mode} />
        </div>
      </div>
    </main>
  );
}
