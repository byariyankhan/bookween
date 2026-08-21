import { Navbar } from "@/components/navigation/navbar";

export function HelpPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar hideSearch />
      <main className="flex flex-col items-center gap-2 px-10 py-24 text-center">
        <h1 className="text-lg font-semibold text-text">Help & Support</h1>
        <p className="text-sm text-text-muted">Coming soon.</p>
      </main>
    </div>
  );
}
