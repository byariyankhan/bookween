import { AuthBrandPanel } from "./auth-brand-panel";
import { AuthForm, type AuthMode } from "./auth-form";

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isSignup = mode === "signup";
  const pageBackground = isSignup ? "bg-brand-panel" : "bg-canvas";
  const panelVisibility = isSignup ? "hidden lg:block" : "";
  const formMinHeight = isSignup ? "min-h-screen" : "min-h-[560px] lg:min-h-screen";

  return (
    <main
      className={`min-h-screen ${pageBackground} text-text lg:grid lg:grid-cols-2`}
    >
      <AuthBrandPanel className={panelVisibility} />

      <div
        className={`flex ${formMinHeight} items-center justify-center ${pageBackground} px-5 py-16 sm:px-10 lg:border-l lg:border-border`}
      >
        <AuthForm mode={mode} />
      </div>
    </main>
  );
}
