// root layout — dark-only shell and app metadata
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TeamOS — One async workspace for product squads",
  description:
    "Sync meetings are where momentum goes to die. TeamOS replaces scattered tooling with async standups, a research vault, an evidence-linked backlog, and a weekly AI digest.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
