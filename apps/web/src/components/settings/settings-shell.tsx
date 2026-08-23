"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { useMountedSession } from "@/lib/use-mounted-session";
import { MobileSettingsDetail } from "./mobile-settings-detail";
import { MobileSettingsPage } from "./mobile-settings-page";
import { SettingsSidebar } from "./settings-sidebar";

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

  const mobileDetailTitle = pathname === "/settings/profile" ? "Edit Profile" : "Account";

  return (
    <div className="min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar />
      </div>
      {pathname === "/settings" ? (
        <MobileSettingsPage
          name={session.user.name}
          email={session.user.email}
          image={session.user.image}
        />
      ) : (
        <MobileSettingsDetail title={mobileDetailTitle}>{children}</MobileSettingsDetail>
      )}
      <div className="hidden px-10 py-10 md:flex">
        <SettingsSidebar />
        <main className="ml-[60px] w-full max-w-[944px] flex-1">{children}</main>
      </div>
    </div>
  );
}
