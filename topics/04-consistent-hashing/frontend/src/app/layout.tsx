import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "System Design Lab · 04-Consistent-Hashing",
  description:
    "Interactive 4-shard Redis consistent hashing lab: circular hash ring, virtual nodes, live key migrations, modulo comparison, vnode sweep, and hot-key salting.",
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
