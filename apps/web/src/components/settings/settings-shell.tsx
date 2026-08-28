"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { useMountedSession } from "@/lib/use-mounted-session";
import { SettingsHub } from "./settings-hub";

export function SettingsShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useMountedSession();

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  if (isPending || !session) {
    return (
      <div className="min-h-screen bg-canvas">
        <Navbar />
      </div>
    );
  }

  // The shell does NOT wrap the detail routes any more. It used to render a
  // SettingsDetail titled "Account" around whatever the route returned —
  // and /settings/notifications, /blocked and /data-privacy each render
  // their OWN SettingsDetail, so those three screens shipped with two
  // stacked headers, two back buttons, and the outer one titled "Account"
  // (measured: four <h1> and four back buttons in one document; the
  // founder's screenshot). A page knows its own title; the shell does not.
  return (
    <div className="min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar />
      </div>
      {pathname === "/settings" ? (
        <SettingsHub
          name={session.user.name}
          email={session.user.email}
          image={session.user.image}
        />
      ) : (
        children
      )}
    </div>
  );
}
