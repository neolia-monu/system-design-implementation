import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Labs Portal — 7 Interactive Simulators",
  description:
    "Interactive cloud simulator & local Spring Boot 4.2.1 backend connector covering Caching, Rate Limiting, Load Balancing, Consistent Hashing, Message Queues, Distributed Locking, and Database Sharding.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="studio-grid-bg min-h-screen antialiased selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
