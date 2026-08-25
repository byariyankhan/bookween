import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { adminUserCount, requireAdminPage } from "@/server/admin-auth";

export const metadata: Metadata = { title: "Dashboard login", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// The dashboard's own login. Mode is decided server-side per request: an
// empty adminUser table renders the one-time first-run setup (the founder
// claims the dashboard by setting their own credentials); after that it's
// permanently the login form (the setup endpoint independently 409s too —
// this page's mode is presentation, the API is the gate).
export default async function AdminLoginPage() {
  const session = await requireAdminPage();
  if (session.ok) {
    redirect("/admin/verification");
  }

  const mode = (await adminUserCount()) === 0 ? ("setup" as const) : ("login" as const);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-text">
      <div className="w-full max-w-[400px] rounded-card border border-border bg-surface p-8">
        <h1 className="text-2xl font-bold">Bookween Dashboard</h1>
        <p className="mt-1 text-sm text-text-muted">
          {mode === "setup"
            ? "First-time setup — create the admin account for this dashboard."
            : "Sign in with your dashboard credentials and authenticator code."}
        </p>
        <AdminLoginForm mode={mode} />
      </div>
    </main>
  );
}
