import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "System Design Labs Portal — 7 Interactive Simulators & Study Library",
  description:
    "Interactive cloud simulator, concept guides, curated readings & videos, and Spring Boot 4.2.1 backend connector covering Caching, Rate Limiting, Load Balancing, Consistent Hashing, Message Queues, Distributed Locking, and Database Sharding.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-text-scale="md"
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="studio-grid-bg min-h-screen antialiased selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
