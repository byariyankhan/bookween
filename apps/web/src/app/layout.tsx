import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { PresenceHeartbeat } from "@/components/presence/presence-heartbeat";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const metadataBase = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
);

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: "bookween",
    template: "%s - bookween",
  },
  description: "A place to write and read essays, ideas, and long-form thinking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <PresenceHeartbeat />
        {children}
      </body>
    </html>
  );
}
