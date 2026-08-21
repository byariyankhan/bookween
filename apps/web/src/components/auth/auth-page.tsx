import { AuthBrandPanel } from "./auth-brand-panel";
import { AuthForm, type AuthMode } from "./auth-form";

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isSignup = mode === "signup";
  const formOffset = mode === "login" ? "lg:pt-[220px]" : "lg:pt-[180px]";
  const pageBackground = isSignup ? "bg-brand-panel" : "bg-canvas";
  const panelVisibility = isSignup ? "hidden lg:block" : "";
  const formMinHeight = isSignup ? "min-h-screen" : "min-h-[560px] lg:min-h-screen";

  return (
    <main
      className={`min-h-screen ${pageBackground} text-text lg:grid lg:grid-cols-[640px_minmax(0,1fr)]`}
    >
      <AuthBrandPanel className={panelVisibility} />

      <div
        className={`flex ${formMinHeight} justify-center ${pageBackground} px-5 pb-16 pt-16 sm:px-10 lg:justify-start lg:pl-[140px] ${formOffset}`}
      >
        <AuthForm mode={mode} />
      </div>
    </main>
  );
}
