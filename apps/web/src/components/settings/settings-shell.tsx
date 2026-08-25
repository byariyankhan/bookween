"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { useMountedSession } from "@/lib/use-mounted-session";
import { SettingsDetail } from "./settings-detail";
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

  const detailTitle = pathname === "/settings/profile" ? "Edit Profile" : "Account";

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
        <SettingsDetail title={detailTitle}>{children}</SettingsDetail>
      )}
    </div>
  );
}
