"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { useMountedSession } from "@/lib/use-mounted-session";
import { SettingsSidebar } from "./settings-sidebar";

export function SettingsShell({ children }: { children: ReactNode }) {
  const router = useRouter();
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

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <div className="flex px-10 py-10">
        <SettingsSidebar />
        <main className="ml-[60px] w-full max-w-[944px] flex-1">{children}</main>
      </div>
    </div>
  );
}
