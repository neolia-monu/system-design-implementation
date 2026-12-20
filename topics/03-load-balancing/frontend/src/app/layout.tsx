import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Lab · 03-Load-Balancing",
  description:
    "Interactive Load Balancing & Resilience4j Circuit Breaker telemetry lab backed by Spring Cloud LoadBalancer, 3 real Nginx upstream nodes, and Redis.",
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
