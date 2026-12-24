import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stellar Trace",
  description: "See what a Soroban testnet transaction did, with on-chain evidence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="mx-auto min-h-screen max-w-6xl px-4 pb-16">
        <header className="flex justify-between py-4 text-sm">
          <Link href="/" className="font-semibold">Stellar Trace</Link>
          <span className="text-muted-foreground">Testnet</span>
        </header>
        {children}
      </body>
    </html>
  );
}
