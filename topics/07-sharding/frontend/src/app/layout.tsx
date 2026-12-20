import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Lab · 07-Sharding",
  description:
    "Interactive PostgreSQL sharding & async replication telemetry lab: hash, range & geo routing, scatter-gather fan-out, hot-shard skew, and read-your-own-writes.",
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
