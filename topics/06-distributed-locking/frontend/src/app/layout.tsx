import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Lab · 06-Distributed-Locking",
  description:
    "Interactive Redlock quorum & PostgreSQL fencing-token lab: single-node vs quorum locking, network partitions, Kleppmann GC-pause split-brain, and contention races.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-200 antialiased selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
