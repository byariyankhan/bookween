import { Navbar } from "@/components/navigation/navbar";

export function DesktopSupportPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="hidden min-h-screen bg-canvas md:block">
      <Navbar hideSearch />
      <main className="mx-auto max-w-[760px] px-8 py-16">
        <h1 className="text-3xl font-bold text-text">{title}</h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-text-muted">{description}</p>
        {children}
      </main>
    </div>
  );
}
