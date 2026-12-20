import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Lab · 02-Rate-Limiting",
  description:
    "Interactive distributed rate limiting lab with Spring Boot 4.2, Redis 7.4 Lua scripts, boundary spike attacks, and live telemetry.",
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
